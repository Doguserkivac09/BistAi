/**
 * Bugün ekranı (K1 Faz 2) — saf görünüm hesapları. docs/specs/2026-12-27-tasarim-k1.md;
 * kullanıcı kararı 2 "C seçeneği" (bloklar kalır, kısa). Node API'si yok; istemci içe aktarır.
 * Test: lib/__tests__/bugun-k1.test.ts
 *
 * - Portföy kartı ortak `portfoyOzeti` hesabını kullanır (Portföy ekranıyla aynı rakam, M1):
 *   günlük değişim yalnız son kapanışı en yeni günde ve önceki kapanışı önceki işlem gününde olan
 *   pozisyonlardan; fiyatı olmayan pozisyon değere girmez (İ3), kapsam n/N döner.
 * - Tarih/saat Türkiye saatiyle (sabit UTC+3; `lib/portfoy-ozet.ts` ile aynı varsayım).
 * Yeni skor ya da hüküm yok; yalnız ölçülen değerlerin biçimi.
 */

import {
  portfoyOzeti, gunAy, gunlukDegisim, gunlukDegisimEtiketi, fiyatDurumu, fiyatYasiSatiri, bayatEtiketi, bayatSayisi, trGun,
} from '@/lib/portfoy-ozet'
import type { Gozlem, HacimOlcumu, SatirHacim, SektorGunluk, YaklasanBilanco } from '@/lib/bugun-ozet'
import type { KapanisDurumu } from '@/lib/ozet-cumlesi/piyasa'
import { beklenenVeriGunu, taramaDurumu } from '@/lib/bugun/zaman'
import { kanonikSembol, type KapanisNoktasi } from '@/lib/toplu-kapanis'
import { sayiMetni } from '@/lib/k1-bicim'

type Seriler = Record<string, readonly KapanisNoktasi[]>

const TR_MS = 3 * 3600_000
/** Uzun ay adları (tek dizi; `lib/bugun/sinematik.ts` de kullanır). */
export const AY_ADI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

// ── Selam (K3 Faz A) ─────────────────────────────────────────────────────

/** İstanbul saatine göre: 05:00–11:59 "Günaydın", 12:00–17:59 "İyi günler", diğer saatler "İyi akşamlar". */
export function selamMetni(simdi: Date): 'Günaydın' | 'İyi günler' | 'İyi akşamlar' {
  const saat = new Date(simdi.getTime() + TR_MS).getUTCHours()
  return saat >= 5 && saat < 12 ? 'Günaydın' : saat >= 12 && saat < 18 ? 'İyi günler' : 'İyi akşamlar'
}

/**
 * Selamdaki ad: profil adı. Ad yoksa ya da kayıt tetikleyicisinin varsayılanı olan e-posta önekiyse
 * (kullanıcı Profil'de değiştirmemiş) null — "Günaydın dogus.erk09" yazılmaz.
 */
export function selamAdi(ad: string | null | undefined, eposta: string | null | undefined): string | null {
  const a = (ad ?? '').trim()
  if (!a) return null
  const onek = (eposta ?? '').split('@')[0]?.trim().toLocaleLowerCase('tr-TR') ?? ''
  return onek && a.toLocaleLowerCase('tr-TR') === onek ? null : a
}

// ── Başlık ────────────────────────────────────────────────────────────────

/** "Bugün · 22 Aralık · BIST kapalı"; tarama eski günden ise "· veriler 25 Ara" eklenir. */
export function bugunUstSatiri(simdi: Date, durumEtiketi: string | null, eskiGun: string | null): string {
  const t = new Date(simdi.getTime() + TR_MS)
  const parcalar = ['Bugün', `${t.getUTCDate()} ${AY_ADI[t.getUTCMonth()]}`]
  if (durumEtiketi) parcalar.push(durumEtiketi)
  if (eskiGun) parcalar.push(`veriler ${gunAy(eskiGun)}`)
  return parcalar.join(' · ')
}

/** Verinin günü (son mum, D37) bugün (TSİ) değilse o gün; aksi halde null. */
export function eskiVeriGunu(veriGunu: string | null, simdi: Date): string | null {
  return veriGunu && veriGunu !== trGun(simdi) ? veriGunu : null
}

