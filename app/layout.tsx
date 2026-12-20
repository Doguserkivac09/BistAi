import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ChromeGate } from '@/components/ChromeGate';
import { Toaster } from 'sonner';
import { PwaRegister } from '@/components/PwaRegister';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';
import { OnboardingBanner } from '@/components/OnboardingBanner';
import { ThemeProvider, THEME_INIT_SCRIPT } from '@/components/ThemeProvider';

// Yazı tipleri depodan (OFL, app/fonts/OFL.txt): derleme Google Fonts'a bağlı değil (2026-12-20, aralıklı
// Google Fonts indirme çökmesi). Kaynak google/fonts; değişken ağırlık, Latin + Latin-ext (Türkçe harfler) alt kümesi.
const inter = localFont({ src: './fonts/inter-var.woff2', weight: '100 900', variable: '--font-inter', display: 'swap' });
// Yeni modern-minimalist tasarım fontları (design_handoff_bistai)
const manrope = localFont({ src: './fonts/manrope-var.woff2', weight: '200 800', variable: '--font-manrope', display: 'swap' });
const jetbrains = localFont({ src: './fonts/jetbrains-mono-var.woff2', weight: '100 800', variable: '--font-jetbrains', display: 'swap' });

// metadataBase: OG url ve JSON-LD buna göre çözülür; canlı alan adı (sitemap.ts ile aynı kaynak).
// Sondaki '/' kırpılır (sitemap.ts ile aynı).
const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://bistai.vercel.app').replace(/\/$/, '');

export const viewport: Viewport = {
  themeColor: '#6366f1',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'Investable Edge — Kural Tabanlı BIST Taraması, Yapay Zekâ ile Açıklama',
    template: '%s | Investable Edge',
  },
  description: 'BIST hisselerini kural tabanlı teknik taramayla izleyin; bulguların ne anlama geldiğini yapay zekâ sade dille açıklar.',
  keywords: ['BIST', 'hisse senedi', 'teknik analiz', 'sinyal', 'yapay zeka', 'borsa istanbul', 'borsa', 'yatırım'],
  authors: [{ name: 'Investable Edge' }],
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Investable Edge',
    startupImage: '/icons/apple-touch-icon.png',
  },
  icons: {
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    siteName: 'Investable Edge',
    title: 'Investable Edge — Kural Tabanlı BIST Taraması, Yapay Zekâ ile Açıklama',
    description: 'BIST hisselerini kural tabanlı teknik taramayla izleyin; bulguların ne anlama geldiğini yapay zekâ sade dille açıklar.',
    url: BASE_URL,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Investable Edge — Kural Tabanlı BIST Taraması, Yapay Zekâ ile Açıklama',
    description: 'BIST hisselerini kural tabanlı teknik taramayla izleyin; bulguların ne anlama geldiğini yapay zekâ sade dille açıklar.',
  },
  robots: { index: true, follow: true },
  // Kökte canonical yok: buradaki '/' her alt sayfaya miras kalıp onları 307 dönen köke
  // işaret ettiriyordu. Kendi canonical'ı olmayan sayfa kendi adresini gösterir (D-1).
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        {/* Tema FOUC önleyici — paint'ten önce .dark sınıfını uygular */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={`${inter.variable} ${manrope.variable} ${jetbrains.variable} antialiased min-h-screen bg-background text-text-primary flex flex-col`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: 'Investable Edge',
              url: BASE_URL,
              description: 'BIST hisse senetleri için kural tabanlı teknik tarama ve yapay zekâ ile açıklama platformu.',
              applicationCategory: 'FinanceApplication',
              operatingSystem: 'Web',
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' },
              inLanguage: 'tr',
            }),
          }}
        />
        <ThemeProvider>
          <PwaRegister />
          <ChromeGate><PwaInstallBanner /></ChromeGate>
          <ChromeGate><OnboardingBanner /></ChromeGate>
          <ChromeGate><Navbar /></ChromeGate>
          <div className="flex-1">
            {children}
          </div>
          <ChromeGate><Footer /></ChromeGate>
        </ThemeProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: 'hsl(var(--surface))',
              border: '1px solid hsl(var(--border))',
              color: 'hsl(var(--text-primary))',
            },
          }}
          richColors
          closeButton
        />
        </body>
    </html>
  );
}
