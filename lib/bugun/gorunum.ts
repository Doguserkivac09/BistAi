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
  portfoyOzeti, oncekiIslemGunu, gunAy, gunlukDegisimEtiketi, seansIci,
} from '@/lib/portfoy-ozet'
import { kanonikSembol, type KapanisNoktasi } from '@/lib/toplu-kapanis'
import { sayiMetni } from '@/lib/k1-bicim'

type Seriler = Record<string, readonly KapanisNoktasi[]>

const TR_MS = 3 * 3600_000
const trGun = (an: Date) => new Date(an.getTime() + TR_MS).toISOString().slice(0, 10)
const AY_ADI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

// ── Başlık ────────────────────────────────────────────────────────────────

/** "Bugün · 22 Aralık · BIST kapalı"; tarama eski günden ise "· veriler 25 Ara" eklenir. */
export function bugunUstSatiri(simdi: Date, durumEtiketi: string | null, eskiGun: string | null): string {
  const t = new Date(simdi.getTime() + TR_MS)
  const parcalar = ['Bugün', `${t.getUTCDate()} ${AY_ADI[t.getUTCMonth()]}`]
  if (durumEtiketi) parcalar.push(durumEtiketi)
  if (eskiGun) parcalar.push(`veriler ${gunAy(eskiGun)}`)
  return parcalar.join(' · ')
}

/** Taramanın günü bugün (TSİ) değilse o gün; aksi halde null. */
export function eskiVeriGunu(taramaGunu: string | null, simdi: Date): string | null {
  return taramaGunu && taramaGunu !== trGun(simdi) ? taramaGunu : null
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
}

export function bugunPortfoyKarti(pozisyonlar: readonly BugunPozisyon[], seriler: Seriler, alindi: string): BugunPortfoyKarti | null {
  if (pozisyonlar.length === 0) return null
  const gruplar = new Map<string, { lot: number; maliyet: number }>()
  for (const p of pozisyonlar) {
    const k = kanonikSembol(p.sembol)
    const g = gruplar.get(k) ?? { lot: 0, maliyet: 0 }
    g.lot += p.miktar
    g.maliyet += p.miktar * (p.alis_fiyati ?? 0)
    gruplar.set(k, g)
  }
  const ozet = portfoyOzeti([...gruplar.entries()].map(([sembol, g]) => ({ sembol, lot: g.lot, maliyet: g.maliyet })), seriler)

  // Sembol bazında günlük değişim: `portfoyOzeti.gunluk` ile aynı kapsam kuralı.
  const gunlukler: { sym: string; pct: number }[] = []
  if (ozet.gunluk) {
    const ref = ozet.gunluk.tarih
    const onceki = oncekiIslemGunu(ref)
    for (const sym of gruplar.keys()) {
      const s = seriler[sym]
      if (!s || s.length < 2) continue
      const son = s[s.length - 1]!, prev = s[s.length - 2]!
      if (son.tarih !== ref || prev.tarih !== onceki || !(prev.kapanis > 0)) continue
      gunlukler.push({ sym, pct: ((son.kapanis - prev.kapanis) / prev.kapanis) * 100 })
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
}

export const TAKIP_SPARK_GUN = 20

export function takipSatirlari(semboller: readonly string[], seriler: Seriler, an: Date, adet = 3): TakipSatiri[] {
  return semboller.slice(0, adet).map((ham) => {
    const sym = kanonikSembol(ham)
    const s = seriler[sym]
    if (!s || s.length === 0) return { sym, fiyat: null, chg: null, spark: [], aciklama: 'fiyat alınamadı' }
    const son = s[s.length - 1]!
    const prev = s.length >= 2 ? s[s.length - 2]! : null
    const chg = prev && prev.tarih === oncekiIslemGunu(son.tarih) && prev.kapanis > 0
      ? ((son.kapanis - prev.kapanis) / prev.kapanis) * 100
      : null
    const aciklama = son.tarih === trGun(an) && seansIci(an) ? 'seans içi, gecikmeli' : `kapanış ${gunAy(son.tarih)}`
    return { sym, fiyat: son.kapanis, chg, spark: s.slice(-TAKIP_SPARK_GUN).map((p) => p.kapanis), aciklama }
  })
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
