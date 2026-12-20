/**
 * `topla` parçası (spec "1. topla", AI yok). Sıra: kilit → saklama temizliği → resmi akışlar → lastupdate.txt → GKG
 * dosyaları → kuyruk bayatlığı → Faz 1b geçiş ölçüsü (aday küme) → koşu satırı.
 *
 * Ağ ve veritabanı bağımlılıkları enjekte edilir (`ToplaBagimliliklari`) — testler sahte depo/fetch/saatle çalışır.
 * Kurallar: her istek https + `redirect: 'error'`; GKG URL'si damgadan kurulur (sabit host); indirme akışla 10 MB'ta
 * kesilir; yalnız en son dosyada (L) MD5 + boyut; upsert hatasız bitmeden dosya `islendi` olmaz; 404/MD5/zip/zaman
 * aşımı → deneme+1, 3. denemede `kacirilan`; kalan süre <30 sn ise yeni dosya başlamaz (`kismi`); koşu başına ≤48 dosya.
 */
import { createHash } from 'node:crypto'

import { adayDamgalar, denemeSonrasi, gkgUrl, lastupdateAyristir, pencere, type DosyaKaydi, type DosyaDurumu, type LastupdateGkg } from './damga'
import {
  bosGkgSayaclari, devreKesikMi, kaynakDurumuYaz,
  type GkgSayaclari, type HataKodu, type KaynakDurumu, type ResmiAkisDurumu, type ResmiDurumKodu,
} from './durum'
import { gkgAyristir } from './gkg'
import { adayKumeleri, type AdayHaber } from './kimlik'
import { bayatKapat, type BekleyenHaber } from './kuyruk'
import { baslikHash, hostAl } from './metin'
import { RESMI_AKISLAR, resmiAkisAyristir, xmlCoz, type ResmiAkis } from './resmi-akislar'
import { saklamaPlani, saklamaSiniri, type SaklamaAdayi } from './saklama'
import { satirSuz } from './suzgec'
import type { HaberKaydi } from './tipler'
import { akisOku, zipAc, ZipRed, INDIRME_TAVANI } from './zip'

export const LASTUPDATE_URL = 'https://data.gdeltproject.org/gdeltv2/lastupdate.txt'
export const UA = 'BistAI-dunya-gundemi/1.0 (+https://bistai.vercel.app)'
const RESMI_TAVAN = 2 * 1024 * 1024
const RESMI_ZAMAN_ASIMI = 10_000
const DOSYA_ZAMAN_ASIMI = 20_000
const MIN_KALAN_MS = 30_000

export type KosuDurumu = 'tam' | 'kismi' | 'basarisiz'

export interface DosyaSatiri {
  damga: string
  durum: DosyaDurumu
  deneme: number
  satir_sayisi: number | null
  saklanan_sayisi: number | null
  zip_bayt: number | null
  md5_dogrulandi: boolean | null
  son_deneme: string
}

/** Her yöntem DB hatasında fırlatır (çağıran hata kodunu koşu satırına yazar; boş catch yok, M4). */
export interface ToplaDepo {
  kilitAl(simdi: Date): Promise<{ durum: 'alindi'; kosuId: string } | { durum: 'mesgul' } | { durum: 'hata' }>
  kosuBitir(kosuId: string, durum: KosuDurumu, kaynakDurumu: KaynakDurumu, hataOzeti: string | null): Promise<void>
  sonResmiDurumu(): Promise<KaynakDurumu['resmi'] | null>
  saklamaAdaylari(sinirIso: string): Promise<SaklamaAdayi[]>
  haberleriSil(ids: string[]): Promise<void>
  basliklariNullla(ids: string[]): Promise<void>
  eskiKayitlariSil(simdi: Date): Promise<void>
  haberEkle(kayitlar: HaberKaydi[]): Promise<number>
  dosyaKayitlari(damgalar: string[]): Promise<Map<string, DosyaKaydi>>
  pencereOncesiBekleyenler(ilkDamga: string): Promise<string[]>
  dosyaYaz(satir: DosyaSatiri): Promise<void>
  bekleyenHaberler(): Promise<BekleyenHaber[]>
  bayatYap(ids: string[], simdi: Date): Promise<void>
  adayHaberleri(sinceIso: string): Promise<AdayHaber[]>
}

