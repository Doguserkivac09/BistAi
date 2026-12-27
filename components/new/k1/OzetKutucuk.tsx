/**
 * Özet kutucukları: 2 sütunlu ızgara, `k1-fill` zemin, 14px köşe. Kutucuk kenarlıksız;
 * K1'de tek "yüzey" budur (kart yok). Risk ölçüsü getiriyle aynı ızgarada, aynı boyutta (İ4).
 */
export function OzetIzgara({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`grid grid-cols-2 gap-2.5 ${className}`}>{children}</div>;
}

export function OzetKutucuk({
  etiket,
  deger,
  alt,
}: {
  /** Ne olduğu, ör. "Son 240 işlem günü getiri". */
  etiket: string;
  /** Biçimlenmiş değer ya da `<Degisim>`; eksikse `null` → "veri yok". */
  deger: React.ReactNode | null;
  alt?: string;
}) {
  return (
    <div className="rounded-[14px] bg-k1-fill px-4 py-3.5">
      <p className="text-[13px] leading-[1.4] text-k1-t2">{etiket}</p>
      <p className="mt-1 font-k1-rakam text-[20px] font-semibold tabular-nums text-k1-ink">
        {deger ?? <span className="text-[15px] font-normal text-k1-t2">veri yok</span>}
      </p>
      {alt && <p className="mt-0.5 text-[12px] leading-[1.4] text-k1-t2">{alt}</p>}
    </div>
  );
}
