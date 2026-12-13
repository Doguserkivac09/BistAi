# APEX US + Aegis US portföylerinin kaldırılması
> 2026-12-14 · Durum: MÜDÜR GÖRÜŞÜ ALINDI (borsa ONAY · yazılım DÜZELT→düzeltildi) — kullanıcı onayı bekliyor · İsteyen: kullanıcı ("apex aegis şu an gereksiz"; kapsam: yalnız ABD ikisi) · İlgili: `docs/denetim/2026-12-ozet.md` M-6

## Amaç
6 aydır veri üretmeyen, `ENABLE_US` bayrağıyla gizli iki ABD sanal portföyünün (APEX US, Aegis US) **kodunu**
kaldırmak. Bakım yükünü ve herkese açık yüzeyi azaltmak, gizli de olsa sicili olmayan AL/SAT kararları üreten
kodu silmek. **BIST portföyleri (APEX BIST, Aegis, Haftanın Seçimleri) olduğu gibi kalır.** Veritabanı tablolarına
dokunulmaz.

## Bugün nasıl çalışıyor (dosya:satır)
- Sayfalar: `app/apex-us-portfoyu/layout.tsx:9` ve `app/aegis-us-portfoyu/layout.tsx:9`, `ENABLE_US` kapalıyken `notFound()` → 404.
- Kart: `components/new/AiPortfoyleriScreen.tsx:92` iki US API'sini, `:165-200` iki kartı yalnız `ENABLE_US` açıkken ekler.
- **API'ler kapısız:** `app/api/apex-us-portfolio/route.ts:20` ve `app/api/aegis-us-portfolio/route.ts:29` herkese açık
  `GET`, `force-dynamic`, bayrak kontrolü yok. Her açık pozisyon için Yahoo'dan fiyat çekiyor (`fetchQuoteUS`, `:56` / `:59`);
  güvenlik envanterinde #1 ve #5, "HA, Yahoo fan-out".
- Cron'lar: `app/api/cron/apex-us/route.ts:71` ve `app/api/cron/aegis-us/route.ts`, G-1 dalında `requireCron` arkasında;
  `vercel.json`'da yoklar. `scan_cache` market='US' tablosundan aday okuyup `apex_us_*` ve `aegis_us_*` tablolarına yazıyorlar.
- `lib/flags.ts:8`: `ENABLE_US = process.env.NEXT_PUBLIC_ENABLE_US === 'true'`.

