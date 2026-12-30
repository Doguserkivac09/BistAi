/**
 * Bağımlılıksız sayı ve yön biçimi — `lib/k1-bicim.ts`'in yaprak çekirdeği (M1: tanım burada, k1-bicim yeniden
 * dışa açar). Ayrı modül olmasının nedeni paket boyutu: k1-bicim `lib/piyasa/buyuk-resim`'i (emtia tabloları) içe
 * aktarır; yalnız sayı biçimi isteyen K2 ekranları (Portföy, Hisse) onu taşımasın (K3 Faz B, First Load ölçümü).
 * Saf; istemci güvenli.
 */

export type DegisimBirimi = '%' | 'bp'
export type DegisimYonu = 'artis' | 'dusus' | 'notr'

function sonlu(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** Görünen (yuvarlanmış) değere göre yön: "0,0%" yazan değişim renklenmez. */
export function degisimYonu(v: number | null | undefined, birim: DegisimBirimi = '%'): DegisimYonu {
  if (!sonlu(v)) return 'notr'
  const r = birim === 'bp' ? Math.round(v) : Math.round(v * 10) / 10
  return r > 0 ? 'artis' : r < 0 ? 'dusus' : 'notr'
}

/** Türkçe sayı: `11098` → "11.098", `51.44, 2` → "51,44"; sonlu değilse "—". */
export function sayiMetni(v: number, ondalik = 0): string {
  if (!Number.isFinite(v)) return '—'
  return v.toLocaleString('tr-TR', { minimumFractionDigits: ondalik, maximumFractionDigits: ondalik })
}

/** Serinin ilk ve son değeri arasındaki yüzde değişim; 2 değerden kısa ya da ilk değer 0 ise null (çizgi yönü için). */
export function ilkSonYuzde(seri: readonly number[]): number | null {
  if (seri.length < 2 || seri[0] === 0) return null
  return ((seri[seri.length - 1]! - seri[0]!) / seri[0]!) * 100
}
