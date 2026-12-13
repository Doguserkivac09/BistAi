import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Kayıt Ol',
  description: 'Investable Edge\'ye ücretsiz kaydolun; kural tabanlı BIST taramasını ve yapay zekâ ile açıklamaları görün.',
};

export default function KayitLayout({ children }: { children: React.ReactNode }) {
  return children;
}
