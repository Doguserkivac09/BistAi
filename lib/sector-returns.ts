/**
 * Sektör getiri hesabı — tek kaynak (spec 2026-12-21-sayfa-hizi, B).
 * Önceden `app/sektorler/SektorlerClient.tsx` içindeydi; davranış aynen korunur.
 * Test: lib/__tests__/sayfa-hizi.test.ts
 */

import type { OHLCVCandle } from '@/types';
import { countTradingDaysBetween } from '@/lib/time-align';

/**
 * Son mumdan sonra bu kadardan FAZLA BIST işlem günü geçmişse sembol "eksik" sayılır
 * (işlem durması / veri gecikmesi). İşlem günüyle sayılır: hafta sonu ve bayram tatilleri
 * (lib/time-align TR_TATILLERI) bayatlık sayılmaz.
 */
export const ESKI_MUM_ISLEM_GUNU = 2;

export interface SembolOzeti {
  change5d: number | null;
  change20d: number | null;
  change60d: number | null;
  lastPrice: number | null;
  /** Son hacimli mumun tarihi (YYYY-MM-DD); yoksa null */
  sonMum: string | null;
}

export function tradingDays(candles: OHLCVCandle[]): OHLCVCandle[] {
  return candles.filter((c) => (c.volume ?? 0) > 0);
}

/**
 * `days` işlem günü öncesinin getirisi (%).
 * Yeterli veri yoksa null döner — `Math.max(0, ...)` ile başa düşmek
 * yanıltıcı değer üretiyordu (B1 fix).
 */
export function getPeriodReturn(candles: OHLCVCandle[], days: number): number | null {
  const td = tradingDays(candles);
  if (td.length < days + 1) return null; // YETERLİ veri yoksa null
  const last = td[td.length - 1]!.close;
  const base = td[td.length - 1 - days]!.close;
  if (base === 0) return null;
  return Math.round(((last - base) / base) * 10000) / 100;
}

export function getLastPrice(candles: OHLCVCandle[]): number | null {
  const td = tradingDays(candles);
  return td.length > 0 ? td[td.length - 1]!.close : null;
}

export function sembolOzeti(candles: OHLCVCandle[]): SembolOzeti {
  const td = tradingDays(candles);
  const son = td[td.length - 1];
  return {
    change5d: getPeriodReturn(candles, 5),
    change20d: getPeriodReturn(candles, 20),
    change60d: getPeriodReturn(candles, 60),
    lastPrice: getLastPrice(candles),
    sonMum: son ? String(son.date).slice(0, 10) : null,
  };
}

/**
 * İstenen sembollerin özetleri. Verisi olmayan ya da son mumundan sonra `ESKI_MUM_ISLEM_GUNU`'nden
 * fazla işlem günü geçmiş sembol `semboller`e girmez, `eksik`e düşer (bayat fiyat taze gibi sunulmaz).
 */
export function sektorSembolOzetleri(
  veri: Record<string, OHLCVCandle[]>,
  istenen: readonly string[],
  simdi: Date,
): { semboller: Record<string, SembolOzeti>; eksik: string[] } {
  const semboller: Record<string, SembolOzeti> = {};
  const eksik: string[] = [];
  for (const s of new Set(istenen)) {
    const ozet = sembolOzeti(veri[s] ?? []);
    const sonMumZaman = ozet.sonMum ? new Date(ozet.sonMum + 'T00:00:00Z') : null;
    const bayat = !sonMumZaman || Number.isNaN(sonMumZaman.getTime())
      || countTradingDaysBetween(sonMumZaman, simdi) > ESKI_MUM_ISLEM_GUNU;
    if (bayat) eksik.push(s);
    else semboller[s] = ozet;
  }
  return { semboller, eksik };
}

/** Dönem eşiği (%): 1H ±1, 1A ±2.5, 3A ±5. */
export function dirThreshold(period: 5 | 20 | 60): number {
  return period === 5 ? 1 : period === 20 ? 2.5 : 5;
}

/** Sektör ortalamasının yönü; ortalama yoksa 'nötr' (yalnız tekil gösterim için — sayımda null ayrı tutulur). */
export function classifyDirection(avg: number | null, period: 5 | 20 | 60): 'yukari' | 'asagi' | 'nötr' {
  if (avg === null) return 'nötr';
  const t = dirThreshold(period);
  return avg >= t ? 'yukari' : avg <= -t ? 'asagi' : 'nötr';
}

/**
 * Özet çubuğu sayımı. Ortalaması null (verisi gelmemiş) sektör hiçbir gruba girmez:
 * veri yokken "N sektör yatay" gözlemi uydurulmaz.
 */
export function sektorYonDagilimi(
  ortalamalar: readonly (number | null)[],
  period: 5 | 20 | 60,
): { yukari: number; asagi: number; yatay: number; veriVar: number } {
  const r = { yukari: 0, asagi: 0, yatay: 0, veriVar: 0 };
  for (const a of ortalamalar) {
    if (a === null) continue;
    r.veriVar++;
    const y = classifyDirection(a, period);
    if (y === 'yukari') r.yukari++;
    else if (y === 'asagi') r.asagi++;
    else r.yatay++;
  }
  return r;
}
