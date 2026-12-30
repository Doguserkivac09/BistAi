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
 * K1'e geçmiş ekranlarda (`k1` = `lib/k1-ekranlar.ts` `k1EkraniMi`, Faz 1c'den) içerik alanı K1
 * zeminini alır; alt boşluk dahil bütün alan K1 renginde kalır.
 * K2 ekranında (`k2` = `lib/k2.ts` `k2EkraniMi`: hisse detay, Bugün, Portföy) içerik alanı `.k2` kapsamı ve
 * K2 zemini alır (docs/specs/2026-12-29-k2-hisse-detay.md).
 * Bütün ekranlar geçince bu dosya silinir (envanter: eski token adlarının kaldırılması).
 */
export function EskiEkranZemini({ children, className = '', k1 = false, k2 = false }: { children: React.ReactNode; className?: string; k1?: boolean; k2?: boolean }) {
  const zemin = k2 ? 'k2 bg-k2-zemin font-sans text-k2-ink' : k1 ? 'bg-k1-zemin font-sans text-k1-ink' : 'bg-page font-manrope text-ink';
  return <main className={`${zemin} ${className}`}>{children}</main>;
}
