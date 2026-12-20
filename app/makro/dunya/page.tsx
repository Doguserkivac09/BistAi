import type { Metadata } from 'next';
import { AppShell } from '@/components/new/AppShell';
import { DunyaGundemiScreen } from '@/components/new/DunyaGundemiScreen';

export const metadata: Metadata = {
  title: 'Dünya Gündemi | bistAI',
  description: 'Dünya gündemi: resmi kurum açıklamaları (Fed, ECB, Avrupa Komisyonu, EIA) ve kaynak durumu — günde 3 kez güncellenir.',
};

export default function DunyaGundemiPage() {
  return (
    <AppShell>
      <DunyaGundemiScreen />
    </AppShell>
  );
}
