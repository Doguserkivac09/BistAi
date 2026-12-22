/**
 * Sembol evreni — tek kaynak (spec docs/specs/2026-12-22-hiz-siniri-g5.md kapsam 3).
 *
 * Dış servise (Yahoo, İş Yatırım) giden kimliksiz uçlar yalnız `BIST_SYMBOLS` listesindeki
 * sembolü kabul eder; rastgele sembolle dış çağrı ve sınırsız önbellek büyümesi kapanır.
 * Listede olmayan yeni halka arzlarda analiz panelleri `LISTE_DISI_METNI` gösterir
 * (kullanıcı kararı 2026-12-22); liste aylık güncellenir (envanter).
 *
 * İstemci bileşenleri de bu modülü içe aktarır (metin) — Node API'si kullanılmaz.
 */

import { BIST_SYMBOLS } from '@/types';

export const BIST_KUMESI: ReadonlySet<string> = new Set<string>(BIST_SYMBOLS);

/** Evren dışı sembolde uçların 400 gövdesindeki ayırt edici kod. */
export const EVREN_DISI_KODU = 'evren_disi' as const;

/** Hisse detay panellerinde evren dışı sembol için tek ortak metin. */
export const LISTE_DISI_METNI =
  'Bu sembol henüz uygulamanın hisse listesinde değil; analiz panelleri liste güncellenince açılır.';

/** Trim + büyük harf + sondaki `.IS` silinir (`lib/yahoo.ts` normalizeSymbol kuralı); evrendeyse sembol, değilse `null`. */
export function bistSembolu(x: unknown): string | null {
  if (typeof x !== 'string') return null;
  const s = x.trim().toUpperCase().replace(/\.IS$/, '');
  return s && BIST_KUMESI.has(s) ? s : null;
}

/** 400 `{ error: 'evren_disi' }` — dış çağrı ve önbellek yazımı yapılmadan döner. */
export function evrenDisiYaniti(): Response {
  return new Response(JSON.stringify({ error: EVREN_DISI_KODU }), {
    status: 400,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
