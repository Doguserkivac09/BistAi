/**
 * AI kuyruğu kapasite kuralları (spec "1. topla" → AI kuyruğu). `hikaye` (Faz 1b) 3 koşu × 80 = 240 haber/gün işler.
 * Bayat: 36 saatten eski işlenmemiş haber `bayat` ile kapanır. Tavan: `topla` sonunda bekleyen >240 ise en eski
 * fazlalık `bayat` olur. Faz 1a'da AI çalışmadığı için kuyruğa giren her haber sonunda `bayat` olur; oran ölçülür.
 */
export const KUYRUK_TAVANI = 240
export const KUYRUK_BAYAT_SAAT = 36

export interface BekleyenHaber {
  id: string
  haber_zamani: string
  kaynak_turu: 'gdelt' | 'resmi'
}

/** `bayat` yapılacak haber kimlikleri: önce yaşlılar, sonra en eski fazlalık. */
export function bayatKapat(bekleyenler: BekleyenHaber[], simdi: Date): string[] {
  const sinir = simdi.getTime() - KUYRUK_BAYAT_SAAT * 3600_000
  const sirali = [...bekleyenler].sort((a, b) => Date.parse(a.haber_zamani) - Date.parse(b.haber_zamani))
  const yasli = sirali.filter((h) => Date.parse(h.haber_zamani) < sinir)
  const kalan = sirali.filter((h) => Date.parse(h.haber_zamani) >= sinir)
  const fazla = Math.max(0, kalan.length - KUYRUK_TAVANI)
  return [...yasli, ...kalan.slice(0, fazla)].map((h) => h.id)
}
