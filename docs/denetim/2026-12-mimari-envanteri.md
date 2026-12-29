# Mimari envanteri — 2026-12 (pilot)

> Kaynak: `bistai-mimari-denetcisi` pilot koşusu (2026-12-13, HEAD `c88cfc3`), ana oturum doğrulamasıyla.
> Salt okuma; düzeltme yok. Pilot envanterde bulgular mevcut borçtur, ENGELLEYİCİ işaretlenmedi;
> (a) grubu öncelikli. Kurallar: `docs/MIMARI.md` M1–M8.
> **Ana oturum kontrolleri:** `lib/env.ts` importer 0 · `function createAdmin` 69 dosya ·
> `new Anthropic` 16 dosya · `lib/performance.ts` importer 0 · `signal-stats` `cutoff` yalnız tanımlı — hepsi doğrulandı.

Kapsam: `app/` (132 route — D-1 ile `/api/ticker` silindi, 2026-12-13; pilot ölçümde 133 —, 63 sayfa), `lib/` (141 .ts, 31.933 satır), `components/` (94 .tsx), `middleware.ts`,
`vercel.json`, `next.config`, `package.json`, CI, 37 test dosyası. Ölçüm betikleri repoya yazılmadı
(ilke testine "tavan sayaç" olarak taşınmaları adım 0).

## En önemli 10 bulgu

