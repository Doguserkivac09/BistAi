/** Bölüm başlığı: h2 18px Inter Display, sağda küçük tazelik notu (ör. "son kayıt"). */
export function BolumBasligi({ children, not, id }: { children: React.ReactNode; not?: string | null; id?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pb-1 pt-8">
      <h2 id={id} className="font-k1-baslik text-[18px] font-bold tracking-[-0.3px] text-k1-ink">
        {children}
      </h2>
      {not && <span className="shrink-0 text-[13px] text-k1-t2">{not}</span>}
    </div>
  );
}
