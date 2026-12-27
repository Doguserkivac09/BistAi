/**
 * Göreli hacim (5 gün) — `scan_cache.rel_vol5` (cron `app/api/cron/scan-cache`). Saf, testli
 * (lib/__tests__/bugun-k1-duzelt.test.ts).
 *
 * Son mumun hacmi ÷ ondan önceki 5 GEÇERLİ işlem gününün ortalama hacmi. Geçerli gün:
 *  - hacmi > 0 (Yahoo tatil gününe hacimsiz tekrar mum yazar; D36);
 *  - yarım gün (arife, `trYarimGunMu`) değil — yarım günün hacmi tam günle kıyaslanmaz (D7, D38).
 * Son mum hacimsiz ya da yarım günse kat anlamsızdır → null. Yeterli geçerli gün yoksa null.
 */

import type { OHLCVCandle } from '@/types'
import { trYarimGunMu } from '@/lib/time-align'

const PENCERE = 5
/** Geçerli 5 günü ararken geriye en çok bakılacak mum (tatil + yarım gün payı). */
const GERIYE_EN_COK = 15

function gunMetni(d: OHLCVCandle['date']): string | null {
  if (typeof d === 'string') return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null
  if (typeof d === 'number' && Number.isFinite(d)) return new Date(d * 1000 + 3 * 3600_000).toISOString().slice(0, 10)
  return null
}

function gecerli(m: OHLCVCandle): boolean {
  const g = gunMetni(m.date)
  return typeof m.volume === 'number' && m.volume > 0 && g != null && !trYarimGunMu(g)
}

export function goreliHacim5(mumlar: readonly OHLCVCandle[]): number | null {
  const son = mumlar[mumlar.length - 1]
  if (!son || !gecerli(son)) return null
  const onceki = mumlar.slice(Math.max(0, mumlar.length - 1 - GERIYE_EN_COK), -1).filter(gecerli).slice(-PENCERE)
  if (onceki.length < PENCERE) return null
  const ort = onceki.reduce((t, m) => t + m.volume, 0) / onceki.length
  return ort > 0 ? parseFloat((son.volume / ort).toFixed(2)) : null
}
