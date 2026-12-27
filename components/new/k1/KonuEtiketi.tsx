/**
 * Konu etiketi: küçük mavi hap (`k1-bilgi` / `k1-bilgi-zemin`). Konu ya da tür söyler;
 * yön, hüküm ya da güç bildirmez (İ1; renk her zaman aynı mavi).
 */
export function KonuEtiketi({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-k1-bilgi-zemin px-2.5 py-0.5 text-[12px] font-semibold leading-[1.6] text-k1-bilgi">
      {children}
    </span>
  );
}
