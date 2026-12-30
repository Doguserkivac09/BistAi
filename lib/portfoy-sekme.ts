/**
 * Portföy hub'ının Takip Listem, Alarmlar ve Sinyal Takip sekmeleri — saf hesaplar
 * (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "Faz C"; dürüstlük envanteri 46-47). İstemci güvenli.
 *
 * İ1: akıllı para motorunun `status`/`action` alanları (NEGATIVE…STRONG, "Avoid…Strong Watch") sicilsiz hükümdür;
 * burada hiçbir tür ya da sıra bunlardan türetilmez. Tür yalnız kuralın ölçtüğü olgudan gelir:
 *  - akilli: `smart_money_entered` (tahmini para akışı satıştan alıma döndü + hacim arttı; OHLCV'den, takas değil)
 *  - teknik: `technical_score ≥ 6` (yalnız yükseliş yönlü koşulları sayar; sicili yok). Eşik RSI ≤ 40, MACD yükseliş
 *    ve MA50 yukarı kesişimi birlikte gerektirir; hacim artışı yalnız RSI 30–40'ta gerekir. Puan ve tavanı kalite notu
 *    gibi okunduğu için yazılmaz (İ1/İ7, DÜZELT D1); hacmin sağlanıp sağlanmadığı yanıtta yok, "kimi zaman" denir.
 *  - hacim: `accumulation` / `distribution` (OBV + fiyat konumu kalıbı)
 * İ6: `summary` şablon ya da (ilk 20 POSITIVE/STRONG için) Haiku metni olabilir ve hangisi olduğu yanıtta yazmaz;
 * ayrıca tonu `status`'a göre süzülür. Bu yüzden gösterilmez; yerine kuralın tanımı yazılır.
 * Kaynak: lib/smart-signal/{engine,phase,technical-score,summary,ai-summary}.ts.
 */

import type { SmartSignalResult } from '@/lib/smart-signal/types'
import { kanonikSembol } from '@/lib/toplu-kapanis'
import { sayiMetni } from '@/lib/bicim-cekirdek'
import { yonIsareti } from '@/lib/hisse/bicim'
import { gunAy, islemGunuMu, oncekiIslemGunu, trGun } from '@/lib/portfoy-ozet'

export type SinyalTuru = 'akilli' | 'teknik' | 'hacim'

/** "Akıllı para" göstergesi gerçek kurum/takas verisi değildir (envanter 46). */
export const AKILLI_PARA_ETIKETI = 'Akıllı para (tahmini, OHLCV)'

export const SINYAL_TURU_ETIKETI: Record<SinyalTuru, string> = {
  akilli: AKILLI_PARA_ETIKETI,
  teknik: 'Teknik kalıp',
  hacim: 'Hacim kalıbı',
}

export const SINYAL_TURLERI: readonly SinyalTuru[] = ['akilli', 'teknik', 'hacim']

/** Teknik kalıp eşiği (eski "Teknik" akışıyla aynı; kullanıcıya yazılmaz). */
export const TEKNIK_ESIK = 6

/** Kuralın ölçtüğü olgudan tür; `status`/`action` kullanılmaz. */
export function sinyalTuru(r: SmartSignalResult): SinyalTuru | null {
  if (r.flags.includes('smart_money_entered')) return 'akilli'
  if (r.technical_score >= TEKNIK_ESIK) return 'teknik'
  if (r.flags.includes('accumulation') || r.flags.includes('distribution')) return 'hacim'
  return null
}

/**
 * Tarama sonucu; `pos52` motorda hesaplanır ama `/api/smart-signal` yanıtında yoktur (motor/API değişmedi).
 * Yanıtta yoksa dağıtım kalıbının konum ifadesi yazılmaz (D3).
 */
export type SinyalSonucu = SmartSignalResult & { pos52?: number | null }

/** "29 Ara taramasında" / "Son taramada" (gün bilinmiyorsa). */
function taramaOneki(gun: string | null): string {
  return gun ? `${gun} taramasında` : 'Son taramada'
}

