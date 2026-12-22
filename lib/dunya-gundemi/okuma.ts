/**
 * Herkese açık okuma ucunun saf yanıt kurucusu (spec "Güvenlik yüzeyi", BM2). Girdi satırları çerezsiz anon istemciyle
 * okunur (RLS + sütun GRANT'i geçerli); yanıt yalnız aşağıda açıkça kopyalanan alanları taşır — gizli sütun gelse
 * bile yanıta geçmez (sızıntı önlemi, ENGELLEYİCİ madde 9). Faz 1a: yalnız resmi akış listesi, tazelik (yalnız veri alınan koşuyla ilerler), sayaçlar,
 * aday konu ölçümünün başlangıcı.
 */
import type { KaynakDurumu } from './durum'
import { KARTLAR, kartIcinHaberler, type KartKimligi } from './konu-kart'
import { konular, olayTuru, type OlayTuru } from './olay-turu'
import { RESMI_AKISLAR } from './resmi-akislar'
import { KART_HABER_GUN, KART_HABER_SATIR, RESMI_GUN } from './sabitler'

export const HABER_SUTUNLARI = 'id,kaynak_turu,url,alan_adi,yayinci_kimligi,dil,haber_zamani,baslik_gosterilir'
export const KOSU_SUTUNLARI = 'parca,baslangic,bitis,durum,kaynak_durumu'
/** Tazelik eşiği: son veri alınan `topla` koşusu bundan eskiyse ekranda "(bayat)". */
export const TAZELIK_BAYAT_SAAT = 12
const SAAT = 3600_000
const OLCUM_GUN = 7

export interface HaberSatiri {
  id: string
  kaynak_turu: string
  url: string
  yayinci_kimligi: string
  haber_zamani: string
  baslik_gosterilir: string | null
}

export interface KosuSatiri {
  parca: string
  baslangic: string
  bitis: string | null
  durum: string
  kaynak_durumu: KaynakDurumu | null
}

/** Ana listeden (son 48 saat) bağımsız okunan iki satır: tazelik ve ölçüm başlangıcı uzun kesintide de doğru kalsın. */
export interface OkumaEk {
  /** Son `tam`/`kismi` ve `veri_alindi` koşusu (zaman sınırı yok). */
  sonVeriliKosu: KosuSatiri | null
  /** İlk `topla` koşusunun başlangıcı (Faz 1b geçiş ölçümünün başlangıcı). */
  ilkKosuBaslangic: string | null
  /**
   * Emtia kartı haberleri için ayrı okuma (son `KART_HABER_GUN` gün, en çok `KART_HABER_SATIR` satır). Ana liste
   * kesilmeden önce seçilsin diye ayrıdır (D6/D12). null ya da verilmemiş = okunamadı → `kartHaberleri: null`.
   */
  kartSatirlari?: HaberSatiri[] | null
}

export interface ResmiAciklama {
  id: string
  kaynak: string
  url: string | null
  baslik: string
  zaman: string
  /** Okuma anında `baslik_gosterilir` + kaynaktan türetilir (DB'de yok). */
  olay_turu: OlayTuru
  /** Başlıktaki ülke dışı varlık grupları; `denetim`/`diger` türünde boş. */
  konular: string[]
}

export interface DunyaSayaclari {
  islenenGdelt: number; yasakli: number; taninmis: number
  /** Yalnız GDELT haberi. */
  kuyrugaAlinan: number
  kuyrugaAlinanResmi: number
  bayat: number; kacirilanDosya: number
  /** Metni olan bekleyen (GDELT + resmi); ölçülemediyse null. */
  kuyruk: number | null
  adayKume7g: number | null
  /** Yalnız resmi kaynaklarla aday küme (BM-1). */
  adayKume7gResmi: number | null
}

