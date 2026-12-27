import { defineConfig, devices, type Project } from '@playwright/test';

/**
 * K1 görsel kıyas modu (docs/specs/2026-12-27-tasarim-k1.md kabul 1, 8). `K1_GORSEL=1` iken
 * yalnız `k1-gorsel` projesi anlamlıdır: sahte Auth (127.0.0.1:54321) + önceden
 * `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` ile derlenmiş `next start` (3100).
 * Adımlar: `e2e/README.md` "K1 görsel kıyas".
 */
const K1_GORSEL = process.env.K1_GORSEL === '1';
const K1_GORSEL_SPEC = /k1-gorsel\.spec\.ts/;
const K1_GORSEL_PROJESI: Project = {
  name: 'k1-gorsel',
  testMatch: K1_GORSEL_SPEC,
  snapshotPathTemplate: '{testDir}/k1-gorsel-referans/{arg}{ext}',
  retries: 0,
  use: {
    ...devices['Desktop Chrome'],
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    colorScheme: 'light',
    video: 'off',
    trace: 'off',
  },
};

/**
 * BistAI E2E Test Konfigürasyonu
 *
 * Test akışları:
 *  1. Giriş (kayıt + oturum açma)
 *  2. Hisse inceleme (sinyal → detay → watchlist)
 *  3. Alarm kurma (fiyat alarmı + bildirim tercihi)
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // Sıralı çalış — auth state paylaşımı için
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],

  use: {
    baseURL: process.env.E2E_BASE_URL ?? (K1_GORSEL ? 'http://localhost:3100' : 'http://localhost:3000'),
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // Mobil emülasyon — en kritik test ortamı
    viewport: { width: 390, height: 844 }, // iPhone 14 Pro
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    // Gerçek kullanıcı gibi davran
    hasTouch: true,
    isMobile: true,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
  },

  projects: [
    // Auth setup — credentials'ı kaydet, diğer testler kullanır
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
    },

    // Herkese açık sayfalar — oturum gerekmez (sayfa geçişi: kalıcı kabuk + Edge çizgisi)
    {
      name: 'acik-sayfalar',
      testMatch: /05-sayfa-gecisi\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        isMobile: false,
        hasTouch: false,
      },
    },

    // Mobil — iPhone 14 (gerçek kullanıcı profili)
    {
      name: 'mobile-chrome',
      dependencies: ['setup'],
      testIgnore: [/05-sayfa-gecisi\.spec\.ts/, K1_GORSEL_SPEC],
      use: {
        ...devices['iPhone 14'],
        storageState: 'e2e/.auth/user.json',
      },
    },

    // Masaüstü — hızlı CI doğrulama için
    {
      name: 'desktop-chrome',
      dependencies: ['setup'],
      testIgnore: [/05-sayfa-gecisi\.spec\.ts/, K1_GORSEL_SPEC],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        isMobile: false,
        hasTouch: false,
        storageState: 'e2e/.auth/user.json',
      },
    },

    // K1 görsel kıyas — 390 ve 1440×900, açık + koyu (genişlikler spec dosyasında
    // `test.use` ile). Referanslar e2e/k1-gorsel-referans/ (platform son eki yok: hep
    // aynı ortamda — yerel Linux Chromium — üretilip kıyaslanır). Proje yalnız
    // K1_GORSEL=1 iken listede (sahte Auth'a bağlı derleme olmadan anlamsız).
    ...(K1_GORSEL ? [K1_GORSEL_PROJESI] : []),
  ],

  // Next.js dev server'ı otomatik başlat (local test için)
  webServer: K1_GORSEL
    ? [
        {
          command: 'node e2e/yardimci/sahte-auth.mjs',
          url: 'http://127.0.0.1:54321/health',
          reuseExistingServer: true,
          timeout: 30_000,
        },
        {
          command: 'npx next start -p 3100',
          url: 'http://localhost:3100/giris',
          // Eski derlemeyi sunan artık bir sunucu yeniden kullanılmasın (port doluysa hata ver).
          reuseExistingServer: false,
          timeout: 120_000,
        },
      ]
    : process.env.CI
      ? undefined
      : {
          command: 'npm run dev',
          url: 'http://localhost:3000',
          reuseExistingServer: true,
          timeout: 120_000,
        },
});