export interface ToplaBagimliliklari {
  depo: ToplaDepo
  getir: typeof fetch
  /** Monotonik ms saati (kalan süre). */
  saat: () => number
  simdi: () => Date
  maxSureMs: number
  dosyaTavani?: number
}

export interface ToplaSonucu {
  durum: KosuDurumu | 'atlandi' | 'kilit_hatasi'
  kaynakDurumu?: KaynakDurumu
}

function hataSinifi(e: unknown): ResmiDurumKodu {
  if (e instanceof ZipRed) return 'boyut'
  if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) return 'zaman_asimi'
  return 'ag'
}

async function resmiAkisCek(akis: ResmiAkis, b: ToplaBagimliliklari, onceki: ResmiAkisDurumu | undefined): Promise<{ durum: ResmiAkisDurumu; kayitlar: HaberKaydi[] }> {
  const oncekiHata = onceki?.ardisik_hata ?? 0
  const sonuc = (durum: ResmiDurumKodu, http: number | null, oge = 0): ResmiAkisDurumu => ({
    durum, http, oge, saklanan: 0, ardisik_hata: durum === 'tamam' ? 0 : oncekiHata + 1,
  })
  if (devreKesikMi(oncekiHata)) return { durum: sonuc('devre_kesik', null), kayitlar: [] }
  try {
    const yanit = await b.getir(akis.url, { redirect: 'error', signal: AbortSignal.timeout(RESMI_ZAMAN_ASIMI), headers: { 'User-Agent': UA } })
    if (yanit.status !== 200) {
      await yanit.body?.cancel()
      return { durum: sonuc('http', yanit.status), kayitlar: [] }
    }
    const { ogeler } = resmiAkisAyristir(xmlCoz(await akisOku(yanit.body, RESMI_TAVAN)), akis)
    if (ogeler.length === 0) return { durum: sonuc('bos', 200), kayitlar: [] }
    const sinir = Date.parse(saklamaSiniri(b.simdi()))
    const taze = ogeler.filter((o) => Date.parse(o.zaman) >= sinir)
    if (taze.length === 0) return { durum: sonuc('eski', 200, ogeler.length), kayitlar: [] }
    const kayitlar: HaberKaydi[] = taze.map((o) => ({
      kaynak_turu: 'resmi', url: o.url, alan_adi: hostAl(o.url) ?? '', yayinci_kimligi: akis.kimlik, dil: 'en',
      temalar: [], ulke_kodlari: [], haber_zamani: o.zaman, gkg_damga: null, baslik_hash: baslikHash(o.baslik),
      baslik_ai_girdisi: o.baslik, baslik_gosterilir: o.baslik,
    }))
    return { durum: sonuc('tamam', 200, ogeler.length), kayitlar }
  } catch (e) {
    return { durum: sonuc(hataSinifi(e), null), kayitlar: [] }
  }
}

type DosyaSonucu = 'islendi' | 'hata' | 'kacirilan' | 'db_hatasi'

