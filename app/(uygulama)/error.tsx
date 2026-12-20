'use client';

/**
 * Grup düzeyi hata sınırı: kabuğun (layout) İÇİNDE — hata anında menü ve üst bar ekranda
 * kalır, kullanıcı başka sayfaya geçebilir. Ekrana özel `error.tsx`'ler (firsatlar, tarama,
 * hisse, portfolyo) önceliklidir. Kabuğun kendi hatası `app/error.tsx`'e düşer.
 */

import { useEffect } from 'react';
import Link from 'next/link';

export default function UygulamaHata({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[uygulamaHata]', error);
  }, [error]);

  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center px-6 text-center">
      <span aria-hidden className="mb-5 flex h-11 w-11 items-center justify-center rounded-[13px] bg-surface-dark">
        <span className="h-4 w-4 rounded-[4px] bg-t4" />
      </span>
      <h2 className="mb-2 text-[18px] font-extrabold tracking-[-0.02em] text-ink">Bu sayfa yüklenemedi</h2>
      <p className="mb-5 max-w-xs text-[13px] font-medium leading-[1.5] text-t2">
        Bir sorun oluştu; veri kaynağından ya da bizden kaynaklanıyor olabilir. Birkaç saniye
        sonra tekrar dene, sürerse bize bildir.
      </p>
      {error.digest && (
        <p className="-mt-3 mb-5 font-mono text-[11px] text-t3">Hata kodu: {error.digest}</p>
      )}
      <div className="flex gap-2">
        <button
          onClick={reset}
          className="rounded-[12px] bg-ink px-4 py-2 text-[13px] font-bold text-onink"
        >
          Tekrar dene
        </button>
        <Link href="/bugun" className="rounded-[12px] border border-hairline bg-panel px-4 py-2 text-[13px] font-semibold text-t2">
          Bugün&apos;e dön
        </Link>
      </div>
    </div>
  );
}
