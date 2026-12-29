/**
 * K2 Hisse Detay "Teknik" sekmesi (docs/specs/2026-12-29-k2-hisse-detay.md, kullanıcı kararı 2).
 *  - Ham göstergeler: EMA20, RSI14 (Wilder), MACD(12,26,9) değerleri — hüküm/etiket alanı YOK (İ1).
 *  - Geçmiş seviyeler: "Son 3 ayda fiyatın sık döndüğü seviyeler" (`lib/support-resistance` hesabı;
 *    destek/direnç adı ve kırılım/gelecek iması yok). Saf; istemci güvenli.
 */

import type { OHLCVCandle } from '@/types'
import { calculateEMA, calculateMACD, calculateRSIWilder } from '@/lib/indicators'
import { calculateSRLevels } from '@/lib/support-resistance'
import { gunlukMumlar } from '@/lib/hisse/gunluk'

export interface HamGostergeler {
  tarih: string
  kapanis: number
  ema20: number | null
  /** (kapanış − EMA20) / EMA20 × 100. */
  ema20FarkPct: number | null
  rsi14: number | null
  macd: number | null
  macdSinyal: number | null
  macdHist: number | null
}

const sonluYaDaNull = (v: number | undefined): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export function hamGostergeler(mumlar: readonly OHLCVCandle[]): HamGostergeler | null {
  const g = gunlukMumlar(mumlar)
  const son = g[g.length - 1]
  if (!son) return null
  const k = g.map((c) => c.close)
  const ema20 = k.length >= 20 ? sonluYaDaNull(calculateEMA(k, 20).at(-1)) : null
  const rsi14 = sonluYaDaNull(calculateRSIWilder(k, 14).at(-1))
  const macdVar = k.length >= 35
  const m = macdVar ? calculateMACD(k) : null
  return {
    tarih: son.date,
    kapanis: son.close,
    ema20,
    ema20FarkPct: ema20 ? ((son.close - ema20) / ema20) * 100 : null,
    rsi14,
    macd: m ? sonluYaDaNull(m.macd.at(-1)) : null,
    macdSinyal: m ? sonluYaDaNull(m.signal.at(-1)) : null,
    macdHist: m ? sonluYaDaNull(m.histogram.at(-1)) : null,
  }
}

export interface GecmisSeviye {
  fiyat: number
  /** Kümedeki dönüş noktası sayısı (`calculateSRLevels` strength). */
  donus: number
  /** Dönüş sayısı metni (5'te keser → "5+ dönüş"). */
  donusMetni: string
  /** Son dönüş günü (YYYY-MM-DD). */
  sonTarih: string
  /** (seviye − kapanış) / kapanış × 100. */
  farkPct: number
}

const GUN_MS = 86_400_000

/** Son `takvimGunu` içindeki günlük mumlardan fiyatın sık döndüğü seviyeler (fiyata göre azalan). */
export function gecmisSeviyeler(mumlar: readonly OHLCVCandle[], takvimGunu = 91): { seviyeler: GecmisSeviye[]; kapanis: number | null } {
  const g = gunlukMumlar(mumlar)
  const son = g[g.length - 1]
  if (!son) return { seviyeler: [], kapanis: null }
  const kesim = new Date(Date.parse(`${son.date}T00:00:00Z`) - takvimGunu * GUN_MS).toISOString().slice(0, 10)
  const dilim = g.filter((c) => c.date >= kesim)
  if (dilim.length < 20) return { seviyeler: [], kapanis: son.close }
  const sr = calculateSRLevels(dilim, dilim.length, 4)
  const seviyeler = [...sr.resistances, ...sr.supports]
    .map((l) => ({
      fiyat: l.price,
      donus: l.strength,
      donusMetni: `${Math.min(5, l.strength)}${l.strength >= 5 ? '+' : ''} dönüş`,
      sonTarih: l.lastTouchDate,
      farkPct: ((l.price - son.close) / son.close) * 100,
    }))
    .sort((a, b) => b.fiyat - a.fiyat)
  return { seviyeler, kapanis: son.close }
}
