import type { ReactNode } from 'react';

// K2 bölüm başlığı (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "K2 ortak parçalar"); eskiden k2/Liste.tsx içinde.

/** Bölüm başlığı: h2 (yanında isteğe bağlı rozet, `ek`), sağda küçük not ya da öğe ("Tümünü gör →"). */
export function BolumBasligi({ children, not, id, ek }: { children: ReactNode; not?: ReactNode; id?: string; ek?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 pb-2 pt-7">
      <div className="flex min-w-0 items-center gap-2.5">
        <h2 id={id} className="text-[18px] font-bold tracking-[-0.01em] text-k2-ink">{children}</h2>
        {ek}
      </div>
      {not && <span className="shrink-0 text-right text-[12px] text-k2-t3">{not}</span>}
    </div>
  );
}
