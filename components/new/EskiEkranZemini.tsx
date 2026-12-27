/**
 * GEÇİŞ DÖNEMİ — K1'e geçmemiş ekranların zemini (docs/specs/2026-12-27-tasarim-k1.md
 * Faz 1b, kabul 11).
 *
 * K1 öncesi kabuk kökte `bg-page font-manrope text-ink` taşıyordu; geçmemiş ekranlar zemini,
 * yazı tipini ve miras alınan metin rengini buradan alıyor. Kabuk Faz 1b'de K1'e geçti
 * (`AppShell.tsx` yalnız `k1-*` token'ları kullanır, `lib/k1-dosyalar.ts`); içerik alanı ise
 * ekranlar kendi fazlarında geçene kadar bugünkü gibi görünmeli. Bu yüzden eski adlar yalnız
 * bu dosyada, içerik alanını saran `<main>`'de durur.
 *
 * K1'e geçmiş bir ekran kendi kökünde `bg-k1-zemin text-k1-ink` verir ve bu zemini örter.
 * Bütün ekranlar geçince bu dosya silinir (envanter: eski token adlarının kaldırılması).
 */
export function EskiEkranZemini({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <main className={`bg-page font-manrope text-ink ${className}`}>{children}</main>;
}
