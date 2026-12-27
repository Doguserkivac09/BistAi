import { sparkYolu } from '@/lib/grafik/yol';
import type { DegisimYonu } from '@/lib/k1-bicim';
import { YON_RENK } from './yon-renk';

/**
 * Küçük çizgi grafik — yalnız SVG çizer; yol `lib/grafik/yol.ts` `sparkYolu` (testli).
 * Renk yalnız fiyat serisinde yön verir (`yon`); diğer seriler `notr`. Dekoratiftir:
 * değer ve değişim yanındaki metinde yazılı olduğundan ekran okuyucudan gizlenir.
 */
export function Sparkline({
  degerler,
  genislik = 120,
  yukseklik = 32,
  yon = 'notr',
  className = '',
}: {
  degerler: readonly number[];
  genislik?: number;
  yukseklik?: number;
  yon?: DegisimYonu;
  className?: string;
}) {
  const yol = sparkYolu(degerler, { genislik, yukseklik, pay: 2 });
  if (!yol) return <span className={`inline-block ${className}`} style={{ width: genislik, height: yukseklik }} aria-hidden />;
  return (
    <svg
      width={genislik}
      height={yukseklik}
      viewBox={`0 0 ${genislik} ${yukseklik}`}
      className={`${YON_RENK[yon]} ${className}`}
      aria-hidden
      focusable="false"
    >
      <path d={yol} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