async function dosyaIsle(
  damga: string, kayit: DosyaKaydi | undefined, lu: LastupdateGkg, zamanAsimi: number, b: ToplaBagimliliklari, g: GkgSayaclari,
): Promise<DosyaSonucu> {
  const oncekiDeneme = kayit?.deneme ?? 0
  const simdiIso = () => b.simdi().toISOString()
  const basarisiz = async (): Promise<DosyaSonucu> => {
    const { durum, deneme } = denemeSonrasi(oncekiDeneme)
    g.dosya_hata++
    if (durum === 'kacirilan') g.dosya_kacirilan++
    await b.depo.dosyaYaz({ damga, durum, deneme, satir_sayisi: null, saklanan_sayisi: null, zip_bayt: null, md5_dogrulandi: null, son_deneme: simdiIso() })
    return durum === 'kacirilan' ? 'kacirilan' : 'hata'
  }
  let zip: Buffer
  try {
    const yanit = await b.getir(gkgUrl(damga), { redirect: 'error', signal: AbortSignal.timeout(zamanAsimi), headers: { 'User-Agent': UA } })
    if (yanit.status !== 200) {
      await yanit.body?.cancel()
      return await basarisiz()
    }
    zip = await akisOku(yanit.body, INDIRME_TAVANI)
  } catch (e) {
    if (e instanceof ZipRed) g.zip_red++
    return await basarisiz()
  }
  let md5Dogrulandi: boolean | null = null
  if (damga === lu.damga) {
    const md5 = createHash('md5').update(zip).digest('hex')
    if (zip.length !== lu.boyut || md5 !== lu.md5) {
      g.md5_uyusmaz++
      return await basarisiz()
    }
    md5Dogrulandi = true
    g.md5_dogrulanan++
  }
  let metin: string
  try {
    metin = zipAc(zip).toString('utf8')
  } catch (e) {
    if (!(e instanceof ZipRed)) throw e
    g.zip_red++
    return await basarisiz()
  }
  const { satirlar, alanHatali } = gkgAyristir(metin)
  g.satir += satirlar.length
  g.alan_hatali += alanHatali
  const kayitlar = new Map<string, HaberKaydi>()
  for (const s of satirlar) {
    const r = satirSuz(s, damga)
    if (r.sonuc === 'sakla') {
      g.ilgili_tema++
      g.taninmis++
      kayitlar.set(r.kayit.url, r.kayit)
    } else if (r.sonuc === 'taninmamis') {
      g.ilgili_tema++
      g.taninmamis++
    } else if (r.sonuc === 'yasakli') g.yasakli++
    else if (r.sonuc === 'gecersiz_url') g.gecersiz_url++
  }
  let eklenen: number
  try {
    eklenen = kayitlar.size ? await b.depo.haberEkle([...kayitlar.values()]) : 0
  } catch (e) {
    // Upsert hatası: dosya `bekliyor` kalır (deneme artmaz), koşu `kismi`; hata kodu çağıranda yazılır.
    console.error('[dunya-gundemi] GKG satırları yazılamadı', e instanceof Error ? e.name : 'bilinmeyen')
    return 'db_hatasi'
  }
  g.saklanan += eklenen
  g.kuyruga_alinan += eklenen
  try {
    await b.depo.dosyaYaz({
      damga, durum: 'islendi', deneme: oncekiDeneme, satir_sayisi: satirlar.length, saklanan_sayisi: eklenen,
      zip_bayt: zip.length, md5_dogrulandi: md5Dogrulandi, son_deneme: simdiIso(),
    })
  } catch (e) {
    // Upsert yapıldı ama dosya `islendi` olmadı: sonraki koşu dosyayı yeniden işler (url çakışması yok sayılır).
    console.error('[dunya-gundemi] dosya satırı yazılamadı', e instanceof Error ? e.name : 'bilinmeyen')
    return 'db_hatasi'
  }
  g.dosya_islenen++
  return 'islendi'
}

