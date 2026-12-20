import { AppShell } from '@/components/new/AppShell';

/**
 * Kalıcı kabuk (docs/specs/2026-12-20-sayfa-gecisi.md madde 1): yeni tasarımın ekranları bu
 * route grubunda; `<AppShell>` burada BİR KEZ sarılır. Grup adı URL'ye girmez. Sayfa geçişinde
 * menü/üst bar yerinde kalır, yalnız içerik değişir. Sayfalar kabuğu kendileri sarmaz
 * (`lib/__tests__/uygulama-grubu.test.ts`). Yeni ekran: `docs/MIMARI.md` "Yeni tasarım ekranı".
 */
export default function UygulamaLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
