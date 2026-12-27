/**
 * Piyasa › Emtia "Makro göstergeler" kutucuklarının sunumu (dürüstlük envanteri #6; docs/specs/2026-12-27-tasarim-k1.md
 * Faz 1c). Kaynak `/api/macro` `turkey.*` (`lib/turkey-macro.ts` `TurkeyIndicator`: `value`, `source`, `updatedAt`).
 *
 *  - Sabit yedek değer (`createFallbackIndicator`'ın "hardcoded…", "…error-fallback", "proxy-estimate" kaynakları) hiç
 *    gösterilmez → "veri yok". Kalıp tek kaynak: `YEDEK_KAYNAK` (sunucu önbelleği de aynı kalıbı kullanır).
 *  - CDS: ücretsiz kaynak yok. API'nin USD/TRY oynaklığı ×1500 türetmesi kalibre edilmemiş; bp ölçeğinde CDS gibi
 *    okunduğu için Piyasa ekranında hiç okunmaz, kutucuk sabit "veri yok" (borsa müdürü kararı, 2026-12-27).
 *  - TCMB faizi ve enflasyon kaynağıyla; `updatedAt` yayın tarihi değil, verinin bizim tarafımızdan ALINDIĞI an
 *    (scrape/çekim anı) — "son açıklanan değer · alındı <zaman>" diye yazılır. Saf; istemci güvenli.
 */
import { sayiMetni } from '@/lib/k1-bicim'
import { trSaatMetni } from '@/lib/piyasa/endeks'

/** Ekranda tahmin/sabit değer yerine geçen kaynaklar (`lib/turkey-macro.ts` `createFallbackIndicator`). */
export const YEDEK_KAYNAK = /hardcoded|error-fallback|^proxy-estimate$/

export interface TurkiyeGostergesiGirdi {
  value: number
  source?: string | null
  updatedAt?: string | null
}

export type TurkiyeGostergeTuru = 'faiz' | 'enflasyon'

export const GOSTERGE_ETIKETI: Record<TurkiyeGostergeTuru, string> = {
  faiz: 'TCMB Faizi',
  enflasyon: 'Enflasyon',
}

/** CDS kutucuğu sabit: değer yerine "veri yok" (proxy değeri okunmaz). */
export const CDS_KUTUCUGU = { etiket: 'CDS 5Y', alt: 'ücretsiz kaynak yok' } as const

const KAYNAK_ADI: readonly [RegExp, string][] = [
  [/tradingeconomics/i, 'TradingEconomics'],
  [/evds/i, 'TCMB EVDS'],
]

function alindi(iso: string | null | undefined): string | null {
  const t = typeof iso === 'string' ? Date.parse(iso) : Number.NaN
  return Number.isFinite(t) ? `alındı ${trSaatMetni(t)}` : null
}

/** Kutucuk değeri ve alt satırı; yedek ya da eksik değer → `deger: null` ("veri yok"). */
export function turkiyeGostergesi(g: TurkiyeGostergesiGirdi | null | undefined, tur: TurkiyeGostergeTuru): { deger: string | null; alt: string | null } {
  const gecerli = !!g && Number.isFinite(g.value) && !YEDEK_KAYNAK.test(g.source ?? '')
  if (!gecerli) return { deger: null, alt: null }
  const kaynak = KAYNAK_ADI.find(([k]) => k.test(g!.source ?? ''))?.[1] ?? (g!.source || null)
  const alt = [kaynak, 'son açıklanan değer', alindi(g!.updatedAt)].filter(Boolean).join(' · ')
  return { deger: `%${sayiMetni(g!.value, tur === 'faiz' ? 0 : 1)}`, alt }
}
