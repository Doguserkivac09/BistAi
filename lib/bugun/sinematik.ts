/**
 * Bugün masaüstü ("sinematik", ≥ 1024 px) — saf görünüm hesapları (docs/specs/2027-01-02-bugun-sinematik-akis.md
 * Faz A1 + "Müdür kararları"). Node API'si yok; istemci içe aktarır. Test: lib/__tests__/bugun-sinematik-a1.test.ts
 *
 * - İstek planı: yerleşim bilinmeden (`genis === null`) yerleşime özel istek yok; masaüstü 15 dk serisini ve
 *   Radarım'ın 5 satırını ister, mobil 3 satırda kalır (S-4).
 * - Kahraman: BIST 100 değeri, değişimi ve tarihi son günlük mumdan (D8, `endeksOzeti`); tazelik satırı verinin
 *   ALINDIĞI andan (D33/D35). Bayatsa (`veriBayat` ya da son mum son işlem gününden eski) ekran dev rakamı
 *   soluklaştırır ve "bayat" der (İ2).
 * - Arka plan serisi: son TR gününün 15 dk kapanışları (`gunIciDilim`); 2 noktadan azsa ya da günü büyük rakamın günü
 *   değilse seri yok (düz çizgi / başka günün çizgisi uydurulmaz).
 * Yeni skor ya da hüküm yok; yalnız ölçülen değerlerin biçimi.
 */

import type { OHLCVCandle } from '@/types'
import type { Breadth } from '@/lib/bugun-ozet'
import { endeksOzeti, gunIciDilim } from '@/lib/piyasa/endeks'
import { fiyatDurumu, gunAy, islemGunuMu, oncekiIslemGunu, sonIslemGunu } from '@/lib/portfoy-ozet'
import { sayiMetni } from '@/lib/k1-bicim'
import { AY_ADI } from '@/lib/bugun/gorunum'

// İstek planı ayrı küçük modülde (mobil paketi yalnız onu içe aktarır): `lib/bugun/sinematik-plan.ts`.
export { RADAR_ADET, bugunIstekPlani, type IstekPlani } from './sinematik-plan'

// ── Kahraman ────────────────────────────────────────────────────────────────

const SAAT = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false })
const gecerliGun = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export type KahramanDurumu = 'yukleniyor' | 'hata' | 'yok' | 'tamam'

export interface KahramanGorunumu {
  durum: KahramanDurumu
  deger: number | null
  /** Önceki işlem günü kapanışına göre %; ardışık değilse null. */
  chg: number | null
  /** Aynı tabandan puan farkı. */
  puan: number | null
  /** Son günlük mumun düşük–yüksek aralığı; mum aralık taşımıyorsa null. */
  aralik: { dusuk: number; yuksek: number } | null
  /** Son mumun günü. */
  tarih: string | null
  /** Rakamın hemen altındaki tazelik satırı (İ2). */
  tazelik: string | null
  bayat: boolean
  /** Bayatlığın nedeni ("son kayıt 25 Ara" / "tarama verisi bayat"). */
  bayatNedeni: string | null
}

const BOS = (durum: KahramanDurumu): KahramanGorunumu => ({
  durum, deger: null, chg: null, puan: null, aralik: null, tarih: null, tazelik: null, bayat: false, bayatNedeni: null,
})

/**
 * İşlem günü olmayan günlük mum (Yahoo tatil tekrarı) atılır; gün içi (sayı zamanlı) mumlar da. Kahraman ve zaman
 * çizelgesi aynı süzgeci kullanır (aynı ekranda iki farklı "son gün" olmasın).
 */
export function islemMumlari(mumlar: readonly OHLCVCandle[]): OHLCVCandle[] {
  return mumlar.filter((m) => gecerliGun(m.date) && islemGunuMu(m.date))
}

/**
 * `mumlar`: XU100 günlük mumları (`days=365`); `alindi`: verinin alındığı an; `an`: ekran saati (son işlem günü
 * kıyası); `veriBayat`: `/api/bugun` bayrağı. İşlem günü olmayan mum (Yahoo tatil tekrarı) önce atılır.
 */
export function kahramanGorunumu(g: {
  durum: 'yukleniyor' | 'hata' | 'hazir'
  mumlar: readonly OHLCVCandle[]
  alindi: Date | null
  an: Date | null
  veriBayat: boolean
}): KahramanGorunumu {
  if (g.durum !== 'hazir') return BOS(g.durum)
  const islem = islemMumlari(g.mumlar)
  const o = endeksOzeti(islem)
  if (o.deger == null || !o.asOfDate) return BOS('yok')
  const son = islem.filter((m) => m.date === o.asOfDate).at(-1)
  const aralik = son && sonlu(son.low) && sonlu(son.high) && son.high > son.low ? { dusuk: son.low, yuksek: son.high } : null
  // Puan farkı `chg` ile aynı taban: önceki işlem gününün kapanışı (ardışık değilse `chg` null → puan da yok).
  const onceki = o.chg != null ? islem.filter((m) => m.date === oncekiIslemGunu(o.asOfDate!)).at(-1)?.close : undefined
  const puan = sonlu(onceki) ? o.deger - onceki : null
  const alindi = g.alindi ?? g.an
  const d = alindi ? fiyatDurumu(alindi.toISOString(), o.asOfDate) : 'kapanis'
  const tazelik = d === 'seans'
    ? `seans içi · ${SAAT.format(alindi!)} alındı · Yahoo · ~15 dk gecikmeli`
    : d === 'seans_sonu'
      ? `${gunAy(o.asOfDate)} · kapanış henüz kesinleşmedi · Yahoo`
      : `${gunAy(o.asOfDate)} kapanışı · Yahoo · gecikmeli olabilir`
  const eski = g.an ? o.asOfDate < sonIslemGunu(g.an) : false
  const bayat = eski || g.veriBayat
  const bayatNedeni = eski ? `son kayıt ${gunAy(o.asOfDate)}` : g.veriBayat ? 'tarama verisi bayat' : null
  return { durum: 'tamam', deger: o.deger, chg: o.chg, puan, aralik, tarih: o.asOfDate, tazelik, bayat, bayatNedeni }
}