/**
 * Satırın alt metni: kuralın tanımı (ölçülen olgu), yön/hüküm yok (İ7). Metinler motorun koşullarıyla aynı
 * (lib/smart-signal/phase.ts, technical-score.ts). `gun`: taramanın günü ("29 Ara"), bilinmiyorsa null.
 */
export function sinyalAciklamasi(r: SinyalSonucu | null, tur: SinyalTuru | null, gun: string | null): string {
  if (!r) return 'Bu hisse için taramada veri bulunamadı.'
  if (tur === 'akilli') return `${AKILLI_PARA_ETIKETI}: para akışı satıştan alıma döndü, hacim arttı.`
  if (tur === 'teknik') {
    // technical-score.ts: ≥ 6 için MACD (+2), MA50 kesişimi (+2) ve RSI ≤ 40 her zaman gerekli; hacim (+1) yalnız RSI 30–40'ta.
    return 'Teknik kalıp: RSI düşük bölgede (40 ve altı), MACD yükseliş yönünde ve MA50 yukarı kesişim birlikte sağlandı; kimi zaman hacim artışı da.'
  }
  if (tur === 'hacim') {
    if (r.flags.includes('accumulation')) return "Hacim kalıbı: RSI 55'in altında, OBV yükselirken fiyat 60 günde ±%15 içinde (birikim kalıbı, OHLCV)."
    const konum = typeof r.pos52 === 'number' && Number.isFinite(r.pos52) && r.pos52 > 0.7
      ? ', fiyat incelenen mum aralığının üst bölümünde (%70 üstü)'
      : ''
    return `Hacim kalıbı: OBV düşerken RSI 55 ve üstünde${konum} (dağıtım kalıbı, OHLCV).`
  }
  return `${taramaOneki(gun)} kural eşiğini geçen gözlem yok.`
}

/** Tarama cron'u 18:10 TSİ (vercel.json `10 15 * * 1-5`); 19:00'dan önce o günün taraması beklenmez. */
const TARAMA_BEKLENEN_DK = 19 * 60

/**
 * Taramanın günü: `scoredAt`'in Türkiye günü (yanıtta son mum günü yok). Beklenen son taramadan (işlem gününde
 * 19:00'dan sonra bugün, öncesinde önceki işlem günü) eskiyse `eski`. Geçersiz ya da yoksa null.
 */
export function sinyalTaramaGunu(scoredAt: string | null | undefined, an: Date): { gun: string; eski: boolean } | null {
  const t = typeof scoredAt === 'string' ? Date.parse(scoredAt) : NaN
  if (!Number.isFinite(t)) return null
  const gunIso = trGun(new Date(t))
  const bugun = trGun(an)
  const tr = new Date(an.getTime() + 3 * 3600_000)
  const dk = tr.getUTCHours() * 60 + tr.getUTCMinutes()
  const beklenen = islemGunuMu(bugun) && dk >= TARAMA_BEKLENEN_DK ? bugun : oncekiIslemGunu(bugun)
  return { gun: gunAy(gunIso), eski: gunIso < beklenen }
}

export interface SinyalSatiri {
  sym: string
  portfoyde: boolean
  r: SinyalSonucu | null
  tur: SinyalTuru | null
}

/**
 * Portföy + takip listesi (kanonik, tekrarsız). Türü olan önce, sonra alfabetik: sicilsiz puana (`total_score`)
 * göre sıralama "daha iyi" ima eder, yapılmaz.
 */
export function sinyalSatirlari(portfoy: readonly string[], takip: readonly string[], sonuclar: readonly SinyalSonucu[]): SinyalSatiri[] {
  const harita = new Map(sonuclar.map((r) => [kanonikSembol(r.symbol), r]))
  const elde = new Set(portfoy.map(kanonikSembol).filter(Boolean))
  const hepsi = [...new Set([...elde, ...takip.map(kanonikSembol).filter(Boolean)])]
  return hepsi
    .map((sym) => {
      const r = harita.get(sym) ?? null
      return { sym, portfoyde: elde.has(sym), r, tur: r ? sinyalTuru(r) : null }
    })
    .sort((a, b) => (!!a.tur !== !!b.tur ? (a.tur ? -1 : 1) : a.sym.localeCompare(b.sym, 'tr')))
}

