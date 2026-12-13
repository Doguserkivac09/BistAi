import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Giriş Yap',
  description: 'Investable Edge hesabınıza giriş yapın; takip listenizi, portföyünüzü ve tarama bulgularını görün.',
};

export default function GirisLayout({ children }: { children: React.ReactNode }) {
  return children;
}
