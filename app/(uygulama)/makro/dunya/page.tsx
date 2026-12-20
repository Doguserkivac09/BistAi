import type { Metadata } from 'next';
import { DunyaGundemiScreen } from '@/components/new/DunyaGundemiScreen';

export const metadata: Metadata = {
  title: 'Dünya Gündemi | bistAI',
  description: 'Dünya gündemi: resmi kurum yayınları (Fed, ECB, Avrupa Komisyonu, EIA) ve kaynak durumu — günde 3 kez güncellenir.',
  alternates: { canonical: '/makro/dunya' },
};

export default function DunyaGundemiPage() {
  return <DunyaGundemiScreen />;
}