export function turSayilari(satirlar: readonly SinyalSatiri[]): Record<SinyalTuru, number> {
  const c: Record<SinyalTuru, number> = { akilli: 0, teknik: 0, hacim: 0 }
  for (const s of satirlar) if (s.tur) c[s.tur] += 1
  return c
}

/** Kural tabanlı sayım cümlesi (AI değil; "✦" taşımaz). `gun`: taramanın günü, bilinmiyorsa null. */
export function sinyalOzetMetni(satirlar: readonly SinyalSatiri[], gun: string | null): string {
  if (satirlar.length === 0) return 'Henüz izlediğin hisse yok.'
  const once = taramaOneki(gun)
  const turlu = satirlar.filter((s) => s.tur).length
  if (turlu === 0) return `${once} izlediğin ${satirlar.length} hissenin hiçbirinde kural eşiğini geçen gözlem yok.`
  const c = turSayilari(satirlar)
  const parca = SINYAL_TURLERI.filter((t) => c[t] > 0).map((t) => `${SINYAL_TURU_ETIKETI[t]}: ${c[t]}`)
  return `${once} izlediğin ${satirlar.length} hissenin ${turlu} tanesinde kural eşiğini geçen gözlem var. ${parca.join(' · ')}.`
}

/**
 * Takip özeti sayımı. Yön satırda görünen (2 haneye yuvarlanmış) değerden (`yonIsareti`, D39): "%0,00" yazan satır
 * değişmeyen sayılır. Bayat (son fiyatı beklenen son işlem gününden eski) ya da değişimi bilinmeyen satır yön
 * sayımına girmez; ayrı "bayat / veri yok" sayılır (D8/D37).
 */
export function takipOzeti(satirlar: readonly { chg: number | null; bayat?: string | null }[]): {
  yukselen: number; dusen: number; degismeyen: number; bayatVeyaYok: number
} {
  const o = { yukselen: 0, dusen: 0, degismeyen: 0, bayatVeyaYok: 0 }
  for (const { chg, bayat } of satirlar) {
    if (bayat || chg == null || !Number.isFinite(chg)) o.bayatVeyaYok += 1
    else {
      const y = yonIsareti(chg, 2)
      if (y > 0) o.yukselen += 1
      else if (y < 0) o.dusen += 1
      else o.degismeyen += 1
    }
  }
  return o
}

/** Cron `>=` / `<=` ile karşılaştırır: eşit fiyat da tetikler (V4). */
export function alarmKosulu(a: { direction: 'above' | 'below'; target_price: number }): string {
  return `${sayiMetni(a.target_price, 2)} ₺ ${a.direction === 'above' ? 've üzerinde' : 've altında'}`
}

/**
 * Alarm kontrolünün gerçek koşulu (app/api/cron/price-alerts, vercel.json `0 10 * * 1-5` = 13:00 TSİ; bistGuard
 * tatilde atlar; Yahoo `regularMarketPrice`, gecikmeli).
 */
export const ALARM_KONTROL_NOTU =
  "Fiyat hafta içi her işlem günü 13:00'te bir kez, gecikmeli Yahoo fiyatıyla kontrol edilir; gün içi dokunup dönen fiyat yakalanmaz."

/** ISO an → "22 Ara 14:20" (Türkiye saati, sabit UTC+3; tarayıcı saat dilimi sonucu değiştirmez). */
export function tsiZaman(iso: string | null | undefined): string | null {
  const t = typeof iso === 'string' ? Date.parse(iso) : NaN
  if (!Number.isFinite(t)) return null
  const s = new Date(t + 3 * 3600_000).toISOString()
  return `${gunAy(s.slice(0, 10))} ${s.slice(11, 16)}`
}
