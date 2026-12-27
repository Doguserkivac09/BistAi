/**
 * Piyasa hub'ının uç yanıt tipleri ve şerit durumu (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B4).
 * Yalnız tip; istemci bileşenleri içe aktarır.
 */

/** Her uç/şerit kendi durumunu taşır; hata ≠ boş (hata "alınamadı", boş "veri yok"). */
export type SeritDurumu = 'yukleniyor' | 'hata' | 'hazir'

export interface TurkiyeGostergesi { value: number; source?: string | null; updatedAt?: string | null }

export interface Quote { price: number; changePercent: number; name: string }

export interface MacroResp {
  indicators?: Partial<Record<'usdtry' | 'gold' | 'brent' | 'vix' | 'dxy' | 'us10y' | 'silver' | 'eem' | 'bist100', Quote | null>>
  /** `lib/turkey-macro.ts` `TurkeyIndicator`'ın okunan kısmı (`source`, `updatedAt` yanıtta zaten var). */
  turkey?: Partial<Record<'policyRate' | 'cds5y' | 'inflation' | 'bond10y', TurkiyeGostergesi | null>>
  /** Hesap anı — sunucu önbelleğinden gelse de bu an gösterilir. */
  fetchedAt?: string
}

export interface SymbolPerf { symbol: string; perf20d: number }

export interface Sector {
  sectorId: string
  shortName: string
  sectorName: string
  perf20d: number
  perf60d: number
  compositeScore: number
  signal: string
  topPerformers?: SymbolPerf[]
  bottomPerformers?: SymbolPerf[]
}

/** `/api/sectors` `semboller` girdisinin bu ekranda okunan kısmı. */
export type SembolOzetleri = Record<string, { change20d: number | null }>

export interface SectorsResp {
  sectors?: Sector[]
  /** Hesap anı */
  asOf?: string
  /** Verisi alınamayan semboller. */
  eksik?: string[]
  semboller?: SembolOzetleri
}

export interface Mover { sembol: string; changePercent: number; lastClose: number | null; sectorName: string | null }
export interface MoversResp { gainers?: Mover[]; losers?: Mover[] }