1. **(a) Cron yetkisi başlık sahteciliğine açık** — 40 cron'un 39'u `x-vercel-cron: 1` ile yetkili (güvenlik envanteri bulgu 1). *(G-1, 2026-12-13: 40 cron + 4 dev `requireCron`'a geçti, `x-vercel-cron` tavanı 0 — 🔵 dal `claude/g1-cron-kapisi`, merge/deploy bekliyor.)*
2. **(a) Sır yoksa açık uçlar** — `evaluate-signals`, `signals/latest`, `changelog/latest` (yan etkili), `scanner-stats`.
3. **(a) Sahipsiz yazma ucu `/api/signal-performance`** — tek istemcisi `lib/performance.ts` ölü; oturumlu herkes global `signal_performance`'a istediği `entry_price/direction` ile service-role üzerinden yazabiliyor; `market` yazılmıyor (BIST istatistiğine karışır); `onConflict` 3 kolon, diğer yazıcılar 4.
4. **(a) İstatistik sorguları karışık/kesik** — `/api/signal-stats` `days` ölü, market yok, limit yok (≤1000 satır); `cron/gunun-secimi` ve `/api/backtesting` market filtresiz; büyük tablolarda 15 sınırsız `select`.
5. **(a) AI harcama koruması kısmi** — 16 `new Anthropic`, 5'i `ai-budget`'ta.
6. **(a) 16 cron'da `maxDuration` yok** (`bulten`, `weekly-picks`, `ai-portfolio`, `apex-portfolio`…) — `cron/evaluate` 15 sn dersiyle aynı.
7. **(b) Supabase/env tek kaynak değil** — 69 yerel admin istemcisi, 3 davranış (`!` 38 · fırlatan 21 · `null` 6); service-role 102 dosyada; `lib/env.ts` ölü; `process.env` 128 dosya / 35 anahtar; `ALPHAVANTAGE_API_KEY` ↔ `ALPHA_VANTAGE_API_KEY`; site URL 5 stratejiyle (`ters-portfolyo`, `chat` prod'da localhost'a düşebilir — `firsat_picks` boş kalma hatasının aynısı).
8. **(b) Kopyalar** — ~~cron yetki bloğu 44~~ *(G-1'de kapandı: tek `requireCron`; kalan 3 API-key `isAuthorized` kopyası → G-2)*; sembol doğrulama 4 biçim (20 route'un ~9'unda yok); market filtresi 2 biçim; komisyon sabiti 11 kez (ondalık + yüzde); Yahoo v8 chart 6 yerde, 2 `yahoo-finance2` örneği.
9. **(c→b) Sessiz hatalar** — 159 sessiz `catch` (92 dosya) + 113 `.catch(() => varsayılan)` (64 dosya); veri katmanı hata durumunda `[]` → "veri yok" ile "hata" ayrılamıyor (İ3).
10. **(c) Eski kabuk ve ölü kod** — 63 sayfanın 43'ü eski kabukta (35 gerçek sayfa, ~15,6 bin satır); 30 bileşen (~7,8 bin satır) yalnız eskiden erişiliyor; 11 ölü dosya; 63 hiç kullanılmayan export; çağıranı olmayan 24 route; 800+ satır 11 dosya; çekirdek hesap modülleri testsiz.

## Bulgular

### (a) Güvenlik / doğruluk riskine dokunanlar

- [ÖNEMLİ] M1/G1 `app/api/cron/*/route.ts` (ör. `bulten:179`, `alerts:48`, `weekly-picks:54`) — `isVercelCron || Bearer`. → `requireCron()` yalnız Bearer, sır yoksa kapalı; önce Vercel'de `CRON_SECRET` doğrulanır. **Öncelik 1.** *(🔵 KISMİ, G-1 2026-12-13: kod dal `claude/g1-cron-kapisi`, merge/deploy bekliyor; runbook `docs/denetim/2026-12-g1-deploy-runbook.md`.)*
- [ÖNEMLİ] M6/G1 `app/api/evaluate-signals/route.ts:14` — `!INTERNAL_TOKEN ||` → token yoksa açık POST, service-role ile `runEvaluateEngine()`; depoda çağıranı yok. → kaldır ya da `requireCron`.
- [ÖNEMLİ] M6/G1 `signals/latest:32`, `changelog/latest:34`, `scanner-stats:38` — `if (!expected) return true`; `changelog/latest` `changelog_publish_log`'a yazıyor (:112/:134). → `requireApiKey` kapalı varsayılan.
- [ÖNEMLİ] M5/M7 `app/api/signal-performance/route.ts:57-85` — yalnız alan varlığı kontrolü, service-role yazma, `market` yok, `onConflict` tutarsız (`cron/scan:137`, `cron/scan-us:238` 4 kolon); istemcisi ölü. → route + `lib/performance.ts` kaldır. **Öncelik 1.** *(2026-12-14, ABD kaldırma PR-B: `cron/scan-us` silindi.)*
- [ÖNEMLİ] M1 `app/api/signal-stats/route.ts:27-36` — `days`/`cutoff` sorguda yok, market/limit yok; Hisse Detay "En güvenilir sinyal"i besliyor. *(2026-12-14, PR-B borsa müdürü: `:33` market filtresiz sorgu **kullanıcıya görünen İ2** — DB'deki eski ABD satırları Hisse Detay kazanma oranına karışıyor; ayrı PR'da `bistOnly()` yardımcısıyla.)* Ayrıca `lib/edge-engine.ts:33-48` düşüş sinyallerinde getiriyi ikinci kez çeviriyor (D1; istatistik denetçisi, ana oturum doğruladı: `evaluate-engine.ts:99` zaten yön düzeltmeli yazıyor). → market yardımcısı + tarih filtresi + DB'de toplam; edge-engine `isWin` her yönde `>0`, komisyon her yönde `−0.004`.
- [ÖNEMLİ] M1 `cron/gunun-secimi:57`, `backtesting:125,139`, `scan-cache:35` — market filtresi yok (BIST "Günün seçimi"ne US girebilir). → `bistOnly()`.
- [ÖNEMLİ] Doğruluk — 15 sınırsız `select`: `signal-stats-summary:54`, `firsatlar:292`, ~~`firsatlar-us:282`~~ (silindi, 2026-12-14 PR-B), `cron/news-catalyst:59`, `cron/firsatlar-fundamentals:57`, `cron/ai-portfolio:87`, `cron/apex-portfolio:101`, `cron/weekly-picks:85,142`, `screener:55`, `movers:37`… → Supabase `max_rows` doğrula; sayfalama/RPC.
- [ÖNEMLİ] M1/maliyet — bütçesiz Anthropic: `ters-portfolyo`, `kap/summarize`, `tarama/ai-summary`, `sectors/ai-summary`, `ekonomi-takvimi`, `cron/bulten`, `cron/gunun-secimi`, `cron/haftanin-secimi-uzun`, `lib/claude.ts`, `lib/community-ai.ts`, `lib/hisse-ai-analiz.ts`. → `lib/ai/client.ts`.
- [ÖNEMLİ] M2 — `maxDuration` yok: `macro`, `macro-refresh`, `price-alerts`, `portfolio-alerts`, `alerts`, `bulten`, `weekly-picks`, `weekly-picks-close`, `ai-portfolio`, `apex-portfolio`, ~~`apex-us`, `aegis-us`~~ (silindi, 2026-12-14 PR-B), `gunun-secimi`, `haftanin-secimi-uzun`, `baby-picks-snapshot`, `baby-picks-evaluate`.
- [ÖNEMLİ] M6 — `lib/data-providers.ts:117,138,197` yalnız `ALPHAVANTAGE_API_KEY`, `lib/alpha-vantage.ts:46` ikisi; site URL 5 strateji (`NEXT_PUBLIC_SITE_URL ?? localhost`: `ters-portfolyo:66`, `chat:143`, `stripe/*`; `NEXT_PUBLIC_APP_URL ?? investableedge.vercel.app`: `email-service`, `bulten`, `price-alerts`; `NEXT_PUBLIC_SITE_URL ?? 'https://bistai.vercel.app'` (sondaki '/' kırpılır): `layout`, `sitemap` (D-1, 2026-12-13); `VERCEL_URL`: `haftanin-secimi-uzun:65`; `VERCEL_PROJECT_PRODUCTION_URL`: `firsat-picks-snapshot:49`). → tek `getSiteUrl()`.
- [NOT] G — `app/api/scan-cache/route.ts:22` anon anahtarla okuyor; RLS anon okumaya izin veriyorsa bakımdaki fırsat verisi tarayıcıdan doğrudan okunabilir (API'deki 503 görünüşte koruma). → güvenlik doğrulaması.
- [NOT] M1 *(G-1 incelemesi, 2026-12-13)* İki dosya gezici kopyası: `lib/__tests__/yardimci/cron-kapisi.ts:277-292` `kodDosyalari` (uzantı `/\.(m?[jt]sx?)$/`) ve `lib/ilkeler/tarama.ts:116-125` `dosyalariTopla` (uzantı `/\.tsx?$/`, kökler `app`/`components`/`lib`/`types` :130). Uzantı kümeleri farklı → aynı ağaçta farklı dosya kümeleri taranıyor. → tek gezici (`lib/ilkeler/` altında), uzantı kümesi parametre.
- [NOT] M6 *(G-1 incelemesi)* `lib/env.ts:74` `ENV_TEMPLATE` dışa aktarılıyor ama hiçbir yerde import edilmiyor (ölü; `.env.local.example` ile ikinci kaynak). → adım 4'te silinir ya da şablon üretimine bağlanır.
- [NOT] M7 *(G-1 incelemesi)* İlke taraması (`lib/ilkeler/tarama.ts:130`) ve `x-vercel-cron` tavanı (`lib/__tests__/ilkeler.test.ts:209`) `scripts/`'i kapsamıyor (sır taraması yalnız CI gitleaks). → tarama kümesine `scripts/` eklenebilir (önce mevcut ihlal sayımı, tavan yalnız küçülür).

### (b) Tek-kaynak modülleri (sonraki her düzeltmeyi ucuzlatır)

- [ÖNEMLİ] M1 Admin istemcisi — 69 yerel kopya (+ `getAdminClient`×2, `getServiceClient`, `getAdminSupabase`, `adminClient`). → `lib/supabase/admin.ts` (`server-only`, `getAdmin()`/`tryGetAdmin()`).
- [ÖNEMLİ] M1 Oturumlu istemci — `lib/supabase-server.ts` 40 importer ✓; `@supabase/ssr` 2 yerde yeniden kurulmuş (`portfolyo`, `push/subscribe`; `LandingPage` D-1 ile silindi, 2026-12-13); 33 route satır içi `auth.getUser()`; hazır `getAuthenticatedUser` 0 route'ta. → `requireUser()`.
- [ÖNEMLİ] M1 Yetki — `CRON_SECRET` 44 dosyada elle, ≥4 varyant (`.trim()`, prod muafiyetli 6 route, yalnız-Bearer `macro-refresh`); `SOCIAL_API_KEY` 3 kopya. → `lib/auth/guards.ts`.
- [ÖNEMLİ] M6 `lib/env.ts` ölü; şemada 35 anahtarın 10'u. → tembel getter'larla canlandır (import anında fırlatırsa build kırılır).
- [ÖNEMLİ] M1 Market filtresi — 10 dosya `or(market.eq.BIST,market.is.null)`, 12 yer `.eq('market','BIST')`; `signal_performance` için iki biçim (`cron/scan-cache:311`, `cron/news-catalyst:62` eq). → `lib/db/market-filter.ts`.
- [ÖNEMLİ] M5 Girdi doğrulama — 56 route `searchParams`, 26 gövde; 0 route zod. Sembolü dış URL/önbellek anahtarına doğrulamasız taşıyanlar: `hisse-analiz:203`, `haber:253`, `kap:22`, `mtf-analiz:42`, `smart-signal:24`, `fundamentals:11`, `fundamental-health:23`, `hisse-ai-analiz:46`, `sinyal-gecmisi:49`. Yazma route'larında tip kontrolü yok: `portfolyo:53,89`, `watchlist:31`, `price-alerts`, `push/subscribe`. → `lib/http/validate.ts`.
- [ÖNEMLİ] M1 Yahoo — v8 chart: `lib/yahoo.ts:117,239,327`, ~~`lib/yahoo-us.ts:37`~~, `lib/macro-data.ts:109,178`, `lib/commodity.ts:46`; `yahoo-finance2` 2 örnek (`financial-statements.ts:21`, `yahoo-fundamentals.ts:28`); crumb'sız v10 (~~`news-priced-in.ts:67`, `tema-haberleri:65`~~ — ikisi de 2026-12-14 PR-B ile silindi) muhtemelen sessizce boş; 13 dosya kendi User-Agent'ı. → `lib/sources/yahoo/`.
- [ÖNEMLİ] M1 Komisyon — 11 tanım (`COMMISSION = 0.004` ×6, `COMMISSION_ROUNDTRIP` ×3, `AB_COMMISSION`, `COMMISSION_PCT = 0.4`). Geçmiş Fırsatlar "winRate %3,3" hatası bu birim karışıklığından. → `lib/trading-constants.ts` (birim adın içinde).
- [NOT] M1 Tarih/TRT — `toISOString().slice(0,10)` 66 kez/48 dosya (TRT 00–03 arası önceki gün); `timeZone`'suz `toLocale*('tr-TR')` 55 dosya; `Europe/Istanbul` 5 dosyada; elle +3 saat 5 dosyada. → `lib/time/trt.ts` (`borsaDurumu` buraya).
- [NOT] M1 Diğer — `SECTOR_REPRESENTATIVES` 8 dosyada; `candles_json` ayrıştırma 16; route dosyasından tip importu 25 (`@/app/api/firsatlar/route` 5 bileşende). → `types/api/`.

### (c) Kalanlar

- [ÖNEMLİ] M4 Sessiz hata — 362 `catch`'in 159'u sessiz (6 boş, 106 yalnız yorum, 47 yalnız `return []/null`/`continue`; tahmini). En kötüler: `api/simulasyon` 6, `api/haber` 5 (:137/:161/:186 `catch {}`), `HisseDetailClient` 5, `api/firsatlar` 5, `api/chat` 4, `lib/news-impact-ai` 4, `lib/smart-signal/ai-summary` 4; promise tarafı `HisseDetayScreen`, `BugunScreen` 8'er, `api/bugun` 6. `lib/yahoo.ts:129,250` hatada `[]`. → `DataResult<T>`, önce kaynak katmanı.
- [ÖNEMLİ] M3 800+ satır: `lib/signals.ts` 2095, `HisseDetailClient.tsx` 1781, `SektorlerClient.tsx` 1661, `KarsilastirClient.tsx` 1405, `app/backtesting/page.tsx` 1373, `HisseDetayScreen.tsx` 1112, `api/firsatlar` 854, `lib/us-symbols.ts` 839 (veri listesi), `lib/fund-runner.ts` 819, `app/watchlist/page.tsx` 809. 400–799 arası 46 dosya.
- [ÖNEMLİ] M2 Katman — route kodu 19.745 satır; 18 route 300+ (`firsatlar` 854, `signals/latest` 562, `cron/apex-portfolio` 503, `cron/ai-portfolio` 438, `hisse-analiz` 434…); route içinde 35, `.tsx` içinde 21 hesap fonksiyonu. `lib` → `app/components` importu 0 ✓.
- [ÖNEMLİ] M8 Testsiz çekirdek: `evaluate-engine` (331; tüm `return_*`), `stock-score` (288), `news-impact` (462), `composite-signal` (430), `risk-engine` (389), `macro-score` (335), `backtesting` (647), `edge-engine` (220), `market-phase`, `future-score`, `valuation`, `support-resistance`, `price-targets`, `tech-fair-value`, `sector-valuation`, `regime-engine`, `turkey-macro`. 141 modülün 52'si testli.
- [NOT] M8 `npm test` sırasında `query1.finance.yahoo.com`'a bağlantı denendi (muhtemelen `yahoo-finance2` import anında kuruluyor). → tembel kurulum.
- [NOT] M1 Rate limiter bellek içi `Map` (`lib/rate-limit.ts:10`), 33 route.

### M7 — Ölü kod ve eski kabuk

Yöntem: tüm import belirteçlerinden ters bağımlılık çizgesi; export ve `/api/<yol>` adları kelime sınırıyla arandı;
sayfa sınıflaması `lib/new-design-routes.ts` mantığıyla. Dinamik importlar ve depo dışı çağıranlar görünmez.

- **Ölü dosyalar (11):** lib `confidence.ts`, `data-providers.ts`, `env.ts` (canlandırılacak), `pattern-overlay.ts`, `performance.ts`; components `AkilliPara.tsx`, `PortfolioPerformanceChart.tsx`, `PushNotificationButton.tsx`, `ScanProgress.tsx`, `StockCard.tsx`, `new/SignalChart.tsx`. (Yalnız-test: `lib/sicil.ts` henüz bağlanmadı; `lib/ilkeler/tarama.ts` doğru kullanım.)
- **Kullanılmayan export:** 639'un 253'ü yalnız kendi dosyası/testlerde; 63'ü hiç kullanılmıyor (ör. `risk-engine#computeRiskScore`, `composite-signal#calculateCompositeSignals`, `yahoo#{normalizeSymbol,fetchOHLCVMultiple}`, `tier-guard#needsUpgrade`).
- **Çağıranı olmayan 24 route:** dış tüketicisi bilinen (dokunma) `signals/latest`, `changelog/latest`, `tradingview-alert`, `stripe/webhook`, `scanner-stats`; ~~zamanlanmamış US cron'ları `cron/aegis-us`, `cron/apex-us`, `cron/scan-us`, `cron/future-scores`~~ (silindi); `dev/*` ×3 (`dev/swing-sicil` silindi); açık/ağır `evaluate-signals`, `scan-cache`, `tarama/ai-summary`; diğer `alerts`, `chat/sessions`, ~~`firsatlar-us`~~ (silindi), `ml/predict`, `profile/avatar`, `signal-stats-summary`, `stripe/portal`, `user/alert-preferences`. → ~~US ürün kararı kullanıcıya.~~ ✅ Kullanıcı kararı: ABD evreni silindi (2026-12-14, PR-B).
- **Eski kabuk:** 20 sayfa yeni, 43 eski (9 yönlendirme + 34 gerçek sayfa; ~15.613 satır D-1 öncesi ölçüm — 2026-12-13'te `/` LandingPage silindi, `app/page.tsx` yalnız `/giris` yönlendirmesi): `/aegis-us-portfoyu`, `/apex-portfoyu`, `/apex-us-portfoyu`, `/yapay-zeka-portfoyu`, `/araclar`, `/backtesting`, `/emtia-endeks`, `/fiyat-alertler`, `/fiyatlandirma`, `/gizlilik`, `/kullanim-kosullari`, `/yasal`, `/haberler`, `/haftalik-secimler`, `/karsilastir`, `/sektorler`, `/sifre-guncelle`, `/sifre-sifirla`, `/simulasyon`, `/sinyal-takip`, `/tema/[id]`, `/temalar`, `/ters-portfolyo`, `/topluluk*` (3), `/watchlist`, `/yardim/*` (5), `/yatirim-radari`, `/yukselis-adaylari`. `/dashboard` oturumlu kullanıcıya hâlâ `DashboardClient` (747) render ediyor. Yeni ekranlar eski sayfalara 7 link veriyor. Yalnız eskiden erişilen 30 bileşen (~7.827 satır; çerçeve `Navbar`, `NavbarClient`, `Footer`, `OnboardingBanner`, `PwaInstallBanner`, `ChromeGate` + 23 bileşen). Hisse Detay "Haberler" sekmesi hâlâ `HisseDetailClient`'a (1781) bağlı; teknik/analiz/temel dalları (~620 satır) + `HisseAIYorum` + `TradeTargetsCard` fiilen ölü (mimari spec denetimi).

| Eski sayfa | Yeni karşılık |
|---|---|
| `/watchlist` | Portföyüm → Takip Listem |
| `/fiyat-alertler` | Portföyüm → Alarmlar |
| `/sinyal-takip` | Portföyüm → Sinyal Takip |
| `/dashboard` | `/bugun` |
| `/haberler` (+`/kap`, `/ekonomi-takvimi`) | Piyasa → Gündem |
| `/emtia-endeks` | Piyasa → Emtia |
| `/sektorler` listesi | Piyasa → Sektörler |
| AI portföy detayları | `/ai-portfoyler` listesi var, detay yok |

## Hedef mimari

```
app/api/<x>/route.ts     ← ince: guard (requireUser/requireCron/requireApiKey) + parse (zod) + service + NextResponse
        │
lib/<alan>/service.ts     ← iş akışı, cache kuralı; HTTP bilmez
        │          \
lib/<alan>/*.ts (saf)      lib/db/*, lib/sources/*   ← Supabase sorguları (market filtresi burada), Yahoo/TEFAS/
  hesap; testli (M8)         İş Yatırım/Google News istemcileri; DataResult<T> (M4)
        │
lib/supabase/{admin,server,browser}.ts · lib/env.ts · lib/auth/guards.ts · lib/time/trt.ts · lib/trading-constants.ts
```
UI (`components/new/*`) yalnız API tüketir. İstemcide saf lib hesabı sunucudakiyle aynı girdiyle çağrılır.

| Modül | İçerik | Yerine geçtiği |
|---|---|---|
| `lib/env.ts` (canlandır) | tembel getter (erişimde eksikse hata, import anında değil); `getSiteUrl()`; AlphaVantage tek ad | 128 dosyada `process.env`, 5 site-URL stratejisi |
| `lib/supabase/admin.ts` | `server-only`; `getAdmin()`/`tryGetAdmin()` | 69 `createAdmin*` |
| `lib/supabase/server.ts`, `browser.ts` | mevcutlar taşınır, eski yol yeniden dışa aktarım | 3 yerel `@supabase/ssr` |
| `lib/auth/guards.ts` | `requireUser`, `requireCron` (yalnız Bearer, `timingSafeEqual`, sır yoksa kapalı — **G-1'de eklendi**), `requireApiKey` · ~~`requireDevOrCron`~~ gereksiz kaldı — G-1 dev uçlarına da `requireCron` uyguladı | ~~44 cron bloğu~~ (G-1), 3 API-key `isAuthorized` (+ `tradingview-alert` kendi webhook kontrolü), 33 satır içi `getUser` |
| `lib/http/validate.ts` | zod: `parseSymbol`, `parseMarket`, `parseIntRange`, `parseTimeframe`, `parseBody` → 400 | 4 sembol biçimi, tipsiz gövdeler |
| `lib/db/market-filter.ts` | `applyMarket(q, 'BIST'|'US')` | 22 elle filtre + filtresizler |
| `lib/sources/yahoo/` | tek chart istemcisi, tek tembel `yahoo-finance2`, `DataResult` | 6 fetch, 2 örnek |
| `lib/ai/client.ts` | tek Anthropic fabrikası, zorunlu bütçe | 16 `new Anthropic` |
| `lib/time/trt.ts` | `trtToday`, `trtDateKey`, `isBistOpen` | 66 `toISOString().slice(0,10)` |
| `lib/trading-constants.ts` | `COMMISSION_ROUNDTRIP_DEC = 0.004` | 11 tanım |

### Adım sırası (her adım ayrı PR; tsc + build + test + e2e:smoke)

Kurallar: yeni modül önce eklenir, eski yol yeniden dışa aktarım olarak kalır; göç 10–20 dosyalık partilerle;
davranış değiştiren adım önce gözlem modunda; her yeni tek-kaynak modülü için ilke testine tavan sayaç.

| # | Adım | Boyut | Risk | Ön koşul |
|---|---|---|---|---|
| 0 | İlke testine tavan sayaçlar (`createAdmin`, `process.env`, `x-vercel-cron`, `new Anthropic`, sessiz `catch`) — **🔵 KISMİ (G-1):** `x-vercel-cron` tavanı 0 eklendi; diğer 4 sayaç kaldı | S | düşük | — |
| 1 | `lib/auth/guards.ts` + 40 cron + 4 dev + 3 API-key + `evaluate-signals`; eksik 16 `maxDuration` — **🔵 KISMİ (G-1):** cron kısmı (40 cron + 4 dev, `requireCron`) yapıldı, merge bekliyor; kalan: 3 API-key `isAuthorized` kopyası + `evaluate-signals` (G-2), 16 `maxDuration` (G-1b) | S–M | orta (`CRON_SECRET` yoksa tüm cron 503) | **kullanıcı:** Vercel'de `CRON_SECRET` ve `SOCIAL_API_KEY` doğrula; 1a gözlem/log, 1b başlık kapanır |
| 2 | Sahipsiz uçlar: `/api/signal-performance` + `lib/performance.ts` sil; `evaluate-signals`, `scan-cache`, `tarama/ai-summary` sil/guard | S | düşük | dış çağıran yok onayı |
| 3 | `lib/supabase/*` + 69 kopya göçü | M | düşük | 0 |
| 4 | `lib/env.ts` (tembel) + `getSiteUrl()` + AlphaVantage adı | S | düşük–orta | 3 |
| 5 | Market filtresi + `signal-stats`/`gunun-secimi`/`backtesting` doğruluğu + edge-engine D1 + 1000 satır denetimi | S–M | orta (sayılar değişir) | borsa müdürü görür; önce/sonra |
| 6 | `lib/ai/client.ts` + 16 çağrı | S–M | düşük | — |
| 7 | `lib/http/validate.ts` + 9 dış-URL route + yazma route'ları | M | düşük | — |
| 8 | `trading-constants`, `time/trt` | S | düşük–orta | — |
| 9 | `lib/sources/yahoo/` + `DataResult` | M–L | orta | 3, 4 |
| 10 | M8 testleri: `evaluate-engine`, `news-impact#deriveCatalyst`, `stock-score`, `composite-signal`, `edge-engine`, `backtesting` | M | yok | — |
| 11 | Büyük route'ları ince route + servis (`firsatlar`, `hisse-analiz`, `signals/latest`, `cron/apex-portfolio`, `cron/ai-portfolio`) | M–L | orta | 1, 3, 5 |

### Eski kabuğun kaldırılma sırası

| # | Adım | Boyut | Risk | Ön koşul |
|---|---|---|---|---|
| K0 | 10 ölü dosya (`env.ts` hariç) + açık kullanıcısız export'lar | S | düşük | build + grep |
| K1 | Karşılığı olan eski sayfalar geçici redirect (`/watchlist`, `/fiyat-alertler`, `/sinyal-takip`, `/dashboard`, `/haberler`, `/emtia-endeks`, `/sektorler`); yeni ekranlardaki eski linkler | S–M | orta (özellik kaybı) | sayfa başına özellik eşleme listesi; eksik varsa kullanıcıya |
| K2 | İçerik sayfaları AppShell'e (`/gizlilik`, `/kullanim-kosullari`, `/yasal`, şifre sayfaları, `/yardim/*`) | M | düşük | — |
| K3 | AI portföy detayları → `/ai-portfoyler/[id]` | M | düşük–orta | ~~US ürün kararı~~ ABD kaldırıldı (PR-B); AI portföyleri bakımda (PR-A) |
| K4 | Ürün kararı gerekenler (`/backtesting`, `/karsilastir`, `/araclar`, `/simulasyon`, `/ters-portfolyo`, `/topluluk*`, `/temalar`, `/tema/[id]`, `/haftalik-secimler`, `/yatirim-radari`, `/yukselis-adaylari`, `/fiyatlandirma`) — borsa müdürü İ1/İ7 açısından görür | L | orta | kullanıcı kararı |
| K5 | ~~`/` LandingPage → yeni karşılama~~ ✅ TAMAMLANDI (2026-12-13) — D-1: `LandingPage.tsx` + `/api/ticker` silindi, `/` yalnız `/giris`'e yönlendirir; sitemap kökü çıkarıldı | M | orta (SEO) | kullanıcı kararı (c) |
| K6 | Hisse Detay "Haberler" yerelleşir → `HisseDetailClient` + bileşenleri gider | M | orta | — |
| K7 | Eski çerçeve ve 23 bileşen, `new-design-routes` listeleri, eski renkler | S | düşük | K1–K6 |

### D-1 denetiminden kalan notlar (2026-12-13, ayrı iş)

| Konu | Durum | Öneri |
|---|---|---|
| E-posta/cron site URL kopyaları: `lib/email-service.ts:15`, `app/api/cron/bulten/route.ts:20`, `app/api/cron/price-alerts/route.ts:42` hâlâ `NEXT_PUBLIC_APP_URL ?? 'https://investableedge.vercel.app'` | açık | adım 4 `getSiteUrl()`'e taşınır (bağlantılar canlı alan adına gitmeyebilir) |
| `NEXT_PUBLIC_SITE_URL` `lib/env.ts` Zod şemasında yok | açık | adım 4 ile şemaya eklenir |
| `app/layout.tsx` `openGraph.url: BASE_URL` alt sayfalara miras kalıyor (her sayfanın OG url'i kök görünür) | açık | sayfa bazlı `openGraph.url` ya da kökte `url` kaldırılır |
| Sitemap'te oturumsuz ziyaretçiye 307 (`/giris`) dönen ~622 adres (`/hisse/*` 619 + oturumlu statik sayfalar) | açık — **ürün kararı** | hangi sayfaların herkese açık/indekslenir olacağına kullanıcı karar verir |
| Open-redirect: `GirisScreen.tsx:43` ve `auth/callback:19` `safeNext` `/\` önekini reddetmiyor | ✅ TAMAMLANDI (2026-12-22, G5 spec'i; `lib/auth/guvenli-yol.ts`) | `new URL(raw, origin).origin === origin` |
| `on-kapi.test.ts` risk_profile/interests bekçisi `middleware.ts`, `scripts/`, toplu `user_metadata` aktarımını (ör. LLM bağlamı) ve `auth.admin` okumasını görmez (bugün `user_metadata` yalnız `.onboarded` için okunuyor) | açık | kalıba `user_metadata` (`.onboarded` dışı) ve `middleware.ts` eklenir |
| `ProfilScreen.tsx:46-48` `getUser()` hata dönerse "Seçilmedi" görünür — hata ile seçimsizlik ayrılmıyor (bulgu 9 sınıfı) | açık | `error` varsa "—" |
| Giriş/Kayıt `ON_KAPI_VAATLERI.map` render bloğu iki ekranda aynı; BASE_URL kırpma `layout`, `sitemap` + test kalıbında | açık | ortak küçük bileşen; kırpma adım 4 `getSiteUrl()` ile tek yere (test :186 o adımda güncellenir) |

### PR-A (AI Portföyleri gizleme) denetiminden kalan notlar (2026-12-14, ayrı iş)

| Konu | Durum | Öneri |
|---|---|---|
| `lib/__tests__/ai-portfoy-gizleme.test.ts` yön yardımcısının (`etkinDeger`) kendi birim testinde `\|\|` sağ tarafı, `throw` ile erken çıkış, else'li `if`, süslüsüz `if` doğrudan sınanmıyor (dolaylı doğru) | açık | 3-4 assert eklenir |
| Aynı test yalnız 7 dosyayı tarıyor; başka dosyaya eklenen `/ai-portfoyler`, `/haftalik-secimler`, `/api/weekly-picks` linki yakalanmaz (bugün grep temiz) | açık | izin listeli repo geneli tarama (PR-B `abd-izi` deseni) |
| Bayrak yalnız biçimsel tanınıyor (`MAINTENANCE.aiPortfoyler` / `isUnderMaintenance('aiPortfoyler')`); eşdeğer refactor testi kırmızıya düşürür (güvenli yönde) | bilinçli | başka bayrak da yön testi isterse yardımcı ortak test modülüne taşınır |
| BugunScreen istekleri tam metin eşleşmesiyle aranıyor; sorgu parametreli yeni istek eşleşmez | açık, düşük | önek eşleşmesi |
| `/api/apex-us-portfolio`, `/api/aegis-us-portfolio` kimliksiz, bayrağa bağlı değil (önceden de böyle) | ✅ PR-B ile silindi (2026-12-14) | PR-B ≥16 Ara'dan bir haftadan fazla gecikirse ilk deyim `if (!ENABLE_US) return 404` |
| Güvenlik envanteri #132'den "Yahoo fan-out :80" atfı düştü (fan-out şimdi `weekly-picks/route.ts:90`, bakım arkasında) | açık, isteğe bağlı | "bakım :34 (503, ilk deyim; fan-out :90 bakım arkasında)" |
| `components/new/BakimEkrani.tsx:24-25` "Bakımda" rozeti teknik bakım çağrıştırıyor (İ5, dürüstlük N2) | açık | isteğe bağlı rozet metni (ör. "Kapalı") |
| Changelog'da kapatma "🛠️ İyileştirmeler" altında çıkıyor (İ5, dürüstlük N3) | açık | `kaldirildi` kategorisi (PR-B'de de kullanılır) |
| Bugün şeridinde kalan Sektör/Genişlik bloklarında kaynak/tarih yok, veri yokken boş kutu (İ2, önceden de böyle) | açık | asOf + veri yokken şerit çizilmez |

### PR-B (ABD kaldırma) denetiminden kalan notlar (2026-12-14, ayrı iş; yazılım + borsa müdürü C listeleri)

| Konu | Durum | Öneri |
|---|---|---|
| `abd-izi.test.ts` deseni dar: `"US"`/`` `US` `` literalleri, `exchange=NASDAQ\|NYSE`, yeni bir ABD liste dosyası ve `e2e/` taranmıyor | açık | ayrı küçük iş: desen `/['"`]US['"`]/` + borsa adları + e2e; spec Kabul 12'ye not |
| `lib/financial-statements.ts:85` `toTicker(symbol, opts.bist ?? false)` varsayılanı ABD (`.IS`'siz); `:5` yorumu ABD'yi anlatıyor | açık | varsayılan `bist: true` ya da seçenek kaldırılır (tek çağıran BIST) |
| `lib/future-score.ts:33,93,99`, `lib/growth-momentum.ts:43,62`, `lib/symbol-news.ts:3` — "US'te null / nominal" yorumları ve olası ölü ABD dalları | açık | yorumlar BIST'e indirilir, ölü dal varsa silinir (testle) |
| `lib/evaluate-engine.ts:244-249,268` gruplama anahtarı hâlâ `market:sembol` (market artık tek değer) | açık, düşük | anahtar `sembol`'e indirilir |
| `lib/time-align.ts:15` boş "Piyasa Saatleri" başlığı; `alignTimeSeries` (`:203`) çağıranı yok; `yilListesi` `piyasa` parametresi tek değerli | açık, düşük | başlık silinir; `alignTimeSeries` M7 ölü kod; parametre kaldırılır |
| M1 — market filtresi 12 yerde kopya (`firsatlar:53` yerel sabit; `.eq('market','BIST')` ve `.or(...)` karışık) | açık | tek yardımcı (`bistOnly(query)`), `signal-stats:33` ve `cron/weekly-picks:81` dahil |
| `app/api/signal-stats-summary/route.ts:40-43` `revalidate = 300` / "5 dakika cache" yorumu `force-dynamic` ile etkisiz; route kimliksiz ve RL'siz 180 gün tarıyor, ham `error.message` döndürüyor | açık | sunucu önbelleği (`ai_cache` ya da `unstable_cache`) + RL + genel hata metni |
| `earnings-quality`, `peer-valuation` (ve `forward-outlook`) sembolü BIST listesine karşı doğrulamıyor; ABD erken dönüşü kalkınca BIST dışı sembol İş Yatırım/Yahoo'ya gider ve `earnings-quality` `ai_cache` yazabilir (güvenlik bulgu 6) | açık | girdi doğrulaması `BIST_SYMBOLS` (M5) — 🔵 KISMİ (2026-12-22, G5): `earnings-quality` doğruluyor (`lib/sembol-evreni.ts` `bistSembolu`; evren dışında `ai_cache` yok); `peer-valuation`, `forward-outlook` açık |
| Eski `hisse-ai-analiz:BIST:<ABD sembol>` `ai_cache` satırları en çok 12 saat yaşar | kabul (borsa müdürü) | işlem yok |
| **Öncelik yüksek** — `signal_performance` filtresiz okuyucuları: `signal-stats/route.ts:33` (Hisse Detay "En güvenilir sinyal" kartı), `cron/ai-portfolio:79-90` ve `cron/apex-portfolio:93-104` `dynamicWinRate`, `backtesting:125,139`. `signal_performance` ABD satırları silinmediği için (spec DB önerisi) bunlar düzelene kadar ABD satırları bu istatistiklere girer | açık | ayrı iş: `bistOnly()` yardımcısı + test; AI portföy cron'larına dokunduğu için borsa müdürü + veri denetçisi |
| Kapsam mesajı yanıp sönebilir: `bistDisiVeriYok`'taki `yukleniyor` yalnız aralık grafiğini izliyor (`HisseDetayScreen.tsx:236-240`); günlük mum ve `analiz` hâlâ yüklenirken BIST dışı sembolde mesaj ve (acb334a sonrası) başlık düğmeleri kısa süre görünüp kaybolabilir (BIST sembolünde görünmez) | açık, düşük | koşula günlük mum + analiz yüklemesi eklenir |
| `lib/hisse-kapsam.ts` `BIST_KUMESI` M5 girdi doğrulaması işinde (earnings-quality, peer-valuation, forward-outlook, portfolyo…) yeniden kullanılmalı; kopya küme açılmaz | ✅ küme `lib/sembol-evreni.ts`'e taşındı (2026-12-22, G5; `hisse-kapsam` oradan alıyor, `bistSembolu` ortak doğrulayıcı) — kalan uçlar bu yardımcıyı kullanır | M5 işinde ortak yardımcı |
| `lib/hisse-kapsam.ts:41-42,55` `izleme` alanını yalnız test okuyor (bileşen yıldızı koşulsuz çiziyor) | ✅ çözüldü (bileşen okuyor) — kullanıcı kararı 2026-12-14 "yalnız çıkarma": `izleme = !kapsamDisi \|\| izlemedeyken === true`; `HisseDetayScreen` yıldızı `eylemler.izleme &&` ile çizer | — |
| `lib/__tests__/hisse-kapsam.test.ts:94-95,104-106` statik regex'ler `&&\s*<X` biçimine ve 400 karakter penceresine bağlı (çok satırlı `&& (` yanlış alarm; yıldızın üst satırdan sarılması yakalanmaz) | açık, düşük | render testi ya da AST denetimi |
| `app/layout.tsx:2` `next/font/google` build sırasında ağ istiyor (ağsız CI/yerelde build kırılabilir) | açık | ayrı iş: `next/font/local` |
| `portfolyo`, `price-alerts`, `watchlist` API'leri sembolü sunucu tarafında BIST listesine karşı doğrulamıyor (ABD sembolü eklenebilir; `portfolyo/route.ts:54-75`) | açık — kullanıcı kararı 2026-12-14: ayrı iş, güvenlik denetimli; UI tarafı PR-B'de gizlendi (`lib/hisse-kapsam.ts` `hisseBaslikEylemleri`: BIST dışı sayfada fiyat alarmı, aracı kurum, Portföye Ekle ve alt satır yok; izleme yıldızı yalnız sayfa açıldığında izlemedeyse — eski kayıt çıkarılabilsin) | ayrı iş (güvenlik dahil); sunucu doğrulamasında `lib/hisse-kapsam.ts` `BIST_KUMESI` yeniden kullanılır, kopya küme açılmaz. Mevcut ABD alarmlarını/kayıtlarını silme yolları (alarm listesi, portföy, izleme listesi) açık kalmalı |

### G5 (hız sınırı + evren doğrulaması) işinden kalan notlar (2026-12-22, ayrı iş)

| Konu | Durum | Öneri |
|---|---|---|
| `BIST_SYMBOLS` (`types/index.ts`, 620 kayıt) yeni halka arzları içermiyor; G5'ten sonra listede olmayan sembolde MTF / temel / kâr kalitesi panelleri "Bu sembol henüz uygulamanın hisse listesinde değil…" gösterir (kullanıcı kararı 2026-12-22) | açık — **aylık** | ayda bir liste güncellemesi (tarihli; son güncelleme: liste kaynağı yorumunda yazılır); sayım CLAUDE.md'deki "619" ile eşitlenir |
| `/api/portfolyo/sinyaller` en çok 20 sembol işliyor; izleme listesinde 20'den fazla hisse varsa fazlası yanıtta hiç geçmez ve hücre "— alınamadı" gösterir (eskiden "Sinyal yok") | 🔵 KISMİ (2026-12-22, G5 denetim düzeltmesi): yanıtta `sinirDisi` (tekrar ayıklandıktan sonra 20'yi aşanlar), hücre ayrı durum `sinir_disi` ve "ilk 20 hisse taranır" metni; tümünü tarama açık | istemci 20'lik parçalara bölerek ister (RL 10/dk ile birlikte düşünülür) |
| `lib/alpha-vantage.ts` + `lib/data-providers.ts` geçişli ölü kod: `/api/fundamentals?symbol=` silindikten (G5 Karar 2) sonra `data-providers` yalnız `alpha-vantage`'ı, onu da hiçbir route çağırmıyor; `ALPHA_VANTAGE_API_KEY` / `ALPHAVANTAGE_API_KEY` env anahtarları (`.env.local.example`, Vercel) da yalnız bunlar için | açık — ayrı ölü kod işi | iki dosya + env anahtarları birlikte silinir; M6 satırındaki env tutarsızlığı da kendiliğinden kapanır |
| Tek 429 yardımcısı: G5'te `hizSiniriYaniti` (`lib/rate-limit.ts`; `Retry-After` + `no-store`) eklendi ama `app/api` altında 35 route hâlâ kendi `status: 429` gövdesini kuruyor | açık, düşük | route'lar dokunuldukça `hizSiniriYaniti`'na geçer; kaynak taraması testiyle yeni elle 429 engellenir |
| `useFundamentals` ortak hook yok: `/api/fundamentals/[sembol]` 3 yerde ayrı `useEffect` + `panelYanitiOku` ile okunuyor (`components/TemelAnalizKarti.tsx`, `components/TakasKarti.tsx`, `components/new/HisseDetayScreen.tsx`) | açık, düşük | tek `useFundamentals(sembol): PanelDurumu<YahooFundamentals>` hook'u; üç tüketici ona geçer |


### K2 Hisse Detay DÜZELT turu 1'den kalan notlar (2026-12-29)

| Konu | Durum | Öneri |
|---|---|---|
| `app/hisse/[sembol]/HisseDetailClient.tsx` (1744 satır) artık hiçbir sayfa/bileşen tarafından içe aktarılmıyor (K2 Haberler kendi `HaberlerSekmesi`'ne geçti). Yalnız bu dosyanın tükettiği zincir: `components/HisseAIYorum.tsx`, `InvestableScoreCard.tsx`, `StockCard.tsx`, `app/hisse/[sembol]/components/signal-row.tsx`, `app/hisse/[sembol]/components/teknik-gostergeler.tsx` ve UI tüketicisi yalnız bu dosyalar olan uçlar `/api/signal-stats` (D1 çift çevirme hatası duruyor), `/api/investment-score`, `/api/explain`. `sahiplik-karti.test.ts` hâlâ dosyayı okuyor; `bilinen-ihlaller.json` I1 tabanında 5 | açık — ölü kod (M7) | ayrı iş: dosya + yalnız onun kullandığı bileşenler silinir, uçların başka tüketicisi (cron, Make.com, TradingView) `docs/GUVENLIK.md` dış tüketiciler listesiyle doğrulanıp ya kaldırılır ya korunur; sahiplik testi taşınır, ihlal tabanı küçülür. **Silinmez:** aynı klasördeki `actions.ts` (HisseDetayScreen, WatchlistButton) ve `signal-actions.ts` (SaveSignalButton) canlı |
| `lib/panel-yaniti.ts` `KAR_KALITESI_ALINAMADI` tek tüketicisi (`KarKalitesi.tsx`) silindi; yalnız metin testi okuyor | açık, düşük | ölü kod işinde test ile birlikte kaldırılır |
| `/api/earnings-quality` yanıtı (borsa müdürü son tur, 2026-12-29): ham `quarterlyNetIncome` serisi yerine türetilmiş `quarterNetIncome` (son çeyrek, net kâr, taban etiketi, oran/olgu) + `inflation` (TÜFE olgusu). `ai_cache` (3 gün) eski kayıtları ham seriyi taşır; istemci (`ceyrekKarOzetiOku`) onu da okur, TÜFE alanı yoksa "TÜFE şu an alınamadı" | kabul | önbellek anahtarı değiştirilmedi (İş Yatırım yükü); 3 gün sonra eski biçim okuma dalı (`quarterlyNetIncome`) kaldırılabilir |
| Ekran dili tek fonksiyon değil: `k2EkraniMi` (`lib/k2.ts`) + K1 kabuk kararları (`AppShell`) ayrı yerlerde | açık, düşük | `ekranDili(yol): 'k1' \| 'k2' \| 'eski'` tek fonksiyon; AppShell, EskiEkranZemini, AltMenu ondan okur |
| Kenar çubuğu (`KenarCubugu`) etiketleri (Bugün · Piyasa · …) ile alt menü (Ana Sayfa · Piyasalar · Keşfet …) farklı adlar | açık, düşük | tek etiket kaynağı (`lib/alt-menu.ts`) ya da kullanıcı kararıyla bilinçli fark yazılır |
| İki ayrı SVG alan grafiği: K1 `AlanGrafik` (Piyasa) ve K2 `FiyatGrafigi` (Hisse) aynı geometriyi kopyalıyor | açık, düşük | ortak saf geometri (`lib/hisse/grafik.ts` ↔ K1 grafik) tek modülde; görünüm bileşenleri ayrı kalır |
| `/api/ohlcv` bilinmeyen/boş sembolde 200 + boş `candles` dönüyor; istemci "veri yok" ile "alınamadı"yı ayıramıyor (K2 grafiği yalnız HTTP hatasını "alınamadı" sayar) | açık | uç evren dışında 400 `evren_disi`, kaynak hatasında 5xx döner; tüketiciler `panelYanitiOku` ile okur |
| Ortak okuma kancası yok: `useHisseVerisi` (`useMumlar`), `HaberlerSekmesi` (`useListe`), `FinansalSekmesi` (`useBankaVerisi`, `useEmsaller`) aynı yükleniyor/tamam/hata desenini ayrı yazıyor | açık, düşük | tek `useOkuma<T>(adres, oku)` kancası (`lib/panel-yaniti` ile); `useFundamentals` maddesiyle birlikte |
| Emsal getirisi (`FinansalSekmesi` `useEmsaller` içinde 20 işlem günü hesabı) bileşen içinde, testsiz | açık, düşük | saf `emsalGetirisi(mumlar)` (`lib/hisse/`) + test; hacimsiz mum ayıklaması `mumlardanKapanis` ile |
| `lib/isyatirim-financials.ts` `computeTTM` son 4 elemanı toplar, çeyreklerin ardışık olduğunu (aynı yıl+çeyrek zinciri, boşluk yok) denetlemez; eksik çeyrekte "son 12 ay" net kâr/hasılat 4 ardışık olmayan çeyrekten toplanabilir (D40 ile aynı aile) | açık (veri) | `computeTTM` yıl+çeyrek zincirini doğrular, kopuksa null; `earnings-quality-engine` testine boşluklu seri eklenir |
| `components/new/YasalFeragat.tsx` "Bu sayfadaki skorlar, sinyaller …" diyor; K2 Hisse Detay'da skor yok (özet kural tabanlı gözlem) | açık, düşük (metin) | feragat metni sayfaya göre (ya da "veriler ve analizler") — dürüstlük denetçisiyle |
