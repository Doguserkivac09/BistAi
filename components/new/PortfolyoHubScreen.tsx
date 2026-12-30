'use client';

/**
 * "Portföyüm" hub kabuğu. Sekmeler: Özet (`PortfoyumScreen`, K2 — K3 Faz B) · Takip Listem · Alarmlar · Sinyal Takip
 * (eski liquid glass sekmeler, `portfoyum/EskiSekmeler.tsx`; yalnız seçilince yüklenir, `next/dynamic`).
 * Başlık + hap sekme seçici: `portfoyum/HubBasligi.tsx` (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz B madde 1).
 */

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { PortfoyumScreen } from '@/components/new/PortfoyumScreen';
import type { HubTab } from '@/lib/portfolyo-sekmeleri';
import { HubBasligi } from '@/components/new/portfoyum/HubBasligi';

const TakipListemTab = dynamic(() => import('@/components/new/portfoyum/EskiSekmeler').then((m) => m.TakipListemTab));
const AlarmlarTab = dynamic(() => import('@/components/new/portfoyum/EskiSekmeler').then((m) => m.AlarmlarTab));
const SinyalTakipTab = dynamic(() => import('@/components/new/portfoyum/EskiSekmeler').then((m) => m.SinyalTakipTab));

// ── Hub kabuğu ──────────────────────────────────────────────────────────────
// Sekmeler: lib/portfolyo-sekmeleri.ts. `?tab=` derin bağlantısı sunucu sayfasında beyaz listeyle
// çözülüp `initialTab` olarak gelir; ilk boyamada doğru sekme açılır (Özet boşuna istek başlatmaz).
// K3 Faz B (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md): başlık + hap sekme seçici `portfoyum/HubBasligi` (K2);
// /portfolyo K2 zeminini alır (`k2EkraniMi`). Bu dosya Faz C'ye kadar K2 listesinin dışında: eski sekmeler
// (Takip Listem, Alarmlar, Sinyal Takip; `portfoyum/EskiSekmeler.tsx`) olduğu gibi, `dark` kapsamında gömülür (K2 koyu
// zemininde okunur kalsın).
export function PortfolyoHubScreen({ initialTab = 'ozet' }: { initialTab?: HubTab }) {
  const [tab, setTab] = useState<HubTab>(initialTab);

  return (
    <div className="relative min-h-full overflow-clip">
      <div className="mx-auto w-full max-w-[1120px] px-5 lg:px-7">
        <HubBasligi etkin={tab} onSec={setTab} />
      </div>
      {tab === 'ozet' ? (
        <PortfoyumScreen />
      ) : (
        // `.dark .ie-*` seçicileri torun ister: `dark` dış sarmalayıcıda.
        <div className="dark mt-3">
          <div className="ie-ambient relative min-h-full overflow-hidden">
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div className="absolute -left-[50px] -top-[50px] h-[250px] w-[280px] blur-[24px]" style={{ background: 'radial-gradient(circle,rgba(107,111,245,0.18),rgba(107,111,245,0) 68%)' }} />
              <div className="absolute -right-[60px] -top-[30px] h-[230px] w-[280px] blur-[26px]" style={{ background: 'radial-gradient(circle,rgba(22,163,91,0.18),rgba(22,163,91,0) 66%)' }} />
            </div>
            <div className="relative px-6 py-5 lg:px-7 lg:py-[22px]">
              {tab === 'takip' && <TakipListemTab />}
              {tab === 'alarmlar' && <AlarmlarTab />}
              {tab === 'sinyal' && <SinyalTakipTab />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
