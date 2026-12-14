import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isUnderMaintenance } from '@/lib/maintenance';

export const metadata: Metadata = {
  title: 'Yapay Zeka Portföyü — BistAI',
  description: '100.000₺ başlangıç sermayesiyle her hafta kararlar veren AI fon simülasyonu.',
};

// ⚠️ 2026-12-14: AI Portföyleri bakımda (lib/maintenance.ts `aiPortfoyler`) → hub'daki bakım
// ekranına 307. Eski tasarım sayfası; AppShell + eski Navbar çift kabuk olmasın diye burada
// bakım ekranı çizilmez. Bayrak `false` yapılınca sayfa aynen geri gelir.
export default function Layout({ children }: { children: React.ReactNode }) {
  if (isUnderMaintenance('aiPortfoyler')) redirect('/ai-portfoyler');
  return children;
}
