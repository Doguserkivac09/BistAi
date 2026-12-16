import type { Metadata } from 'next';
import { AppShell } from '@/components/new/AppShell';
import { AiPortfoyleriScreen } from '@/components/new/AiPortfoyleriScreen';
import { BakimEkrani } from '@/components/new/BakimEkrani';
import { isUnderMaintenance, AI_PORTFOY_BAKIM_BODY } from '@/lib/maintenance';

export const metadata: Metadata = {
  title: 'AI Portföyleri — BistAI',
  description: isUnderMaintenance('aiPortfoyler')
    ? AI_PORTFOY_BAKIM_BODY.title
    : 'Hedefine göre hazır model portföy setleri: Haftanın Seçimleri, Aegis, APEX. Sanal sermaye ile algoritmik stratejiler.',
};

// Yeni tasarım (açık tema) — AI Portföyleri. Detay sayfaları (apex/aegis) eski temada kalır.
// ⚠️ 2026-12-14: bakımda (lib/maintenance.ts `aiPortfoyler`). Ekran ve motorlar SİLİNMEDİ;
// bayrak `false` yapılınca aynen geri gelir. Metin API'nin 503 gövdesiyle ortak.
export default function AiPortfoylerPage() {
  if (isUnderMaintenance('aiPortfoyler')) {
    return (
      <AppShell>
        <BakimEkrani
          baslik={AI_PORTFOY_BAKIM_BODY.title}
          aciklama={AI_PORTFOY_BAKIM_BODY.message}
          alternatifler={[
            { href: '/fonlar', label: 'Fonlar', not: 'risk-ayarlı karşılaştırma' },
            { href: '/makro', label: 'Piyasa', not: 'sektör · emtia · gündem' },
            { href: '/bugun', label: 'Bugün', not: 'genel görünüm' },
          ]}
        />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <AiPortfoyleriScreen />
    </AppShell>
  );
}
