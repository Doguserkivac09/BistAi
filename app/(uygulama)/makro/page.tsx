import { Suspense } from 'react';
import type { Metadata } from 'next';
import { PiyasaScreen } from '@/components/new/PiyasaScreen';

export const metadata: Metadata = {
  title: 'Piyasa | bistAI',
  description: 'Makro göstergeler (USD/TRY, altın, brent, faiz, enflasyon) ve sektör performansı — tek ekranda.',
};

/**
 * PiyasaScreen sekmeyi `useSearchParams` ile URL'den türetir (spec 2026-12-22-piyasa-buyuk-resim Faz 1b B1). Suspense
 * sarmalı statik kabuğu korur (sayfa dinamikleşmez); istemci adresi okuyana kadar iskelet görünür (K1, Faz 1c).
 */
function PiyasaIskelet() {
  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pb-10">
      <h1 className="pb-2 pt-6 font-k1-baslik text-[29px] font-bold leading-[1.15] tracking-[-0.8px] text-k1-ink">Piyasa</h1>
      <div className="h-[38px] border-b border-k1-cizgi" />
      <div className="mt-6 flex flex-col gap-4">
        {[0, 1, 2].map((i) => <div key={i} className="h-[120px] animate-pulse rounded-[14px] bg-k1-fill" />)}
      </div>
    </div>
  );
}

export default function PiyasaPage() {
  return (
    <Suspense fallback={<PiyasaIskelet />}>
      <PiyasaScreen />
    </Suspense>
  );
}
