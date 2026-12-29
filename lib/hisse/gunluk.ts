/**
 * K2 Hisse Detay başlık fiyatı ve istatistik kutusu girdileri (docs/specs/2026-12-29-k2-hisse-detay.md
 * A, D). D8: fiyat, değişim ve tarih SON GÜNLÜK MUMDAN alınır (quote alanları ara sıra bayat). Değişim
 * yalnız önceki mum gerçekten önceki işlem günüyse (tatil takvimi, D36). Seans sürerken bugünün hacmi
 * tamamlanmamıştır → 5 günlük ortalamaya göre hacim katı yazılmaz (yanıltmasın). TL hacim = lot ×
 * kapanış (yaklaşık; `lib/bugun-ozet.ts` `tlHacim` ile aynı tanım). Saf; istemci güvenli.
 */

import type { OHLCVCandle } from '@/types'
import { kapanisDurumu, oncekiIslemGunu, trGun } from '@/lib/portfoy-ozet'

export interface GunlukOzet {
  fiyat: number | null
  onceki: number | null
  /** Önceki işlem gününe göre yüzde değişim. */
  chg: number | null
  /** ₺ farkı. */
  fark: number | null
  /** Son mumun günü (YYYY-MM-DD). */
  tarih: string | null
  /** Son günün hacmi (lot). */
  hacim: number | null
  /** Yaklaşık TL hacim (lot × kapanış). */
  tlHacim: number | null
  /** Son günün hacmi ÷ önceki 5 günün ortalaması; seans sürüyorsa ya da 5 gün yoksa null. */
  hacimKati5: number | null
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const BOS: GunlukOzet = { fiyat: null, onceki: null, chg: null, fark: null, tarih: null, hacim: null, tlHacim: null, hacimKati5: null }

/** Metin tarihli günlük mumlar; sıralı, aynı gün tekil (sonraki tutulur). */
export function gunlukMumlar(mumlar: readonly OHLCVCandle[]): (OHLCVCandle & { date: string })[] {
  const m = new Map<string, OHLCVCandle & { date: string }>()
  for (const c of mumlar) {
    if (typeof c.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.date) && sonlu(c.close)) m.set(c.date, c as OHLCVCandle & { date: string })
  }
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function gunlukOzet(mumlar: readonly OHLCVCandle[], an: Date): GunlukOzet {
  const g = gunlukMumlar(mumlar)
  const son = g[g.length - 1]
  if (!son) return BOS
  const onceki = g[g.length - 2]
  const ardisik = !!onceki && onceki.date === oncekiIslemGunu(son.date) && onceki.close > 0
  const hacim = sonlu(son.volume) ? son.volume : null
  const gunSuruyor = son.date === trGun(an) && kapanisDurumu(an) !== 'kapali'
  const once5 = g.slice(-6, -1).map((c) => c.volume).filter((v) => sonlu(v) && v > 0)
  const ort5 = once5.length === 5 ? once5.reduce((a, b) => a + b, 0) / 5 : null
  return {
    fiyat: son.close,
    onceki: ardisik ? onceki.close : null,
    chg: ardisik ? ((son.close - onceki.close) / onceki.close) * 100 : null,
    fark: ardisik ? son.close - onceki.close : null,
    tarih: son.date,
    hacim,
    tlHacim: hacim != null ? hacim * son.close : null,
    hacimKati5: !gunSuruyor && hacim != null && ort5 ? hacim / ort5 : null,
  }
}