/** Emtia kartlarına bağlanan resmi haberler; taranan pencere ekranda söylenir. */
export interface KartHaberleri {
  /** Kart başına en yeni en çok 3 konulu resmi haber. */
  kartlar: Record<KartKimligi, ResmiAciklama[]>
  /** Taranan geri bakış penceresi (gün). */
  pencereGun: number
  /** Satır sınırı dolduysa pencerenin tamamı taranmadı: taranan kayıt sayısı ve en eski taranan kaydın zamanı. */
  sinir: { kayit: number; enEski: string } | null
}

export interface DunyaOkumaYaniti {
  resmi: ResmiAciklama[]
  /** Kart okuması başarısızsa null (ekran "yok" demez). */
  kartHaberleri: KartHaberleri | null
  tazelik: { kaynaklar: { zaman: string | null; bayat: boolean; sonKosuBasarisiz: boolean } }
  /** Son 24 saatte tamamlanmış koşu yoksa null (0 gösterilmez, D2). */
  sayaclar: DunyaSayaclari | null
  olcum: { baslangic: string | null; yediGunDoldu: boolean }
  uyarilar: { kaynak: string; kod: string }[]
}

function guvenliUrl(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

const tamamlanmis = (k: KosuSatiri) => k.parca === 'topla' && k.durum !== 'calisiyor' && !!k.bitis && !!k.kaynak_durumu
const veriAlinan = (k: KosuSatiri) => tamamlanmis(k) && (k.durum === 'tam' || k.durum === 'kismi') && k.kaynak_durumu!.veri_alindi === true
const yeniOnce = (a: KosuSatiri, b: KosuSatiri) => Date.parse(b.baslangic) - Date.parse(a.baslangic)

/** Anlık ölçüm: aşaması hata verdiyse ya da yazılmadıysa null (V1). */
function olcum(kd: KaynakDurumu, anahtar: 'kuyruk' | 'aday_kume_7g' | 'aday_kume_7g_resmi', asama: string): number | null {
  if (kd.hata_kodlari.includes(asama as never)) return null
  const v = kd.gkg[anahtar]
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** Yanıta yalnız açıkça kopyalanan alanlar geçer; olay türü ve konular okuma anında türetilir. */
function aciklama(h: HaberSatiri): ResmiAciklama {
  const baslik = h.baslik_gosterilir as string
  return {
    id: h.id,
    kaynak: RESMI_AKISLAR.find((a) => a.kimlik === h.yayinci_kimligi)?.ad ?? h.yayinci_kimligi,
    url: guvenliUrl(h.url),
    baslik,
    zaman: h.haber_zamani,
    olay_turu: olayTuru(h.yayinci_kimligi, baslik),
    konular: konular(h.yayinci_kimligi, baslik),
  }
}

/** Pencere içindeki resmi, başlıklı satırlar; en yeni önce. */
function resmiPencere(satirlar: HaberSatiri[], t: number, gun: number): HaberSatiri[] {
  return satirlar
    .filter((h) => h.kaynak_turu === 'resmi' && h.baslik_gosterilir && Date.parse(h.haber_zamani) >= t - gun * 24 * SAAT)
    .sort((a, b) => Date.parse(b.haber_zamani) - Date.parse(a.haber_zamani))
}

/**
 * Emtia kartı haberleri: önce süz, sonra kes (D6/D12). Taranan satırların tamamından kart başına en yeni 3 konulu haber.
 * `satirSiniri` dolduysa (okuma sınıra takıldı) `sinir` dolar; ekran pencerenin tamamını taradığını iddia etmez.
 */
export function kartHaberleri(satirlar: HaberSatiri[], simdi: Date, satirSiniri = KART_HABER_SATIR): KartHaberleri {
  const taranan = resmiPencere(satirlar, simdi.getTime(), KART_HABER_GUN).map(aciklama)
  const kartlar = Object.fromEntries(KARTLAR.map((k) => [k, kartIcinHaberler(taranan, k)])) as Record<KartKimligi, ResmiAciklama[]>
  const sinir = satirlar.length >= satirSiniri && satirlar.length > 0
    ? { kayit: satirlar.length, enEski: satirlar.reduce((m, h) => (Date.parse(h.haber_zamani) < Date.parse(m) ? h.haber_zamani : m), satirlar[0].haber_zamani) }
    : null
  return { kartlar, pencereGun: KART_HABER_GUN, sinir }
}

export function okumaYaniti(haberler: HaberSatiri[], kosular: KosuSatiri[], simdi: Date, ek: OkumaEk): DunyaOkumaYaniti {
  const t = simdi.getTime()
  const resmi = resmiPencere(haberler, t, RESMI_GUN).slice(0, 60).map(aciklama)
  const kartHaberleriYanit = ek.kartSatirlari ? kartHaberleri(ek.kartSatirlari, simdi) : null

  const topla = kosular.filter((k) => k.parca === 'topla' && k.durum !== 'calisiyor').sort(yeniOnce)
  const verili = [...kosular, ...(ek.sonVeriliKosu ? [ek.sonVeriliKosu] : [])].filter(veriAlinan).sort(yeniOnce)
  const zaman = verili[0]?.bitis ?? null
  const kaynaklar = {
    zaman,
    bayat: zaman === null || t - Date.parse(zaman) > TAZELIK_BAYAT_SAAT * SAAT,
    sonKosuBasarisiz: topla[0]?.durum === 'basarisiz',
  }

  const son24 = topla.filter((k) => tamamlanmis(k) && Date.parse(k.baslangic) >= t - 24 * SAAT)
  let sayaclar: DunyaSayaclari | null = null
  if (son24.length) {
    const topla24 = (f: (g: KaynakDurumu['gkg']) => number | null | undefined) => son24.reduce((s, k) => s + (f(k.kaynak_durumu!.gkg) || 0), 0)
    const son = son24[0].kaynak_durumu!
    sayaclar = {
      islenenGdelt: topla24((g) => g.satir),
      yasakli: topla24((g) => g.yasakli),
      taninmis: topla24((g) => g.taninmis),
      kuyrugaAlinan: topla24((g) => g.kuyruga_alinan),
      kuyrugaAlinanResmi: topla24((g) => g.resmi_kuyruga_alinan),
      bayat: topla24((g) => g.bayat),
      kacirilanDosya: topla24((g) => g.dosya_kacirilan),
      kuyruk: olcum(son, 'kuyruk', 'bayat'),
      adayKume7g: olcum(son, 'aday_kume_7g', 'aday_kume'),
      adayKume7gResmi: olcum(son, 'aday_kume_7g_resmi', 'aday_kume'),
    }
  }

  const baslangic = ek.ilkKosuBaslangic
  const olcumDurumu = { baslangic, yediGunDoldu: baslangic !== null && t - Date.parse(baslangic) >= OLCUM_GUN * 24 * SAAT }

  const uyarilar: DunyaOkumaYaniti['uyarilar'] = []
  const sonDurum = topla.find(tamamlanmis)?.kaynak_durumu ?? null
  if (sonDurum) {
    for (const a of RESMI_AKISLAR) {
      const r = sonDurum.resmi[a.kimlik]
      if (r && r.durum !== 'tamam') uyarilar.push({ kaynak: a.ad, kod: r.durum })
    }
    if (sonDurum.lastupdate !== 'tamam') uyarilar.push({ kaynak: 'GDELT dosya listesi', kod: sonDurum.lastupdate })
    if (sonDurum.hata_kodlari.includes('gkg_dosya')) uyarilar.push({ kaynak: 'GDELT dosyaları', kod: 'dosya_hata' })
    if (sonDurum.hata_kodlari.includes('gkg_yazim')) uyarilar.push({ kaynak: 'GDELT kayıtları', kod: 'yazim' })
  }
  return { resmi, kartHaberleri: kartHaberleriYanit, tazelik: { kaynaklar }, sayaclar, olcum: olcumDurumu, uyarilar }
}
