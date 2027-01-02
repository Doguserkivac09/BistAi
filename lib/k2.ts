/**
 * K2 tasarım dili (docs/specs/2026-12-29-k2-hisse-detay.md; referans docs/tasarim/2026-12-k2/).
 * İlk ekran Hisse Detay; K3 Faz A'da Ana Sayfa (/bugun), Faz B'de Portföy Özet, Faz C'de Portföy sekmeleri (/portfolyo;
 * docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md).
 * Token'lar yalnız `.k2` kapsamında (app/globals.css); kabuk K2 rotalarında mobil üst çubuğu gizler,
 * alt menüyü ve içerik zeminini K2'ye çevirir (`k2EkraniMi`). Saf; istemci güvenli.
 *
 * K2 dosyaları yalnız `k2-*` token'larını kullanır: sabit hex, `ie-glass`, `font-mono`, eski renk adları
 * ve `k1-*` adları yasak (denetim: lib/__tests__/hisse-k2-ekran.test.ts). Eski bileşenler (haber akışı,
 * fiyat alarmı, aracı kurum) olduğu gibi gömülür; ekran kökündeki `dark` sınıfı onları koyu gösterir.
 */

import { K1_YASAK_KALIPLAR } from '@/lib/k1-dosyalar'

export const K2_DOSYALAR: readonly string[] = [
  'components/new/HisseDetayScreen.tsx',
  'components/new/hisse/HisseSekmeleri.tsx',
  'components/new/hisse/FiyatGrafigi.tsx',
  'components/new/hisse/IstatistikKutusu.tsx',
  'components/new/hisse/OzetKarti.tsx',
  'components/new/hisse/GenelSekmesi.tsx',
  'components/new/hisse/FinansalSekmesi.tsx',
  'components/new/hisse/TakasSekmesi.tsx',
  'components/new/hisse/TeknikSekmesi.tsx',
  'components/new/hisse/ZamanDilimleriPaneli.tsx',
  'components/new/hisse/PortfoyeEkleModal.tsx',
  'components/new/hisse/useHisseVerisi.ts',
  'components/new/hisse/HaberlerSekmesi.tsx',
  // K2 ortak parçalar (hisse + K3)
  'components/new/k2/ortak.tsx',
  'components/new/k2/SembolLogosu.tsx',
  'components/new/k2/Sparkline.tsx',
  'components/new/k2/Degisim.tsx',
  'components/new/k2/Liste.tsx',
  'components/new/k2/GozlemMaddesi.tsx',
  'components/new/k2/ListeLogosu.tsx',
  'components/new/k2/BolumBasligi.tsx',
  'components/new/k2/durum.tsx',
  // K3 Faz A — Ana Sayfa (/bugun)
  'app/(uygulama)/bugun/page.tsx',
  'components/new/BugunScreen.tsx',
  'components/new/bugun/AnaBaslik.tsx',
  'components/new/bugun/HeroKart.tsx',
  'components/new/bugun/EndeksKutulari.tsx',
  'components/new/bugun/Radarim.tsx',
  'components/new/bugun/PortfoyBolumu.tsx',
  'components/new/bugun/PiyasadaBugun.tsx',
  'components/new/bugun/GozlemBolumleri.tsx',
  'components/new/bugun/ortak.tsx',
  // Bugün Faz A1 — masaüstü (≥ 1024 px) sinematik ağaç (docs/specs/2027-01-02-bugun-sinematik-akis.md)
  'components/new/bugun/sinematik/SinematikBugun.tsx',
  'components/new/bugun/sinematik/Kahraman.tsx',
  'components/new/bugun/sinematik/AltSerit.tsx',
  'components/new/bugun/sinematik/SeritSutunlari.tsx',
  'components/new/bugun/sinematik/ZamanCizelgesi.tsx',
  // K3 Faz B — Portföy (/portfolyo Özet)
  'components/new/portfoyum/HubBasligi.tsx',
  'components/new/PortfoyumScreen.tsx',
  'components/new/portfoyum/PortfoyKartlari.tsx',
  'components/new/portfoyum/PortfoyGrafigi.tsx',
  // K3 Faz C — Portföy hub'ı ve Takip Listem / Alarmlar / Sinyal Takip sekmeleri
  'components/new/PortfolyoHubScreen.tsx',
  'components/new/portfoyum/TakipSekmesi.tsx',
  'components/new/portfoyum/AlarmlarSekmesi.tsx',
  'components/new/portfoyum/SinyalTakipSekmesi.tsx',
  'components/new/portfoyum/sekmeOrtak.tsx',
]

/** K2 dosyalarında geçmemesi gereken kalıplar: K1 yasakları + `k1-*` token adları. */
export const K2_YASAK_KALIPLAR: readonly RegExp[] = [...K1_YASAK_KALIPLAR, /(?<![\w-])(?:text|bg|border|from|via|to|fill|stroke)-k1-/]

/**
 * K2'ye geçmiş adresler: hisse detay (`/hisse/<sembol>`), Ana Sayfa (`/bugun`, K3 Faz A) ve Portföy (`/portfolyo`,
 * K3 Faz B; `?tab=` sekmeleri de K2 zeminini alır; sekmeler Faz C'de K2'ye geçti).
 */
export function k2EkraniMi(yol: string): boolean {
  const y = yol.split(/[?#]/)[0] ?? ''
  return /^\/hisse\/[^/]+\/?$/.test(y) || /^\/(?:bugun|portfolyo)\/?$/.test(y)
}
