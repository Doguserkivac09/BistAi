/**
 * K2 ortak kart parçaları (docs/specs/2026-12-29-k2-hisse-detay.md F; K3 ile ortak, docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md
 * "K2 ortak parçalar"; eskiden components/new/hisse/ortak.tsx): referanstaki
 * istatistik kutusunun dili — ince kenarlı, yuvarlatılmış koyu kart; başlık, etiket–değer satırı,
 * dipnot. Rakamlar `tabular-nums`. Yalnız `k2-*` token'ları (lib/k2.ts).
 */

import type { ReactNode } from 'react';

export function Kart({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-3.5 ${className}`}>{children}</section>;
}

export function KartBasligi({ children, ek }: { children: ReactNode; ek?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h2 className="text-[15px] font-semibold text-k2-ink">{children}</h2>
      {ek && <span className="text-[12px] text-k2-t3">{ek}</span>}
    </div>
  );
}

/** Etiket solda, değer sağda; altında isteğe bağlı küçük açıklama. */
export function BilgiSatiri({ etiket, deger, alt, degerSinifi = 'text-k2-ink' }: {
  etiket: ReactNode;
  deger: ReactNode;
  alt?: ReactNode;
  degerSinifi?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-k2-cizgi py-2.5 first:border-t-0 first:pt-1">
      <div className="min-w-0">
        <div className="text-[13px] leading-[1.35] text-k2-t2">{etiket}</div>
        {alt && <div className="mt-0.5 text-[11.5px] leading-[1.35] text-k2-t3">{alt}</div>}
      </div>
      <div className={`shrink-0 text-right text-[14px] font-semibold tabular-nums ${degerSinifi}`}>{deger}</div>
    </div>
  );
}

export function Dipnot({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`text-[11.5px] leading-[1.45] text-k2-t3 ${className}`}>{children}</p>;
}

/** Veri durumu (yok / alınamadı / lisanslı) için tek satırlık kart. */
export function DurumKarti({ children }: { children: ReactNode }) {
  return (
    <Kart>
      <p className="text-[14px] leading-[1.5] text-k2-t2">{children}</p>
    </Kart>
  );
}

/** Yükleniyor iskeleti (K2 kart rengi). */
export function Iskelet({ yukseklik }: { yukseklik: number }) {
  return <div className="animate-pulse rounded-[14px] border border-k2-kenar bg-k2-kart" style={{ height: yukseklik }} />;
}
