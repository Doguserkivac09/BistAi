'use client';

/**
 * "Portföyüm" hub kabuğu — K2 (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz B madde 1 ve Faz C).
 * Sekmeler: Özet (`PortfoyumScreen`) · Takip Listem (`portfoyum/TakipSekmesi`) · Alarmlar (`portfoyum/AlarmlarSekmesi`)
 * · Sinyal Takip (`portfoyum/SinyalTakipSekmesi`). Başlık + hap sekme seçici: `portfoyum/HubBasligi`.
 * Sekmeler lib/portfolyo-sekmeleri.ts; `?tab=` derin bağlantısı sunucu sayfasında beyaz listeyle çözülüp `initialTab`
 * olarak gelir (ilk boyamada doğru sekme, Özet boşuna istek başlatmaz). Özet dışındaki her sekme kendi modülünden
 * yalnız seçilince yüklenir (`next/dynamic`): Özet'in First Load'u bu kodu taşımaz.
 * K2 zemini ve `.k2` kapsamı kabuktan gelir (`k2EkraniMi('/portfolyo')`, `EskiEkranZemini`). Yalnız `k2-*` token'ları.
 */

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { PortfoyumScreen } from '@/components/new/PortfoyumScreen';
import type { HubTab } from '@/lib/portfolyo-sekmeleri';
import { HubBasligi } from '@/components/new/portfoyum/HubBasligi';
import { Iskelet } from '@/components/new/k2/durum';

function SekmeYukleniyor() {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-5 pt-9 lg:px-7">
      <Iskelet yukseklik={260} />
    </div>
  );
}

const TakipSekmesi = dynamic(() => import('@/components/new/portfoyum/TakipSekmesi').then((m) => m.TakipSekmesi), { loading: SekmeYukleniyor });
const AlarmlarSekmesi = dynamic(() => import('@/components/new/portfoyum/AlarmlarSekmesi').then((m) => m.AlarmlarSekmesi), { loading: SekmeYukleniyor });
const SinyalTakipSekmesi = dynamic(() => import('@/components/new/portfoyum/SinyalTakipSekmesi').then((m) => m.SinyalTakipSekmesi), { loading: SekmeYukleniyor });

export function PortfolyoHubScreen({ initialTab = 'ozet' }: { initialTab?: HubTab }) {
  const [tab, setTab] = useState<HubTab>(initialTab);

  return (
    <div className="relative min-h-full overflow-clip">
      <div className="mx-auto w-full max-w-[1120px] px-5 lg:px-7">
        <HubBasligi etkin={tab} onSec={setTab} />
      </div>
      {tab === 'ozet' && <PortfoyumScreen />}
      {tab === 'takip' && <TakipSekmesi />}
      {tab === 'alarmlar' && <AlarmlarSekmesi />}
      {tab === 'sinyal' && <SinyalTakipSekmesi />}
    </div>
  );
}
