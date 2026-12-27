import Link from 'next/link';

/**
 * Konu etiketi: küçük mavi hap (`k1-bilgi` / `k1-bilgi-zemin`). Konu ya da tür söyler;
 * yön, hüküm ya da güç bildirmez (İ1; renk her zaman aynı mavi). `href` verilirse aynı hap
 * bağlantı olur (ör. konu → ilgili Emtia sekmesi).
 */
const SINIF = 'inline-flex items-center rounded-full bg-k1-bilgi-zemin px-2.5 py-0.5 text-[12px] font-semibold leading-[1.6] text-k1-bilgi';

export function KonuEtiketi({ children, href }: { children: React.ReactNode; href?: string }) {
  if (href) {
    return (
      <Link href={href} className={`${SINIF} hover:underline`}>
        {children}
      </Link>
    );
  }
  return <span className={SINIF}>{children}</span>;
}