**Canlı veri (repo sahibinin SELECT'i, 2026-12-14):** `apex_us_decisions` ve `apex_us_history` son kayıt 2026-06-26 ·
`aegis_us_decisions` 2026-06-01 · `aegis_us_history` hafta 202626 · `scan_cache` US 2026-06-26 · `future_scores` US
2026-06-28. Dört cron'u dışarıdan çağıran yok.

## Kapsam / Kapsam dışı

**Kapsam (Seçenek A, varsayılan):** APEX US + Aegis US'in sayfaları, API'leri, cron'ları, motorları. Yalnız bunların
kullandığı yardımcılar da gider. Referans veren dosyalar düzenlenir, envanter belgeleri güncellenir.

**Kapsam dışı:** BIST APEX/Aegis/weekly-picks · `scan-us`, `future-scores` (US), `firsatlar-us` (bkz. Sınır kararı) ·
`ENABLE_US` bayrağının kendisi · ABD evreni (`us-symbols`, `yahoo-us` OHLCV, `us-market-guard`, `time-align` ABD
tatilleri) · DB tabloları · `supabase/migrations/*` (tarihçe, silinmez) · `docs/arsiv/`, `docs/planlar/` (tarihçe).

### Bağımlılık haritası ve kararlar

Grep: `apex[ _-]?us|aegis[ _-]?us` (büyük/küçük harf duyarsız), `node_modules` ve `.next` hariç. Ek olarak her silinen
dosyanın import'ları tek tek arandı.

**SİL (10 dosya + 2 yardımcı):**

| Dosya | Satır | Gerekçe |
|---|---|---|
| `app/apex-us-portfoyu/page.tsx`, `layout.tsx` | 273 + 11 | Sayfa |
| `app/aegis-us-portfoyu/page.tsx`, `layout.tsx` | 276 + 11 | Sayfa |
| `app/api/apex-us-portfolio/route.ts` | 144 | Kapısız API |
| `app/api/aegis-us-portfolio/route.ts` | 119 | Kapısız API |
| `app/api/cron/apex-us/route.ts` | 396 | Ölü cron |
| `app/api/cron/aegis-us/route.ts` | 330 | Ölü cron |
| `lib/apex-us-engine.ts` | 117 | Tek kullanan: yukarıdaki cron + API |
| `lib/aegis-us-engine.ts` | 81 | Tek kullanan: yukarıdaki cron + API |
| `lib/news-priced-in.ts` | 203 | **Yalnız** `cron/apex-us:26` ve `cron/aegis-us:24` import ediyor. Başka çağıran ve testi yok |

**DÜZENLE:**

| Dosya | Ne çıkacak |
|---|---|
| `components/new/AiPortfoyleriScreen.tsx` | `:7-8` yorumdaki "apex-us/aegis-us" ve "ENABLE_US" ifadeleri; `:14` `ENABLE_US` import'u; `:49` `fmtUSD` (başka kullanan yok); `:69` `us?: boolean` (zaten kullanılmıyor); `:79-80` iki state; `:92` koşullu iki `grab`; `:93` `apUS, aeUS` destructure; `:109-110`; `:165-200` US kart dalı; `:202` bağımlılık dizisinden `apexUS, aegisUS`. `flag` alanı kalır (TR kartları kullanıyor, `:137,152,243`). |
| `lib/yahoo-us.ts` | `:116-133` `fetchQuoteUS`. Silme sonrası çağıranı 0 (bugün yalnız iki API + `cron/aegis-us` kullanıyor). `fetchOHLCVUS` kalır (hisse-analiz, ohlcv, swing-sicil, evaluate-engine, scan-us). Önerim: sil. Mimari denetçisi teyit eder. |
| `lib/flags.ts` | `:4` yorumdan "Apex-US, Aegis-US" çıkar. Bayrak kalır (`components/GelecekSirketler.tsx:6,60,62,119` kullanıyor). |
| `lib/us-symbols.ts` | `:2` başlık yorumu "APEX US / Aegis US" → gerçek kullanıcılar (swing sicili, hisse detay, temalar, gelecek şirketler). Yalnız yorum. |
| `lib/__tests__/fixtures/bilinen-ihlaller.json` | I1'den 5 anahtar çıkar: `:3` aegis-us-portfoyu (5), `:5` apex-us-portfoyu (5), `:7` api/apex-us-portfolio (2), `:8` cron/aegis-us (2), `:11` cron/apex-us (3). Toplam 17 ihlal azalır. Güncellenmezse ilke testi "İhlal azaldı" diye kırmızı olur (`lib/__tests__/ilkeler.test.ts:179-193`). |
| `lib/__tests__/cron-guard.test.ts` | `:267-268` alt sınır `>= 40` → `>= 38`, test adı da aynı şekilde. Bugün tam 40 cron route var. Güncellenmezse 38'de kırmızı olur. |
| `docs/denetim/2026-12-guvenlik-envanteri.md` | `:42` notu, tablo satırları #1 `:70`, #5 `:74`, #20 `:89`, #24 `:93` → "silindi (2026-12-14)" |
| `docs/denetim/2026-12-mimari-envanteri.md` | `:38` maxDuration listesinden, `:53` M1 Yahoo maddesindeki `news-priced-in.ts:67` atfından ve `:74` çağıranı olmayan route listesinden `cron/apex-us`, `cron/aegis-us`, `news-priced-in` → silindi notu |
| `docs/denetim/2026-12-durustluk-envanteri.md` | `:128-129` sicil tablosu satır 7-8 → "kod silindi 2026-12-14; tablolar duruyor; sicil sayılmaz" |
| `docs/denetim/2026-12-ozet.md` | `:75` `countTradingDaysBetween` maddesinden `apex-us:217`, `aegis-us:193` çıkar; geriye BIST `apex-portfolio:267` kalır. `:109` M-6: "US cron'ları: apex-us/aegis-us silindi; scan-us/future-scores kararı bekliyor" |
| `scripts/sicil-olcum/README.md` | `:13` not: "apex_us/aegis_us: kod silindi, tablolar ve betimleyici SQL duruyor" |

**DOKUNMA (ortak ya da ilgisiz, kanıtlı):**

| Dosya | Neden |
|---|---|
| `lib/apex-engine.ts` | BIST: `cron/apex-portfolio:18-22`, `api/apex-portfolio:9`. ABD'ye özel kod yok. US motorları yalnız re-export ediyordu. |
| `lib/us-market-guard.ts` | `cron/swing-sicil:15` (vercel.json'da, aktif), `cron/scan-us:17`, `lib/__tests__/tatil-takvimi.test.ts:9` |
| `lib/time-align.ts` | `countTradingDaysBetween` → `cron/apex-portfolio:24` (BIST). ABD tatilleri → `us-market-guard:14`, `hisse-ai-analiz:13` |
| `lib/us-symbols.ts` (kod) | 15+ kullanıcı: hisse detay, temalar, future-scores, swing-sicil … (yalnız yorum düzenlenir) |
| `lib/macro-service.ts` | Birçok BIST kullanıcısı var |
| `app/apex-portfoyu`, `app/api/apex-portfolio`, `app/api/cron/apex-portfolio` | BIST APEX, kapsam dışı |
| `app/yapay-zeka-portfoyu/page.tsx`, `app/api/cron/ai-portfolio/route.ts` | Aegis BIST. US referansı yok (`:290-318` yalnız BIST `apex_portfolio_positions`) |
| `app/api/cron/portfolio-alerts/route.ts` | Yalnız `ai`/`apex` (BIST) pozisyonları (`:35,56-58`). US referansı yok |
| `components/new/AppShell.tsx:81` | "Aegis, APEX ve diğerleri". US linki yok |
| `components/new/BugunScreen.tsx:252-257,572-577` | Yalnız `/api/ai-portfolio`, `/api/apex-portfolio` |
| `app/ai-portfoyler/page.tsx:7,10` | Metinde US yok |
| `middleware.ts`, `app/sitemap.ts`, `next.config.mjs` | US portföy yolu yok (matcher `:69`, sitemap yalnız `/tarama` vb.) |
| `vercel.json` | US cron girdisi zaten yok |
| `lib/sicil.ts` | `SICIL_DEFTERI` (`:77-86`) yalnız `fon-sert-dusus`. US kaydı yok |
| `scripts/sicil-olcum/apex_us.sql`, `aegis_us.sql` | Tablolar duruyor, sorgular geçerli. Tablolar düşürülürse silinir |
| `supabase/migrations/20260522_apex_us.sql`, `20260522_aegis_us.sql` | Migration tarihçesi silinmez |
| `docs/denetim/2026-12-g1-deploy-runbook.md`, `docs/specs/2026-12-13-g1-cron-kapisi.md`, `docs/plans/2026-12-13-ajanli-gelistirme.md:305` | G-1'in tarihsel belgeleri ("40 cron" o anki sayı). Bkz. Kırılma riski 5 |
| `docs/arsiv/*`, `docs/planlar/*` (ör. `GUCLENDIRME-PROMPTU.md:219-223` news-priced-in planı) | Tarihçe |

## Sınır kararı: `scan-us`, `future-scores` (US), ABD evreni

Kanıt: ABD evreni yalnız bu iki portföyde değil.
- `scan-us` (`scan_cache` market='US' yazan tek cron) okuyucuları: `api/firsatlar-us:274,284` (çağıranı yok, bakımda 503),
  `api/tema-performans:78` (← `app/temalar/page.tsx:33`, `app/tema/[id]/page.tsx:66`). *(Düzeltme, borsa müdürü:
  `api/hisse-analiz:128`, `api/signal-stats-summary:59`, `api/gecmis-firsatlar:93` `scan_cache` değil `signal_performance`
  okur — varsayılan BIST, US yalnız `market=US` parametresiyle. `scan-us`'ın gerçek okuyucusu temalar ve `firsatlar-us`.)*
- `future-scores` (US) okuyucusu: `api/future-scores` (varsayılan market US, `:13`) ← `components/GelecekSirketler.tsx:78`.
  US sekmesi `ENABLE_US` ile gizli (`:119`). `lib/future-score-runner.ts` BIST cron'uyla ortak (`future-scores-bist:22`).
- ABD evreninin aktif parçası da var: `cron/swing-sicil` (vercel.json'da) → `us-symbols`, `yahoo-us`, `us-market-guard`.
  Hisse detay ABD sembolünü destekliyor: `HisseDetayScreen.tsx:210`, `HisseDetailClient.tsx:16`.
- **Ek bulgu (bu işin kapsamı dışında):** `/temalar` ve `/tema/[id]` `ENABLE_US` ile **gizli değil**, eski
  `NavbarClient.tsx:25` linkliyor. Bu sayfalar `scan_cache` US'ten, yani **2026-06-26'dan kalma** veriyle tema performansı
  gösteriyor (İ2/İ3 riski). **Doğrulandı (borsa müdürü):** ekranda veri tarihi yok; `api/tema-performans/route.ts:146`
  `timestamp`'i `new Date()` ile üretiyor (bayat veri "şimdi" damgalı). Ayrı, öncelikli büyük iş olarak açılır.

Seçenekler (karar kullanıcının):
- **A. Dar (varsayılan, Önerim):** Yalnız APEX US + Aegis US. Yukarıdaki harita.
- **B. A + ölü ABD yazıcıları:** Ek olarak `app/api/cron/scan-us/route.ts` (251), `app/api/cron/future-scores/route.ts` (79)
  ve çağıranı olmayan `app/api/firsatlar-us/route.ts` (340; fixture I1 `:13` 2 ihlal) silinir. Okuyucular
  (temalar, hisse-analiz, GelecekSirketler US sekmesi) kalır ve zaten bayat veri okuyor. Cron alt sınırı `>= 36` olur.
  Yazıcılar silinince ABD veri hattının geri açılması kod geri getirmeyi gerektirir. Bugün de veri üretmiyorlar.
- **C. Tam ABD evreni:** `ENABLE_US`, temalar, GelecekSirketler US, hisse detay US, swing sicili. Swing sicili aktif ve
  gizli bir ölçüm. Bu ayrı bir ürün kararı ve ayrı bir spec ister. Bu işte önerilmez.

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| Silinecek tablo yazarları | `cron/apex-us`, `cron/aegis-us` | Var | `apex-us/route.ts:84-375`, `aegis-us/route.ts:79-311` |
| US tabloların bayatlığı | `apex_us_*`, `aegis_us_*` | Var | Repo sahibinin SELECT'i (2026-12-14), yukarıda |
| Dış çağıran yokluğu | Vercel log + DB | Kullanıcı beyanı | Ajan tarafından doğrulanmadı (log erişimi yok) |
| `NEXT_PUBLIC_ENABLE_US` Vercel değeri | Vercel env | **Doğrulanamadı** | Kodda varsayılan kapalı (`flags.ts:8`); repo sahibi "gizli" diyor |

Yeni veri kaynağı yok.

## İlke riskleri
- **İ1:** Azaltır. Silinen dosyalar 17 bilinen I1 ihlali taşıyor (AL/SAT/TUT karar metinleri, ör. `aegis-us/route.ts:6`
  "Haftalık AL/SAT/TUT"). Sicil iddiası değişmiyor. `SICIL_DEFTERI`'nde US kaydı yoktu, dürüstlük envanteri de "sicil
  sayılmaz" diyordu.
- **İ2/İ3:** Azaltır. Herkese açık API'ler 6 ay bayat portföyü "canlı değer" diye dönüyordu (`apex-us-portfolio:4`).
  Kalan risk temalar sayfasında (bkz. Ek bulgu, kapsam dışı).
- **İ4, İ5, İ6, İ7, İ8:** Etki yok. Yeni metin eklenmiyor.
- **İ9:** Etki yok. Performans iddiası eklenmiyor, istatistik denetçisi gerekmez.
- **Tarihçe:** Tablolar kaldığı için geçmiş kararlar ve kayıtlar silinmiyor. "Kötü sonucu gizleme" sayılmaz.

## Güvenlik yüzeyi (route → yetki sınıfı)
| Route | Bugün | Sonra |
|---|---|---|
| `GET /api/apex-us-portfolio` | HA (kimliksiz, limitsiz Yahoo fan-out) | **Silinir → 404** |
| `GET /api/aegis-us-portfolio` | HA (aynı) | **Silinir → 404** |
| `GET /api/cron/apex-us` | CR (G-1: yalnız Bearer) | **Silinir → 404** |
| `GET /api/cron/aegis-us` | CR (G-1: yalnız Bearer) | **Silinir → 404** |
| `/apex-us-portfoyu`, `/aegis-us-portfoyu` (sayfa) | Bayrakla 404 | Dosya yok → 404 |

Yeni route, env, bağımlılık ya da DB değişikliği yok. Yüzey yalnız küçülüyor.

## Veritabanı (UYGULANMAYACAK, isteğe bağlı, kullanıcı SQL Editor'da çalıştırır)
Bu iş tablolara dokunmaz. İleride düşürmek istenirse önce sayım ve yedek alınır:

```sql
-- 1) Sayım (kaydet)
SELECT 'apex_us_positions' t, count(*) FROM public.apex_us_positions
UNION ALL SELECT 'apex_us_history',   count(*) FROM public.apex_us_history
UNION ALL SELECT 'apex_us_decisions', count(*) FROM public.apex_us_decisions
UNION ALL SELECT 'aegis_us_positions', count(*) FROM public.aegis_us_positions
UNION ALL SELECT 'aegis_us_history',   count(*) FROM public.aegis_us_history
UNION ALL SELECT 'aegis_us_decisions', count(*) FROM public.aegis_us_decisions;
-- 1b) Betimleyici sonucu arşivle (borsa müdürü): scripts/sicil-olcum/apex_us.sql ve aegis_us.sql bir kez koşulur,
--     çıktı docs/ altına kaydedilir — kötü sonuç da kayıtta kalır.
-- 2) Yedek: Supabase Table Editor → her tablo "Export to CSV" (ya da pg_dump -t ...)
-- 3) Yalnız yedek doğrulandıktan sonra (politikalar ve indeksler tabloyla birlikte düşer):
-- DROP TABLE public.apex_us_decisions, public.apex_us_history, public.apex_us_positions,
--            public.aegis_us_decisions, public.aegis_us_history, public.aegis_us_positions;
```
`scan_cache` / `future_scores` içindeki market='US' satırlarına **dokunulmaz**: temalar, hisse-analiz ve GelecekSirketler
okuyor. Tablolar düşürülürse `scripts/sicil-olcum/{apex_us,aegis_us}.sql` de silinir. Migration dosyaları kalır.

## Kırılma riskleri
1. **Ölü link / 404:** İki sayfaya tek link `AiPortfoyleriScreen.tsx:174,190`, düzenle listesinde. Middleware, sitemap,
   next.config ve AppShell'de US portföy yolu yok (yukarıda kanıtlı). Make.com, TradingView ve Stripe tüketicileri bu
   yolları kullanmıyor (`docs/GUVENLIK.md` dış tüketiciler).
2. **G-1 yapısal testi:** `cron-guard.test.ts:268` `>= 40` sabiti. Bugün tam 40 olduğu için silme sonrası kırmızı olur, `>= 38`
   yapılır (B seçeneğinde `>= 36`). `vercel.json` testi (`:281-298`) etkilenmez (US yolları orada yok). Dev sayısı (4)
   değişmez.
3. **İlke testi:** `bilinen-ihlaller.json` 5 anahtar azalmazsa test kırmızı olur ("liste yalnız küçülür" kuralı bunu zorunlu kılar).
4. **Test sayısı:** Silinen test dosyası ya da `it` yok. `npm test` toplam test sayısı **değişmez**, yalnız iki sabit güncellenir.
5. **Sıralama / G-1 çakışması:** Bu dal G-1'in (PR #19, merge edilmedi) üstünde. G-1 bu iki cron dosyasını değiştiriyor
   (`git diff main...HEAD`: apex-us +3/−9, aegis-us +3/−7). G-1 runbook'u (`2026-12-g1-deploy-runbook.md:103`) deploy sonrası
   24 saat bu yollardaki **401** sayısını izlemeyi istiyor. Bu iş önce çıkarsa 401 yerine 404 görülür ve gözlem bozulur.
   **Önerim:** PR tabanı #19 merge olana dek `claude/g1-cron-kapisi`. Merge ise G-1 deploy'u (15 Ara 10:15–11:00 UTC)
   ve 24 saatlik izleme bittikten sonra, en erken 16 Ara 11:00 UTC. **Koşul (yazılım müdürü):** izlemede bu yollarda Vercel
   dışından 401 görülürse merge durur ve kullanıcıya sorulur ("dış çağıran yok" iddiasının tek ampirik sınavı bu sayım).
   #19 merge edilince PR tabanı `main`'e alınır; modify/delete çatışmasında çözüm silmektir.
6. **Changelog:** `ENABLE_US` kapalıyken kullanıcıya görünen bir şey değişmiyor. Sayfalar zaten 404, kart zaten gizli.
   **Önerim:** `changelog.json` girişi yok. Vercel'de `NEXT_PUBLIC_ENABLE_US=true` ise (doğrulanamadı) iki kart kaybolur.
   O zaman patch girişi gerekir (Açık soru 3).
7. **Lint/tsc:** Repoda ESLint yapılandırması yok ve `tsconfig` `noUnusedLocals` kapalı → `fmtUSD`, `ENABLE_US` import'u gibi artıkları hiçbir araç yakalamaz. Kabul ölçütü 1'deki grep bunu kapsar.

## Kabul ölçütleri
1. `grep -rniE "apex[ _-]?us|aegis[ _-]?us|news-priced-in|fetchQuoteUS" app components lib middleware.ts vercel.json next.config.mjs`
   → **0 satır**. (`supabase/migrations/`, `scripts/sicil-olcum/`, `docs/` hariç tutulur, gerekçe yukarıda.)
   Ek: `grep -nE "fmtUSD|ENABLE_US|apexUS|aegisUS" components/new/AiPortfoyleriScreen.tsx` → **0 satır**.
2. `ls app/apex-us-portfoyu app/aegis-us-portfoyu app/api/apex-us-portfolio app/api/aegis-us-portfolio app/api/cron/apex-us app/api/cron/aegis-us lib/apex-us-engine.ts lib/aegis-us-engine.ts lib/news-priced-in.ts` → hepsi "yok".
3. `npx tsc --noEmit`, `npm test`, `npm run build` yeşil (repoda lint yapılandırması yok). CI `kontrol` yeşil.
4. `git diff --stat <taban>...HEAD` içinde şu yollar **yok**: `app/apex-portfoyu/`, `app/api/apex-portfolio/`,
   `app/api/cron/apex-portfolio/`, `lib/apex-engine.ts`, `app/yapay-zeka-portfoyu/`, `app/api/ai-portfolio/`,
   `app/api/cron/ai-portfolio/`, `app/api/weekly-picks/`, `app/api/cron/weekly-picks*/`, `app/api/cron/portfolio-alerts/`,
   `lib/us-market-guard.ts`, `lib/time-align.ts`, `vercel.json`, `supabase/`.
5. G-1 testleri: `find app/api/cron -name route.ts | wc -l` = **38**; `cron-guard.test.ts:268` alt sınırı `>= 38` olarak güncellenir ve test yeşil. "b" ve "c" testleri yeşil.
   İlke testinde `G1 — cron başlığı tavanı = 0` yeşil.
6. `bilinen-ihlaller.json` I1'de yalnız 5 anahtar eksilmiş, başka değer değişmemiş (diff yalnız silinen satırlar).
7. Yerel dev, `NEXT_PUBLIC_ENABLE_US` tanımsız: `/ai-portfoyler` 3 kart gösterir (Haftanın Seçimleri, Aegis, APEX).
   Ağ sekmesinde `/api/*-us-portfolio` isteği yok. `/apex-us-portfoyu`, `/aegis-us-portfoyu`, `/api/apex-us-portfolio`
   ve `/api/aegis-us-portfolio` için **404**.
8. `NEXT_PUBLIC_ENABLE_US=true` ile build: `/ai-portfoyler` yine 3 kart. Bayrağın artık US portföy etkisi kalmaz.
9. Envanter belgelerindeki ilgili satırlar "silindi (2026-12-14)" notunu taşır (düzenle listesindeki 5 belge).

## Etkilenen dosyalar
Sil: yukarıdaki 12 dosya (8 route/sayfa dosyası + 2 layout + 2 motor + `news-priced-in`; tam liste "SİL" tablosunda).
Düzenle: `components/new/AiPortfoyleriScreen.tsx`, `lib/yahoo-us.ts`, `lib/flags.ts`, `lib/us-symbols.ts` (yorum),
`lib/__tests__/fixtures/bilinen-ihlaller.json`, `lib/__tests__/cron-guard.test.ts`, 4 denetim belgesi,
`scripts/sicil-olcum/README.md`. İş bitince `CLAUDE.md` "Güncel durum" güncellenir.

**Çalışacak denetçiler:** mimari (ölü kod, ortak modül kararları, `fetchQuoteUS`) · güvenlik (4 route silinmesi; route
değiştiği için zorunlu) · doğrulayıcı (tsc/test/build + ölçüt 7-8 yerel 404 kontrolü) · dürüstlük (kısa: yalnız
fixture azalması ve kart metni silinmesi, yeni metin yok). **Atlanabilir:** veri (BIST hesabı ve sicil SQL'i değişmiyor),
istatistik (performans/sicil iddiası yok). Atlananlar özette yazılır.

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **Kapsam:** A (dar, önerilen) mı, B (A + `scan-us` + `future-scores` US + `firsatlar-us`) mi? C ayrı spec ister.
2. **Sıralama:** Merge, G-1 deploy'u ve 24 saatlik izleme bitene dek (en erken 16 Ara 11:00 UTC) beklesin mi? Önerim: evet.
3. Vercel Production'da `NEXT_PUBLIC_ENABLE_US` tanımlı mı? Tanımsız ya da `false` ise changelog girişi yok.
4. Temalar sayfalarının bayat US verisi (Ek bulgu) ayrı iş olarak borsa müdürüne açılsın mı?