/** "11.842,30" → { tam: "11.842", kesir: ",30" } (dev rakamın iki tonu). */
export function rakamParcalari(deger: number): { tam: string; kesir: string } {
  const m = sayiMetni(deger, 2)
  const i = m.lastIndexOf(',')
  return i < 0 ? { tam: m, kesir: '' } : { tam: m.slice(0, i), kesir: m.slice(i) }
}

/** İşaretli puan: "+93,96 puan". */
export function puanMetni(puan: number | null): string | null {
  if (puan == null || !Number.isFinite(puan)) return null
  const r = Number(puan.toFixed(2))
  return `${r > 0 ? '+' : r < 0 ? '-' : ''}${sayiMetni(Math.abs(r), 2)} puan`
}

// ── Arka plan serisi ────────────────────────────────────────────────────────

export interface KahramanSerisi {
  degerler: number[]
  gun: string
  /** "BIST 100 · 22 Ara gün içi, 15 dk". */
  etiket: string
  /** Serinin (15 dk kapanışlarının) en düşük ve en yüksek değeri — grafiğin ölçek ipucu. */
  dusuk: number
  yuksek: number
}

/**
 * 15 dk mumlardan son TR gününün serisi. 2 noktadan azsa ya da serinin günü büyük rakamın günü (`endeksTarih`, son
 * günlük mum) değilse null: başka günün çizgisi bugünün rakamının arkasında çizilmez (endeks günü bilinmiyorsa da).
 */
export function kahramanSerisi(mumlar: readonly OHLCVCandle[], endeksTarih: string | null): KahramanSerisi | null {
  const d = gunIciDilim(mumlar)
  if (!d.gun || d.degerler.length < 2 || d.gun !== endeksTarih) return null
  return {
    degerler: d.degerler, gun: d.gun, etiket: `BIST 100 · ${gunAy(d.gun)} gün içi, 15 dk`,
    dusuk: Math.min(...d.degerler), yuksek: Math.max(...d.degerler),
  }
}

// ── Artıda / ekside ─────────────────────────────────────────────────────────

/** "359 artıda · 217 ekside · 27 yatay / 603"; breadth yoksa null. */
export function breadthMetni(b: Breadth | null | undefined): string | null {
  if (!b || b.total <= 0) return null
  return `${b.up} artıda · ${b.down} ekside · ${b.flat} yatay / ${b.total}`
}

/** Sayılan evren ve dışarıda kalanlar (İ3: kapsam söylenir). */
export function breadthNotu(b: Breadth | null | undefined): string | null {
  if (!b || b.total <= 0) return null
  const gun = gunAy(b.gun)
  const dis = b.disarida > 0 ? ` · ${b.disarida} hisse sayılmadı (son mumu ${gun} değil ya da değişimi ölçülemedi)` : ''
  return `son mumu ${gun} olan hisseler${dis}`
}

// ── Sütun notları ───────────────────────────────────────────────────────────

/** Gözlemler sütunu notu: gün sonu taramasında "gün sonu taraması · 22 Ara"; diğer durumlarda `taramaNotu` (seans içi, bayat…). */
export function gozlemSutunNotu(taramaNotu: string | null, tarama: 'seans' | 'seans_sonu' | 'kapali', veriGunu: string | null, bayat: boolean): string | null {
  if (!bayat && tarama === 'kapali' && veriGunu) return `gün sonu taraması · ${gunAy(veriGunu)}`
  return taramaNotu
}

/** Bilançolar sütunu başlık notu ve satır etiketi (İ3: her satırda "tahmini"). */
export const BILANCO_SUTUN = {
  kaynak: "Kaynak: Yahoo tahmini; kesin tarih KAP'ta",
  satir: 'tahmini',
} as const

// ── Üst satırlar ────────────────────────────────────────────────────────────

const GUN_UZUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

/** "Perşembe, 31 Aralık 2026" (İstanbul, sabit UTC+3 — `lib/bugun/gorunum.ts` ile aynı varsayım). */
export function uzunTarih(an: Date): string {
  const t = new Date(an.getTime() + 3 * 3600_000)
  return `${GUN_UZUN[t.getUTCDay()]}, ${t.getUTCDate()} ${AY_ADI[t.getUTCMonth()]} ${t.getUTCFullYear()}`
}

/** "BIST kapalı · veri günü 31 Ara · gecikmeli olabilir" (seans durumu + taramadaki verinin günü, İ2). */
export function kahramanDurumSatiri(seansEtiketi: string, veriGunu: string | null): string {
  return [seansEtiketi, veriGunu ? `veri günü ${gunAy(veriGunu)}` : null, 'gecikmeli olabilir'].filter(Boolean).join(' · ')
}