/** `topla` koşusu. Kilit alınamazsa (aynı parça çalışıyor) `atlandi`. */
export async function toplaCalistir(b: ToplaBagimliliklari): Promise<ToplaSonucu> {
  const bas = b.saat()
  const kalan = () => b.maxSureMs - (b.saat() - bas)
  const kilit = await b.depo.kilitAl(b.simdi())
  if (kilit.durum === 'mesgul') return { durum: 'atlandi' }
  if (kilit.durum === 'hata') return { durum: 'kilit_hatasi' }

  const hatalar = new Set<HataKodu>()
  const g = bosGkgSayaclari()
  const resmi: KaynakDurumu['resmi'] = {}
  let lastupdate: KaynakDurumu['lastupdate'] = 'denenmedi'
  let basarisiz = false

  const asama = async (kod: HataKodu, is: () => Promise<void>) => {
    try {
      await is()
    } catch (e) {
      hatalar.add(kod)
      console.error(`[dunya-gundemi] topla aşaması başarısız: ${kod}`, e instanceof Error ? e.name : 'bilinmeyen')
    }
  }

  try {
    // 1) Saklama temizliği
    await asama('saklama', async () => {
      const plan = saklamaPlani(await b.depo.saklamaAdaylari(saklamaSiniri(b.simdi())), b.simdi())
      if (plan.sil.length) await b.depo.haberleriSil(plan.sil)
      if (plan.nullla.length) await b.depo.basliklariNullla(plan.nullla)
      await b.depo.eskiKayitlariSil(b.simdi())
    })

    // 2) Resmi akışlar (paralel, farklı hostlar)
    let onceki: KaynakDurumu['resmi'] | null = null
    await asama('resmi_yazim', async () => { onceki = await b.depo.sonResmiDurumu() })
    const cekilen = await Promise.all(RESMI_AKISLAR.map((a) => resmiAkisCek(a, b, (onceki ?? {})[a.kimlik])))
    for (const [i, a] of RESMI_AKISLAR.entries()) {
      const { durum, kayitlar } = cekilen[i]
      resmi[a.kimlik] = durum
      if (!kayitlar.length) continue
      await asama('resmi_yazim', async () => {
        const n = await b.depo.haberEkle(kayitlar)
        durum.saklanan = n
        g.kuyruga_alinan += n
      })
    }

    // 3) lastupdate.txt
    let lu: LastupdateGkg | null = null
    try {
      const y = await b.getir(LASTUPDATE_URL, { redirect: 'error', signal: AbortSignal.timeout(RESMI_ZAMAN_ASIMI), headers: { 'User-Agent': UA } })
      const metin = y.status === 200 ? (await akisOku(y.body, 64 * 1024)).toString('utf8') : ''
      if (y.status !== 200) await y.body?.cancel()
      lu = y.status === 200 ? lastupdateAyristir(metin) : null
      lastupdate = y.status !== 200 ? 'hata' : lu ? 'tamam' : 'bicim'
    } catch (e) {
      lastupdate = 'hata'
      console.error('[dunya-gundemi] lastupdate alınamadı', e instanceof Error ? e.name : 'bilinmeyen')
    }
    if (lastupdate === 'bicim') basarisiz = true
    if (lastupdate !== 'tamam') hatalar.add('lastupdate')

    // 4) GKG dosyaları: en eski önce, sırayla, ≤48
    if (lu) {
      const L = lu
      await asama('dosya_kaydi', async () => {
        const kayitlar = await b.depo.dosyaKayitlari(pencere(L.damga))
        const { adaylar, kacirilacak, geride } = adayDamgalar(L.damga, kayitlar, await b.depo.pencereOncesiBekleyenler(pencere(L.damga)[0]), b.dosyaTavani)
        for (const d of kacirilacak) {
          await b.depo.dosyaYaz({ damga: d, durum: 'kacirilan', deneme: 0, satir_sayisi: null, saklanan_sayisi: null, zip_bayt: null, md5_dogrulandi: null, son_deneme: b.simdi().toISOString() })
          g.dosya_kacirilan++
        }
        let biten = 0
        for (const d of adaylar) {
          if (kalan() < MIN_KALAN_MS) {
            hatalar.add('sure')
            break
          }
          const sonuc = await dosyaIsle(d, kayitlar.get(d), L, Math.min(DOSYA_ZAMAN_ASIMI, kalan() - 10_000), b, g)
          if (sonuc === 'db_hatasi') {
            hatalar.add('gkg_yazim')
            break
          }
          if (sonuc === 'islendi' || sonuc === 'kacirilan') biten++
        }
        g.dosya_bekleyen = Math.max(0, geride - biten)
      })
    }

    // 5) Kuyruk bayatlığı ve tavanı
    await asama('bayat', async () => {
      const bekleyen = await b.depo.bekleyenHaberler()
      const bayat = bayatKapat(bekleyen, b.simdi())
      if (bayat.length) await b.depo.bayatYap(bayat, b.simdi())
      g.bayat = bayat.length
      g.kuyruk = bekleyen.length - bayat.length
    })

    // 6) Faz 1b geçiş ölçüsü
    await asama('aday_kume', async () => {
      const since = new Date(b.simdi().getTime() - 7 * 24 * 3600_000).toISOString()
      g.aday_kume_7g = adayKumeleri(await b.depo.adayHaberleri(since), b.simdi())
    })
  } catch (e) {
    hatalar.add('beklenmeyen')
    basarisiz = true
    console.error('[dunya-gundemi] topla beklenmeyen hata', e instanceof Error ? e.name : 'bilinmeyen')
  }

  const kaynakDurumu = kaynakDurumuYaz({ resmi, gkg: g, lastupdate, hata_kodlari: [...hatalar] })
  const resmiHata = Object.values(resmi).some((r) => r && r.durum !== 'tamam')
  const durum: KosuDurumu = basarisiz ? 'basarisiz' : hatalar.size || resmiHata ? 'kismi' : 'tam'
  await b.depo.kosuBitir(kilit.kosuId, durum, kaynakDurumu, hatalar.size ? [...hatalar].join(',') : null)
  return { durum, kaynakDurumu }
}

