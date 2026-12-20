import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cerezliYonlendirme, yonlendirmeHedefi } from '@/lib/auth/yonlendirme';

/**
 * Oturum kapısı — YALNIZ yönlendirme (veri koruması API'lerde/RLS'de; her kullanıcı verisi
 * dokunan uç kendi `getUser` kontrolünü yapar). Karar: `lib/auth/yonlendirme.ts`.
 *
 * `getClaims()` (2026-12-20, docs/specs/2026-12-20-sayfa-gecisi.md madde 4): proje JWT'leri
 * asimetrik (JWKS, ES256) → imza YEREL doğrulanır, her geçişte Supabase Auth'a ağ isteği
 * gitmez (`getUser` gidiyordu). JWKS örnek başına önbellekte. Süresi dolmuş token'da
 * `getClaims` önce yeniler (ağ isteği) ve yeni çerezler `setAll` ile yanıta — yönlendirme
 * yanıtı dahil — yazılır. `getSession()` doğrulamasız olduğu için kullanılmaz.
 */
export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll().map(({ name, value }) => ({ name, value }));
        },
        setAll(cookies) {
          cookies.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  let oturumVar = false;
  try {
    const { data } = await supabase.auth.getClaims();
    oturumVar = !!data?.claims;
  } catch (err) {
    // AuthError dışı istisna (ör. JWKS alınamadı): oturumsuz say — en kötü ihtimalle giriş
    // sayfasına yönlenir; veri zaten API'lerde ayrıca korunur.
    console.error('[middleware] getClaims başarısız:', err instanceof Error ? err.name : 'bilinmeyen');
  }

  const hedef = yonlendirmeHedefi(request.nextUrl.pathname, request.nextUrl.search, oturumVar);
  if (hedef) return cerezliYonlendirme(new URL(hedef, request.url), response);

  return response;
}

export const config = {
  matcher: ['/', '/bugun', '/karsilama', '/dashboard', '/tarama', '/hisse/:path*', '/profil', '/portfolyo', '/viop', '/watchlist', '/backtesting', '/topluluk/:path*', '/karsilastir', '/giris', '/kayit'],
};
