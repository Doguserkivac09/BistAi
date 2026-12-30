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
| `k1-gorsel.spec.ts` | K1 görsel kıyas: giriş (hata durumu dahil), kayıt, karşılama, kabuk (yardım; referans Faz 1b'de yenilendi), Piyasa (Faz 1c), Bugün (Faz 2: dolu/boş/hata), Hisse Detay (K2: genel/finansal/teknik/hata), Portföy (K3 Faz B: dolu/boş/hata; Faz C: Takip Listem, Alarmlar dolu/boş, Sinyal Takip dolu/boş); 390 + 1440×900, açık + koyu; eşik 0 (`k1-gorsel` projesi) |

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

Referanslar yerel Linux'ta **Chromium headless_shell revizyon 1243** ile üretildi (Faz 1a ve 1b).
Depodaki `@playwright/test` 1.59.1 revizyon **1217** bekler; 1217 kurulu olmadığı için çalıştırmada
geçici bir yapılandırmayla `launchOptions.executablePath: '/opt/pw-browsers/chromium_headless_shell'`
(1243) verildi. Başka işletim sistemi/Chromium sürümünde yazı tipi işlemesi farklı olabilir; kıyas
aynı ortamda yapılır, sürüm değişirse referanslar bilinçli olarak yeniden üretilir.

**Faz 1b (kabuk K1'e geçti):** `yardim-*` referansları bilinçli olarak yenilendi (yeni kabuk = yeni
beklenen). Giriş, giriş hata, kayıt ve karşılama referansları değişmedi; eşik 0 ile geçer. K1'e
geçmemiş ekranların içerik alanı ayrıca 390 genişlikte, alt menü gizlenip `<main>` öğesi üzerinden
eski ve yeni derlemeyle kıyaslandı (`/yardim`, `/fonlar`, `/sohbet`, `/makro`; açık + koyu: 0 piksel
fark). 1440'ta kenar çubuğu geometrisi değiştiği için içerik alanının genişliği farklıdır; orada
kanıt, geçmemiş ekran dosyalarında `git diff`'in boş olmasıdır (spec kabul 11).

**Faz 1c (Piyasa K1'e geçti):** `piyasa-*` referansları bu fazda üretildi (Büyük resim, Emtia & Döviz, Sektörler,
Gündem, Dünya; bir de bütün Piyasa uçları 500 dönerken). Uç yanıtları `e2e/yardimci/piyasa-ornek.ts`'teki **örnek**
değerlere `page.route` ile bağlanır, saat 22 Ara 2026 19:00 TSİ'ye sabitlenir. Giriş/kayıt/karşılama ve yardım
referansları değişmedi (eşik 0).

**Faz 2 (Bugün K1'e geçti):** `bugun-*` referansları bu fazda üretildi: dolu (oturumlu; portföy + takip listesi),
boş (portföy/takip/tarama/haber boş) ve bütün Bugün uçları 500 dönerken. `/bugun` oturumlu: sahte Auth çerezi
(`sahteOturumCerezi`) + uç yanıtları `e2e/yardimci/bugun-ornek.ts`'teki **örnek** değerler (`page.route`), saat 22 Ara
2026 19:00 TSİ. Giriş/kayıt/karşılama, yardım ve piyasa referansları değişmedi (eşik 0; aynı Chromium 1243).

**K2 (Hisse Detay, `docs/specs/2026-12-29-k2-hisse-detay.md`):** `hisse-*` referansları bu PR'da üretildi: Genel,
Finansal, Teknik (dolu) ve bütün uçlar 500 (`hisse-hata`); 390 + 1440, açık + koyu (ekran referans gereği her iki
temada koyu; 1440'ta kenar çubuğu temaya uyar). `/hisse/THYAO` oturumlu: sahte Auth çerezi + `e2e/yardimci/hisse-ornek.ts`'teki
**örnek** değerler, saat 29 Ara 2026 19:00 TSİ. Alt menü etiketleri değiştiği için (Ana Sayfa · Piyasalar · Keşfet ·
Portföy · Daha Fazla) 390 px `yardim-*`, `piyasa-*`, `bugun-*` referanslarının **yalnız alt menü şeridi** (y 814–828)
bilinçli olarak yenilendi; fark kutusu her dosyada bu şeritle sınırlı doğrulandı. Giriş/kayıt/karşılama ve 1440 referansları değişmedi.

**K3 Faz A (Ana Sayfa, `docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md`):** `/bugun` K2'ye geçti; 12 `bugun-*` referansı
(dolu / boş / hata × 390 / 1440 × açık / koyu) bilinçli olarak yenilendi. 390'da açık ve koyu görüntü piksel piksel aynı (K2
koyu zemin); 1440'ta yalnız kenar çubuğu temaya uyar. `e2e/yardimci/bugun-ornek.ts` endeks kutuları
(`/api/ohlcv?symbol=XU100|XU030|USDTRY=X`), `/api/profile` ve `/api/price-alerts` **örnek** yanıtlarıyla genişledi;
`/api/ohlcv` ile `/api/ohlcv/toplu` yol tam eşleşmesiyle ayrı bağlanır. Boş durumda BIST 30 ucu boş `candles` döner
(kutu "veri bulunamadı"). Diğer 60 referans değişmedi (eşik 0, aynı Chromium 1243).

**AI Asistan PR-1a DÜZELT (`docs/specs/2026-12-30-ai-asistan-talimati.md`):** Yardım ekranındaki iki asistan metni
değişti ("Kavramlar ve makro" kısayol alt başlığı; destek kartında "… · gecikmeli veri"). 4 `yardim-*` referansı bilinçli
olarak yenilendi (fark yalnız bu iki metin alanında); diğer 100 referans değişmedi (eşik 0, aynı Chromium 1243).

**K3 Faz A0-b (logolar + marka notu, `docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md`):** 72 referans bilinçli olarak
yenilendi (`yardim-*`, `piyasa-*`, `bugun-*`, `portfolyo-*`, `hisse-*`; giriş/kayıt/karşılama 32 referans değişmedi). Fark
bölgeleri üstten ve alttan hizalı satır karşılaştırmasıyla ayrı ayrı çıkarıldı: (1) `YasalFeragat` sonuna eklenen marka notu
satırları ve Yardım'daki marka notu satırı (sayfa boyu 19–61 px uzadı; altındaki şerit alttan hizalı birebir aynı); (2)
örnek verideki logolu sembollerin 36/40 px logo kutusu (Bugün, Portföy, Takip, Sinyal Takip). Hisse örneği THYAO onaylı
listede olmadığı için başlıkta harf dairesi kaldı. Tek istisna `hisse-teknik-1440-*`: eylem düğmeleri ve bir kart köşesinde en
çok 6 birimlik (0–255) kenar yumuşatma farkı; düzen değişmedi, sayfa boyu uzadığı için yeniden işleme farkı sayıldı.
Yenilemeden sonra 104 referans eşik 0 ile geçti (aynı Chromium 1243; 3100 portu başka bir oturumda olduğu için geçici
yapılandırma 3200'de koştu).

**K3 Faz A0-b DÜZELT turu (marka notu cümlesi):** `MARKA_NOTU` sonuna "Logonun olup olmaması hisse hakkında bir
değerlendirme değildir." eklendi; 64 referans bilinçli olarak yenilendi (`yardim-*`, `piyasa-*`, `bugun-*`, `portfolyo-sinyal*`,
`hisse-*`). Fark bölgesi her birinde yalnız marka notu metin bandı: aynı boyutlu 24 görüntüde tek (gündem/390 sinyal-boş'ta iki)
metin bandı (1 865–3 157 piksel); boyu 17–21 px uzayan 40 görüntüde üstten ve alttan hizalı satırlar birebir aynı, farklı
bant 7–41 satır ve metin konumunda. Elle reddedilen 9 sembolün hiçbiri örnek verilerde yok (logo kutusu farkı yok). Yenilemeden
sonra 104 referans eşik 0 ile geçti (Chromium 1243, geçici yapılandırma 3200 portunda; sonra silindi).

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
