/**
 * K2 Hisse Detay metin biçimi (docs/specs/2026-12-29-k2-hisse-detay.md). Referans tasarımdaki gibi
 * yüzde işareti önde ("+%1,82"); işaret her zaman metinde, renk ikinci kanal. Eksik değer "—" ya da
 * "veri yok" (İ3). Saf; istemci güvenli.
 */

import { sayiMetni } from '@/lib/k1-bicim'

export const VERI_YOK = 'veri yok'

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** `312.5` → "312,50 ₺"; eksik → "—". */
export function fiyatMetni(v: number | null | undefined): string {
  return sonlu(v) ? `${sayiMetni(v, 2)} ₺` : '—'
}

/** `1.82` → "+%1,82", `-0.5` → "-%0,50", `0` → "%0,00"; eksik → "—". */
export function yuzdeIsaretli(v: number | null | undefined, ondalik = 2): string {
  if (!sonlu(v)) return '—'
  const r = Number(v.toFixed(ondalik))
  const isaret = r > 0 ? '+' : r < 0 ? '-' : ''
  return `${isaret}%${sayiMetni(Math.abs(r), ondalik)}`
}

/** `5.6` → "+5,60 ₺"; eksik → "—". */
export function tlFarkMetni(v: number | null | undefined): string {
  if (!sonlu(v)) return '—'
  const r = Number(v.toFixed(2))
  return `${r > 0 ? '+' : r < 0 ? '-' : ''}${sayiMetni(Math.abs(r), 2)} ₺`
}

/** `6.8e9, '₺'` → "6,8 Mr ₺", `214.3e6` → "214,3 Mn", `1.25e12` → "1,3 Tn"; eksik → "veri yok". */
export function buyukSayi(v: number | null | undefined, birim: '₺' | '' = ''): string {
  if (!sonlu(v)) return VERI_YOK
  const a = Math.abs(v)
  const [bolen, ek] = a >= 1e12 ? [1e12, ' Tn'] : a >= 1e9 ? [1e9, ' Mr'] : a >= 1e6 ? [1e6, ' Mn'] : [1, '']
  const metin = bolen === 1 ? sayiMetni(v, 0) : sayiMetni(v / bolen, 1)
  return `${metin}${ek}${birim ? ` ${birim}` : ''}`
}

/** Küçük oran yüzdesi: `0.38` (oran) → "+%38,0". */
export function oranYuzde(v: number | null | undefined): string {
  return sonlu(v) ? yuzdeIsaretli(v * 100, 1) : VERI_YOK
}
