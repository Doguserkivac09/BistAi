import { alanYolu, sparkYolu } from '@/lib/grafik/yol';

/**
 * Alan grafiği: çizgi + %7 dolgu (koyu temada %12). Altında kaynak ve son veri zamanı yazar
 * (İ2); seans içinde "gecikmeli" eklenir. Tazelik metni çağıranın veri zamanından türetilir,
 * sabit yazılmaz. Etkileşimli grafik gerekiyorsa `InteractiveChart.tsx` (Hisse) kullanılır.
 */
const RENK = { artis: 'text-k1-up', dusus: 'text-k1-down', notr: 'text-k1-t2' } as const;
const GENISLIK = 600;

export function AlanGrafik({
  degerler,
  yukseklik = 180,
  yon = 'notr',
  kaynak,
  sonVeri,
  seansAcik = false,
  etiket,
}: {
  degerler: readonly number[];
  yukseklik?: number;
  /** Yalnız fiyat serisinde yön rengi; diğerleri `notr`. */
  yon?: keyof typeof RENK;
  /** Ör. "Yahoo Finance". */
  kaynak: string;
  /** Son verinin zamanı, ör. "22 Ara 18:10"; bilinmiyorsa `null` → "son veri zamanı bilinmiyor". */
  sonVeri: string | null;
  seansAcik?: boolean;
  /** Ekran okuyucu için grafik adı, ör. "BIST 100, son 1 hafta". */
  etiket: string;
}) {
  const boyut = { genislik: GENISLIK, yukseklik, pay: 2 };
  const cizgi = sparkYolu(degerler, boyut);
  const alan = alanYolu(degerler, boyut);
  const dipnot = [
    `Kaynak: ${kaynak}`,
    sonVeri ? `son veri ${sonVeri}` : 'son veri zamanı bilinmiyor',
    seansAcik ? 'gecikmeli' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <figure className="w-full">
      {cizgi ? (
        <svg
          viewBox={`0 0 ${GENISLIK} ${yukseklik}`}
          preserveAspectRatio="none"
          className={`block w-full ${RENK[yon]}`}
          style={{ height: yukseklik }}
          role="img"
          aria-label={etiket}
        >
          <path d={alan} fill="currentColor" className="opacity-[.07] dark:opacity-[.12]" />
          <path
            d={cizgi}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : (
        <div className="flex items-center text-[13px] text-k1-t2" style={{ height: yukseklik }}>
          Grafik için veri yok
        </div>
      )}
      <figcaption className="mt-2 text-[12px] leading-[1.5] text-k1-t2">{dipnot}</figcaption>
    </figure>
  );
}
