import Link from 'next/link';

/**
 * Sayfa başlığı: üst satır (eyebrow), h1 (Inter Display 29px), tek özet cümle, sağda tazelik.
 * Özet cümle kural tabanlı şablondan gelir (`lib/ozet-cumlesi/*`, `lib/k1-metinleri.ts`);
 * "AI" etiketi taşımaz. Tazelik metni veri zamanından türetilir (İ2), sabit yazılmaz.
 */
export function SayfaBasligi({
  ust,
  baslik,
  ozet,
  tazelik,
  geri,
}: {
  ust?: string;
  baslik: string;
  ozet?: string | null;
  tazelik?: string | null;
  /** Geri bağlantılı tür (detay sayfaları). */
  geri?: { href: string; label: string };
}) {
  return (
    <header className="pb-2 pt-6">
      {geri && (
        <Link href={geri.href} className="mb-3 inline-flex items-center gap-1 text-[14px] font-medium text-k1-t2 hover:text-k1-ink">
          <span aria-hidden>‹</span>
          {geri.label}
        </Link>
      )}
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          {ust && <p className="text-[14px] font-medium text-k1-t2">{ust}</p>}
          <h1 className="font-k1-baslik text-[29px] font-bold leading-[1.15] tracking-[-0.8px] text-k1-ink">{baslik}</h1>
        </div>
        {tazelik && <span className="shrink-0 font-k1-rakam text-[13px] tabular-nums text-k1-t2">{tazelik}</span>}
      </div>
      {ozet && <p className="mt-3 text-[15px] leading-[1.55] text-k1-govde">{ozet}</p>}
    </header>
  );
}
