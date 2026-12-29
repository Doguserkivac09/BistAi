/**
 * K2 Hisse Detay başlık fiyatı ve istatistik kutusu girdileri (docs/specs/2026-12-29-k2-hisse-detay.md
 * A, D). D8: fiyat, değişim ve tarih SON GÜNLÜK MUMDAN alınır (quote alanları ara sıra bayat).
 *  - Seri `lib/toplu-kapanis.ts` `mumlardanKapanis` kuralıyla ayıklanır: hacimsiz mum (Yahoo'nun tatil
 *    günü tekrarı, D36) atılır; yalnız bugünün işlem günü olan son mum (seans içi) korunur.
 *  - Değişim `lib/portfoy-ozet.ts` `gunlukDegisim` ile (tek kaynak): yalnız ardışık işlem günlerinde.
 *  - Hacim katı `lib/goreli-hacim.ts` `goreliHacim5` (0 hacim ve yarım gün tabana girmez, D7/D38); seans
 *    sürerken bugünün hacmi tamamlanmadığı için yazılmaz.
 *  - Seans sürerken fiyat "kapanış" değildir: `fiyatDurumu` + `fiyatAdi` / `gunEtiketi`.
 * TL hacim = lot × kapanış (yaklaşık; `lib/bugun-ozet.ts` `tlHacim` ile aynı tanım). Saf; istemci güvenli.
 */

import type { OHLCVCandle } from '@/types'
import { gunAy, gunlukDegisim, kapanisDurumu, trGun } from '@/lib/portfoy-ozet'
import { mumlardanKapanis } from '@/lib/toplu-kapanis'
import { goreliHacim5 } from '@/lib/goreli-hacim'

/** Son fiyatın durumu: seans içi, seans bitti ama kapanış kesinleşmedi, kapanış. */
export type FiyatDurumu = 'seans' | 'seans_sonu' | 'kapanis'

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
  /** Son günün hacmi ÷ önceki 5 geçerli günün ortalaması; seans sürüyorsa, yarım günse ya da taban yoksa null. */
  hacimKati5: number | null
  fiyatDurumu: FiyatDurumu
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const BOS: GunlukOzet = { fiyat: null, onceki: null, chg: null, fark: null, tarih: null, hacim: null, tlHacim: null, hacimKati5: null, fiyatDurumu: 'kapanis' }

/** Metin tarihli günlük mumlar: sıralı, aynı gün tekil (sonraki tutulur), tatil tekrarı ayıklanmış. */
export function gunlukMumlar(mumlar: readonly OHLCVCandle[], an: Date = new Date()): (OHLCVCandle & { date: string })[] {
  const m = new Map<string, OHLCVCandle & { date: string }>()
  for (const c of mumlar) {
    if (typeof c.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.date) && sonlu(c.close)) m.set(c.date, c as OHLCVCandle & { date: string })
  }
  const sirali = [...m.values()].sort((a, b) => a.date.localeCompare(b.date))
  const tut = new Set(mumlardanKapanis(sirali, an).map((k) => k.tarih))
  return sirali.filter((c) => tut.has(c.date))
}

export function gunlukOzet(mumlar: readonly OHLCVCandle[], an: Date): GunlukOzet {
  const g = gunlukMumlar(mumlar, an)
  const son = g[g.length - 1]
  if (!son) return BOS
  const degisim = gunlukDegisim(g.map((c) => ({ tarih: c.date, kapanis: c.close })))
  const hacim = sonlu(son.volume) && son.volume > 0 ? son.volume : null
  const kd = son.date === trGun(an) ? kapanisDurumu(an) : 'kapali'
  const fiyatDurumu: FiyatDurumu = kd === 'kapali' ? 'kapanis' : kd
  return {
    fiyat: son.close,
    onceki: degisim ? degisim.onceki.kapanis : null,
    chg: degisim ? degisim.pct : null,
    fark: degisim ? son.close - degisim.onceki.kapanis : null,
    tarih: son.date,
    hacim,
    tlHacim: hacim != null ? hacim * son.close : null,
    hacimKati5: fiyatDurumu === 'kapanis' ? goreliHacim5(g) : null,
    fiyatDurumu,
  }
}

/** Satır adı: seans sürerken ya da kapanış kesinleşmemişken "Son fiyat", sonra "Kapanış". */
export function fiyatAdi(d: FiyatDurumu): 'Son fiyat' | 'Kapanış' {
  return d === 'kapanis' ? 'Kapanış' : 'Son fiyat'
}

/** Kart başlığı eki: "29 Ara · seans sürüyor" / "29 Ara · kapanış kesinleşmedi" / "29 Ara kapanışı". */
export function gunEtiketi(d: FiyatDurumu, tarih: string): string {
  if (d === 'seans') return `${gunAy(tarih)} · seans sürüyor`
  if (d === 'seans_sonu') return `${gunAy(tarih)} · kapanış kesinleşmedi`
  return `${gunAy(tarih)} kapanışı`
}

/** BIST 100 rozeti: endeksin son günü hissenin son gününden farklıysa kısa tarih ("26 Ara"); değilse null. */
export function endeksTarihNotu(endeksTarih: string | null | undefined, hisseTarih: string | null | undefined): string | null {
  return endeksTarih && hisseTarih && endeksTarih !== hisseTarih ? gunAy(endeksTarih) : null
}
