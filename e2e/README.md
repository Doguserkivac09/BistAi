# BistAI E2E Testleri

Playwright ile yazılmış kritik akış testleri.

## Testler

| Dosya | Kapsam |
|---|---|
| `auth.setup.ts` | Giriş — session kaydeder |
| `01-giris.spec.ts` | Giriş/kayıt akışı |
| `02-hisse-inceleme.spec.ts` | Hisse arama + detay + watchlist |
| `03-alarm.spec.ts` | Fiyat alarmı + bildirim tercihleri |
| `04-sayfa-sagligi.spec.ts` | Smoke test (tüm sayfalar) + API sağlık |
| `05-sayfa-gecisi.spec.ts` | Kalıcı kabuk + Edge çizgisi + azaltılmış hareket (oturumsuz, `acik-sayfalar` projesi) |
| `k1-gorsel.spec.ts` | K1 görsel kıyas: giriş (hata durumu dahil), kayıt, karşılama, kabuk (yardım); 390 + 1440×900, açık + koyu; eşik 0 (`k1-gorsel` projesi) |

## Çalıştırma

```bash
# .env.test dosyası oluştur
E2E_EMAIL=seninemailin@example.com
E2E_PASSWORD=sifren

# Tüm testler
npm run e2e

# Sayfa geçişi (oturum gerekmez)
npx playwright test e2e/05-sayfa-gecisi.spec.ts --project=acik-sayfalar

# Sadece smoke testler (hızlı CI)
npm run e2e:smoke

# Görsel UI ile (debug)
npm run e2e:ui

# Raporu gör
npm run e2e:report
```

## K1 görsel kıyas (`docs/specs/2026-12-27-tasarim-k1.md` kabul 1)

Referanslar `e2e/k1-gorsel-referans/` altında; Faz 1a'nın ilk commit'inde, uygulamaya
dokunmadan çekildi. Gerçek hesap gerekmez: `e2e/yardimci/sahte-auth.mjs` (127.0.0.1:54321)
oturumu ve "yanlış şifre" yanıtını yerelde taklit eder. Uygulama bu adresle derlenmelidir:

```bash
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=ci-anon-key-000000000000 \
  SUPABASE_SERVICE_ROLE_KEY=ci-service-key-000000000000 NEXT_PUBLIC_SITE_URL=https://example.com NEXT_TELEMETRY_DISABLED=1
npm run build
K1_GORSEL=1 npx playwright test --project=k1-gorsel        # kıyas (eşik 0)
# Referansı yalnız bilinçli olarak yenile: --update-snapshots
```

Referanslar yerel Linux headless Chromium'da üretildi; başka işletim sistemi/Chromium
sürümünde yazı tipi işlemesi farklı olabilir; kıyas aynı ortamda yapılır.

## CI/CD

GitHub Actions için `.github/workflows/e2e.yml`:

```yaml
- name: E2E Tests
  env:
    E2E_BASE_URL: ${{ secrets.VERCEL_URL }}
    E2E_EMAIL: ${{ secrets.E2E_EMAIL }}
    E2E_PASSWORD: ${{ secrets.E2E_PASSWORD }}
  run: npm run e2e:smoke
```

## Notlar

- Testler **mobil emülasyon** ile çalışır (iPhone 14 Pro)
- `storageState` sayesinde her test ayrıca giriş yapmaz
- Smoke testler deployment sonrası otomatik çalışabilir