/**
 * "Piyasada bugün" bölüm notu — taramanın anı ve verinin günü (İ2, D35, D37):
 * seans içi → "seans içi tarama 14:05, gecikmeli"; seans sonu → "…; kapanış kesinleşmedi";
 * kapanmış gün bugünse "gün sonu, 22 Ara", değilse "son işlem günü, 25 Ara". Bilinmiyorsa null.
 * `bayat` (`/api/bugun` `veriBayat`, Faz A0): tarih gizlenmez, beklenen gün yanına yazılır —
 * "tarama verisi 25 Ara · bayat, beklenen veri günü 30 Ara".
 * `dogrulanamadi` (`veriGunuKaynak: 'tahmin'`): gün mumdan doğrulanamadı, tarama anından tahmin → " · veri günü doğrulanamadı".
 */
export function taramaNotu(asOf: string | null, veriGunu: string | null, an: Date, bayat = false, dogrulanamadi = false): string | null {
  if (!asOf || !veriGunu || !Number.isFinite(Date.parse(asOf))) return null
  const beklenen = bayat ? beklenenVeriGunu(asOf) : null
  if (beklenen) return `tarama verisi ${gunAy(veriGunu)} · bayat, beklenen veri günü ${gunAy(beklenen)}`
  const ek = dogrulanamadi ? ' · veri günü doğrulanamadı' : ''
  const d = taramaDurumu(asOf, veriGunu)
  if (d === 'seans') {
    const t = new Date(Date.parse(asOf) + TR_MS)
    return `seans içi tarama ${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}, gecikmeli${ek}`
  }
  if (d === 'seans_sonu') return `seans sonu taraması; kapanış kesinleşmedi${ek}`
  return (veriGunu === trGun(an) ? `gün sonu, ${gunAy(veriGunu)}` : `son işlem günü, ${gunAy(veriGunu)}`) + ek
}

/** Sektörler: en yüksek 2 + en düşük 1 (düşüş gününde tek taraflı görüntü olmasın); ≤ 3 sektörde hepsi. */
export function sektorSecimi<T extends SektorGunluk>(sektorler: readonly T[]): T[] {
  return sektorler.length <= 3 ? [...sektorler] : [sektorler[0]!, sektorler[1]!, sektorler[sektorler.length - 1]!]
}

/**
 * Sayfa başlığı `buildSummary` cümlelerinden: ilk cümle h1, kalanı özet satırı. Parça yoksa
 * (eski yanıt ya da veri yok) başlık "Bugün", özet varsa eski tek metin.
 */
export function baslikVeOzet(parcalar: readonly string[] | undefined, summary: string | null): { baslik: string; ozet: string | null } {
  if (parcalar && parcalar.length > 0) {
    const kalan = parcalar.slice(1).join(' ')
    return { baslik: parcalar[0]!, ozet: kalan || null }
  }
  return { baslik: 'Bugün', ozet: summary }
}

// ── Portföy ───────────────────────────────────────────────────────────────

export interface BugunPozisyon { sembol: string; miktar: number; alis_fiyati?: number | null }

export interface BugunPortfoyKarti {
  /** Fiyatı alınan pozisyonların değeri; hiç fiyat yoksa null. */
  deger: number | null
  gunluk: { pct: number; kar: number; tarih: string; etiket: string; kapsam: number } | null
  /** Sembol bazında (aynı sembolün lotları birleşir). */
  toplamPozisyon: number
  fiyatliPozisyon: number
  eksik: string[]
  enCokArtan: { sym: string; pct: number } | null
  enCokDusen: { sym: string; pct: number } | null
  /** Portföy ekranıyla aynı satır (`fiyatYasiSatiri`): kaynak + seans durumu + zaman. */
  fiyatYasi: string | null
  /** Son fiyatı beklenen son işlem gününden eski sembol sayısı (`bayatSayisi`). */
  bayat: number
  /**
   * Maliyete göre kâr/zarar (Faz A1 masaüstü portföy kutusu; "bugün"den ayrı etiket). Fiyatı alınan pozisyonların
   * değeri − maliyeti (`portfoyOzeti`). Alış fiyatı girilmemiş pozisyon varsa null (maliyet eksik → oran şişer, İ3).
   */
  maliyet: { kar: number; pct: number } | null
}

