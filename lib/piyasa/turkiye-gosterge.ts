/**
 * Piyasa › Emtia "Makro göstergeler" kutucuklarının sunumu (dürüstlük envanteri #6; docs/specs/2026-12-27-tasarim-k1.md
 * Faz 1c). Kaynak `/api/macro` `turkey.*` (`lib/turkey-macro.ts` `TurkeyIndicator`: `value`, `source`, `updatedAt`).
 *
 *  - Sabit yedek değer (`createFallbackIndicator`'ın "hardcoded…", "…error-fallback", "proxy-estimate" kaynakları) hiç
 *    gösterilmez → "veri yok". Kalıp tek kaynak: `YEDEK_KAYNAK` (sunucu önbelleği de aynı kalıbı kullanır).
 *  - CDS gerçek CDS değil: USD/TRY oynaklığından türetilmiş tahmin; etiket ve alt satır bunu söyler.
 *  - TCMB faizi ve enflasyon kaynağıyla; `updatedAt` yayın tarihi değil, verinin bizim tarafımızdan ALINDIĞI an
 *    (scrape/çekim anı) — "son açıklanan değer · alındı <zaman>" diye yazılır. CDS ≤ 280 (proxy tabanı) → "veri yok".
 *    Saf; istemci güvenli.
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

export type TurkiyeGostergeTuru = 'faiz' | 'enflasyon' | 'cds'

export const GOSTERGE_ETIKETI: Record<TurkiyeGostergeTuru, string> = {
  faiz: 'TCMB Faizi',
  enflasyon: 'Enflasyon',
  cds: 'CDS 5Y (tahmini)',
}

export const CDS_NOTU = 'USD/TRY oynaklığından türetilmiş, gerçek CDS değil'

const KAYNAK_ADI: readonly [RegExp, string][] = [
  [/tradingeconomics/i, 'TradingEconomics'],
  [/evds/i, 'TCMB EVDS'],
]

/**
 * CDS proxy'sinin alt sınırı (`lib/turkey-macro.ts` `Math.max(280, …)`). Bu değerde ya da altında gösterilen sayı
 * ölçüm değil, kırpılmış tabandır → "veri yok".
 */
export const CDS_TABANI = 280

function alindi(iso: string | null | undefined): string | null {
  const t = typeof iso === 'string' ? Date.parse(iso) : Number.NaN
  return Number.isFinite(t) ? `alındı ${trSaatMetni(t)}` : null
}

/** Kutucuk değeri ve alt satırı; yedek ya da eksik değer → `deger: null` ("veri yok"). */
export function turkiyeGostergesi(g: TurkiyeGostergesiGirdi | null | undefined, tur: TurkiyeGostergeTuru): { deger: string | null; alt: string | null } {
  const gecerli = !!g && Number.isFinite(g.value) && !YEDEK_KAYNAK.test(g.source ?? '')
  if (tur === 'cds') return { deger: gecerli && g!.value > CDS_TABANI ? sayiMetni(g!.value, 0) : null, alt: CDS_NOTU }
  if (!gecerli) return { deger: null, alt: null }
  const kaynak = KAYNAK_ADI.find(([k]) => k.test(g!.source ?? ''))?.[1] ?? (g!.source || null)
  const alt = [kaynak, 'son açıklanan değer', alindi(g!.updatedAt)].filter(Boolean).join(' · ')
  return { deger: `%${sayiMetni(g!.value, tur === 'faiz' ? 0 : 1)}`, alt }
}
