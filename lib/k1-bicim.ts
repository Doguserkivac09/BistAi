/**
 * K1 bileşenlerinin metin biçimi (docs/specs/2026-12-27-tasarim-k1.md kabul 3).
 * Renk tek başına anlam taşımaz: işaret (+/-) her zaman metinde yazılır, renk ikinci kanaldır.
 * Yüzde/bp biçimi tek kaynaktan (`lib/piyasa/buyuk-resim.ts`, M1). İstemci güvenli (node yok).
 */

import { bpMetni, yuzdeMetni } from '@/lib/piyasa/buyuk-resim'
import { sayiMetni, type DegisimBirimi } from '@/lib/bicim-cekirdek'

// Sayı ve yön biçimi yaprak modülde (paket boyutu; tanım tek yerde): `lib/bicim-cekirdek.ts`.
export { degisimYonu, sayiMetni, type DegisimBirimi, type DegisimYonu } from '@/lib/bicim-cekirdek'

function sonlu(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** İşaretli tam TL: `1546` → "+1.546 ₺", `-20` → "-20 ₺", `0` → "0 ₺" (Bugün portföy kutuları, mobil + masaüstü). */
export function isaretliTl(v: number): string {
  return `${v > 0 ? '+' : v < 0 ? '-' : ''}${sayiMetni(Math.abs(v), 0)} ₺`
}

/** `0.8` → "+0,8%", `-0.42` → "-0,4%", `0` → "0,0%", eksik → "—"; bp: `4.5` → "+5 bp". */
export function degisimMetni(v: number | null | undefined, birim: DegisimBirimi = '%'): string {
  if (!sonlu(v)) return '—'
  return birim === 'bp' ? bpMetni(v) : yuzdeMetni(v)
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
