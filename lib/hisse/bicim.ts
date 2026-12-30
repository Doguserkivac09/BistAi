/**
 * K2 Hisse Detay metin biçimi (docs/specs/2026-12-29-k2-hisse-detay.md). Referans tasarımdaki gibi
 * yüzde işareti önde ("+%1,82"); işaret her zaman metinde, renk ikinci kanal. Eksik değer "—" ya da
 * "veri yok" (İ3). Saf; istemci güvenli.
 */

import { sayiMetni } from '@/lib/bicim-cekirdek'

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

/**
 * Yön rengi ve oku — TEK KAYNAK (D39). İkisi de yüzde metniyle AYNI değerden ve aynı yuvarlamayla
 * çalışır; yüzde biçimleyiciye `Math.abs` verilmez (işaret metinde kalır, ok ikinci kanal).
 *
 * Görünen (`ondalik` haneye yuvarlanmış) değerin işareti: satırda "%0,00" yazan değişim 0 sayılır (D39). */
export function yonIsareti(v: number | null | undefined, ondalik = 2): -1 | 0 | 1 {
  return sonlu(v) ? ((Math.sign(Number(v.toFixed(ondalik))) || 0) as -1 | 0 | 1) : 0
}
export function yonSinifi(v: number | null | undefined, ondalik = 2): 'text-k2-yesil' | 'text-k2-kirmizi' | 'text-k2-t2' {
  const r = yonIsareti(v, ondalik)
  return r > 0 ? 'text-k2-yesil' : r < 0 ? 'text-k2-kirmizi' : 'text-k2-t2'
}
export function yonOku(v: number | null | undefined, ondalik = 2): '▲ ' | '▼ ' | '' {
  const r = yonIsareti(v, ondalik)
  return r > 0 ? '▲ ' : r < 0 ? '▼ ' : ''
}

/** `4.2` → "4,2"; eksik → "veri yok". */
export function oranMetni(v: number | null | undefined, ondalik = 1): string {
  return sonlu(v) ? sayiMetni(v, ondalik) : VERI_YOK
}
/** Oran → yüzde: `0.021` → "%2,1"; eksik → "veri yok". */
export function yuzdeMetni(v: number | null | undefined): string {
  return sonlu(v) ? `%${sayiMetni(v * 100, 1)}` : VERI_YOK
}

/** Sektör değerlemesi (`/api/peer-valuation`): `reliable` = emsal sayısı ≥ 5 (`lib/peer-valuation.ts`). */
export interface PeerDegerleme {
  pe: { value: number | null; median: number | null }
  pb: { value: number | null; median: number | null }
  reliable: boolean
  count: number
}
export type PeerDurumu = { durum: 'yukleniyor' | 'tamam' | 'yok' | 'hata'; veri: PeerDegerleme | null }

/**
 * F/K ya da PD/DD'nin altındaki ortanca satırı. Yalnız güvenilir emsal sayısında ortanca yazılır ve kaç
 * şirketten hesaplandığı söylenir; az emsalde ortanca yazılmaz; okuma hatası "alınamadı" (M4).
 * Ortancanın hesap tarihi uçta yok (yalnız "haftalık" cron) — tarih yazılmaz.
 */
export function ortancaMetni(p: PeerDurumu, alan: 'pe' | 'pb'): string | null {
  if (p.durum === 'hata') return 'sektör ortancası alınamadı'
  if (p.durum !== 'tamam' || !p.veri) return null
  if (!p.veri.reliable) return `emsal az (${p.veri.count} şirket); ortanca yazılmadı`
  const m = p.veri[alan].median
  return sonlu(m) ? `sektör ortancası ${sayiMetni(m, 1)} · ${p.veri.count} şirket` : null
}
