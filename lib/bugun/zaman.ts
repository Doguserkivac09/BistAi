/**
 * Bugün verisinin zamanı (D37, D38) — saf, istemci güvenli; `lib/bugun-ozet.ts` yeniden dışa açar.
 * Test: lib/__tests__/bugun-k1-duzelt.test.ts
 */

import { kapanisDurumu, islemGunuMu, oncekiIslemGunu, trGun } from '@/lib/portfoy-ozet'
import type { KapanisDurumu } from '@/lib/ozet-cumlesi/piyasa'

const ACILIS_DK = 10 * 60

/**
 * Taramadaki verinin günü: son mumun tarihi (`YYYY-MM-DD`) varsa o; yoksa tarama anından — işlem
 * gününde açılıştan (10:00 TSİ) sonraysa o gün, değilse önceki işlem günü. "Tarama günü" verinin
 * günü değildir: Pazartesi 07:30 taraması Cuma'nın verisidir.
 */
export function veriGunuBul(sonMumTarihi: string | null, asOf: string | null): string | null {
  if (typeof sonMumTarihi === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sonMumTarihi)) return sonMumTarihi
  const t = asOf ? Date.parse(asOf) : NaN
  if (!Number.isFinite(t)) return null
  const an = new Date(t)
  const gun = trGun(an)
  const tr = new Date(t + 3 * 3600_000)
  const dk = tr.getUTCHours() * 60 + tr.getUTCMinutes()
  return islemGunuMu(gun) && dk >= ACILIS_DK ? gun : oncekiIslemGunu(gun)
}

/** Taramanın alındığı andaki kapanış durumu; tarama verinin gününde değilse (açılış öncesi) `kapali`. */
export function taramaDurumu(asOf: string | null, veriGunu: string | null): KapanisDurumu {
  const t = asOf ? Date.parse(asOf) : NaN
  if (!Number.isFinite(t) || !veriGunu) return 'kapali'
  const an = new Date(t)
  return trGun(an) === veriGunu ? kapanisDurumu(an) : 'kapali'
}

