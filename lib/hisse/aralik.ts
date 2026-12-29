/**
 * K2 Hisse Detay grafik aralıkları (docs/specs/2026-12-29-k2-hisse-detay.md "C. Grafik"): 1G 1H 1A 3A 1Y Tümü.
 * Her aralık `/api/ohlcv`'nin GERÇEKTEN verdiği pencereye eşlenir (uç değişmez):
 *  - 1G: `tf=15m` (5 günlük 15 dk) → yalnız son TR işlem günü;
 *  - 1H/1A/3A: `days=120` günlük seri (istatistik ve teknikle aynı istek) → son mumdan geriye takvim günü;
 *  - 1Y: `days=365` (uç tavanı); Tümü: `tf=1wk` (haftalık, Yahoo'daki bütün geçmiş).
 * Saf; istemci güvenli.
 */

import type { OHLCVCandle } from '@/types'
import { trSaatMetni } from '@/lib/piyasa/endeks'
import { gunAy } from '@/lib/portfoy-ozet'

export type HisseAraligi = '1G' | '1H' | '1A' | '3A' | '1Y' | 'Tümü'

export const HISSE_ARALIKLARI: readonly { key: HisseAraligi; label: string; ad: string }[] = [
  { key: '1G', label: '1G', ad: 'son işlem günü, 15 dakikalık' },
  { key: '1H', label: '1H', ad: 'son 1 hafta, günlük' },
  { key: '1A', label: '1A', ad: 'son 1 ay, günlük' },
  { key: '3A', label: '3A', ad: 'son 3 ay, günlük' },
  { key: '1Y', label: '1Y', ad: 'son 1 yıl, günlük' },
  { key: 'Tümü', label: 'Tümü', ad: 'bütün geçmiş, haftalık' },
]

const TAKVIM_GUNU: Partial<Record<HisseAraligi, number>> = { '1H': 7, '1A': 30, '3A': 91 }
const GUN_MS = 86_400_000

/** Aralığın istek adresi. 1H/1A/3A aynı 120 günlük isteği paylaşır. */
export function aralikAdresi(sembol: string, a: HisseAraligi): string {
  const s = encodeURIComponent(sembol)
  if (a === '1G') return `/api/ohlcv?symbol=${s}&tf=15m`
  if (a === '1Y') return `/api/ohlcv?symbol=${s}&days=365`
  if (a === 'Tümü') return `/api/ohlcv?symbol=${s}&tf=1wk`
  return `/api/ohlcv?symbol=${s}&days=120`
}

export interface GrafikSerisi {
  degerler: number[]
  /** Son noktanın zamanı: 1G'de "29 Ara 16:00" (İstanbul), diğerlerinde "29 Ara"; yoksa null. */
  sonZamanMetni: string | null
  /** Son noktanın günü (YYYY-MM-DD, İstanbul); 1G renk tabanını başlıkla eşlemek için. */
  gun?: string | null
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const TR_GUN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })

/** Mum tarihi → YYYY-MM-DD (metin günlük) ya da İstanbul günü (saniye zaman damgası). */
function gunOf(d: string | number): string | null {
  if (typeof d === 'string') return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null
  return sonlu(d) ? TR_GUN.format(new Date(d * 1000)) : null
}

/** Günlük/haftalık mumlar: tarihe göre sıralı, aynı gün tekil (sonraki tutulur). */
function gunlukSira(mumlar: readonly OHLCVCandle[]): { tarih: string; kapanis: number }[] {
  const m = new Map<string, number>()
  for (const c of mumlar) {
    const g = gunOf(c.date)
    if (g && sonlu(c.close)) m.set(g, c.close)
  }
  return [...m].map(([tarih, kapanis]) => ({ tarih, kapanis })).sort((a, b) => a.tarih.localeCompare(b.tarih))
}

/** Seçili aralığın çizilecek kapanış serisi. */
export function grafikSerisi(mumlar: readonly OHLCVCandle[], a: HisseAraligi): GrafikSerisi {
  if (a === '1G') {
    const g = mumlar
      .flatMap((m) => (typeof m.date === 'number' && sonlu(m.date) && sonlu(m.close) ? [{ ms: m.date * 1000, kapanis: m.close }] : []))
      .sort((x, y) => x.ms - y.ms)
    const son = g[g.length - 1]
    if (!son) return { degerler: [], sonZamanMetni: null, gun: null }
    const gun = TR_GUN.format(new Date(son.ms))
    return {
      degerler: g.filter((m) => TR_GUN.format(new Date(m.ms)) === gun).map((m) => m.kapanis),
      sonZamanMetni: trSaatMetni(son.ms),
      gun,
    }
  }
  const g = gunlukSira(mumlar)
  const son = g[g.length - 1]
  if (!son) return { degerler: [], sonZamanMetni: null, gun: null }
  const gun = TAKVIM_GUNU[a]
  const kesim = gun ? new Date(Date.parse(`${son.tarih}T00:00:00Z`) - gun * GUN_MS).toISOString().slice(0, 10) : ''
  return { degerler: g.filter((m) => m.tarih >= kesim).map((m) => m.kapanis), sonZamanMetni: gunAy(son.tarih), gun: son.tarih }
}
