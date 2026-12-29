/**
 * Yıllık TÜFE olgusu (K2 borsa müdürü DÜZELT 1, D10). Nominal kâr/hasılat yıllık değişiminin yanına bağlam
 * olarak yazılır: değer + dönem (biliniyorsa ay) ya da okunma tarihi + kaynak. Reel yüzde HESAPLANMAZ:
 * İş Yatırım tabloları TMS-29 ile farklı tarihlerin TL'sine endekslenmiş olabilir; nominalden TÜFE düşmek
 * çift çevirme riski taşır.
 *
 * `tufeOlgusu` sunucuda (`fetchTurkeyInflation` çıktısından) çalışır; `lib/turkey-macro.ts`'in sabit yedek
 * değeri ("…hardcoded-fallback") ölçüm değil, TÜFE diye gösterilmez (İ3). TradingEconomics kazıması ayı
 * vermez → dönem bilinmez, metin "son açıklanan … itibarıyla" der. Saf; istemci güvenli.
 */

import type { TurkeyIndicator } from '@/lib/turkey-macro'
import { gunAy } from '@/lib/portfoy-ozet'
import { sayiMetni } from '@/lib/k1-bicim'

export const TUFE_ALINAMADI = 'TÜFE şu an alınamadı'

export interface TufeOlgusu {
  /** Yüzde (31.07 = %31,07). */
  yoy: number
  source: string
  /** Değerin okunduğu gün (İstanbul), YYYY-MM-DD. */
  asOf: string
  /** Değerin ait olduğu ay (YYYY-MM); kaynak vermiyorsa null. */
  period: string | null
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const GUN = /^\d{4}-\d{2}-\d{2}$/
const AY = /^\d{4}-\d{2}$/

function istanbulGunu(iso: string): string | null {
  const t = new Date(iso)
  return Number.isNaN(t.getTime()) ? null : t.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
}

/** Sunucu: `fetchTurkeyInflation` çıktısı → yanıt alanı; sabit yedek ya da geçersiz değer → null. */
export function tufeOlgusu(g: TurkeyIndicator | null | undefined): TufeOlgusu | null {
  if (!g || !sonlu(g.value) || /fallback/i.test(g.source)) return null
  const asOf = istanbulGunu(g.updatedAt)
  if (!asOf) return null
  const son = g.history?.[g.history.length - 1]?.date
  const period = typeof son === 'string' && /^\d{4}-\d{2}/.test(son) ? son.slice(0, 7) : null
  return { yoy: g.value, source: g.source.replace(/\s*\(scrape\)\s*$/i, ''), asOf, period }
}

/** İstemci: yanıttaki `inflation` alanını doğrular; biçim dışıysa null. */
export function tufeOku(x: unknown): TufeOlgusu | null {
  if (!x || typeof x !== 'object') return null
  const t = x as Record<string, unknown>
  if (!sonlu(t.yoy) || typeof t.source !== 'string' || typeof t.asOf !== 'string' || !GUN.test(t.asOf)) return null
  if (t.period !== null && !(typeof t.period === 'string' && AY.test(t.period))) return null
  return { yoy: t.yoy, source: t.source, asOf: t.asOf, period: t.period }
}

/** "son açıklanan yıllık TÜFE %31,1 — TradingEconomics, okunma: 29 Ara 2026" (kaynak ayı vermiyor; tarih okunma günüdür; ek yok → ünlü uyumu sorunu yok) / "yıllık TÜFE %31,1 — Kas 2026, TCMB EVDS". */
export function tufeEki(t: TufeOlgusu | null): string {
  if (!t) return TUFE_ALINAMADI
  const deger = `yıllık TÜFE %${sayiMetni(t.yoy, 1)}`
  if (t.period) {
    const ay = gunAy(`${t.period}-01`).replace(/^1 /, '')
    return `${deger} — ${ay} ${t.period.slice(0, 4)}, ${t.source}`
  }
  return `son açıklanan ${deger} — ${t.source}, okunma: ${gunAy(t.asOf)} ${t.asOf.slice(0, 4)}`
}
