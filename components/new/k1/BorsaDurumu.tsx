'use client';

import { useEffect, useState } from 'react';
import { borsaDurumu } from '@/lib/bugun-ozet';

/**
 * Borsa durumu (kabuk üst barı; eski `MarketChip`'in K1 hâli). Kutusuz: küçük nokta + yazı.
 * Durum yazıyla söylenir, nokta yalnız ikinci kanal (renk tek başına anlam taşımaz).
 * İstemcide hesaplanır: sunucu saatiyle ilk boyamada farklı çıkabileceği için mount'a kadar
 * boş kalır (hydration uyuşmazlığı olmasın).
 */
export function BorsaDurumu() {
  const [d, setD] = useState<ReturnType<typeof borsaDurumu> | null>(null);
  useEffect(() => {
    setD(borsaDurumu());
    const t = setInterval(() => setD(borsaDurumu()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!d) return <div className="h-[20px] w-[86px]" aria-hidden />;
  return (
    <div className="flex items-center gap-2 font-sans text-[13px] font-medium text-k1-govde">
      <span className={`h-[7px] w-[7px] rounded-full ${d.acik ? 'bg-k1-up' : 'bg-k1-t2'}`} aria-hidden />
      {d.etiket}
    </div>
  );
}
