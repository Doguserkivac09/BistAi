/**
 * K2 tasarım dili (docs/specs/2026-12-29-k2-hisse-detay.md; referans docs/tasarim/2026-12-k2/).
 * İlk ekran Hisse Detay. Token'lar yalnız `.k2` kapsamında (app/globals.css); kabuk hisse rotasında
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
]

/** K2 dosyalarında geçmemesi gereken kalıplar: K1 yasakları + `k1-*` token adları. */
export const K2_YASAK_KALIPLAR: readonly RegExp[] = [...K1_YASAK_KALIPLAR, /(?<![\w-])(?:text|bg|border|from|via|to|fill|stroke)-k1-/]

/** K2'ye geçmiş adresler: bugün yalnız hisse detay (`/hisse/<sembol>`). */
export function k2EkraniMi(yol: string): boolean {
  return /^\/hisse\/[^/]+\/?$/.test(yol.split(/[?#]/)[0] ?? '')
}