export interface BugunFiyat { seriler: Seriler; sonTarih: Record<string, string>; alindi: string }

export function bugunPortfoyKarti(pozisyonlar: readonly BugunPozisyon[], fiyat: BugunFiyat): BugunPortfoyKarti | null {
  const { seriler, alindi } = fiyat
  if (pozisyonlar.length === 0) return null
  const gruplar = new Map<string, { lot: number; maliyet: number }>()
  for (const p of pozisyonlar) {
    const k = kanonikSembol(p.sembol)
    const g = gruplar.get(k) ?? { lot: 0, maliyet: 0 }
    g.lot += p.miktar
    g.maliyet += p.miktar * (p.alis_fiyati ?? 0)
    gruplar.set(k, g)
  }
  const maliyetBilinir = pozisyonlar.every((p) => typeof p.alis_fiyati === 'number' && p.alis_fiyati > 0)
  const ozet = portfoyOzeti([...gruplar.entries()].map(([sembol, g]) => ({ sembol, lot: g.lot, maliyet: g.maliyet })), seriler)

  // Sembol bazında günlük değişim: `portfoyOzeti.gunluk` ile aynı kapsam kuralı.
  const gunlukler: { sym: string; pct: number }[] = []
  if (ozet.gunluk) {
    for (const sym of gruplar.keys()) {
      const d = seriler[sym] ? gunlukDegisim(seriler[sym]!, ozet.gunluk.tarih) : null
      if (d) gunlukler.push({ sym, pct: d.pct })
    }
  }
  const sirali = gunlukler.sort((a, b) => b.pct - a.pct || a.sym.localeCompare(b.sym))
  // Tek pozisyonda "en çok artan" ile "en çok düşen" aynı hisse olur — gösterilmez.
  const enCokArtan = sirali.length >= 2 && sirali[0]!.pct > 0 ? sirali[0]! : null
  const enCokDusen = sirali.length >= 2 && sirali.at(-1)!.pct < 0 ? sirali.at(-1)! : null

  return {
    deger: ozet.toplamDeger,
    gunluk: ozet.gunluk
      ? { ...ozet.gunluk, etiket: gunlukDegisimEtiketi(alindi, ozet.gunluk.tarih) }
      : null,
    toplamPozisyon: ozet.toplamPozisyon,
    fiyatliPozisyon: ozet.fiyatliPozisyon,
    eksik: ozet.eksik,
    enCokArtan,
    enCokDusen,
    fiyatYasi: fiyatYasiSatiri(alindi, ozet.egri.at(-1)?.tarih ?? null),
    bayat: bayatSayisi(fiyat.sonTarih, [...gruplar.keys()], alindi),
    maliyet: maliyetBilinir && ozet.kar != null && ozet.karPct != null ? { kar: ozet.kar, pct: ozet.karPct } : null,
  }
}

// ── Takip listesi ─────────────────────────────────────────────────────────

export interface TakipSatiri {
  sym: string
  fiyat: number | null
  /** Son kapanışın önceki işlem günü kapanışına göre değişimi (%); günler ardışık değilse null. */
  chg: number | null
  /** Son 20 kapanış (sparkline). */
  spark: number[]
  /** Fiyatın ne olduğu: "kapanış 22 Ara" / "seans içi, gecikmeli" / "fiyat alınamadı". */
  aciklama: string
  /** Son kapanışın günü (YYYY-MM-DD); fiyat yoksa null. */
  tarih: string | null
  /**
   * Son fiyat beklenen son işlem gününden eskiyse "bayat · son fiyat 10 Ara" (`bayatEtiketi`, Portföy Özet ile aynı);
   * taze ya da fiyat yoksa null. Satıra özgüdür: satırda yazılır, ortak notta değil (D8/D37).
   */
  bayat: string | null
}

export const TAKIP_SPARK_GUN = 20

/**
 * `alindi`: fiyatların sunucuda alındığı an (`/api/ohlcv/toplu`); etiket `fiyatDurumu` ile (Portföy ile aynı).
 * Semboller kanonik biçimde tekilleştirilir ("thyao" ve "THYAO.IS" tek satır; React anahtarı ve sayım), `adet` sonra.
 */
