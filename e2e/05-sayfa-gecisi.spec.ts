import { test, expect, type Page } from '@playwright/test';

/**
 * Sayfa geçişi — kalıcı kabuk + Edge çizgisi (docs/specs/2026-12-20-sayfa-gecisi.md)
 *  - Kabul 2: geçişlerde AppShell yeniden bağlanmaz (data-baglanma = 1, aynı DOM düğümü)
 *  - Kabul 3: tıklamadan sonra, ilk sunucu (RSC) yanıtı gelmeden çizgi görünür
 *  - Kabul 4: prefers-reduced-motion altında hareket yok
 *
 * Herkese açık sayfalarla çalışır (/makro, /fonlar, /sohbet, /yardim) — oturum gerekmez.
 * Proje: `acik-sayfalar` (playwright.config.ts). Çalıştır:
 *   npx playwright test e2e/05-sayfa-gecisi.spec.ts --project=acik-sayfalar
 */

const RSC_GECIKMESI_MS = 1500;

/**
 * Hedef sayfanın RSC isteklerini (önceden çekme dahil) geciktir; gezinme isteğinin
 * (önceden çekme olmayan) yanıtı geldi mi kaydet. Sayfa açılmadan ÖNCE çağrılır.
 */
async function rscGeciktir(page: Page, yol: string) {
  const durum = { yanitGeldi: false };
  const desen = new RegExp(`^[^?]*${yol.replace(/\//g, '\\/')}\\?_rsc=`);
  await page.route(desen, async (route) => {
    await new Promise((r) => setTimeout(r, RSC_GECIKMESI_MS));
    await route.continue();
  });
  page.on('response', (r) => {
    if (!desen.test(r.url())) return;
    if (r.request().headers()['next-router-prefetch']) return; // önceden çekme, gezinme değil
    durum.yanitGeldi = true;
  });
  return durum;
}

async function kabukHazir(page: Page) {
  const kabuk = page.getByTestId('app-shell');
  await expect(kabuk).toHaveCount(1, { timeout: 60_000 });
  await expect(kabuk).toHaveAttribute('data-baglanma', '1', { timeout: 30_000 });
}

// Menü bağlantısının erişilebilir adı işaret içerebilir (ör. "✦ AI Asistan") — sonda eşleşir.
const menu = (page: Page, ad: string) =>
  page.locator('aside nav').getByRole('link', { name: new RegExp(`(^|\\s)${ad}$`) });

