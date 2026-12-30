import type { ReactNode } from 'react';

/**
 * K2 veri durumu parçaları — iskelet, hata ve boş metin (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "K2 ortak
 * parçalar"; K3 Faz B'de Bugün `bugun/ortak.tsx` ve Portföy kopyaları buraya indi). Hata ≠ boş: hata "şu an alınamadı"
 * (`HataMetni`, ikincil renk), boş veri dürüst boş metin (`BosMetni`). `k2/ortak.tsx` yalnız `Iskelet`'i yeniden dışa açar (Hisse sekmeleri).
 * Yalnız `k2-*` token'ları.
 */

/** Yükleniyor iskeleti (K2 kart rengi; dekoratif, ekran okuyucudan gizli). Bugün, Hisse Detay ve Portföy ortak. */
export function Iskelet({ yukseklik }: { yukseklik: number }) {
  return <div className="animate-pulse rounded-[14px] border border-k2-kenar bg-k2-kart" style={{ height: yukseklik }} aria-hidden />;
}

/** Hata ≠ boş: okuma hatası "şu an alınamadı" metniyle (ikincil renk). */
export function HataMetni({ children }: { children: ReactNode }) {
  return <p className="rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-3.5 text-[14px] text-k2-t2">{children}</p>;
}

/** Boş veri: dürüst boş metin (birincil renk). */
export function BosMetni({ children }: { children: ReactNode }) {
  return <p className="rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-3.5 text-[14px] text-k2-ink">{children}</p>;
}