export function takipSatirlari(semboller: readonly string[], seriler: Seriler, alindi: string, adet = 3): TakipSatiri[] {
  const tekil = [...new Set(semboller.map(kanonikSembol).filter(Boolean))]
  return tekil.slice(0, adet).map((sym) => {
    const s = seriler[sym]
    if (!s || s.length === 0) return { sym, fiyat: null, chg: null, spark: [], aciklama: 'fiyat alınamadı', tarih: null, bayat: null }
    const son = s[s.length - 1]!
    const durum = fiyatDurumu(alindi, son.tarih)
    const aciklama = durum === 'seans' ? 'seans içi, gecikmeli'
      : durum === 'seans_sonu' ? 'kapanış henüz kesinleşmedi'
        : `kapanış ${gunAy(son.tarih)}`
    return { sym, fiyat: son.kapanis, chg: gunlukDegisim(s)?.pct ?? null, spark: s.slice(-TAKIP_SPARK_GUN).map((p) => p.kapanis), aciklama, tarih: son.tarih, bayat: bayatEtiketi(son.tarih, alindi) }
  })
}

/**
 * Takip listesinin notları: ortak notta yalnız herkes için aynı bilgi (taze satırların fiyatı aynı şeyi anlatıyorsa:
 * "kapanış 29 Ara"); satıra özgü bilgi (bayat satırın günü ya da taze satırlar farklı günleri anlatıyorsa her birinin
 * günü) satırda. Ortak notta satıra özgü sapma kimliksizleşir (D8).
 */
export function takipNotlari(satirlar: readonly { sym: string; fiyat: number | null; aciklama: string; bayat: string | null }[]): {
  ortak: string | null
  satir: Map<string, string>
} {
  const taze = satirlar.filter((s) => s.fiyat != null && !s.bayat)
  const farkli = [...new Set(taze.map((s) => s.aciklama))]
  const satir = new Map<string, string>()
  for (const s of satirlar) {
    if (s.fiyat != null && s.bayat) satir.set(s.sym, s.bayat)
    else if (s.fiyat != null && farkli.length > 1) satir.set(s.sym, s.aciklama)
  }
  return { ortak: farkli.length === 1 ? farkli[0]! : null, satir }
}

// ── Radarım çipleri (K3 Faz A) ───────────────────────────────────────────

export interface RadarBaglami {
  hacimliler: readonly SatirHacim[] | null | undefined
  hacimOlcumu: HacimOlcumu
  /** Taramanın anındaki kapanış durumu; seans sürerken hacim ve gözlemler kısmi günündür (D38). */
  tarama: KapanisDurumu
  /** Taramadaki verinin günü (`/api/bugun` `veriGunu`, D37). */
  veriGunu: string | null
  highlights: readonly Gozlem[]
  earnings: readonly YaklasanBilanco[] | null | undefined
  an: Date
}

export type RadarCipTuru = 'hacim' | 'gozlem' | 'bilanco'
export interface RadarCipi { metin: string; tur: RadarCipTuru }

const gunFarki = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000)

/**
 * Takip satırının olay çipi — yalnız ölçülen olgu (İ1, İ7), sırayla:
 *  1. hacim katı: sembol `/api/bugun` `hacimliler` listesindeyse ve hacim katı ölçüldüyse ("Hacim 5 g. ort. ×2,6");
 *     liste dışında çip yok, "hacim normal" de denmez;
 *  2. piyasa geneli gözlemin cümlesi (`highlights`);
 *  3. Yahoo'nun tahmini bilanço günü ("Bilanço tahmini 4 gün sonra"; TR günü, Bilançolar bölümüyle aynı taban).
 * 1 ve 2 yalnız tarama kapanmış günün verisiyse (`tarama === 'kapali'`, D38) ve taramanın günü (`veriGunu`) satırın
 * son kapanış günüyle (`satirTarihi`) aynıysa (D8/D37): aksi hâlde satırdaki değişim ile çip farklı günleri anlatır.
 * Hiçbiri yoksa null.
 */
