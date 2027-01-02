import { test, expect, type Page } from '@playwright/test';
import { ORNEK_AN, piyasaUclariniBagla } from './yardimci/piyasa-ornek';
import { bugunUclariniBagla } from './yardimci/bugun-ornek';
import { HISSE_AN, hisseUclariniBagla } from './yardimci/hisse-ornek';
import { PORTFOY_AN, portfoyUclariniBagla } from './yardimci/portfoy-ornek';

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
 *
 * Faz 1c: Piyasa (/makro bütün sekmeleri ve /makro/dunya) K1'e geçti; referansları bu fazda üretildi (yeni ekran =
 * yeni beklenen). Uç yanıtları `e2e/yardimci/piyasa-ornek.ts`'teki ÖRNEK değerlere bağlanır (gerçek veri değil),
 * saat sabitlenir; bir de bütün Piyasa uçları 500 dönerken (okuma hatası) çekilir.
 *
 * Faz 2: Bugün (/bugun, oturumlu — sahte Auth çereziyle) K1'e geçti; referanslar bu fazda üretildi. Örnek yanıtlar
 * `e2e/yardimci/bugun-ornek.ts`: dolu (portföy + takip), boş (portföy/takip/tarama boş) ve bütün uçlar 500.
 *
 * K2 (docs/specs/2026-12-29-k2-hisse-detay.md): Hisse Detay (/hisse/THYAO, oturumlu) K2 diline geçti; referanslar bu
 * PR'da üretildi. Ekran referans gereği koyu (açık temada da aynı); 1440'ta kenar çubuğu temaya uyar. Örnek yanıtlar
 * `e2e/yardimci/hisse-ornek.ts`: Genel, Finansal, Teknik (dolu) ve bütün uçlar 500. Alt menü etiketleri K2'de
 * değiştiği için (Ana Sayfa · Piyasalar · Keşfet · Portföy · Daha Fazla) 390 px referanslarının alt menü şeridi
 * bilinçli olarak yenilendi; içerik alanı aynı.
 *
 * K3 Faz A (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md): Bugün (/bugun) K2 Ana Sayfa'ya geçti; `bugun*` referansları
 * bilinçli olarak yenilendi (K2 koyu zemin: açık ve koyu temada içerik aynı). Örnek yanıtlar endeks kutuları, profil ve
 * fiyat alarmı uçlarıyla genişledi (`bugun-ornek.ts`). 1440 referansı ana başlığın gizli, selam satırının görünür olduğunu
 * gösterir.
 *
 * K3 Faz B (aynı spec): Portföy (/portfolyo Özet) K2'ye geçti; `portfolyo`, `portfolyo-bos`, `portfolyo-hata` referansları
 * bu fazda eklendi (örnek yanıtlar `e2e/yardimci/portfoy-ornek.ts`, sabit saat 22 Ara 19:00 TSİ).
 *
 * Bugün Faz A1 (docs/specs/2027-01-02-bugun-sinematik-akis.md): ≥ 1024 px'te Bugün tam genişlik "sinematik" ağaca geçti.
 * 1440 `bugun*` referansları bilinçli olarak yenilendi ve artık ilk ekranı (1440×900, kahraman) yakalar; alt şerit dahil
 * tam sayfa `bugun-tam-1440-{acik,koyu}` yeni zorunlu referans. 390 `bugun*` referansları değişmedi (mobil çıktı aynı).
 *
 * Bugün Faz A2 (aynı spec): kahramanın altına BIST 100 zaman çizelgesi geldi; `bugun-tam-1440-*` bilinçli olarak yenilendi,
 * her sekme için `bugun-zaman-{1G,1H,1A,6A,1Y}-1440-*` referansı eklendi (aynı testte ağ kaydı: 15 dk bir kez, sekme
 * tıklamaları yeni istek atmaz). 390'da 15 dk istek atılmadığı ayrıca kontrol edilir; 390 referansları değişmedi.
 * A2 DÜZELT turu: uç kutuları "En yüksek/En düşük kapanış" etiketine geçti; `bugun-zaman-*-1440-*` ve
 * `bugun-tam-1440-*` bilinçli olarak yenilendi (Piyasa ve 390 referansları değişmedi).
 * A2 takvim düzeltmesi: örnek XU100 serisi 2 Oca 2026'dan başlar (2025 tatil listesi yok → konsol hatası); yalnız
 * `bugun-zaman-{6A,1Y}-1440-*` yenilendi (1Y'de kapsam notu doğal çıkar); `bugun-tam` ve 390 referansları değişmedi.
 *
 * K3 Faz C (aynı spec): Takip Listem, Alarmlar ve Sinyal Takip sekmeleri K2'ye geçti. `portfolyo-takip` bilinçli olarak
 * yenilendi (hüküm sütunu kalktı); `portfolyo-alarmlar(-bos)` ve `portfolyo-sinyal(-bos)` bu fazda eklendi.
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

async function goruntu(page: Page, ad: string, fullPage = true) {
  await expect(page).toHaveScreenshot(`${ad}.png`, {
    fullPage,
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

      // Faz 1c — Piyasa. Örnek yanıtlar + sabit saat (22 Ara 19:00 TSİ, kapanış oturmuş).
      for (const [ad, yol] of [
        ['buyuk', '/makro'],
        ['emtia', '/makro?tab=emtia'],
        ['sektorler', '/makro?tab=sektorler'],
        ['gundem', '/makro?tab=gundem'],
        ['dunya', '/makro/dunya'],
      ] as const) {
        test(`piyasa ${ad} — ${tema}`, async ({ page }) => {
          await page.clock.setFixedTime(ORNEK_AN);
          await temaKur(page, tema);
          await piyasaUclariniBagla(page, 'dolu');
          await page.goto(yol);
          await expect(page.getByRole('heading', { level: 1, name: 'Piyasa' })).toBeVisible();
          await oturmasiniBekle(page);
          await expect(page.locator('.animate-pulse')).toHaveCount(0);
          await goruntu(page, `piyasa-${ad}-${g.ad}-${tema}`);
        });
      }

      test(`piyasa büyük resim, uçlar okunamadı — ${tema}`, async ({ page }) => {
        await page.clock.setFixedTime(ORNEK_AN);
        await temaKur(page, tema);
        await piyasaUclariniBagla(page, 'hata');
        await page.goto('/makro');
        await expect(page.getByText('BIST 100 verisi şu an alınamadı.')).toBeVisible();
        await oturmasiniBekle(page);
        await goruntu(page, `piyasa-buyuk-hata-${g.ad}-${tema}`);
      });

      // Faz 2 — Bugün (oturumlu). Örnek yanıtlar + sabit saat (22 Ara 19:00 TSİ).
      for (const [ad, durum, bekle] of [
        ['bugun', 'dolu', 'Portföyün'],
        ['bugun-bos', 'bos', 'Takip listen boş.'],
        ['bugun-hata', 'hata', 'Gözlemler şu an alınamadı.'],
      ] as const) {
        test(`${ad} — ${tema}`, async ({ page, context }) => {
          await page.clock.setFixedTime(ORNEK_AN);
          await temaKur(page, tema);
          await context.addCookies([sahteOturumCerezi()]);
          await bugunUclariniBagla(page, durum, { genis: g.ad === '1440' });
          await page.goto('/bugun');
          await expect(page).toHaveURL(/\/bugun$/);
          await expect(page.getByText(bekle, { exact: true }).first()).toBeVisible();
          await oturmasiniBekle(page);
          await expect(page.locator('.animate-pulse')).toHaveCount(0);
          // Faz A1: 1440'ta ilk ekran (kahraman); tam sayfa ayrı referansta. 390 tam sayfa, değişmedi.
          await goruntu(page, `${ad}-${g.ad}-${tema}`, g.ad !== '1440');
        });
      }

      // Bugün Faz A1 — masaüstü tam sayfa (kahraman + alt şerit + Piyasada bugün + feragat).
      if (g.ad === '1440') {
        test(`bugun-tam — ${tema}`, async ({ page, context }) => {
          await page.clock.setFixedTime(ORNEK_AN);
          await temaKur(page, tema);
          await context.addCookies([sahteOturumCerezi()]);
          await bugunUclariniBagla(page, 'dolu', { genis: true });
          await page.goto('/bugun');
          await expect(page.getByText('Portföyün', { exact: true }).first()).toBeVisible();
          await oturmasiniBekle(page);
          await expect(page.locator('.animate-pulse')).toHaveCount(0);
          await goruntu(page, `bugun-tam-${g.ad}-${tema}`);
        });

        // Bugün Faz A2 — zaman çizelgesi: her sekme ayrı referans; 15 dk seri bir kez istenir, sekme tıklamaları
        // yeni istek atmaz (1G = A1'in 15 dk serisi, diğerleri kutuların günlük serisi).
        test(`bugun-zaman sekmeleri — ${tema}`, async ({ page, context }) => {
          const istekler: string[] = [];
          page.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/api/')) istekler.push(r.url()); });
          await page.clock.setFixedTime(ORNEK_AN);
          await temaKur(page, tema);
          await context.addCookies([sahteOturumCerezi()]);
          await bugunUclariniBagla(page, 'dolu', { genis: true });
          await page.goto('/bugun');
          const bolum = page.locator('[data-zaman-cizelgesi]');
          await expect(bolum.locator('[data-zaman-panel="1G"]')).toBeVisible();
          await oturmasiniBekle(page);
          await expect(page.locator('.animate-pulse')).toHaveCount(0);
          expect(istekler.filter((u) => u.includes('tf=15m'))).toHaveLength(1);
          const once = istekler.length;
          for (const a of ['1G', '1H', '1A', '6A', '1Y']) {
            await bolum.locator(`[data-zaman-sekme="${a}"]`).click();
            await expect(bolum.locator(`[data-zaman-sekme="${a}"]`)).toHaveAttribute('aria-selected', 'true');
            await expect(bolum.locator(`[data-zaman-panel="${a}"]`)).toBeVisible();
            await page.mouse.move(0, 0);
            await expect(bolum).toHaveScreenshot(`bugun-zaman-${a}-${g.ad}-${tema}.png`, {
              maxDiffPixels: 0, threshold: 0, animations: 'disabled', caret: 'hide',
            });
          }
          expect(istekler.length).toBe(once);
        });
      }

      // Bugün Faz A2 — mobilde 15 dk seri istenmez (zaman çizelgesi yalnız ≥ 1024 px).
      if (g.ad === '390') {
        test(`bugun 390: 15 dk istek yok — ${tema}`, async ({ page, context }) => {
          const istekler: string[] = [];
          page.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/api/')) istekler.push(r.url()); });
          await page.clock.setFixedTime(ORNEK_AN);
          await temaKur(page, tema);
          await context.addCookies([sahteOturumCerezi()]);
          await bugunUclariniBagla(page, 'dolu');
          await page.goto('/bugun');
          await expect(page.getByText('Portföyün', { exact: true }).first()).toBeVisible();
          await oturmasiniBekle(page);
          expect(istekler.filter((u) => u.includes('tf=15m'))).toHaveLength(0);
          await expect(page.locator('[data-zaman-cizelgesi]')).toHaveCount(0);
        });
      }

      // K3 Faz B — Portföy (oturumlu). Örnek yanıtlar + sabit saat (22 Ara 19:00 TSİ). Değer kartı mobil ve masaüstünde
      // ayrı yerde çizildiği için görünür olan beklenir.
      for (const [ad, durum, yol, bekle] of [
        ['portfolyo', 'dolu', '/portfolyo', 'Sektör dağılımı'],
        ['portfolyo-bos', 'bos', '/portfolyo', 'Henüz pozisyon yok. "+ Ekle" ile ilk hisseni ekle.'],
        ['portfolyo-hata', 'hata', '/portfolyo', 'Tekrar dene'],
        ['portfolyo-takip', 'dolu', '/portfolyo?tab=takip', 'Takip özeti'],
        ['portfolyo-alarmlar', 'dolu', '/portfolyo?tab=alarmlar', 'Bugün tetiklenen'],
        ['portfolyo-alarmlar-bos', 'bos', '/portfolyo?tab=alarmlar', 'Henüz alarm kurmadın.'],
        ['portfolyo-sinyal', 'dolu', '/portfolyo?tab=sinyal', '22 Ara taraması'],
        ['portfolyo-sinyal-bos', 'bos', '/portfolyo?tab=sinyal', 'Portföyün ve takip listen boş. Hisse ekle ya da hisse detayındaki yıldız düğmesiyle takibe al.'],
      ] as const) {
        test(`${ad} — ${tema}`, async ({ page, context }) => {
          await page.clock.setFixedTime(PORTFOY_AN);
          await temaKur(page, tema);
          await context.addCookies([sahteOturumCerezi()]);
          await portfoyUclariniBagla(page, durum);
          await page.goto(yol);
          await expect(page.getByRole('heading', { level: 1, name: 'Portföyüm' })).toBeVisible();
          await expect(page.getByText(bekle, { exact: true }).filter({ visible: true }).first()).toBeVisible();
          await oturmasiniBekle(page);
          await expect(page.locator('.animate-pulse')).toHaveCount(0);
          await goruntu(page, `${ad}-${g.ad}-${tema}`);
        });
      }

      // K2 — Hisse Detay (oturumlu). Örnek yanıtlar + sabit saat (29 Ara 19:00 TSİ).
      for (const [ad, sekme, durum, bekle] of [
        ['hisse', 'Genel', 'dolu', 'BISTAI Hisse Özeti'],
        ['hisse-finansal', 'Finansal', 'dolu', 'Net kâr'],
        ['hisse-teknik', 'Teknik', 'dolu', 'Göstergeler'],
        ['hisse-hata', 'Genel', 'hata', 'Grafik verisi şu an alınamadı.'],
      ] as const) {
        test(`${ad} — ${tema}`, async ({ page, context }) => {
          await page.clock.setFixedTime(HISSE_AN);
          await temaKur(page, tema);
          await context.addCookies([sahteOturumCerezi()]);
          await hisseUclariniBagla(page, durum);
          await page.goto('/hisse/THYAO');
          await expect(page).toHaveURL(/\/hisse\/THYAO$/);
          if (sekme !== 'Genel') await page.getByRole('button', { name: sekme, exact: true }).click();
          await expect(page.getByText(bekle, { exact: true }).first()).toBeVisible();
          await oturmasiniBekle(page);
          await expect(page.locator('.animate-pulse')).toHaveCount(0);
          // Sekme tıklaması belgeyi kaydırmış olabilir; sabit alt menü tam sayfa görüntüde hep aynı yerde kalsın.
          await page.evaluate(() => window.scrollTo(0, 0));
          await goruntu(page, `${ad}-${g.ad}-${tema}`);
        });
      }
    }
  });
}
