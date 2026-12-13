import type { MetadataRoute } from 'next';
import { BIST_SYMBOLS } from '@/types';

export default function sitemap(): MetadataRoute.Sitemap {
  // Canlı alan adı (app/layout.tsx metadataBase ile aynı kaynak); fonksiyon içinde okunur ki test edilebilsin.
  // Sondaki '/' kırpılır: 'https://x.com/' + '/giris' → çift eğik çizgi olmasın.
  const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://bistai.vercel.app').replace(/\/$/, '');
  const now = new Date();

  // Statik sayfalar. Kök ('/') listelenmez: her zaman /giris ya da /bugun'a 307 döner.
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/tarama`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/makro`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/haberler`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/backtesting`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/topluluk`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/fiyatlandirma`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/giris`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/kayit`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];

  // Tüm BIST hisse detay sayfaları
  const stockRoutes: MetadataRoute.Sitemap = BIST_SYMBOLS.map((sembol) => ({
    url: `${BASE_URL}/hisse/${sembol}`,
    lastModified: now,
    changeFrequency: 'daily' as const,
    priority: 0.6,
  }));

  return [...staticRoutes, ...stockRoutes];
}
