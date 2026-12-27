/**
 * Piyasa sayfasını açan tek özet cümle (docs/specs/2026-12-27-tasarim-k1.md "İ5 ve İ6", kabul 6).
 *
 * Kural tabanlı şablon: LLM yok, "AI" etiketi yok. Ölçülen olguyu geçmiş zamanla yazar;
 * yön, "fırsat" ve kesinlik dili içermez. Veri eksikse o parça atlanır.
 *
 * `asOfDate` kapısı (D8, XU100 bayatlığı): son mum son işlem gününe ait değilse ya da tarih
 * bilinmiyorsa "günü kapattı" denmez, "son kayıt <tarih>" yazılır. Seans açıkken de
 * "kapattı" denmez (`acik`: `lib/bugun-ozet.ts` `borsaDurumu`).
 */

import { kisaTarih } from '@/lib/piyasa/buyuk-resim'
import { sayiMetni } from '@/lib/k1-bicim'

export interface PiyasaOzetGirdisi {
  /** BIST 100 son değeri. */
  bist100: number | null
  /** BIST 100 günlük yüzde değişim. */
  chg: number | null
  /** Seans açık mı (`borsaDurumu().acik`). */
  acik: boolean
  /** Son mumun tarihi, `YYYY-MM-DD`. */
  asOfDate: string | null
  /** Son işlem günü, `YYYY-MM-DD` (tatil takvimi dahil). */
  sonIslemGunu: string | null
  usdtry: number | null
  brent: number | null
}

function sonlu(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** "%0,8 artışla" / "%1,2 düşüşle" / "değişimsiz"; eksik → null. */
function degisimIfadesi(chg: number | null): string | null {
  if (!sonlu(chg)) return null
  const r = Math.round(chg * 10) / 10
  if (r === 0) return 'değişimsiz'
  return `%${sayiMetni(Math.abs(r), 1)} ${r > 0 ? 'artışla' : 'düşüşle'}`
}

function endeksCumlesi(g: PiyasaOzetGirdisi): string | null {
  if (!sonlu(g.bist100)) return null
  const deger = sayiMetni(g.bist100, 0)
  const degisim = degisimIfadesi(g.chg)
  const guncel = !!g.asOfDate && !!g.sonIslemGunu && g.asOfDate === g.sonIslemGunu

  if (!guncel) {
    const tarih = g.asOfDate ? `son kayıt ${kisaTarih(g.asOfDate)}` : 'son kayıt tarihi bilinmiyor'
    const ek = degisim && degisim !== 'değişimsiz' ? `, günlük değişim ${degisim.replace(/la$|le$/, '')}` : ''
    return `Endeks ${deger} (${tarih}${ek}).`
  }
  if (g.acik) {
    return degisim
      ? `Endeks seans içinde ${degisim === 'değişimsiz' ? 'değişimsiz' : degisim} ${deger} seviyesine geldi (gecikmeli veri).`
      : `Endeks seans içinde ${deger} seviyesine geldi (gecikmeli veri).`
  }
  return degisim ? `Endeks günü ${deger}'de ${degisim} kapattı.` : `Endeks günü ${deger}'de kapattı.`
}

function piyasalarCumlesi(g: PiyasaOzetGirdisi): string | null {
  const parcalar: string[] = []
  if (sonlu(g.usdtry)) parcalar.push(`Dolar ${sayiMetni(g.usdtry, 2)} TL`)
  if (sonlu(g.brent)) parcalar.push(`Brent ${sayiMetni(g.brent, 1)} dolar`)
  return parcalar.length > 0 ? `${parcalar.join(', ')}.` : null
}

/** Örnek: "Endeks günü 11.098'de %0,8 artışla kapattı. Dolar 51,44 TL, Brent 88,8 dolar." */
export function piyasaOzetCumlesi(g: PiyasaOzetGirdisi): string {
  return [endeksCumlesi(g), piyasalarCumlesi(g)].filter((x): x is string => !!x).join(' ')
}
