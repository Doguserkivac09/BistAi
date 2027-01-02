import Link from 'next/link';

/**
 * Ana Sayfa (Bugün) bölümlerinin ortak küçük parçaları — K2 dili (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md
 * Faz A). Yalnız `k2-*` token'ları. İskelet ve hata/boş metinleri (`Iskelet`, `HataMetni`, `BosMetni`) K3 Faz B'de
 * `components/new/k2/durum.tsx`'e indi (Portföy ile ortak).
 */

/** Bölüm içeriğini taşıyan K2 kartı (ince kenar, koyu zemin). */
export function BolumKarti({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-1.5">{children}</div>;
}

/** Bölüm içindeki alt liste başlığı (h3), sağda ölçü/kaynak notu. */
export function AltBaslik({ children, not }: { children: React.ReactNode; not?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pb-2 pt-5">
      <h3 className="shrink-0 text-[15px] font-semibold text-k2-ink">{children}</h3>
      {not && <span className="min-w-0 text-right text-[12px] text-k2-t3">{not}</span>}
    </div>
  );
}

/** Listenin altındaki küçük açıklama (ölçü tanımı, kaynak). */
export function ListeNotu({ children }: { children: React.ReactNode }) {
  return <p className="pt-2 text-[12px] leading-[1.5] text-k2-t3">{children}</p>;
}

export function TumuBaglantisi({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="mt-2.5 inline-block text-[14px] font-semibold text-k2-ink hover:underline">
      {children} <span aria-hidden>→</span>
    </Link>
  );
}
