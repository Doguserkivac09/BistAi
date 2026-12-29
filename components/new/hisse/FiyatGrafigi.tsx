'use client';

/**
 * K2 fiyat grafiği (referans 2. telefon "C"): yeşil çizgi + yeşilden şeffafa alan, sağda yuvarlak
 * adımlı fiyat ekseni, ince ızgara, son noktada fiyat + zaman balonu; altında 1G 1H 1A 3A 1Y Tümü
 * hapları (seçili = mavi). Yeşil = gerçekleşmiş seri (K1 kararı 1); düşüşte kırmızı. Yön tabanı 1G'de önceki
 * işlem gününün kapanışı (başlıktaki değişimle aynı, `taban`), diğer aralıklarda serinin ilk değeri. Geometri saf: `lib/hisse/grafik.ts`; seri `lib/hisse/aralik.ts`.
 * Durumlar: yükleniyor (iskelet), alınamadı (hata ≠ boş, M4), veri yok.
 */

import { useId, useMemo } from 'react';
import { eksenOlcegi, grafikYollari, seriDusuyor, yAt } from '@/lib/hisse/grafik';
import { HISSE_ARALIKLARI, type GrafikSerisi, type HisseAraligi } from '@/lib/hisse/aralik';
import { sayiMetni } from '@/lib/k1-bicim';
import { fiyatMetni } from '@/lib/hisse/bicim';

const VB_GENISLIK = 300;
const UST = 30; // balon için üst boşluk (px)
const ALT = 4;

