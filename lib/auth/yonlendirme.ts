/**
 * Middleware oturum kapısı — saf karar + çerezli yönlendirme
 * (docs/specs/2026-12-20-sayfa-gecisi.md madde 4). Edge uyumlu (Node API'si yok).
 *
 * Middleware YALNIZ yönlendirme yapar; veri koruması API'lerde ve RLS'de (her kullanıcı
 * verisi dokunan uç/sayfa/server action kendi `getUser` kontrolünü yapar —
 * `lib/__tests__/middleware.test.ts`). Süresi dolmuş/sahte çerez en kötü ihtimalle
 * korumalı sayfanın iskeletini gösterir; veri gelmez.
 */

import { NextResponse } from 'next/server';

export { guvenliIcYol } from '@/lib/auth/guvenli-yol';

/** Oturum yoksa `/giris?redirect=`'e yönlenen yol önekleri (matcher: `middleware.ts`). */
export const KORUMALI_ONEKLER = [
  '/bugun',
  '/karsilama',
  '/dashboard',
  '/tarama',
  '/hisse/',
  '/profil',
  '/portfolyo',
  '/viop',
  '/watchlist',
  '/backtesting',
  '/topluluk',
  '/karsilastir',
] as const;

/**
 * Yönlendirme hedefi (yol + sorgu) ya da `null` (devam).
 *  - Oturum varsa: giriş/kayıt veya kök → `/bugun` (varsayılan açılış, yeni tasarım)
 *  - Oturum yoksa kök → `/giris` (karşılama). `app/page.tsx` bu kuralın yedeği.
 *  - Oturum yoksa korumalı sayfa → `/giris?redirect=<yol+sorgu>`
 */
export function yonlendirmeHedefi(pathname: string, search: string, oturumVar: boolean): string | null {
  if (oturumVar && (pathname.startsWith('/giris') || pathname.startsWith('/kayit') || pathname === '/')) {
    return '/bugun';
  }
  if (!oturumVar && pathname === '/') return '/giris';
  if (!oturumVar && KORUMALI_ONEKLER.some((o) => pathname.startsWith(o))) {
    const params = new URLSearchParams({ redirect: `${pathname}${search}` });
    return `/giris?${params.toString()}`;
  }
  return null;
}

/**
 * Yönlendirme yanıtı + `kaynak` yanıta (`setAll` ile) yazılmış yenilenen oturum çerezleri.
 * Çerezler kopyalanmazsa token yenilemesi yönlendirmede kaybolur (güvenlik şartı i).
 */
export function cerezliYonlendirme(hedef: URL, kaynak: NextResponse): NextResponse {
  const yanit = NextResponse.redirect(hedef);
  for (const cerez of kaynak.cookies.getAll()) yanit.cookies.set(cerez);
  return yanit;
}