export function radarCipi(sembol: string, b: RadarBaglami, satirTarihi: string | null): RadarCipi | null {
  const sym = kanonikSembol(sembol)
  const ayniGun = b.tarama === 'kapali' && !!b.veriGunu && satirTarihi === b.veriGunu
  if (ayniGun && b.hacimOlcumu === 'olculdu') {
    const h = (b.hacimliler ?? []).find((x) => x.sym === sym)
    if (h && typeof h.relVol5 === 'number' && Number.isFinite(h.relVol5)) return { metin: `Hacim 5 g. ort. ×${sayiMetni(h.relVol5, 1)}`, tur: 'hacim' }
  }
  const g = ayniGun ? b.highlights.find((x) => x.sym === sym) : undefined
  if (g) return { metin: g.note, tur: 'gozlem' }
  const e = (b.earnings ?? []).find((x) => x.sym === sym)
  if (e && Number.isFinite(e.ts)) {
    const n = gunFarki(trGun(new Date(e.ts)), trGun(b.an))
    if (n === 0) return { metin: 'Bilanço tahmini bugün', tur: 'bilanco' }
    if (n > 0) return { metin: `Bilanço tahmini ${n} gün sonra`, tur: 'bilanco' }
  }
  return null
}

/**
 * Radarım rozeti: hacim + gözlem çipli satır sayısı, "N gözlem" (tahmini bilanço günü gözlem sayılmaz; okunma
 * durumu tutulmadığı için "yeni" denmez); 0 → null.
 */
export function radarRozeti(cipler: readonly (RadarCipi | null)[]): string | null {
  const n = cipler.filter((c) => c && c.tur !== 'bilanco').length
  return n > 0 ? `${n} gözlem` : null
}

/**
 * Vitrin kartının notu (D8/D36): özet cümleleri taramadan (`/api/bugun`), BIST 100 kutusu `/api/ohlcv`'den gelir;
 * kaynak ayrı olduğu için tarama zamanı yazılır, kutunun günü taramanın gününden farklıysa bu da söylenir.
 */
export function vitrinNotu(taramaNotu: string | null, veriGunu: string | null, kutuGunu: string | null): string | null {
  if (!taramaNotu) return null
  const fark = veriGunu && kutuGunu && veriGunu !== kutuGunu ? ` · BIST 100 kutusu ${gunAy(kutuGunu)} verisini gösterir` : ''
  return `Tarama özeti · ${taramaNotu}${fark}`
}

// ── Biçim ─────────────────────────────────────────────────────────────────

/** `3.44` → "3,4×"; eksik → "—". */
export function hacimKatiMetni(x: number | null | undefined): string {
  return typeof x === 'number' && Number.isFinite(x) ? `${sayiMetni(x, 1)}×` : '—'
}

/** TL işlem hacmi: "14,2 mr ₺", "850 mn ₺", "12.345 ₺". */
export function tlHacimMetni(v: number): string {
  if (v >= 1e9) return `${sayiMetni(v / 1e9, 1)} mr ₺`
  if (v >= 1e6) return `${sayiMetni(v / 1e6, 0)} mn ₺`
  return `${sayiMetni(v, 0)} ₺`
}

/** Haber zamanı: "az önce", "35 dk önce", "2 saat önce", "dün", "3 gün önce"; çözülemezse null. */
export function goreceZaman(iso: string, an: Date): string | null {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return null
  const dk = Math.max(0, Math.floor((an.getTime() - t) / 60_000))
  if (dk < 1) return 'az önce'
  if (dk < 60) return `${dk} dk önce`
  if (dk < 24 * 60) return `${Math.floor(dk / 60)} saat önce`
  const gun = Math.floor(dk / (24 * 60))
  return gun === 1 ? 'dün' : `${gun} gün önce`
}

/** Gündem: son 7 günün başlıkları, yeniden eskiye, ilk `adet`. Tarihi çözülemeyen atılır. */
export function gundemSec<T extends { tarih: string }>(haberler: readonly T[], an: Date, adet = 2): T[] {
  const alt = an.getTime() - 7 * 86_400_000
  return haberler
    .map((h) => ({ h, t: Date.parse(h.tarih) }))
    .filter((x) => Number.isFinite(x.t) && x.t >= alt)
    .sort((a, b) => b.t - a.t)
    .slice(0, adet)
    .map((x) => x.h)
}
