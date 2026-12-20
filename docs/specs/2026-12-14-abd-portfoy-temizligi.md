# AI Portföylerinin gizlenmesi + ABD evreninin koddan kaldırılması
> 2026-12-14 (rev. 4.1 — ölçüm düzeltmesi + müdür DÜZELT (2026-12-14)) · Durum: İKİ MÜDÜR ONAY (2. tur; borsa B1 metni + yazılım evaluate-engine imzası işlendi) — KULLANICI ONAYI (2026-12-14: "Önerine göre devam edelim" — açık kararlar 1-6 önerilen biçimde; 6 = PR-A G-1 izlemesi kapandıktan sonra, ≥16 Ara ~11:00 UTC; 7 SELECT sonucu bekliyor, PR-B için) ·
> **Uygulama:** 🔵 KISMİ — PR-A uygulandı (2026-12-14; dal `claude/ai-portfoy-gizleme`). PR-B: 🔵 KISMİ — PR-B uygulandı (2026-12-14; dal `claude/abd-temizligi`, push/merge edilmedi); H10 arşiv SONUÇ'u ve kullanıcı ABD sembol SELECT'i bekliyor (`docs/denetim/2026-12-abd-sicil-arsivi.md`). Kullanıcı kararı: BIST dışı sayfada düğmeler gizli (2026-12-14).
> İsteyen: kullanıcı (sözlü, 2026-12-13): "AI portföylerini vs kaldıralım şimdilik, onlara sonra döneriz. Şu an ABD verisine
> hiç ihtiyacımız yok." Netleştirme: **1a** (AI Portföyleri ekrandan kalkar, cron'lar sürer, geri açma tek bayrak) · **2a**
> (ABD'ye ait her şey koddan silinir, swing sicili dahil; DB kayıtları kalır, DROP yok).
> Önceki dar sürüm ("yalnız apex-us + aegis-us"): commit `5a3399e`. Bu dosya onun yerini alır.

## Amaç
1. **AI Portföyleri (Haftanın Seçimleri, Aegis BIST, APEX BIST) ürün yüzeyinden kalksın.** Sicili olmayan AL/SAT kararları
   ve sicilsiz getiri/"BIST'i geçti" oranları (İ1/İ4/İ9) gösterilmesin. Kod silinmez. Cron'lar 1a gereği sürer, ama arka
   planda biriken veri **betimleyicidir, sicil değildir**. Kanıt: `weekly_picks` ve `ai_portfolio_*` giriş uyumsuzluğu ve
   kıyas/komisyon eksikliği yüzünden sicil sayılmıyor (`docs/denetim/2026-12-durustluk-envanteri.md:125-126`,
   `scripts/sicil-olcum/README.md:11-12`). `apex_portfolio_*` ölçülebilir, ama kısmi satışta `cost_basis` güncellenmiyor
   (`:127`). **Geri açma şartı** (dördü birden): (a) giriş fiyatı, kıyas ve komisyon düzeltmeleri, (b) `rule_version`
   dondurma, (c) ölçüm başlamadan `DENEY-DEFTERI.md` satırı, (d) `lib/sicil.ts` eşiğini geçmek.
2. **ABD hisse evreni koddan silinsin.** Kapsam: 6 aydır veri üretmeyen ABD portföyleri, ABD taraması, ABD temaları, ABD haber
   sekmesi, hisse detaydaki ABD dalı ve gizli ABD swing sicili. Bakım yükü ve herkese açık yüzey küçülür; sonraki ABD
   girişi temiz başlar.

## Bugün nasıl çalışıyor (dosya:satır)
- **Hub:** `app/ai-portfoyler/page.tsx:12-16` → `components/new/AiPortfoyleriScreen.tsx:88-93` üç API'yi çeker
  (`/api/weekly-picks`, `/api/ai-portfolio`, `/api/apex-portfolio`; ABD'li iki API `ENABLE_US` ile, `:92`). Kart linkleri:
  `/haftalik-secimler :125`, `/yapay-zeka-portfoyu :140`, `/apex-portfoyu :156`. Üç detay sayfası eski tasarımda
  (`lib/new-design-routes.ts:24` yalnız hub'ı içerir; `components/ChromeGate.tsx:12`). Hepsi herkese açık
  (`middleware.ts:44-58` korumalı listede yoklar).
- **Diğer girişler:** `AppShell.tsx:40` (sidebar), `:81` (Diğer penceresi); eski `NavbarClient.tsx:27` (Haftanın Seçimleri)
  ve `:49` (AI Portföyleri). `BugunScreen.tsx:239-258` aynı üç API'yi çeker. `:565-578` masaüstü şeritte "Haftanın seçimleri
  +x% · %y BIST'i geçti" ile "AI Portföyleri Aegis/APEX getirisi" gösterir, `:580` "Detay →".
- **API'ler:** üçü de kimliksiz `GET`. `weekly-picks` her istekte Yahoo fan-out yapar (güvenlik envanteri #132, G5).
- **Bakım deseni (`docs/MIMARI.md:48`):** `lib/maintenance.ts:22-34` `MAINTENANCE` tek anahtar. Sayfa tarafında `BakimEkrani`
  (`app/firsatlar/page.tsx:15-29`), API tarafında 503 + ortak `MAINTENANCE_BODY` (`:52-56`, "Kısa süre içinde geri gelecek").
  Nav linki bakım rozetiyle kalır (`AppShell.tsx:35,38`). Başlık yorumu (`:1-12`) "üç yeri birden kapatır … cron erken
  çıkar" diyor; bu bugün firsatlar için de yanlış (fırsat sicili birikiyor, `:27-31`).
- **ABD:** `lib/flags.ts:8` `ENABLE_US` (varsayılan kapalı). Yalnız ABD portföy kartlarını ve GelecekSirketler ABD sekmesini
  gizler. **Gizli olmayan ABD yüzeyleri:**
  - `/temalar`, `/tema/[id]`: eski `NavbarClient.tsx:25` linkliyor. `scan_cache` US 2026-06-26 verisini tarihsiz gösteriyor
    (`api/tema-performans/route.ts:146` `timestamp = new Date()`); İ2/İ3.
  - `BuyuyenSirketler.tsx:162-172` BIST/ABD düğmesi.
  - Gündem Merkezi (`/haberler`; eski Navbar adı "Gündem" `NavbarClient.tsx:44`, başlık `app/haberler/page.tsx:40`):
    `TabHaberler.tsx:153-165` ABD sekmesi. Piyasa hub'ındaki "Gündem" sekmesinde (`PiyasaScreen.tsx:118`) ABD yok.
  - `/hisse/AAPL` gibi doğrudan URL'de ABD dalı (`HisseDetayScreen.tsx:210-211`).
- **ABD cron'ları:** zamanlanmış tek ABD cron'u `swing-sicil` (`vercel.json`, 22:30 UTC). `apex-us`, `aegis-us`, `scan-us`,
  `future-scores` zamanlanmamış.

## Kapsam / Kapsam dışı
**Kapsam:** iki ayrı PR.
- **PR-A, AI Portföyleri gizleme:** hub, 3 detay sayfası, 3 okuma API'si ve tüm nav/Bugün girişleri tek bayrak arkasına alınır.
- **PR-B, ABD kaldırma:** aşağıdaki SİL/DÜZENLE envanteri.

**Kapsam dışı (kanıtlı):**
- **AI portföy hub'ında olmayan seçim ekranları:**
  - Günün Seçimi: `cron/gunun-secimi` → `ai_cache` → `DashboardClient.tsx:213`.
  - Haftanın Seçimi (uzun vade): `cron/haftanin-secimi-uzun` → `UzunVadeFirsatlar.tsx:366`.
  - Yükseliş Adayları: `baby-*` → `YukselisAdaylari.tsx:252`.
- **Sonraki iş (Faz 2 dürüstlük):** Günün Seçimi ve Haftanın Seçimi (uzun vade) sicilsiz bir "seçim" etiketi taşıyor (İ1).
- **Sonraki iş (dürüstlük):** viop ve firsatlar'ın ortak bakım gövdesindeki "Kısa süre içinde geri gelecek" sözü
  (`lib/maintenance.ts:55`) gözden geçirilmeli. Bu PR o gövdeye dokunmaz.
- **Küresel makro göstergeler kalır.** Bunlar ABD hisse evreni değil, BIST makro ve risk skorunun girdisi:
  - FRED (`lib/fred.ts`).
  - US10Y, VIX, DXY (`lib/macro-data.ts:50-52`, `lib/risk-engine.ts:50-56`).
  - `USDTRY`.
  - Ekonomik takvimdeki ABD olayları (`lib/ekonomi-takvimi.ts`, `TabTakvim.tsx:17`).
- **Market filtresi** (`market.eq.BIST,market.is.null`, bugün 10 satır; D2) **kalır**. DB'de `market='US'` satırları duruyor.
- **Filtresiz sorgulardaki D2 riski** bu işle kapanmaz: `cron/gunun-secimi:57`, `backtesting:125,139`, `scan-cache:35`
  (mimari envanter `:35`), `signal-stats/route.ts:33` (kullanıcıya görünen İ2; mimari envanter `:34`), `cron/weekly-picks:81`
  (rev. 4.1, borsa müdürü DÜZELT C). Yeni ABD satırı yazılmayacak, ama eskileri DB'de kalıyor.
- **Tarihçeye dokunulmaz:** DB tabloları, `supabase/migrations/*`, `docs/arsiv/`, `docs/planlar/`, `docs/DERSLER.md`.
- `scripts/sicil-olcum/{apex_us,aegis_us,swing_sicil}.sql` kalır (yalnız SELECT; tablolar durdukça geçerli).

### PR-A: gizleme deseni
> 🔵 KISMİ — PR-A uygulandı (2026-12-14); merge ve canlı doğrulama bekliyor.

`lib/maintenance.ts`'e `aiPortfoyler: true` eklenir. Başlık yorumu (`:1-12`) **anahtar bazında politika** olarak yeniden
yazılır: her anahtar için sayfa, API, cron ve nav davranışı. `aiPortfoyler` için: cron'lar **sürer** (1a), nav linki
**tamamen gizlenir**, API **ayrı gövde** döner. `viop`/`firsatlar` davranışı ve ortak `MAINTENANCE_BODY` değişmez.

| Yer | Bayrak açıkken davranış |
|---|---|
| `app/ai-portfoyler/page.tsx` | `<AppShell><BakimEkrani/></AppShell>`, 200. Metadata açıklaması bayrağa bağlı (ternary) |
| `app/{apex-portfoyu,yapay-zeka-portfoyu,haftalik-secimler}/layout.tsx` | `redirect('/ai-portfoyler')` (307). Eski tasarım; AppShell + eski Navbar çift kabuk olmasın |
| `app/api/{weekly-picks,ai-portfolio,apex-portfolio}/route.ts` | **GET'in ilk deyimi** bakım kontrolü → 503 + yeni `AI_PORTFOY_BAKIM_BODY` (aşağıdaki metin, `maintenance: true`). `weekly-picks`'in Yahoo fan-out'u kontrolden önce çalışmaz. **Cron istisnası yok:** bu uçları iç kod çağırmıyor (tek tüketiciler `AiPortfoyleriScreen`, `BugunScreen`, detay sayfaları), cron'lar tabloya doğrudan yazıyor. Dış tüketici de yok (`docs/GUVENLIK.md:55-60`) |
| `AppShell.tsx:40,81` · `NavbarClient.tsx:27,49` | Link yok (masaüstü, mobil Diğer, eski Navbar) |
| `BugunScreen.tsx:239-258, 565-580` | 3 istek atılmaz; iki şerit bloğu ve "Detay →" görünmez; `:37` yorumu güncellenir |

**Bakım metni** (sayfa ve API gövdesi; dürüstlük denetçisine):
- Başlık: "AI Portföyleri şimdilik kapalı"
- Açıklama: "Bu portföylerin al/sat kararlarının başarısı, komisyon dahil ve endekse göre doğru ölçülmüş bir geçmişle henüz
  kanıtlanmadı. Kanıtlanmadan yeniden gösterilmeyecek. Bu portföylerin al/sat ve stop kararları artık gösterilmiyor ve bildirilmiyor;
  bu kararlara göre açılmış pozisyonlar için çıkış/stop bilgisi verilmeyecek."
- Kurallar: tarih yok, "yakında" yok. "Arka planda kayıt tutmaya devam ediyor" ifadesi kullanıcıya gösterilmez; yalnız
  `CLAUDE.md`'de yer alır. Alternatifler: Fonlar, Piyasa, Bugün.

**Cron ayrımı (1a: hepsi sürer):**

| Cron (`vercel.json`) | Yazdığı tablo | Anthropic | AI portföy kapsamı |
|---|---|---|---|
| `weekly-picks` (Pzt 05:30), `weekly-picks-close` (Cum 18:30) | `weekly_picks` | yok | **Evet**, Haftanın Seçimleri |
| `ai-portfolio` (Pzt 06:30, Cum 14:50) | `ai_portfolio_*` | yok | **Evet**, Aegis BIST |
| `apex-portfolio` (hafta içi 14:55) | `apex_portfolio_*` | yok | **Evet**, APEX BIST |
| `portfolio-alerts` (günde 3 kez) | yazmaz; yalnız `console.warn` (`route.ts:155-160`) | yok | **Evet**, kullanıcıya bildirim yok |
| `gunun-secimi`, `haftanin-secimi-uzun` | `ai_cache` | **var** | Hayır (başka ekranlar) |
| `baby-candidates`, `baby-picks-*` | `baby_picks` | yok | Hayır (Yükseliş Adayları) |

**Maliyet:** Kapsamdaki 5 cron'un hiçbiri Anthropic kullanmıyor. Gizlemenin AI maliyetine etkisi yok.

**Teknik ön koşul (geri açmada; Amaç 1'deki (a)-(d) ürün şartlarına ek, onları değiştirmez):** `/api/weekly-picks`'in Yahoo
fan-out'una paylaşılan RL (güvenlik envanteri #132; yazılım müdürü, PR-A DÜZELT).

### PR-B: ABD envanteri
> 🔵 KISMİ — PR-B uygulandı (2026-12-14); H10 arşiv SONUÇ'u ve kullanıcı ABD sembol SELECT'i bekliyor. Merge en erken 16 Ara ~11:00 UTC (G-1 izlemesi).

Tarama: `grep -rniE "us-symbols|yahoo-us|us-market-guard|ENABLE_US|isUSSymbol|fetchOHLCVUS|'US'|\bABD\b|nasdaq|nyse|S&P|GSPC|swing|_us|-us"`
(`app components lib scripts e2e middleware.ts`). Her silinecek modül için ayrıca importer araması yapıldı. Makro sonuçlar
ayıklandı.

**SİL: 29 dosya, 6.124 satır**

| Grup | Dosyalar | Importer kanıtı |
|---|---|---|
| ABD portföyleri (11) | `app/{apex-us,aegis-us}-portfoyu/{page,layout}.tsx` · `app/api/{apex-us,aegis-us}-portfolio/route.ts` · `app/api/cron/{apex-us,aegis-us}/route.ts` · `lib/{apex-us,aegis-us}-engine.ts` · `lib/news-priced-in.ts` | Dış importer yok. `cron/apex-us:288` BIST tablosu `apex_portfolio_positions`'ı yalnız okuyor |
| ABD veri yazıcıları (3) | `app/api/cron/scan-us/route.ts` · `app/api/cron/future-scores/route.ts` (US; BIST'inki ayrı: `future-scores-bist`) · `app/api/firsatlar-us/route.ts` (bakımda 503, çağıranı yok) | — |
| Swing sicili (7) | `app/api/cron/swing-sicil/route.ts` · `app/api/dev/swing-sicil/route.ts` · `lib/swing-sicil-runner.ts` · `lib/swing-setup.ts` · `lib/__tests__/swing-setup.test.ts` · `scripts/swing-backtest.ts` · `scripts/swing-sicil-dryrun.ts` | `swing-setup`'ı yalnız runner, backtest betiği ve test import ediyor |
| Temalar (5) | `app/temalar/page.tsx` · `app/tema/[id]/page.tsx` · `app/api/tema-performans/route.ts` · `app/api/tema-haberleri/route.ts` · `lib/theme-descriptions.ts` | `theme-descriptions` importerları: iki tema sayfası + `HisseDetailClient:18` + `FirsatKarti:21` (ikisi de düzenleniyor) |
| ABD altyapısı (3) | `lib/us-symbols.ts` · `lib/yahoo-us.ts` · `lib/us-market-guard.ts` | DÜZENLE bitince importer 0. ABD/BIST sembol çakışması yok (538 × 619, kesişim boş; ölçüldü) |

**DÜZENLE: 43 kod/test/yapılandırma dosyası + 2 yeni test (`abd-izi`, `evaluate-engine-market`).** Satır numaraları bugünkü HEAD `5a3399e`'ye göre.

| Dosya | Ne çıkar |
|---|---|
| `app/api/ohlcv/route.ts:3,27,57-69` | `market=US` dalı, `fetchOHLCVUS` |
| `app/api/hisse-analiz/route.ts:19-20,107-129,213-231,309` (`:213` yorumu dahil) | `isUS` dalı. `market.eq.BIST,market.is.null` (`:129`) koşulsuz kalır |
| `app/api/hisse-ai-analiz/route.ts:8,47,81` | `market` parametresi |
| `app/api/{earnings-quality:16,32 · forward-outlook:15,40 · peer-valuation:14,38}/route.ts` | `isUSSymbol` erken dönüşü |
| `app/api/news-impact/route.ts:17,33-85` | `^GSPC`/S&P 500 dalı. Kıyas her zaman XU100 |
| `app/api/future-scores/route.ts:4,13,22-27` | Varsayılan `US` → yalnız `BIST`, `.eq('market','BIST')` sabit |
| `app/api/{gecmis-firsatlar:92-93 · signal-stats-summary:47-59 · growth-momentum:17 · fundamental-health:27}/route.ts` | `market=US` dalı. BIST filtresi kalır |
| `app/api/screener/route.ts:49,60` | `'US'` ve `'all'` çıkar. `?market=all` **bugün ABD satırlarını da döndürüyor**; değişiklik sonrası her zaman `.eq('market','BIST')` |
| `app/api/haber/route.ts:108-…,171-…,254-262` | `US_RSS_SOURCES`, `fetchUSHaberler`, `market=US` dalı |
| `app/api/firsatlar/route.ts:50-51,292,358` | **Yalnız yorum:** `scan-us` ve `market='US'` ifadeleri → "DB'de eski ABD satırları duruyor" |
| `lib/signal-horizons.ts:7` | **Yalnız yorum:** `/api/firsatlar-us` atfı |
| `lib/bist-future-themes.ts:4` | **Yalnız yorum:** "US tarafı us-symbols.ts…" cümlesi |
| `app/haberler/TabHaberler.tsx:22,69,153-165` | BIST/ABD seçici |
| `app/hisse/[sembol]/HisseDetailClient.tsx:16,18,199-201,316,402,469,481,660-675` | `isUS`, `$` para birimi, tema rozetleri, `/tema/` linki |
| `components/new/HisseDetayScreen.tsx:19,86-94,210-211,240-353,364,832,866,895,940,1039` | `isUS`/`market` dalları |
| `components/{GelecekGorunumu:24-40 · PeerDegerleme:14-31 · FinansalSaglik:15 · HaberEtkisi:44 · GelismisAiAnaliz:54,92}.tsx` | `market: 'BIST' \| 'US'` prop'u, US erken dönüşleri |
| `components/new/AiPortfoyleriScreen.tsx:7-8,14,49,69,79-80,92-93,109-110,165-202` | ABD kartları, `ENABLE_US`, `fmtUSD` |
| `components/GelecekSirketler.tsx:6,23,31-45,59-70,118-130` | ABD sekmesi, `US_THEMES`, `ENABLE_US` |
| `components/BuyuyenSirketler.tsx:31,160-173,197-198` | Pazar düğmesi |
| `components/FirsatKarti.tsx:20-21,386-400` | Tema rozetleri (yalnız ABD sembolde doluyordu) |
| `components/NavbarClient.tsx:25` | `/temalar` linki |
| `components/new/KarKalitesi.tsx:58` | `reason === 'us'` dalı |
| `lib/flags.ts:4-8` | `ENABLE_US`. `ENABLE_ECONOMIC_CALENDAR` kalır |
| `lib/time-align.ts` | Silinecekler: `ABD_TATILLERI` (`:80-107`), `abdGunu` (`:133-136`), `abdTatilMi` (`:150-154`), `getUSMarketStatus` (`:186-206`), `toETTime` (`:405-407`). Ayrıca **`checkFreshness`** (`:238-…`; `'yahoo'` dalı `:244` `getUSMarketStatus` çağırıyor) ve **`getLastBusinessDay`** (`:303-…`; `market: 'bist'\|'us'`, `abdTatilMi`) da silinir. İkisinin de dış importer'ı 0 (ölçüldü). `checkFreshness`'in yahoo dalını BIST'e çevirmek davranış değişikliği olur, silmek tercih edildi. Yalnız onların kullandığı `FRESHNESS_CONFIGS`, `humanizeAge` ve `DataFreshness` da importer kontrolüyle gider. **Kalanlar:** TR listeleri, `getBISTMarketStatus`, `countTradingDaysBetween` (BIST `cron/apex-portfolio:24`), `shouldRunBistCron`, `gerekliTakvimYillari` |
| `lib/hisse-ai-analiz.ts:13,22-23` | `advancedReportTtlMs(market, now)` → `advancedReportTtlMs(now)` |
| `lib/evaluate-engine.ts:32,226-235,271-273` | ABD dalı çıkar. `signal_performance` sorgusuna `market.eq.BIST,market.is.null` eklenir; yoksa pencereye düşen bir ABD satırı `.IS` ekli BIST fetcher'ına gider. **İzlenen `evaluate` cron'unda davranış değişikliği:** bkz. Kabul 13 |
| `lib/future-score-runner.ts:2,46` · `lib/growth-momentum-runner.ts:72,124,163` · `lib/api-client.ts:13-18,49-54` | `'US' \| 'BIST'` → `'BIST'`. Yalnız tip daraltması. PR açıklamasına not: "izlenen BIST cron'larının lib'i değişti, yalnız tip" |
| `lib/__tests__/tatil-takvimi.test.ts` | `:4-9` import satırlarından `ABD_TATILLERI`, `abdTatilMi`, `getUSMarketStatus`, `shouldRunUSCron` çıkar. `describe('ABD tatil takvimi')` silinir (`:81-98`, 3 `it`). `:105` `abdTatilMi('2099-01-01')` satırı çıkar. `:140` bitiş bekçisindeki ABD satırı çıkar, test adı (`:136`) "TR listesi" olur |
| `lib/__tests__/hisse-ai-analiz.test.ts` | 7 `advancedReportTtlMs('BIST', …)` çağrısı yeni imzaya geçer |
| `lib/__tests__/cron-guard.test.ts:267-269` | `cron.length >= 40` → `>= 35`, `dev.length === 4` → `3`, test adı da güncellenir |
| `lib/__tests__/fixtures/bilinen-ihlaller.json` | I1'den 6 anahtar çıkar: `aegis-us-portfoyu` (5), `apex-us-portfoyu` (5), `api/apex-us-portfolio` (2), `cron/aegis-us` (2), `cron/apex-us` (3), `api/firsatlar-us` (2); toplam **19 ihlal**. `HisseDetailClient` (5), `HisseDetayScreen` (12), `hisse-analiz` (1), `lib/hisse-ai-analiz` (6) sayıları düşerse güncellenir; artış yasak |
| `vercel.json` | `/api/cron/swing-sicil` girdisi çıkar; 54 → **53** |
| **YENİ** `lib/__tests__/abd-izi.test.ts` | Bkz. Kabul 12 |

**DOKUNMA (ortak BIST, kanıtlı):**
- `lib/apex-engine.ts` (BIST, `cron/apex-portfolio:18-22`)
- `lib/time-align.ts` TR kısmı
- Makro: `lib/macro-*`, `lib/fred.ts`, `lib/risk-engine.ts:50-56`
- Makro takvim: `lib/ekonomi-takvimi.ts`, `TabTakvim.tsx`
- `app/api/cron/future-scores-bist`; `lib/bist-future-themes.ts` kodu (yalnız `:4` yorumu düzenlenir)
- `lib/ilkeler/tarama.ts:27`
- AI portföy cron'ları

**Kalan cron route'ları (35):** ai-portfolio, alerts, apex-portfolio, baby-candidates, baby-picks-evaluate, baby-picks-snapshot,
bank-health, bulten, combo-stats, earnings-notify, earnings-quality, evaluate, firsat-picks-evaluate, firsat-picks-snapshot,
firsatlar-fundamentals, fund-scan, future-scores-bist, growth-momentum-bist, gunun-secimi, haftanin-secimi-uzun, long-term,
macro, macro-refresh, news-catalyst, portfolio-alerts, price-alerts, scan, scan-cache, scanner-evaluate, sector-medians,
smart-signal, veri-arsivi, viop-scan, weekly-picks, weekly-picks-close. **Dev route'ları (3):** eval-status,
repair-evaluations, scoring-ab.

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| AI portföy verisi (gizlenir, yazılmaya devam eder; **betimleyici**) | `weekly_picks`, `ai_portfolio_*`, `apex_portfolio_*` | Var | Cron tablosu yukarıda; sicil durumu dürüstlük envanteri `:125-127` |
| ABD tabloları (kod silinir, satırlar kalır) | `apex_us_{positions,history,decisions}`, `aegis_us_{…}`, `swing_sicil` | Var | `supabase/migrations/20260522_apex_us.sql`, `20260522_aegis_us.sql`, `20260911_swing_sicil.sql` |
| Paylaşılan tablolardaki ABD satırları | `scan_cache`, `future_scores`, `signal_performance` (`market='US'`) | Var | `20260522_scan_cache_market.sql`, `20260523_future_scores.sql`, `20260602/0603_signal_performance_market.sql` |
| ABD sembolü tutan kullanıcı kayıtları | `portfolyo_pozisyonlar.sembol`, `watchlist.sembol`, `price_alerts.sembol`, `signal_tracker.sembol`, `saved_signals.sembol` | Tablo var; **ABD satır sayısı ölçülmedi** | `20260321_portfolyo.sql`, `20260321_watchlist.sql`, `20260328_price_alerts.sql`, `20260517_signal_tracker.sql`, `supabase/schema.sql:34-37`. `app/api/portfolyo/route.ts:54-75` sembol doğrulamıyor. Bkz. "PR-B öncesi SELECT" |
| `swing_sicil` güncel n / açık pozisyon | `scripts/sicil-olcum/swing_sicil.sql` | **Ölçülmedi** | H10 arşivinde ölçülecek |
| `NEXT_PUBLIC_ENABLE_US` Vercel değeri | Vercel env | **Doğrulanamadı** | PR-B sonrası anlamsız; değişken elle silinebilir |

Yeni veri kaynağı eklenmiyor.

**PR-B öncesi SELECT (kullanıcı SQL Editor'da tek kez çalıştırır).** Geliştirici, `lib/us-symbols.ts`'teki
`US_SYMBOL_LIST`'ten (538 sembol) `:us` dizisini üretir:
```sql
WITH us(s) AS (SELECT unnest(ARRAY[/* :us */]::text[]))
SELECT 'portfolyo_pozisyonlar' t, count(*), count(DISTINCT user_id) FROM public.portfolyo_pozisyonlar WHERE upper(trim(sembol)) IN (SELECT s FROM us)
UNION ALL SELECT 'watchlist',      count(*), count(DISTINCT user_id) FROM public.watchlist      WHERE upper(trim(sembol)) IN (SELECT s FROM us)
UNION ALL SELECT 'price_alerts',   count(*), count(DISTINCT user_id) FROM public.price_alerts   WHERE upper(trim(sembol)) IN (SELECT s FROM us)
UNION ALL SELECT 'signal_tracker', count(*), count(DISTINCT user_id) FROM public.signal_tracker WHERE upper(trim(sembol)) IN (SELECT s FROM us)
UNION ALL SELECT 'saved_signals',  count(*), count(DISTINCT user_id) FROM public.saved_signals  WHERE upper(trim(sembol)) IN (SELECT s FROM us);
```
Sonuç sıfırdan büyükse bu kullanıcıların ABD satırları PR-B sonrasında fiyatsız ya da "veri yok" görünür. Kayıp
kullanıcıya habersiz olmamalı; ne yapılacağına kullanıcı karar verir (Açık soru 7).

## İlke riskleri
- **İ1:** Risk azalır.
  - PR-A, 3 sayfanın AL/SAT kararlarını ve Bugün'deki portföy getirilerini yüzeyden kaldırır. Fixture'daki
    `apex-portfoyu` (5) ve `yapay-zeka-portfoyu` (5) dosyalar durduğu için sayılmaya devam eder.
  - PR-B 19 bilinen ihlali siler.
  - Bu portföylerin hiçbiri `SICIL_DEFTERI`'nde yok.
- **İ1/İ5, arka plan verisi:** Biriken veri sicil diye sunulmaz; geri açma şartı Amaç 1'de. Bakım metni ve changelog
  "kayıt tutmaya devam ediyor" demez; ölçüm devam ediyor algısıyla güven üretilmez.
- **İ1/İ6, sızıntı:** Bu üç tabloyu PR-A'nın kapattığı 3 API ve cron'lar dışında okuyan kod yok (grep). Sohbet, Telegram
  (`/api/changelog/latest`) ve karşılama/giriş metinlerinde atıf yok. `portfolio-alerts` yalnız log yazar.
- **Pozisyon tutan takipçi:** Bu kararları izleyip pozisyon açmış kullanıcı, al/sat ve stop güncellemelerinin durduğunu
  bakım ekranından ve changelog'dan (Telegram'a da gider) açıkça öğrenir.
- **İ4/İ9:** Bugün şeridindeki sicilsiz "BIST'i geçti" iddiası PR-A ile kalkar.
- **İ2/İ3:** Temalar'ın bayat, tarihsiz ve "şimdi" damgalı verisi PR-B ile kalkar.
- **İ9, H10 arşivi:** Swing sicili tek ileriye dönük, önceden kayıtlı deney (dürüstlük envanteri `:142`). Sıra zorunlu:
  - **(a) Önce karar commit'i.** SQL koşulmadan önce, ayrı bir commit'le `DENEY-DEFTERI.md:24` H10 satırı şöyle işaretlenir:
    "durduruldu — 2026-12-13 kullanıcı kararı, sonuca bakılmadan; gerekçe: kapsam (ABD şimdilik yok)". Aynı commit'te
    `:35` toplam satırı güncellenir ("1 ileriye dönük (H10, durduruldu)"). H6-H9 kanıt sütunundaki `swing-backtest.ts`
    atıflarına "silindi, son hali `847c59e`" eklenir.
  - **(b) Arşiv.** Ardından `swing_sicil.sql`, `apex_us.sql` ve `aegis_us.sql` bir kez koşulur ve çıktı olduğu gibi
    `docs/denetim/2026-12-abd-sicil-arsivi.md`'ye yazılır.
    - Açık pozisyonlar (`AKTIF = bekliyor/acik/cikiyor`, `lib/swing-sicil-runner.ts:30`; en uzun tutma 60 mum,
      `lib/swing-setup.ts:47`) durum bazında sayılır ve hem arşive hem deftere yazılır.
    - Kapanmış örneklem sağdan sansürlüdür. Kod en erken 2026-09-11'de yazıldı (`847c59e`; gerçek ilk sinyal tarihi: sorgu 1 `ilk` sütunu) ve karar anına (2026-12-13) kadar en çok ~65 işlem günü çalışmış olabilir; en uzun tutma 60 mum olduğundan süre dolumuna (`sure-doldu`) yalnız ilk birkaç günün sinyalleri ulaşabilirdi. Bu yüzden kapanmış örneklem yapısı gereği kısa sürede kapanan pozisyonlara kayar; hâlâ açık olanlar (sorgu 4) cron durduğu için hiç kapanmayacak. Bu sayılardan kural hakkında olumlu ya da olumsuz sonuç çıkarılmaz. Çıkış nedeni ve tutma süresi dağılımı: sorgu 5.
      Bu yüzden **"yorumlanmaz"** etiketi zorunludur. `swing_sicil.sql` 'gecerli' dönse bile kural
      `SICIL_DEFTERI`'ne girmez. Arşive ayrıca çıkış nedeni sayım sorgusu ve kesim sorgusu (merge öncesi + deploy sonrası)
      girer; metinler `docs/denetim/2026-12-abd-sicil-arsivi.md` (rev. 4.1, borsa müdürü DÜZELT A3).
  - **(c) Kimlik.** Arşivde `rule_version = 'durum-v1-1d-di'` ile `lib/swing-setup.ts` ve `lib/swing-sicil-runner.ts`'in son
    commit'i (`847c59e`) yer alır. Deney yeniden başlarsa **yeni H satırı** açılır; eski kayıtlarla birleştirilmez.
  - **(d) Boşluk günlüğü.** `BOSLUK-GUNLUGU.md:27` satırına "durduruldu, boşluk değil" notu düşülür; tarih: "cron PR-B
    deploy'u ile durdu (<tarih>)" (deploy günü doldurulur; rev. 4.1).
- **İ5, changelog:** Metin aşağıda; dürüstlük denetçisinden geçer.
- **İ7, İ8:** Etki yok.

## Güvenlik yüzeyi (route → yetki sınıfı)
| Route | Bugün | Sonra |
|---|---|---|
| `GET /api/{weekly-picks,ai-portfolio,apex-portfolio}` | HA (weekly-picks Yahoo fan-out yapıyor) | HA, **503 bakım** (ilk deyim): veri yok, fan-out yok (PR-A) |
| `/ai-portfoyler` · `/apex-portfoyu`, `/yapay-zeka-portfoyu`, `/haftalik-secimler` | açık sayfa | bakım ekranı 200 · 307 → hub (PR-A) |
| `GET /api/{apex-us,aegis-us}-portfolio`, `/api/firsatlar-us`, `/api/tema-performans`, `/api/tema-haberleri` (kimliksiz `ai_cache` yazıcısı) | HA | **Silinir → 404** (PR-B) |
| `GET /api/cron/{apex-us,aegis-us,scan-us,future-scores,swing-sicil}` | CR (G-1: yalnız Bearer) | **Silinir → 404** |
| `GET /api/dev/swing-sicil` | DH | **Silinir → 404** |
| `ohlcv`, `hisse-analiz`, `screener`, `haber` vb. | HA | Sınıf değişmez; `market=US`/`all` yok sayılır |
| `/temalar`, `/tema/[id]`, `/{apex,aegis}-us-portfoyu` | açık / bayrakla 404 | 404 |

Yeni route, env, bağımlılık ya da DB değişikliği yok. Güvenlik denetçisi iki PR'da da çalışır.

## Veritabanı (UYGULANMAZ; isteğe bağlı, sonra, kullanıcı SQL Editor'da)
Bu iş hiçbir tabloya yazmaz. İleride temizlik istenirse sıra şu:
1. Arşiv alınır (yukarıdaki arşiv dosyası).
2. CSV yedeği alınır.
3. Ancak yedek doğrulandıktan sonra:
```sql
-- DROP TABLE public.apex_us_decisions, public.apex_us_history, public.apex_us_positions,
--            public.aegis_us_decisions, public.aegis_us_history, public.aegis_us_positions, public.swing_sicil;
-- DELETE FROM public.scan_cache WHERE market='US';  -- future_scores, signal_performance aynı; önce count(*)
-- DELETE FROM public.ai_cache WHERE cache_key LIKE 'tema-news-%';  -- (rev. 4.1: kolon adı cache_key)
```
**Öneri (rev. 4.1, borsa müdürü (d); uygulanmadı, kullanıcı kararı):** PR-B sonrası ayrı ve isteğe bağlı iş. Sıra: arşiv →
CSV yedek → `count(*)` → DELETE.
```sql
-- DELETE FROM public.scan_cache    WHERE market='US';   -- önerilir
-- DELETE FROM public.future_scores WHERE market='US';   -- önerilir
-- signal_performance market='US' SİLİNMEZ; tarihçe kalır. Filtresiz okuyucular (signal-stats, ai/apex-portfolio dynamicWinRate, backtesting) düzelene kadar ABD satırları bu istatistiklere girmeye devam eder.
-- DELETE FROM public.ai_cache WHERE cache_key LIKE 'tema-news-%';  -- silinebilir
```
Tablolar düşürülürse `scripts/sicil-olcum/{apex_us,aegis_us,swing_sicil}.sql` de silinir. BIST market filtreleri yine kalır
(`market IS NULL` satırları).

## Parçalama (iki PR, sıra A → B; iki müdür de onaylıyor)
- **Geri alma:** A bayrakla geri açılır, B revert ister.
- **Sıralama şartı:** A cron yollarına dokunmuyor, B G-1 izlemesindeki yolları siliyor.
- **Denetçi seti:** A için dürüstlük ve mimari. B için güvenlik, veri, mimari ve istatistik (H10 arşivi).
- **Boyut:** B yaklaşık 6,1 bin satır siliyor ve 43 dosyayı düzenliyor; A yaklaşık 12 dosya.
- **Çakışma:** ortak dosya yalnız `NavbarClient.tsx` (A `:27,:49`, B `:25`). A önce gider, B onun üstüne rebase edilir.

## Sıralama ve G-1 çakışması
Bu worktree G-1'in (PR #19, `claude/g1-cron-kapisi`, merge edilmedi) üstünde duruyor (`f89cdc2`). `main`'e her merge bir
production deploy'u demek.
- **PR-B (önceki spec'ten aynen):** G-1 deploy'u (15 Ara 10:15-11:00 UTC) ve 24 saatlik izleme bitmeden merge edilmez;
  **en erken 16 Ara 2026 ~11:00 UTC**.
  - Gerekçe: runbook bu yollardaki 401'leri izliyor (`2026-12-g1-deploy-runbook.md:103`) ve `swing-sicil`'den 200 bekliyor
    (`:106,119-121`).
  - Koşul: izlemede bu yollara Vercel dışından 401 gelirse merge durur ve kullanıcıya sorulur.
  - Çakışan dosyalar (G-1 de değiştiriyor): `cron/{apex-us,aegis-us,scan-us,future-scores,swing-sicil}`, `dev/swing-sicil`,
    `cron-guard.test.ts`, 3 denetim belgesi, `BOSLUK-GUNLUGU.md`.
  - PR tabanı #19 merge olana dek `claude/g1-cron-kapisi`, sonra `main`. Modify/delete çatışmasında çözüm silmektir.
- **PR-A:** Açık soru 6'da iki görüş var. **Varsayılan sıra (yazılımın güvenli sırası):** G-1'in 24 saatlik izlemesi
  kapandıktan sonra (≥ 16 Ara ~11:00 UTC), PR-B'den önce, ayrı bir deploy.

## Kabul ölçütleri
**PR-A**
1. `npx tsc --noEmit`, `npm test`, `npm run build` yeşil (repoda lint yapılandırması yok); CI `kontrol` yeşil.
2. Yerel dev'de `/ai-portfoyler` 200 döner ve bakım başlığı görünür. Ağ sekmesinde
   `/api/weekly-picks|ai-portfolio|apex-portfolio` isteği yok. Üç detay sayfası 307 ile `/ai-portfoyler`'e yönlenir.
3. `curl -i localhost:3000/api/weekly-picks` (ve diğer ikisi) → `503`; gövdede `"maintenance":true` ve "kanıtlanmadan yeniden
   gösterilmeyecek" ve "çıkış/stop bilgisi verilmeyecek" metni var. Gövdede "Kısa süre içinde" ve "güncellenmiyor" yok
   (cron'lar sürdüğü için "güncellenmiyor" yanlış olur — borsa müdürü 2. tur). Viop ve firsatlar gövdesi değişmemiş.
4. Masaüstü sidebar, mobil Diğer penceresi ve eski Navbar'da (ör. `/emtia-endeks`) "AI Portföyleri" ve "Haftanın
   Seçimleri" yok.
5. `/bugun` masaüstü şeridinde "AI Portföyleri", "Haftanın seçimleri" ve "Detay →" yok, 3 istek de yok. `/bugun` oturumlu
   bir sayfa: `E2E_EMAIL` varsa yerelde, yoksa Vercel preview'da doğrulanır; ikisi de yoksa "doğrulanamadı" yazılır.
6. **Tek bayrak:** yerelde `aiPortfoyler: false` yapılınca hub'daki 3 kart, nav linkleri, Bugün şeridi ve API 200 geri
   gelir. Bu değişiklik commit edilmez. Kabul 7'deki test de yeşil kalır.
7. Yeni `lib/__tests__/ai-portfoy-gizleme.test.ts` (statik kaynak denetimi, cron-guard deseni). Bayrağın **değerini değil
   bağlantısını** sınar:
   - 3 API route'unda GET'in **ilk deyimi** `isUnderMaintenance('aiPortfoyler')` kontrolü (Yahoo/Supabase çağrısı ondan
     sonra gelir).
   - 3 layout, `AppShell.tsx`, `NavbarClient.tsx` ve `BugunScreen.tsx` bayrağı okuyor.
   - 5 AI portföy cron dosyasında `aiPortfoyler` geçmiyor.
8. `git diff --stat` içinde `app/api/cron/` ve `vercel.json` yok. `CLAUDE.md`'de "cron'lar sürer, veri betimleyici, geri
   açma şartı (a)-(d)" notu var.

**PR-B**

9. Kabul 1 aynen geçerli. `find app/api/cron -name route.ts | wc -l` = **35**, `ls app/api/dev` = 3, `vercel.json` 53 girdi.
   `cron-guard` a/b/c testleri ve ilke testindeki `G1 — cron başlığı tavanı = 0` yeşil.
10. SİL tablosundaki 29 yolun hiçbiri yok.
11. H10 arşivi tamam:
    - Karar commit'i arşiv commit'inden **önce** (`git log`).
    - `DENEY-DEFTERI.md:24` ve `:35` güncel.
    - Arşiv dosyasında 3 SQL çıktısı, durum bazında açık pozisyon sayısı, `rule_version`, `847c59e` ve "yorumlanmaz" etiketi
      var.
    - Koşulamadıysa "koşulamadı" yazılı ve kullanıcı bunu onaylamış.
12. **`abd-izi.test.ts`.**
    - Kapsam: `app components lib middleware.ts next.config.mjs vercel.json`, `__tests__` hariç. "Taranan dosya sayısı > 0"
      iddiası var.
    - Başlık yorumu: "Bu bir kapsam kararı testidir (2026-12 ABD kaldırma). Yeni ABD spec'i bu testi kaldırır. `\/tema\/`
      yasağı ileride bir BIST tema sayfasını da engeller; bilinçlidir."
    - 0 eşleşme beklenen desen:
      `/us-symbols|yahoo-us|us-market-guard|isUSSymbol|fetchOHLCVUS|fetchQuoteUS|US_SYMBOL|ENABLE_US|getUSMarketStatus|abdTatilMi|ABD_TATILLERI|apex[-_]us|aegis[-_]us|scan-us|firsatlar-us|swing[-_](sicil|setup)|news-priced-in|tema-(performans|haberleri)|theme-descriptions|market=US|\^GSPC|\/temalar|\/tema\//i`
    - `'US'` literali yalnız izin listesindeki dosyalarda geçer: `lib/ekonomi-takvimi.ts`, `app/haberler/TabTakvim.tsx`.
    - Bilinen sınır (rev. 4.1, yazılım müdürü C): desen `"US"`/`` `US` `` literallerini, `exchange=NASDAQ|NYSE`'i, yeni bir ABD
      liste dosyasını ve `e2e/`'yi yakalamaz; genişletme ayrı küçük iş (mimari envanter, PR-B notları).
13. `evaluate-engine` için önce test yazılır: `lib/__tests__/evaluate-engine-market.test.ts` — "signal_performance
    sorgusu `.or('market.eq.BIST,market.is.null')` çağırır".
    - `runEvaluateEngine` istemciyi `try` içinde kuruyor (`:203`). İmza `runEvaluateEngine(opts?: { supabase?: SupabaseClient })`;
      `try` İÇİNDE `const supabase = opts?.supabase ?? createAdminClient();` (varsayılan parametre YAZILMAZ — env eksikken
      hata `try` dışına fırlar ve izlenen `evaluate` cron'unun `{ error }` davranışı değişir). Çağıranlar
      (`cron/evaluate:26`, `evaluate-signals:20`) değişmez. Mock zincirleme/thenable; test asıl sorguda (`:227`) `.or`
      çağrısını sınar (yazılım müdürü 2. tur).
    - PR-B deploy'undan sonra: ilk 17:00 UTC `evaluate` koşusu 200 döner ve `signal_performance` güncellenir.
14. `grep -rn "market.eq.BIST,market.is.null" app lib --exclude-dir=__tests__ | wc -l` = **12** (10 eski + `evaluate-engine`
    asıl sorgu + kalan backlog sayımı; rev. 4.1 ölçüm düzeltmesi, yazılım müdürü). `curl '/api/screener?market=all'` ve `?market=US`
    yalnız BIST satırı döndürür.
15. `bilinen-ihlaller.json` diff'i yalnız satır silme ya da sayı azaltmadan oluşur.
16. Yerel dev:
    - `/temalar`, `/tema/AI`, `/apex-us-portfoyu`, `/api/tema-performans` → 404.
    - `/yatirim-radari`'da ABD düğmesi yok; Gündem Merkezi'nde (`/haberler`) ABD sekmesi yok.
    - `/hisse/THYAO` (oturumlu; Kabul 5'teki kural) bugünkü gibi çalışır. `/hisse/AAPL` çökmeden şu metni gösterir (sembol
      `BIST_SYMBOLS`'ta değil VE veri boş; `notFound()` yok; "— ₺" ve "Sektör medyanı henüz hesaplanmadı" görünmez): "Bu sembol
      için Borsa İstanbul verisi bulunamadı. Uygulama şimdilik yalnız Borsa İstanbul hisselerini kapsıyor." (rev. 4.1)
    - Aynı koşulda (kullanıcı kararı 2026-12-14; `lib/hisse-kapsam.ts` `hisseBaslikEylemleri`, test
      `lib/__tests__/hisse-kapsam.test.ts`): (a) fiyat alarmı düğmesi (`PriceAlertButton`) gösterilmez, yeni alarm
      kurulamaz — mevcut alarmları silme yolu (alarm listesi ekranı) değişmez; (b) "Portföye Ekle" (mobil + masaüstü) ve
      `BrokerLinkButton` gösterilmez; (c) izleme yıldızı yalnız sembol sayfa açıldığında izleme listesindeyse görünür (yalnız çıkarma; aynı oturumda
      geri eklenebilir) — kullanıcı kararı 2026-12-14; (d) başlık alt
      satırında "…" ve " · Diğer" gösterilmez, alt satır boş kalır. BIST hisselerinde hiçbir şey değişmez. Sunucu tarafı
      sembol doğrulaması (portfolyo/price-alerts/watchlist) ayrı iş, güvenlik denetimli (mimari envanter PR-B tablosu).
17. `git diff --stat` içinde `lib/apex-engine.ts`,
    `app/api/cron/{apex-portfolio,ai-portfolio,weekly-picks*,portfolio-alerts,future-scores-bist}/` ve `supabase/` yok.
18. "PR-B öncesi SELECT" sonucu PR açıklamasında yazılı. Sonuç sıfırdan büyükse Açık soru 7'nin cevabı uygulanmış.

## Etkilenen dosyalar
**PR-A (11 kod + 1 test):**
- `lib/maintenance.ts` (anahtar bazında başlık + `aiPortfoyler` + `AI_PORTFOY_BAKIM_BODY`)
- `app/ai-portfoyler/page.tsx`
- `app/{apex-portfoyu,yapay-zeka-portfoyu,haftalik-secimler}/layout.tsx`
- `app/api/{weekly-picks,ai-portfolio,apex-portfolio}/route.ts`
- `components/new/AppShell.tsx`, `components/NavbarClient.tsx`, `components/new/BugunScreen.tsx`
- Yeni test: `lib/__tests__/ai-portfoy-gizleme.test.ts`
- Belgeler: `changelog.json`; `CLAUDE.md` (Aktif bayraklar tablosu + iç not: "AI portföy cron'ları sürer, veri betimleyici,
  geri açma şartı Amaç 1 (a)-(d)")

**PR-B (29 silme + 43 düzenleme + 2 yeni test: `abd-izi`, `evaluate-engine-market`):**
- `CLAUDE.md:17` ve `:109`
- `DENEY-DEFTERI.md:11,20-24,35`
- `docs/MIMARI.md:46` (market filtresi: "ABD kodu silindi, DB satırları duruyor, filtre kalır")
- `docs/denetim/2026-12-guvenlik-envanteri.md`: `:34,42` ve satırlar #1 `:70`, #5 `:74`, #20 `:89`, #24 `:93`, #38 `:107`,
  #51 `:120`, #55 `:124`, #63 `:132`, #72 `:141`, #123-124 `:192-193`
- `docs/denetim/2026-12-mimari-envanteri.md:33,36,38,53,74,142`
- `docs/denetim/2026-12-durustluk-envanteri.md:128-129,142`
- `docs/denetim/2026-12-ozet.md:75,109`
- `docs/denetim/2026-12-g1-deploy-runbook.md` (yalnız sona kapanış notu)
- `scripts/sicil-olcum/BOSLUK-GUNLUGU.md:27`, `scripts/sicil-olcum/README.md:13`
- Yeni `docs/denetim/2026-12-abd-sicil-arsivi.md`
- `changelog.json`
- Manuel: Vercel'den `NEXT_PUBLIC_ENABLE_US` silinir

**Changelog** (kategori: `yeni|iyilestirme|duzeltme`, `app/api/changelog/latest/route.ts:39`; Make.com üzerinden Telegram'a
gider):
- **PR-A** (patch, `iyilestirme`): "AI Portföyleri bölümü şimdilik kapatıldı: portföylerin al/sat kararları doğru ölçülmüş
  bir geçmişle kanıtlanmadı. Kanıtlanmadan yeniden gösterilmeyecek. Bu portföylerin al/sat ve stop kararları artık
  gösterilmiyor ve bildirilmiyor; bu kararlara göre açılmış pozisyonlar için çıkış/stop bilgisi verilmeyecek."
- **PR-B** (patch, iki madde; rev. 4.1, borsa müdürü DÜZELT A1 — koddan kanıtlı sürüm):
  - `duzeltme`: "Temalar sayfalarındaki ABD verilerinin hangi tarihe ait olduğu gösterilmiyordu; Temalar sayfaları kaldırıldı."
    (kanıt: silinen `api/tema-performans/route.ts:146` `timestamp = new Date()`)
  - `iyilestirme`: "Uygulama şimdilik yalnız Borsa İstanbul hisselerini kapsıyor: Büyüyen Şirketler'deki ABD seçeneği, ABD
    hisse detay sayfaları (ör. /hisse/AAPL) ve Gündem Merkezi'ndeki ABD haber sekmesi kaldırıldı."
  - **Not:** G-1 runbook SELECT'i (`SELECT max(scanned_at) FROM scan_cache WHERE market='US';`) <AY YIL> verirse `duzeltme`
    maddesi "Temalar sayfalarındaki ABD verileri <AY YIL> tarihinden beri güncellenmiyordu ama güncelmiş gibi gösteriliyordu;
    Temalar sayfaları kaldırıldı." olur. `NEXT_PUBLIC_ENABLE_US=true` çıkarsa ikinci maddeye "Yatırım Radarı'ndaki Gelecek
    sekmesinin ABD seçeneği" eklenir (borsa müdürü: "Geleceği Parlak" etiketi dürüstlük envanterinde İ1/İ5 yüksek; changelog'da nötr ad). Sembol SELECT'i > 0 ve Açık soru 7 (a) ise üçüncü `iyilestirme` maddesi: "İzleme listende, portföyünde
    ya da alarmlarında ABD hissesi varsa kayıtların silinmedi, ancak bu hisseler için artık güncel fiyat ve analiz
    alınamıyor." Tarih alanı merge günü güncellenir.

**Çalışacak denetçiler:**
- **PR-A:** dürüstlük, mimari, güvenlik (3 API'nin yanıtı değişiyor), doğrulayıcı. Veri ve istatistik atlanır.
- **PR-B:** mimari, güvenlik, veri (`evaluate-engine`, `screener`, `future-scores`), dürüstlük (changelog, H10 notu),
  **istatistik** (H10 arşivinde yorum ve "yorumlanmaz" etiketi var), doğrulayıcı.

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **Parçalama:** iki PR (A gizleme → B ABD). İki müdür de evet diyor.
2. **Nav:** AI Portföyleri linki bayrağa bağlı olarak tamamen kalkar ("Bakımda" rozeti yok). İki müdür de bunu öneriyor.
3. **Doğrudan URL:** hub'da bakım ekranı, detaylarda hub'a 307. İki müdür de bunu öneriyor.
4. **Günün Seçimi ve Haftanın Seçimi (uzun vade)** gizlenmez; sicilsiz etiketleri Faz 2 dürüstlük işi. İki müdür de bunu
   öneriyor.
5. **ABD makrosu** (FRED, US10Y, VIX, DXY, ABD takvim olayları; `lib/risk-engine.ts:50-56`) kalır. İki müdür de bunu öneriyor.
6. **PR-A zamanlaması. Müdürler çelişiyor; kararı siz vereceksiniz.**
   - **Borsa müdürü:** G-1 merge'ünden hemen sonra. Gerekçe: Bugün şeridi her gün sicilsiz getiri ve "BIST'i geçti" oranı
     gösteriyor; her gün gecikme İ1/İ9 maruziyeti demek.
   - **Yazılım müdürü:** G-1'in 24 saatlik izlemesi kapandıktan sonra (≥ 16 Ara ~11:00 UTC), PR-B'den önce, ayrı deploy.
     Gerekçe:
     - G-1'den önce merge edilirse son production deploy değişir ve runbook `:25` B7 ön koşulu geçersiz olur.
     - İzleme sırasında merge edilirse ve G-1 geri alınırsa:
       - §8(a) Instant Rollback (`:239`) G-1 öncesi dağıtıma döner, PR-A'yı da sessizce geri alır; portföyler yeniden
         açılır.
       - §8(b) revert (`:240`) `lib/maintenance.ts` üzerinde PR-A ile çakışır.
   - **Spec'teki varsayılan yazılımın sırası;** onay verirseniz borsa sırasına geçilir.
7. **ABD sembolü tutan kullanıcılar** (portföy, izleme listesi, fiyat alarmı, sinyal takibi, kayıtlı sinyal): "PR-B öncesi
   SELECT" sıfırdan büyük çıkarsa ne yapılsın? Seçenekler: (a) changelog ve uygulama içi notla duyurup satırları DB'de
   bırakmak, (b) PR-B'yi bu kullanıcılar bilgilendirilene kadar ertelemek, (c) başka bir yol. Sonuç 0 ise soru düşer.