export function FiyatGrafigi({
  seri,
  durum,
  aralik,
  onAralik,
  etiket,
  yukseklik = 168,
  taban = null,
}: {
  seri: GrafikSerisi;
  durum: 'yukleniyor' | 'tamam' | 'hata';
  aralik: HisseAraligi;
  onAralik: (a: HisseAraligi) => void;
  /** Ekran okuyucu adı, ör. "THYAO fiyatı, son işlem günü". */
  etiket: string;
  yukseklik?: number;
  /** Renk yönü tabanı (1G: önceki işlem günü kapanışı); yoksa serinin ilk değeri. */
  taban?: number | null;
}) {
  const kimlik = useId().replace(/:/g, '');
  const cizim = yukseklik - UST - ALT;
  const olcek = useMemo(() => eksenOlcegi(seri.degerler), [seri.degerler]);
  const yol = useMemo(
    () => (olcek ? grafikYollari(seri.degerler, { genislik: VB_GENISLIK, yukseklik: cizim }, olcek) : null),
    [seri.degerler, olcek, cizim],
  );
  const son = seri.degerler[seri.degerler.length - 1];
  const dusus = seriDusuyor(seri.degerler, taban);
  const renk = dusus ? 'var(--k2-kirmizi)' : 'var(--k2-yesil)';
  const ondalik = olcek && olcek.adimlar.length > 1 && olcek.adimlar[1]! - olcek.adimlar[0]! < 1 ? 2 : 0;
  const sonY = yol?.son ? UST + yol.son.y : null;

  return (
    <div>
      <div className="flex" style={{ height: yukseklik }}>
        <div className="relative min-w-0 flex-1">
          {durum === 'yukleniyor' ? (
            <div className="absolute inset-x-0 bottom-1 animate-pulse rounded-[10px] bg-k2-kart" style={{ top: UST }} />
          ) : durum === 'hata' || !yol?.cizgi || !olcek ? (
            <div className="flex h-full items-center text-[13px] text-k2-t2">
              {durum === 'hata' ? 'Grafik verisi şu an alınamadı.' : 'Grafik için veri yok.'}
            </div>
          ) : (
            <>
              <svg
                viewBox={`0 0 ${VB_GENISLIK} ${yukseklik}`}
                preserveAspectRatio="none"
                className="block h-full w-full"
                role="img"
                aria-label={`${etiket}; son ${fiyatMetni(son)}${seri.sonZamanMetni ? `, ${seri.sonZamanMetni}` : ''}`}
              >
                <defs>
                  <linearGradient id={`k2-alan-${kimlik}`} x1="0" y1={UST} x2="0" y2={yukseklik - ALT} gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor={`rgb(${renk})`} stopOpacity="0.62" />
                    <stop offset="0.55" stopColor={`rgb(${renk})`} stopOpacity="0.22" />
                    <stop offset="1" stopColor={`rgb(${renk})`} stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {[0.2, 0.4, 0.6, 0.8].map((x) => (
                  <line key={x} x1={x * VB_GENISLIK} x2={x * VB_GENISLIK} y1={UST} y2={UST + cizim} stroke="rgb(var(--k2-cizgi))" strokeOpacity="0.55" vectorEffect="non-scaling-stroke" />
                ))}
                {olcek.adimlar.map((a, i) => (
                  <line
                    key={a}
                    x1="0"
                    x2={VB_GENISLIK}
                    y1={UST + yAt(a, olcek, cizim)}
                    y2={UST + yAt(a, olcek, cizim)}
                    stroke="rgb(var(--k2-cizgi))"
                    strokeDasharray={i === 0 ? undefined : '3 4'}
                    strokeOpacity={i === 0 ? 1 : 0.9}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <g transform={`translate(0 ${UST})`}>
                  <path d={yol.alan} fill={`url(#k2-alan-${kimlik})`} />
                  <path
                    d={yol.cizgi}
                    fill="none"
                    stroke={`rgb(${renk})`}
                    strokeWidth={2.2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    style={{ filter: `drop-shadow(0 0 3px rgb(${renk} / 0.55))` }}
                  />
                </g>
              </svg>
              {sonY != null && (
                <>
                  <span
                    aria-hidden
                    className="absolute h-[8px] w-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ left: '100%', top: sonY, background: dusus ? `rgb(${renk})` : 'rgb(var(--k2-camgobegi))', boxShadow: `0 0 8px 2px rgb(${renk} / 0.55)` }}
                  />
                  <div
                    aria-hidden
                    className="absolute rounded-[9px] border border-k2-kenar bg-k2-balon px-2.5 py-[5px] text-center shadow-[0_6px_18px_-6px_rgb(0_0_0/0.8)]"
                    style={{ right: 14, top: Math.min(Math.max(sonY - 24, 0), yukseklik - 44) }}
                  >
                    <div className="text-[13.5px] font-bold leading-[1.25] tabular-nums text-k2-ink">{fiyatMetni(son)}</div>
                    {seri.sonZamanMetni && <div className="text-[11px] leading-[1.3] tabular-nums text-k2-t2">{seri.sonZamanMetni}</div>}
                  </div>
                </>
              )}
            </>
          )}
        </div>
        <div aria-hidden className="relative w-[54px] shrink-0">
          {durum === 'tamam' && olcek && yol?.cizgi &&
            olcek.adimlar.map((a) => (
              <span
                key={a}
                className="absolute left-[28px] -translate-y-1/2 text-[12.5px] font-medium tabular-nums text-k2-ink/85"
                style={{ top: UST + yAt(a, olcek, cizim) }}
              >
                {sayiMetni(a, ondalik)}
              </span>
            ))}
        </div>
      </div>

      <div className="mt-2.5 flex pr-[54px]">
        <div role="group" aria-label="Grafik aralığı" className="flex flex-1 items-center justify-between">
          {HISSE_ARALIKLARI.map((a) => {
            const secili = a.key === aralik;
            return (
              <button
                key={a.key}
                type="button"
                aria-pressed={secili}
                aria-label={`${a.label}: ${a.ad}`}
                onClick={() => onAralik(a.key)}
                className={`flex h-[25px] min-w-[46px] items-center justify-center rounded-full px-3 text-[14px] tabular-nums transition-colors ${
                  secili
                    ? 'border border-k2-vurgu/80 bg-k2-aralik font-semibold text-k2-ink shadow-[0_0_14px_-3px_rgb(var(--k2-vurgu)/0.75)]'
                    : 'border border-transparent font-medium text-k2-ink/80 hover:text-k2-ink'
                }`}
              >
                {a.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
