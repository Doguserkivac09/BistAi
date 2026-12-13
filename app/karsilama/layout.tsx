import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Hoş geldin',
  description: 'Risk toleransını ve ilgi alanlarını seç.',
};

export default function KarsilamaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
