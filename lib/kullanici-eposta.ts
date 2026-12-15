/**
 * Kullanıcı e-posta adreslerini `auth.users`'tan okur (service-role istemcisi gerekir).
 *
 * `profiles` tablosunda e-posta kolonu YOKTUR; e-posta yalnız Supabase Auth'tadır.
 * Bulunamayan, e-postası olmayan ya da hata veren kullanıcı haritaya girmez; hata sayısı loglanır
 * (sessiz boş harita, e-postaların hiç gitmemesine yol açmıştı — 2026-12-16 veritabanı incelemesi).
 */

/** `@supabase/supabase-js` istemcisinin burada kullanılan dar yüzü (testte sahtesi verilir). */
export interface EpostaOkuyanIstemci {
  auth: {
    admin: {
      getUserById(id: string): Promise<{
        data: { user: { email?: string | null } | null };
        error: { message: string } | null;
      }>;
    };
  };
}

export async function kullaniciEpostalari(
  istemci: EpostaOkuyanIstemci,
  kullaniciIdleri: readonly string[],
): Promise<Map<string, string>> {
  const idler = [...new Set(kullaniciIdleri)];
  const harita = new Map<string, string>();
  if (idler.length === 0) return harita;

  const sonuclar = await Promise.allSettled(idler.map((id) => istemci.auth.admin.getUserById(id)));
  let hata = 0;
  idler.forEach((id, i) => {
    const r = sonuclar[i];
    if (r?.status !== 'fulfilled' || r.value.error) {
      hata++;
      return;
    }
    const eposta = r.value.data.user?.email;
    if (eposta) harita.set(id, eposta);
  });
  if (hata > 0) console.warn(`[kullanici-eposta] ${hata}/${idler.length} kullanıcının e-postası okunamadı`);
  return harita;
}
