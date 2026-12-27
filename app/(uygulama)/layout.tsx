import localFont from 'next/font/local';
import { AppShell } from '@/components/new/AppShell';

// K1 yazı tipleri (docs/specs/2026-12-27-tasarim-k1.md "Font yükleme"; OFL, app/fonts/OFL.txt).
// Yalnız bu grupta yüklenir: giriş/kayıt/karşılama bu dosyaları indirmez. Tailwind sınıfları
// `font-k1-baslik` ve `font-k1-serif` (tailwind.config.js). Serif yalnız BuyukRakam ve
// GozlemMaddesi başlığında (components/new/k1).
const k1Display = localFont({
  src: '../fonts/inter-display-700.woff2',
  weight: '700',
  variable: '--font-k1-display',
  display: 'swap',
  preload: true,
});
const k1Serif = localFont({
  src: '../fonts/fraunces-400.woff2',
  weight: '400',
  variable: '--font-k1-serif',
  display: 'swap',
  preload: false,
});

/**
 * Kalıcı kabuk (docs/specs/2026-12-20-sayfa-gecisi.md madde 1): yeni tasarımın ekranları bu
 * route grubunda; `<AppShell>` burada BİR KEZ sarılır. Grup adı URL'ye girmez. Sayfa geçişinde
 * menü/üst bar yerinde kalır, yalnız içerik değişir. Sayfalar kabuğu kendileri sarmaz
 * (`lib/__tests__/uygulama-grubu.test.ts`). Yeni ekran: `docs/MIMARI.md` "Yeni tasarım ekranı".
 *
 * Sarmalayıcı `display: contents`: yerleşime katılmaz, yalnız K1 font değişkenlerini taşır.
 * Portal ile `body`'ye basılan öğeler bu değişkenleri almaz (bugün yalnız bakımdaki Fırsatlar).
 */
export default function UygulamaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${k1Display.variable} ${k1Serif.variable} contents`}>
      <AppShell>{children}</AppShell>
    </div>
  );
}
