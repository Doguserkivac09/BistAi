/**
 * Bugün verisinin zamanı (D37, D38) — saf, istemci güvenli; `lib/bugun-ozet.ts` yeniden dışa açar.
 * Test: lib/__tests__/bugun-k1-duzelt.test.ts, lib/__tests__/bugun-zaman-a0.test.ts
 */

import { VERI_GUNU_ESIGI_DK, kapanisDurumu, islemGunuMu, oncekiIslemGunu, trGun } from '@/lib/portfoy-ozet'
import type { KapanisDurumu } from '@/lib/ozet-cumlesi/piyasa'

/** Aynı tarama turu: `?part=1|2` aynı anda koşar (dakikalar); turlar arası ≥ 4,5 saat (vercel.json). */
const AYNI_KOSU_MS = 30 * 60_000

/** Temsilci sembolün (`/api/bugun`, THYAO) son mumu ve satırının tarama anı. */
export interface TemsilciMum { tarih: string | null; hacim: number | null; scannedAt: string | null }

/**
 * Taramadaki verinin günü (D37). Temsilci kaydın son mumu YALNIZ şu üçü birlikte doğruysa kabul edilir:
 *  - satır en son tarama turundan (`scannedAt` ile `asOf` arası ≤ 30 dk; eski turdan kalmış satır bayattır),
 *  - mumun tarihi işlem günü (`islemGunuMu`; Yahoo tatil gününe tekrar mum yazar),
 *  - mumun hacmi > 0.
 * Aksi hâlde tarama anından (`beklenenVeriGunu`): "Pazartesi 07:30 taraması Cuma'nın verisidir" — bu bir TAHMİNDİR
 * (`kaynak: 'tahmin'`): gün mumdan doğrulanamadı; bayatlık ölçülemez, ekran "veri günü doğrulanamadı" yazar.
 */
export function veriGunuCoz(temsilci: TemsilciMum | null, asOf: string | null): { gun: string | null; kaynak: 'mum' | 'tahmin' } {
  const t = asOf ? Date.parse(asOf) : NaN
  if (temsilci && typeof temsilci.tarih === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(temsilci.tarih)) {
    const st = temsilci.scannedAt ? Date.parse(temsilci.scannedAt) : NaN
    const ayniKosu = Number.isFinite(st) && Number.isFinite(t) && Math.abs(t - st) <= AYNI_KOSU_MS
    const hacimli = typeof temsilci.hacim === 'number' && temsilci.hacim > 0
    if (ayniKosu && hacimli && islemGunuMu(temsilci.tarih)) return { gun: temsilci.tarih, kaynak: 'mum' }
  }
  return { gun: beklenenVeriGunu(asOf), kaynak: 'tahmin' }
}

/** Yalnız gün (`veriGunuCoz(...).gun`). */
export function veriGunuBul(temsilci: TemsilciMum | null, asOf: string | null): string | null {
  return veriGunuCoz(temsilci, asOf).gun
}

/**
 * Tarama anında beklenen verinin günü: işlem gününde `VERI_GUNU_ESIGI_DK` (10:30 TSİ) ve sonrasıysa o gün, değilse önceki
 * işlem günü (hafta sonu ve `lib/time-align.ts` tatil takvimi atlanır). Çözülemeyen an → null.
 */
export function beklenenVeriGunu(asOf: string | null): string | null {
  const t = asOf ? Date.parse(asOf) : NaN
  if (!Number.isFinite(t)) return null
  const gun = trGun(new Date(t))
  const tr = new Date(t + 3 * 3600_000)
  const dk = tr.getUTCHours() * 60 + tr.getUTCMinutes()
  return islemGunuMu(gun) && dk >= VERI_GUNU_ESIGI_DK ? gun : oncekiIslemGunu(gun)
}

/**
 * Bayat bayrağı (Faz A0, İ2): verinin günü tarama anında beklenen günden eskiyse true. Gün ya da an bilinmiyorsa
 * false — bayatlık ölçülemiyorsa iddia edilmez; tarih zaten ekranda yazılıdır.
 */
export function veriBayatMi(veriGunu: string | null, asOf: string | null): boolean {
  const beklenen = beklenenVeriGunu(asOf)
  return !!veriGunu && !!beklenen && veriGunu < beklenen
}

/** Taramanın alındığı andaki kapanış durumu; tarama verinin gününde değilse (açılış öncesi) `kapali`. */
export function taramaDurumu(asOf: string | null, veriGunu: string | null): KapanisDurumu {
  const t = asOf ? Date.parse(asOf) : NaN
  if (!Number.isFinite(t) || !veriGunu) return 'kapali'
  const an = new Date(t)
  return trGun(an) === veriGunu ? kapanisDurumu(an) : 'kapali'
}