test.describe('Sayfa geçişi', () => {
  test('kabul 2: iki geçişten sonra kabuk aynı, bağlanma sayacı 1', async ({ page }) => {
    await page.goto('/makro');
    await kabukHazir(page);
    await page.evaluate(() => {
      (window as unknown as { __kabuk: Element | null }).__kabuk = document.querySelector('[data-testid="app-shell"]');
    });

    // Her geçişin bitmesi (çizginin sönmesi) beklenir. Not: Next 14.2'de, URL değiştikten sonraki
    // ~100 ms içinde ikinci bir tıklama ara sıra "Segment mismatch" ile tam sayfa yüklemesine
    // düşüyor (yalnız `next dev`'de gözlendi; yönlendirici yarışı, bu işin kapsamı dışında).
    await menu(page, 'Fonlar').click();
    await page.waitForURL('**/fonlar', { timeout: 60_000 });
    await expect(page.getByTestId('edge-cizgi')).toHaveCount(0, { timeout: 15_000 });
    await menu(page, 'AI Asistan').click();
    await page.waitForURL('**/sohbet', { timeout: 60_000 });
    await expect(page.getByTestId('edge-cizgi')).toHaveCount(0, { timeout: 15_000 });

    const kabuk = page.getByTestId('app-shell');
    await expect(kabuk).toHaveCount(1);
    await expect(kabuk).toHaveAttribute('data-baglanma', '1');
    const ayniDugum = await page.evaluate(() => {
      const w = window as unknown as { __kabuk: Element | null };
      return !!w.__kabuk && w.__kabuk.isConnected && w.__kabuk === document.querySelector('[data-testid="app-shell"]');
    });
    expect(ayniDugum, 'kabuk DOM düğümü değişmemeli (tam sayfa yüklemesi / yeniden bağlanma yok)').toBe(true);
  });

  test('kabul 3: çizgi sunucu yanıtından önce görünür, sayfa gelince söner', async ({ page }) => {
    const rsc = await rscGeciktir(page, '/fonlar');
    await page.goto('/makro');
    await kabukHazir(page);

    await menu(page, 'Fonlar').click();
    const cizgi = page.getByTestId('edge-cizgi');
    await expect(cizgi).toBeVisible({ timeout: 1_000 });
    expect(rsc.yanitGeldi, 'çizgi RSC yanıtından ÖNCE görünmeli').toBe(false);
    await expect(cizgi).toHaveAttribute('data-evre', 'ilerliyor');
    // Hareketli: transition süresi sıfır değil
    const sure = await page.locator('.ie-edge-ilerleme').evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(sure).not.toBe('0s');

    await page.waitForURL('**/fonlar', { timeout: 60_000 });
    await expect(cizgi).toHaveCount(0, { timeout: 15_000 });
    const giris = await page.locator('.ie-sayfa-giris').first().evaluate((el) => getComputedStyle(el).animationName);
    expect(giris).toBe('ie-sayfa-giris');
  });

  test('aynı sayfadaki bağlantı ve ctrl+tık (yeni sekme) çizgi başlatmaz', async ({ page }) => {
    await page.goto('/makro');
    await kabukHazir(page);
    await menu(page, 'Piyasa').click(); // zaten /makro
    await page.waitForTimeout(150);
    await expect(page.getByTestId('edge-cizgi')).toHaveCount(0);

    const yeniSekme = page.context().waitForEvent('page');
    await menu(page, 'Fonlar').click({ modifiers: ['Control'] });
    await (await yeniSekme).close();
    await expect(page.getByTestId('edge-cizgi')).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/makro');
  });

  // Kabul 7/8: herkese açık yeni tasarım sayfaları tek kabukla açılır; eski Navbar/Footer görünmez.
  for (const yol of ['/makro', '/fonlar', '/yardim', '/sohbet']) {
    test(`${yol}: tek kabuk, eski Navbar/Footer yok`, async ({ page }) => {
      await page.goto(yol);
      await kabukHazir(page);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('header.sticky')).toHaveCount(0);
      await expect(page.locator('footer')).toHaveCount(0);
    });
  }

  // Kabul 8: eski kabukta kalan sayfalar yeni kabuğu taşımaz (iki kabuk aynı anda görünmez).
  for (const yol of ['/yardim/sinyaller', '/sektorler']) {
    test(`${yol}: eski kabuk, AppShell yok`, async ({ page }) => {
      await page.goto(yol);
      await expect(page.locator('header.sticky')).toHaveCount(1, { timeout: 30_000 });
      await expect(page.getByTestId('app-shell')).toHaveCount(0);
    });
  }
});

test.describe('Sayfa geçişi — azaltılmış hareket', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('kabul 4: prefers-reduced-motion altında animasyon yok', async ({ page }) => {
    await rscGeciktir(page, '/fonlar');
    await page.goto('/makro');
    await kabukHazir(page);

    await menu(page, 'Fonlar').click();
    await expect(page.getByTestId('edge-cizgi')).toBeVisible({ timeout: 1_000 });
    const cizgi = await page.locator('.ie-edge-ilerleme').evaluate((el) => {
      const s = getComputedStyle(el);
      return { transition: s.transitionDuration, animation: s.animationName };
    });
    expect(cizgi.transition).toBe('0s');
    expect(cizgi.animation).toBe('none');

    await page.waitForURL('**/fonlar', { timeout: 60_000 });
    const giris = await page.locator('.ie-sayfa-giris').first().evaluate((el) => getComputedStyle(el).animationName);
    expect(giris).toBe('none');
  });
});
