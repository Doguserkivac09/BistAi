import { redirect } from 'next/navigation';

// Kök → /giris. Asıl yönlendirme middleware.ts'te (oturumlu → /bugun, oturumsuz → /giris);
// bu sayfa middleware atlanırsa diye yedek. Eski landing (uydurma sinyal tablosu) D-1 ile
// kaldırıldı (docs/specs/2026-12-13-d1-landing-durustluk.md).
export default function RootRedirect() {
  redirect('/giris');
}
