import { Suspense } from 'react';
import type { Metadata } from 'next';
import { PiyasaScreen } from '@/components/new/PiyasaScreen';

export const metadata: Metadata = {
  title: 'Piyasa | bistAI',
  description: 'Makro göstergeler (USD/TRY, altın, brent, faiz, enflasyon) ve sektör performansı — tek ekranda.',
};

/**
 * PiyasaScreen sekmeyi `useSearchParams` ile URL'den türetir (spec 2026-12-22-piyasa-buyuk-resim Faz 1b B1). Suspense
 * sarmalı statik kabuğu korur (sayfa dinamikleşmez); istemci adresi okuyana kadar iskelet görünür.
 */
function PiyasaIskelet() {
  return (
    <div className="px-6 py-5 lg:px-7 lg:py-[22px]">
      <h1 className="text-[25px] font-extrabold tracking-[-0.03em] text-ink lg:text-[27px]">Piyasa</h1>
      <div className="mt-3.5 h-[46px] animate-pulse rounded-[10px] bg-fill" />
      <div className="mt-4 flex flex-col gap-3.5">
        {[0, 1, 2].map((i) => <div key={i} className="ie-glass h-[160px] animate-pulse rounded-[16px]" />)}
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
