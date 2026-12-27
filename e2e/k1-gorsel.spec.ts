import { test, expect, type Page } from '@playwright/test';

/**
 * K1 görsel kıyas — kabul 1 ve 12 (docs/specs/2026-12-27-tasarim-k1.md).
 *
 * Giriş, Kayıt ve Karşılama K1 kapsamı DIŞINDA: bu ekranlar her fazda temel görüntüyle
 * **eşik 0** farkla aynı kalmalı. Referanslar Faz 1a'nın ilk commit'inde, değişiklik
 * yapılmadan çekildi (`e2e/k1-gorsel-referans/`).
 *
 * Oturum ve giriş hatası gerçek hesap olmadan, yerel sahte Auth sunucusuyla
 * (`e2e/yardimci/sahte-auth.mjs`) belirlenimci üretilir. Çalıştırma: `e2e/README.md`
 * "K1 görsel kıyas".
 */

const GENISLIKLER = [
  {
    ad: '390',
    use: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    },
  },
  {
    ad: '1440',
    use: {
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
    },
  },
] as const;

const TEMALAR = ['acik', 'koyu'] as const;
type Tema = (typeof TEMALAR)[number];

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321';

function b64url(s: string): string {
  return Buffer.from(s).toString('base64url');
}

/** Sahte Auth'un `GET /auth/v1/user` ile doğruladığı HS256 oturum çerezi (yalnız yerel). */
function sahteOturumCerezi() {
  const simdi = Math.floor(Date.now() / 1000);
  const exp = simdi + 24 * 3600;
  const token = [
    b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' })),
    b64url(
      JSON.stringify({
        sub: '00000000-0000-4000-8000-000000000001',
        aud: 'authenticated',
        role: 'authenticated',
        email: 'gorsel@example.com',
        iat: simdi,
        exp,
        session_id: '00000000-0000-4000-8000-000000000002',
      }),
    ),
    b64url('imza-yok'),
  ].join('.');
  const oturum = {
    access_token: token,
    refresh_token: 'sahte-yenileme',
    token_type: 'bearer',
    expires_in: 24 * 3600,
    expires_at: exp,
    user: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', email: 'gorsel@example.com' },
  };
  const ref = new URL(SUPABASE_URL).hostname.split('.')[0];
  return {
    name: `sb-${ref}-auth-token`,
    value: `base64-${b64url(JSON.stringify(oturum))}`,
    url: process.env.E2E_BASE_URL ?? 'http://localhost:3100',
  };
}

async function temaKur(page: Page, tema: Tema) {
  await page.addInitScript((t) => {
    try {
      if (t === 'koyu') localStorage.setItem('ie-theme', 'dark');
      else localStorage.removeItem('ie-theme');
    } catch {
      /* localStorage kapalıysa varsayılan açık tema */
    }
  }, tema);
}

async function oturmasiniBekle(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function goruntu(page: Page, ad: string) {
  await expect(page).toHaveScreenshot(`${ad}.png`, {
    fullPage: true,
    maxDiffPixels: 0,
    threshold: 0,
    animations: 'disabled',
    caret: 'hide',
  });
}

for (const g of GENISLIKLER) {
  test.describe(`${g.ad}px`, () => {
    test.use(g.use);

    for (const tema of TEMALAR) {
      test(`giriş — ${tema}`, async ({ page }) => {
        await temaKur(page, tema);
        await page.goto('/giris');
        await oturmasiniBekle(page);
        await goruntu(page, `giris-${g.ad}-${tema}`);
      });

      test(`giriş hata durumu — ${tema}`, async ({ page }) => {
        await temaKur(page, tema);
        await page.goto('/giris');
        await oturmasiniBekle(page);
        await page.locator('input[type="email"]').fill('gorsel@example.com');
        await page.locator('input[type="password"]').fill('yanlis-sifre');
        await page.locator('input[type="password"]').press('Enter');
        await expect(page.getByText('E-posta veya şifre hatalı.')).toBeVisible();
        await page.locator('input[type="password"]').blur();
        await goruntu(page, `giris-hata-${g.ad}-${tema}`);
      });

      test(`kayıt — ${tema}`, async ({ page }) => {
        await temaKur(page, tema);
        await page.goto('/kayit');
        await oturmasiniBekle(page);
        await goruntu(page, `kayit-${g.ad}-${tema}`);
      });

      test(`karşılama — ${tema}`, async ({ page, context }) => {
        await temaKur(page, tema);
        await context.addCookies([sahteOturumCerezi()]);
        await page.goto('/karsilama');
        await expect(page).toHaveURL(/\/karsilama$/);
        await oturmasiniBekle(page);
        await goruntu(page, `karsilama-${g.ad}-${tema}`);
      });

      // Kabuk. Faz 1a'da görünüm değişmedi; Faz 1b'de kabuk K1'e geçti ve bu referans bilinçli
      // olarak yenilendi (yeni kabuk = yeni beklenen). Sonraki fazlarda yine eşik 0.
      // Yardım statik içerikli; saat sabitlenir (borsa durumu çipi belirlenimci olsun).
      test(`uygulama kabuğu (yardım) — ${tema}`, async ({ page }) => {
        await page.clock.setFixedTime(new Date('2026-12-26T12:00:00+03:00'));
        await temaKur(page, tema);
        await page.goto('/yardim');
        await expect(page.getByTestId('app-shell')).toHaveCount(1);
        await oturmasiniBekle(page);
        await goruntu(page, `yardim-${g.ad}-${tema}`);
      });
    }
  });
}
