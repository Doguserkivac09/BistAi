/**
 * K1 bileşenlerinin metin biçimi (docs/specs/2026-12-27-tasarim-k1.md kabul 3).
 * Renk tek başına anlam taşımaz: işaret (+/-) her zaman metinde yazılır, renk ikinci kanaldır.
 * Yüzde/bp biçimi tek kaynaktan (`lib/piyasa/buyuk-resim.ts`, M1). İstemci güvenli (node yok).
 */

import { bpMetni, yuzdeMetni } from '@/lib/piyasa/buyuk-resim'

export type DegisimBirimi = '%' | 'bp'
export type DegisimYonu = 'artis' | 'dusus' | 'notr'

function sonlu(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** `0.8` → "+0,8%", `-0.42` → "-0,4%", `0` → "0,0%", eksik → "—"; bp: `4.5` → "+5 bp". */
export function degisimMetni(v: number | null | undefined, birim: DegisimBirimi = '%'): string {
  if (!sonlu(v)) return '—'
  return birim === 'bp' ? bpMetni(v) : yuzdeMetni(v)
}

/** Görünen (yuvarlanmış) değere göre yön: "0,0%" yazan değişim renklenmez. */
export function degisimYonu(v: number | null | undefined, birim: DegisimBirimi = '%'): DegisimYonu {
  if (!sonlu(v)) return 'notr'
  const r = birim === 'bp' ? Math.round(v) : Math.round(v * 10) / 10
  return r > 0 ? 'artis' : r < 0 ? 'dusus' : 'notr'
}

/**
 * CubukSatir türü (zorunlu): `fiyat` gerçekleşmiş fiyat değişimi (yön rengi); `notr` işaretli
 * ama renksiz değer (skor, sektör gücü… — mavi dolum); `pay` dağılım payı (mavi, "%34").
 */
export type CubukTuru = 'fiyat' | 'notr' | 'pay'

/** Pay metni: `34.4` → "%34", `-3` → "-%3" (işaret önde); eksik → "—". */
export function payMetni(v: number | null | undefined): string {
  if (!sonlu(v)) return '—'
  const r = Math.round(v)
  return `${r < 0 ? '-' : ''}%${sayiMetni(Math.abs(r), 0)}`
}

/** CubukSatir'ın görünen değer metni; eksik → "veri yok" (İ3). */
export function cubukMetni(v: number | null | undefined, tur: CubukTuru): string {
  if (!sonlu(v)) return 'veri yok'
  return tur === 'pay' ? payMetni(v) : degisimMetni(v)
}

/** CubukSatir erişilebilir metni: "Bankacılık: +4,8%", "Hisse: -%3", "Enerji: veri yok". */
export function cubukErisilebilirMetin(ad: string, v: number | null | undefined, tur: CubukTuru): string {
  return `${ad}: ${cubukMetni(v, tur)}`
}

/** Türkçe sayı: `11098` → "11.098", `51.44, 2` → "51,44"; sonlu değilse "—". */
export function sayiMetni(v: number, ondalik = 0): string {
  if (!Number.isFinite(v)) return '—'
  return v.toLocaleString('tr-TR', { minimumFractionDigits: ondalik, maximumFractionDigits: ondalik })
}
