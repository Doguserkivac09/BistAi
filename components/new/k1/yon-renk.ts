import type { DegisimYonu } from '@/lib/k1-bicim';

/**
 * Yön → renk sınıfı, TEK KAYNAK (K1, docs/specs/2026-12-27-tasarim-k1.md; kullanıcı kararı 1).
 * Renk yalnız gerçekleşmiş fiyat değişiminde kullanılır; diğer her şey `notr`.
 *  - YON_RENK: grafik, çubuk, ≥ 18px rakam (`currentColor` / metin rengi)
 *  - YON_METIN: < 18px yazı (AA kontrast için `*-metin` tonları)
 *  - YON_DOLUM: çubuk dolumu (zemin)
 */
export const YON_RENK: Record<DegisimYonu, string> = {
  artis: 'text-k1-up',
  dusus: 'text-k1-down',
  notr: 'text-k1-t2',
};

export const YON_METIN: Record<DegisimYonu, string> = {
  artis: 'text-k1-up-metin',
  dusus: 'text-k1-down-metin',
  notr: 'text-k1-t2',
};

export const YON_DOLUM: Record<DegisimYonu, string> = {
  artis: 'bg-k1-up',
  dusus: 'bg-k1-down',
  notr: 'bg-k1-t2',
};
