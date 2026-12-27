import Link from 'next/link';

/**
 * Bugün ekranı (K1 Faz 2) bölümlerinin ortak küçük parçaları. Yalnız `k1-*` token'ları.
 * Hata ≠ boş: hata "şu an alınamadı" (`HataMetni`), boş veri dürüst boş metin (`BosMetni`).
 */

export function Iskelet({ yukseklik = 160 }: { yukseklik?: number }) {
  return <div className="mt-3 animate-pulse rounded-[14px] bg-k1-fill" style={{ height: yukseklik }} aria-hidden />;
}

export function HataMetni({ children }: { children: React.ReactNode }) {
  return <p className="border-b border-k1-cizgi py-4 text-[14px] text-k1-t2">{children}</p>;
}

export function BosMetni({ children }: { children: React.ReactNode }) {
  return <p className="border-b border-k1-cizgi py-4 text-[14px] text-k1-govde">{children}</p>;
}

/** Bölüm içindeki alt liste başlığı (h3), sağda ölçü/kaynak notu. */
export function AltBaslik({ children, not }: { children: React.ReactNode; not?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pb-1 pt-6">
      <h3 className="text-[16px] font-semibold text-k1-ink">{children}</h3>
      {not && <span className="shrink-0 text-[13px] text-k1-t2">{not}</span>}
    </div>
  );
}

/** Listenin altındaki küçük açıklama (ölçü tanımı, kaynak). */
export function ListeNotu({ children }: { children: React.ReactNode }) {
  return <p className="pt-2 text-[13px] leading-[1.5] text-k1-t2">{children}</p>;
}

export function TumuBaglantisi({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="mt-3 inline-block text-[15px] font-semibold text-k1-ink hover:underline">
      {children} <span aria-hidden>→</span>
    </Link>
  );
}
