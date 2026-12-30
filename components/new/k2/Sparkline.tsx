import { useId } from 'react';
import { alanYolu, noktaKonumu, sparkYolu } from '@/lib/grafik/yol';
import type { DegisimYonu } from '@/lib/bicim-cekirdek';

/**
 * K2 küçük çizgi grafik (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "K2 ortak parçalar"): referanstaki
 * Radarım satırı gibi yeşil/kırmızı çizgi ve altında solan dolgu. Yol `lib/grafik/yol.ts` (testli); tek K2
 * sparkline budur, `k1/Sparkline` kullanılmaz. Renk yalnız fiyat serisinin kendi penceresindeki yönü (`yon`);
 * fiyat dışı seri `notr`. Dekoratif: değer ve değişim yanındaki metinde yazılı, ekran okuyucudan gizli.
 * `isaretler`: çizgi üstünde nokta işareti konacak sıralar (Portföy: alış günleri, K3 Faz B kabul 13; anlamı metinde yazılı).
 */
const RENK: Record<DegisimYonu, string> = { artis: 'text-k2-yesil', dusus: 'text-k2-kirmizi', notr: 'text-k2-t3' };

export function Sparkline({
  degerler,
  genislik = 96,
  yukseklik = 34,
  yon = 'notr',
  dolgu = true,
  isaretler = [],
  className = '',
}: {
  degerler: readonly number[];
  genislik?: number;
  yukseklik?: number;
  yon?: DegisimYonu;
  /** Çizginin altında solan alan (referans). */
  dolgu?: boolean;
  /** Nokta işareti konacak sıralar (`degerler` içinde). */
  isaretler?: readonly number[];
  className?: string;
}) {
  const id = `k2sp-${useId().replace(/:/g, '')}`;
  // İşaretli çizgide kenar payı büyür (uçtaki nokta kırpılmasın); işaretsiz görünüm değişmez.
  const boyut = { genislik, yukseklik, pay: isaretler.length > 0 ? 4 : 2 };
  const cizgi = sparkYolu(degerler, boyut);
  if (!cizgi) return <span className={`inline-block ${className}`} style={{ width: genislik, height: yukseklik }} aria-hidden />;
  return (
    <svg width={genislik} height={yukseklik} viewBox={`0 0 ${genislik} ${yukseklik}`} className={`${RENK[yon]} ${className}`} aria-hidden focusable="false">
      {dolgu && (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.32} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={alanYolu(degerler, boyut)} fill={`url(#${id})`} stroke="none" />
        </>
      )}
      <path d={cizgi} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      {isaretler.map((i) => {
        const p = noktaKonumu(degerler, boyut, i);
        return p ? <circle key={i} data-alis="" cx={p[0]} cy={p[1]} r={2.8} className="fill-k2-ink stroke-k2-kart" strokeWidth={1.4} /> : null;
      })}
    </svg>
  );
}
