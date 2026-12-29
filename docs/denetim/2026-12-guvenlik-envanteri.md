# Güvenlik envanteri — 2026-12 (pilot)

> Kaynak: `bistai-guvenlik-denetcisi` pilot koşusu (2026-12-13), ana oturum doğrulamasıyla.
> Salt okuma; hiçbir düzeltme yapılmadı. Düzeltmeler ayrı işler (spec §10.1 sırası).
> **Canlı veritabanı doğrulanamadı:** bu oturumun Supabase bağlantısı BistAi projesini görmüyor
> (yalnız ilgisiz, pasif bir proje listeleniyor). RLS/politika bulguları migration dosyalarından
> çıkarıldı; "canlıda doğrulanamadı" etiketlidir. Canlı doğrulama sorguları en altta.

**Ana oturum kontrolleri:** `x-vercel-cron` dalı 39 cron dosyasında var (grep doğrulandı) ·
`lib/rate-limit.ts:85` önce `cf-connecting-ip` okuyor (doğrulandı) · route sayısı
`find app/api -name route.ts | wc -l` = 133 = tablo satırı (ajan `commodity`'yi atlamıştı, ana oturum ekledi);
D-1 ile `/api/ticker` silindi (2026-12-13) → **132**. PR-B ile 11 route silindi (2026-12-14) → **121**.

## Özet — en önemli 10 bulgu

| # | Önem | İlke | Bulgu | Düzeltme | Kırılabilecek tüketici |
|---|---|---|---|---|---|
| 1 | KRİTİK | G1 | 40 cron route'unun 39'u `x-vercel-cron: 1` başlığını tek başına yetki sayıyor (istisna `cron/macro-refresh`). Dışarıdan taklit edilebilir → e-posta gönderimi, AI portföy kararı, Claude çağrısı, 300 sn tarama. | Başlık dalını sil; tek `lib/cron-auth.ts`: yalnız `Authorization: Bearer CRON_SECRET`, `timingSafeEqual`, sır yoksa kapalı. | Vercel cron — önce prod'da `CRON_SECRET` tanımlı mı doğrula (`macro-refresh` yalnız Bearer ile başarılı koşuyorsa tanımlı). <br>**🔵 KISMİ (2026-12-13):** G-1 kodda — `lib/auth/guards.ts` `requireCron` (yalnız birebir `Bearer <sır>`, SHA-256 + `timingSafeEqual`, sır yoksa 503); 40 cron + 4 dev ucu ilk deyimde kapı; başlık dalları silindi; yapısal statik test + ilke tavanı. Dal `claude/g1-cron-kapisi`, **merge/deploy M-1/M-2 bekliyor**. Not: `macro-refresh` de öneki zorunlu tutmuyordu (`.replace`), yani M-2'deki 200 önek kanıtı değildir (spec Y3). |
| 2 | KRİTİK | G8 | `next` 14.2.35: 26 bildirim (3 kritik: Image Optimization kimliksiz RCE ×2; 9 yüksek). `images.remotePatterns` tanımlı → `/_next/image` açık. `postcss` yüksek. | Next 15.5+/16 yükseltme spec'i. Arada `images.unoptimized: true` (repoda `next/image` kullanımı 0). | yok (major: async `params`, önbellek varsayılanları) |
| 3 | YÜKSEK | G3 | `profiles` UPDATE politikasında sütun kısıtı yok: kullanıcı anon anahtar + kendi oturumuyla `tier`, `tier_expires_at`, `stripe_*`, `subscription_status` yazabilir. SELECT `using (true)` → Stripe kimlikleri herkese açık. *(canlıda doğrulanamadı)* | Hassas sütunlarda REVOKE UPDATE ya da reddeden BEFORE UPDATE trigger'ı; herkese açık okumayı view'a daralt. | yok (webhook service-role) |
| 4 | YÜKSEK | G4 | `/api/explain`: istemcinin sinyal nesnesi temizlenmeden prompt'a ve 24 sa paylaşılan `ai_cache` anahtarına giriyor → önbellek zehirlenmesi + prompt enjeksiyonu. Aynı desen `sectors/ai-summary`, `tarama/ai-summary`. | Sinyali sunucuda yeniden oku; istemciden yalnız `sembol` + `signal_type` (izin listesi). | yok |
| 5 | YÜKSEK | G5 | Rate limit bellek içi (örnek başına) ve `cf-connecting-ip`'e güveniyor (önde Cloudflare yok, istemci belirler) → 33 route'taki limit atlanabilir; IPv6 tek `127.0.0.1` kovasına düşüyor. | Vercel başlıkları (`x-real-ip`/`x-vercel-forwarded-for`), paylaşılan depo, oturumlu uçta `user.id` anahtarı. | yok <br>**🔵 KISMİ (2026-12-22, spec `docs/specs/2026-12-22-hiz-siniri-g5.md`):** IP kaynağı ✅ (`x-vercel-forwarded-for` → `x-real-ip` → `x-forwarded-for`; `cf-connecting-ip` okunmuyor) + IPv6 /64 kovası ✅; tüm RL uçlarının kova anahtarı değişti. Açık: paylaşılan depo (limitler örnek başına, Edge'de isolate başına) ve oturumlu uçta `user.id` anahtarı. `x-real-ip`'in Vercel'de yeniden yazıldığı preview'da doğrulanacak (kabul 8). |
| 6 | YÜKSEK | G5 | 16 Anthropic çağrı noktasının yalnız 6'sı `lib/ai-budget`'ta. `/api/hisse-analiz` herkese açık, bütçesiz Claude, rastgele sembol. `ai-budget` hata durumunda izin veriyor (fail-open). | Tüm çağrılar tek sarmalayıcıdan; hata durumunda kapalı; `hisse-analiz` sembol evreni doğrulaması. | yok |
| 7 | YÜKSEK | G3/G2 | `increment_ai_budget`: `SECURITY DEFINER`, `search_path` sabit değil, EXECUTE PUBLIC'ten alınmamış → bütçe dışarıdan tüketilebilir, `ai_cache` anahtarları önceden işgal edilebilir. *(canlıda doğrulanamadı)* | `REVOKE EXECUTE ... FROM public, anon, authenticated; GRANT ... TO service_role; SET search_path = public`. | yok |
| 8 | YÜKSEK | G3 | `supabase/schema.sql:85-91` `signal_performance` INSERT/UPDATE `with check (true)` `TO service_role` yok; migration'la çelişen iki set. `reports` SELECT `using (true)` → tüm şikâyetler açık. *(canlıda doğrulanamadı)* | `pg_policies` ile doğrula; permissive politikaları DROP. | yok |
| 9 | ORTA | G1/G6 | Sır yoksa açık kalan uçlar: `evaluate-signals` (`INTERNAL_EVAL_TOKEN`), `changelog/latest`, `signals/latest`, `scanner-stats` (`SOCIAL_API_KEY`). `changelog/latest` yetkisiz çağrıda yama notlarını "tüketir". | Sır yoksa kapalı (401/503), sabit zamanlı karşılaştırma; `signals/latest` kapat. | Make.com — `SOCIAL_API_KEY` Vercel'de tanımlı ve gönderiliyor mu doğrula. |
| 10 | ORTA | G7/G10 | Güvenlik başlıkları yok (CSP, frame-ancestors/XFO, HSTS, Referrer-Policy, Permissions-Policy, nosniff). Open-redirect kontrolü (`app/auth/callback/route.ts:19-22`, `GirisScreen.tsx:42`) ters eğik çizgiyi reddetmiyor. | Global başlıklar (CSP önce report-only); `new URL(raw, origin).origin === origin`. | yok (CSP Supabase/Stripe/Google'a izin vermeli) <br>**🔵 KISMİ (2026-12-22, spec `docs/specs/2026-12-22-hiz-siniri-g5.md`):** open-redirect ✅ — `lib/auth/guvenli-yol.ts` `guvenliIcYol` (`\`, kontrol karakteri, `%5c`/`%2f%2f` reddi + `new URL` köken kontrolü; dönen değer URL'den yeniden kurulur), `GirisScreen` ve `auth/callback` kullanıyor. Güvenlik başlıkları açık. |

## Diğer bulgular

- **[ÖNEMLİ] G3** `chat_sessions` kodda kullanılıyor ama repo SQL'inde CREATE TABLE/RLS yok → durum bilinmiyor.
- **[ÖNEMLİ] G6** `?apiKey` sorgu parametresi (`changelog/latest:32`, `signals/latest:30`, `scanner-stats:39`) loglara düşer; Make.com header kullanıyorsa kaldır. (`tradingview-alert ?key` belgeli istisna, sır yoksa kapalı ✓)
- **[ÖNEMLİ] G2** `SUPABASE_SERVICE_ROLE_KEY` 94 route + 8 lib'de ayrı ayrı istemci; paylaşılan `server-only` modül yok. Kullanıcı verisi service-role ile (user.id filtreli) okunuyor: `chat`, `chat/sessions`, `signal-tracker`, `push/subscribe`, `sinyal-gecmisi`, `signal-performance`, `profile/avatar`. → `lib/supabase-admin.ts` + kullanıcı verisinde oturum istemcisi + RLS.
- **[ÖNEMLİ] G5** Kimliksiz/limitsiz dış fan-out: `mtf-analiz`, `portfolyo/sinyaller`, `fundamentals` (AlphaVantage 25/gün), `fundamentals/[sembol]`, `weekly-picks`, `earnings-quality` (*`tema-haberleri`, `aegis-us-portfolio`, `apex-us-portfolio` 2026-12-14 PR-B ile silindi*); `backtesting` her istekte `signal_performance`'ı tümden sayfalıyor.
  **🔵 KISMİ (2026-12-22, spec `docs/specs/2026-12-22-hiz-siniri-g5.md`):** kalan 5 uçta bellek içi RL (`mtf-analiz` 30, `portfolyo/sinyaller` 10, `fundamentals/[sembol]` 60, `earnings-quality` 20, `weekly-picks` 20 /dk/IP) + 429'da `no-store`/`Retry-After` (`hizSiniriYaniti`) + sembol evreni doğrulaması (`lib/sembol-evreni.ts`; evren dışı 400 `evren_disi`, dış çağrı ve `ai_cache` okuma/yazma yok). `fundamentals?symbol=` (AlphaVantage) ve `chart-image/[symbol]` **silindi** (kullanıcı teyidi: dış tüketici yok). Açık: paylaşılan depo (örnekler arası tavan yok), `backtesting` sayfalaması.
- **[ÖNEMLİ] G7** `next.config.mjs:64` oturumlu `/api/backtesting`'e `public, max-age=300`.
- **[ÖNEMLİ] G4** 56 route ham `err.message`/Supabase hata metni döndürüyor; `lib/claude.ts:228` hata metnini kullanıcıya iletiyor.
- **[NOT] G4** `chat/route.ts:259,316-318` istemcinin `assistant` mesajları sınırsız ve rol doğrulamasız modele gidiyor.
- **[NOT] G6** İzlenen dosyalarda ve erişilebilen git geçmişinde (sığ klon, 62 commit) sır yok; `NEXT_PUBLIC_` sır yok. Sır karşılaştırmaları `===` (sabit zamanlı değil).
- **[NOT] G10** `stripe/checkout:51`, `stripe/portal:36` dönüş URL'si `Origin` başlığından → yalnız `NEXT_PUBLIC_SITE_URL` (Stripe şu an pasif).
- **[NOT] G10 (D-1 denetimi, 2026-12-13)** ✅ TAMAMLANDI (2026-12-22, spec `docs/specs/2026-12-22-hiz-siniri-g5.md`; `guvenliIcYol`). `components/new/GirisScreen.tsx:43` `redirect` ve `app/auth/callback/route.ts:19` `safeNext` yalnız `/` ile başlayıp `//` ile başlamamayı kontrol ediyor; `/\evil.com` gibi ters eğik çizgili önek geçer (tarayıcılar `\`'yi `/` sayar). Bulgu 10'daki düzeltme: `new URL(raw, origin).origin === origin`.
- **[NOT] G5 (2026-12-22, spec `docs/specs/2026-12-22-hiz-siniri-g5.md`)** `weekly-picks` RL'si bakım kontrolünden sonra geldiği için bayrak açıkken çalışmıyor; bakımdan çıkarmadan önce paylaşılan RL (#132 ön koşulu) ile birlikte ele alınır.
- **[NOT] G5 (2026-12-22)** 429 yanıtında `no-store` + `Retry-After` yalnız G5 uçlarında (`hizSiniriYaniti`); RL kullanan eski 37 dosya hâlâ başlıksız 429 dönüyor ve tüketicilerinin bir kısmı `r.ok` bakmıyor (429 "veri yok" gibi görünebilir) → ayrı küçük iş: başlıklar + tüketicilerde `r.ok` taraması (kullanıcı kararı 3).
- **[NOT] G9 temiz** `dev/*` prod'da 403 ya da yalnız Bearer ✓. *(Düzeltme, G-1 2026-12-13: `repair-evaluations` ve `swing-sicil` prod dışında kimliksiz açıktı, `eval-status` sır sormuyordu → swing-sicil PR-B ile silindi; kalan üç `requireCron`; `eval-status` prod 403'ü korur. 🔵 merge bekliyor.)*
- **[NOT] G1** ~~`cron/aegis-us`, `cron/apex-us`, `cron/future-scores`, `cron/scan-us` `vercel.json`'da yok (yalnız elle).~~ ✅ Dördü de silindi (2026-12-14, ABD kaldırma PR-B). `middleware.ts:41-55` `/hisse/*` sayfasını oturuma bağlıyor ama `/api/hisse-analiz` açık — niyet kararı gerekli.
- **[NOT] G1/G-2** *(G-1 incelemesi, 2026-12-13)* Yapısal cron kapısı testi (`lib/__tests__/cron-guard.test.ts`) yalnız
  `app/api/{cron,dev}` altını tarar. Cron motorları (`lib/*-runner.ts`, `lib/evaluate-engine.ts` …) başka bir route'tan kapısız
  import edilebilir — canlı örnek: `evaluate-signals` (sır yoksa açık POST, değerlendirme motorunu çağırır). → G-2'de import
  kısıtı testi: cron motoru modülleri yalnız `app/api/{cron,dev}` ya da `requireCron`'lu route'tan import edilir.
- **[NOT] G6/G10** *(G-1 incelemesi)* `firsat-picks-snapshot` (`route.ts:43-57`) `CRON_SECRET`'ı `Authorization: Bearer` ile
  env'den kurulan URL'ye gönderiyor (`NEXT_PUBLIC_SITE_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → `http://localhost`). Env yanlış/ele
  geçirilmiş bir değere ayarlanırsa sır dışarı (ya da düz `http` üzerinden) gider. → istek yalnız `https` ve izinli host
  (`NEXT_PUBLIC_SITE_URL` alanı / `bistai.vercel.app`) ise atılır; değilse atlanır ve loglanır (değer yazılmadan).
- **[NOT] G6** *(G-1 incelemesi)* `requireCron` sırrın asgari uzunluğunu denetlemiyor (yalnız tanımlı/boşluksuz). Asgari uzunluk
  kontrolü eklenirse **önce** M-1'de canlı sırrın uzunluğu teyit edilir (aksi halde tüm cronlar 503'e düşer).

## RLS durumu (migration'lardan; canlıda doğrulanacak)

44 tablonun hepsinde RLS etkin (migration'a göre). Sahiplik politikası ✓: `portfolyo_pozisyonlar`, `watchlist`,
`price_alerts`, `push_subscriptions`, `signal_tracker`, `saved_signals`, `alert_subscriptions` (ALL own);
`alert_history`, `ai_chat_usage` (SELECT own); `posts`/`comments`/`likes` (authenticated okuma, own yazma).
Sorunlu: `profiles` ✗, `reports` ✗, `signal_performance` ? (çelişkili), `chat_sessions` ? (repoda yok).

## Route yetki tablosu (121 — PR-B sonrası; 126 ve PR-B'nin 11 satırı silindi olarak işaretli)

Sınıflar: **HA** herkese açık okuma · **OG** oturum gerekli · **SÖ** sahibine özel · **CR** cron ·
**WH** webhook/paylaşılan sır · **DH** dahili/dev. Satır numaraları ilgili `route.ts`'e; RL = bellek içi `checkRateLimit`.
Tüm CR satırlarında "olması gereken" = **yalnız Bearer CRON_SECRET** (bulgu 1).
**🔵 G-1 (2026-12-13):** CR ve DH-dev satırlarındaki "mevcut kontrol" sütunu düzeltme ÖNCESİDİR; kodda artık her handler'ın ilk deyimi `requireCron` (sır yoksa 503). Merge/deploy M-1/M-2 bekliyor.

| # | Route | Sınıf | Mevcut kontrol | Olması gereken | Dış tüketici |
|---|---|---|---|---|---|
| 1 | ~~aegis-us-portfolio~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~HA~~ | ~~yok (Yahoo fan-out)~~ | — | — |
| 2 | ai-portfolio | HA | bakım :23 (503, ilk deyim) | HA | — |
| 3 | alerts | HA | RL :22 | HA | — |
| 4 | apex-portfolio | HA | bakım :23 (503, ilk deyim) | HA | — |
| 5 | ~~apex-us-portfolio~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~HA~~ | ~~yok (Yahoo fan-out)~~ | — | — |
| 6 | baby-picks-performance | HA | yok | HA | — |
| 7 | backtesting | OG | getUser :107, RL :98 (service-role, tüm tablo) | OG + RL + sunucu önbelleği | — |
| 8 | bank-health | HA | RL :32 | HA | — |
| 9 | bugun | HA | yok | HA | — |
| 10 | changelog/latest | WH | SOCIAL_API_KEY :31-35 (**sır yoksa açık**), yazar | WH, sır yoksa kapalı | **Make.com** |
| 11 | chat | OG | getUser :209, RL :199, ai-budget ✓ | OG + paylaşılan RL | — |
| 12 | chat/sessions | SÖ | getUser + user_id (service-role) | SÖ, oturum istemcisi + RLS | — |
| 13 | commodity | HA | yok (girdi yok, 5 dk önbellek) | HA | — |
| 14 | community/posts | OG | getUser :20/:119, RL :110 (AI yorumu bütçesiz) | OG + ai-budget | — |
| 15 | community/posts/[id] | SÖ (GET OG) | getUser + author_id :126/:162 | SÖ | — |
| 16 | community/posts/[id]/comments | OG | getUser :31, RL :22 | OG | — |
| 17 | community/posts/[id]/comments/[commentId] | SÖ | getUser :29 + author_id :39, RL :19 | SÖ | — |
| 18 | community/posts/[id]/like | SÖ | getUser :20/:52 | SÖ + RL | — |
| 19 | community/posts/[id]/report | OG | getUser :31, RL :22 | OG | — |
| 20 | ~~cron/aegis-us~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~CR~~ | ~~Bearer veya x-vercel-cron :67-69 (vercel.json'da yok)~~ | — | — |
| 21 | cron/ai-portfolio | CR | Bearer veya x-vercel-cron :55-57 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 22 | cron/alerts | CR | Bearer veya x-vercel-cron :48-51 (e-posta) | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 23 | cron/apex-portfolio | CR | Bearer veya x-vercel-cron :36-38 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 24 | ~~cron/apex-us~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~CR~~ | ~~Bearer veya x-vercel-cron :73-75 (vercel.json'da yok)~~ | — | — |
| 25 | cron/baby-candidates | CR | Bearer veya x-vercel-cron :50-54 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 26 | cron/baby-picks-evaluate | CR | Bearer veya x-vercel-cron :37-39 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 27 | cron/baby-picks-snapshot | CR | Bearer veya x-vercel-cron :36-38 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 28 | cron/bank-health | CR | Bearer veya x-vercel-cron :38-41 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 29 | cron/bulten | CR | Bearer veya x-vercel-cron :179-183 (Claude + e-posta, bütçesiz) | yalnız Bearer (🔵 G-1) + ai-budget (G-4) | Vercel cron |
| 30 | cron/combo-stats | CR | Bearer veya x-vercel-cron :34-37 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 31 | cron/earnings-notify | CR | Bearer veya x-vercel-cron :35-37 (bildirim) | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 32 | cron/earnings-quality | CR | Bearer veya x-vercel-cron :30-33 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 33 | cron/evaluate | CR | Bearer veya x-vercel-cron :22-30 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 34 | cron/firsat-picks-evaluate | CR | Bearer veya x-vercel-cron :45-47 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 35 | cron/firsat-picks-snapshot | CR | Bearer veya x-vercel-cron :36-38 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 36 | cron/firsatlar-fundamentals | CR | Bearer veya x-vercel-cron :38-41 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 37 | cron/fund-scan | CR | Bearer veya x-vercel-cron :40-42 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 38 | ~~cron/future-scores~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~CR~~ | ~~Bearer veya x-vercel-cron :42-46 (vercel.json'da yok)~~ | — | — |
| 39 | cron/future-scores-bist | CR | Bearer veya x-vercel-cron :39-43 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 40 | cron/growth-momentum-bist | CR | Bearer veya x-vercel-cron :38-42 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 41 | cron/gunun-secimi | CR | Bearer veya x-vercel-cron :30-32 (Claude bütçesiz) | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 42 | cron/haftanin-secimi-uzun | CR | Bearer veya x-vercel-cron :38-40 (Claude bütçesiz) | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 43 | cron/long-term | CR | Bearer veya x-vercel-cron :52-56 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 44 | cron/macro | CR | Bearer veya x-vercel-cron :22-25 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 45 | cron/macro-refresh | CR | **yalnız Bearer** :21-24, ama `.replace('Bearer ', '')` öneki zorunlu tutmuyor, `!==` | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 46 | cron/news-catalyst | CR | Bearer veya x-vercel-cron :40-43 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 47 | cron/portfolio-alerts | CR | Bearer veya x-vercel-cron :47-49 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 48 | cron/price-alerts | CR | Bearer veya x-vercel-cron :15-20 (e-posta) | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 49 | cron/scan | CR | Bearer veya x-vercel-cron :53-57 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 50 | cron/scan-cache | CR | Bearer veya x-vercel-cron :73-77 (300 sn) | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 51 | ~~cron/scan-us~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~CR~~ | ~~Bearer veya x-vercel-cron :52-54 (vercel.json'da yok)~~ | — | — |
| 52 | cron/scanner-evaluate | CR | Bearer veya x-vercel-cron :21-26 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 53 | cron/sector-medians | CR | Bearer veya x-vercel-cron :27-30 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 54 | cron/smart-signal | CR | Bearer veya x-vercel-cron :31-34 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 55 | ~~cron/swing-sicil~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~CR~~ | ~~Bearer veya x-vercel-cron :30-32~~ | — | — |
| 56 | cron/veri-arsivi | CR | Bearer veya x-vercel-cron :35-37 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 57 | cron/viop-scan | CR | Bearer veya x-vercel-cron :48-51 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 58 | cron/weekly-picks | CR | Bearer veya x-vercel-cron :54-56 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 59 | cron/weekly-picks-close | CR | Bearer veya x-vercel-cron :26-28 | yalnız Bearer → 🔵 G-1 | Vercel cron |
| 60 | dev/eval-status | DH | prod → 403 :20; yerelde sır sormuyor | 🔵 G-1: `requireCron` + prod 403 | — |
| 61 | dev/repair-evaluations | DH | Bearer :41-44, prod dışında açık | 🔵 G-1: `requireCron` | elle |
| 62 | dev/scoring-ab | DH | yalnız Bearer :33-34 (`!==`) | 🔵 G-1: `requireCron` | elle |
| 63 | ~~dev/swing-sicil~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~DH~~ | ~~Bearer :16-18, prod dışında açık~~ | — | — |
| 64 | earnings-quality | HA | RL 20/dk + evren doğrulaması (2026-12-22; evren dışında `ai_cache` okunmaz/yazılmaz); service-role ile `ai_cache` yazar; İş Yatırım | HA + RL | — |
| 65 | earnings-scan | HA | yok | HA | — |
| 66 | ekonomi-takvimi | OG | getUser :139, RL :131 (AI bütçesiz) | OG + ai-budget | — |
| 67 | emtia-analiz | HA | yok (bellek önbelleği :268) | HA | — |
| 68 | evaluate-signals | DH | INTERNAL_EVAL_TOKEN :13-17 (**sır yoksa açık**) | sır yoksa kapalı / CRON_SECRET | — |
| 69 | explain | OG | getUser :24, RL :14 (AI bütçesiz, **önbellek zehirlenmesi**) | OG + ai-budget + sunucu verisi | — |
| 70 | firsat-sicil | HA | RL :29 | HA | — |
| 71 | firsatlar | HA | bakım :249 (CRON_SECRET istisnası) | HA | cron/firsat-picks-snapshot |
| 72 | ~~firsatlar-us~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~HA~~ | ~~bakım 503 :264~~ | — | — |
| 73 | fonlar | HA | RL :28 | HA | — |
| 74 | fonlar/[kod] | HA | RL :41 | HA | — |
| 75 | fonlar/karsilastir | HA | RL :33 | HA | — |
| 76 | forward-outlook | HA | RL :35, sanitizeTicker :38 | HA | — |
| 77 | fundamental-health | HA | RL :18 | HA | — |
| 78 | ~~fundamentals~~ (`?symbol=`, AlphaVantage) silindi (2026-12-22, G5; tüketici yok — kullanıcı teyidi) | ~~HA~~ | — | — | — |
| 79 | fundamentals/[sembol] | HA | RL 60/dk + evren doğrulaması (2026-12-22); Yahoo | HA + RL | — |
| 80 | future-scores | HA | yok | HA | — |
| 81 | gecmis-firsatlar | HA | bakım :67 | HA | — |
| 82 | growth-momentum | HA | yok | HA | — |
| 83 | gunun-secimi | HA | yok | HA | — |
| 84 | haber | HA | RL :245 | HA | — |
| 85 | haftanin-secimi | HA | yok | HA | — |
| 86 | hisse-ai-analiz | OG | getUser :52 + tier :56 + ai-budget ✓ | ✓ | — |
| 87 | hisse-analiz | HA | RL :195 (Yahoo + **Claude bütçesiz**, rastgele sembol) | OG veya ai-budget + evren doğrulaması | — |
| 88 | investment-score | OG | getUser :150, RL :140, ai-budget :221 ✓ | ✓ | — |
| 89 | kap | HA | RL :15 | HA | — |
| 90 | kap/summarize | OG | getUser :127, RL :118 (AI, global bütçe yok) | OG + ai-budget | — |
| 91 | macro | HA | RL :30 | HA | — |
| 92 | ml/predict | OG (GET HA) | getUser :136, RL :126 | ✓ | — |
| 93 | movers | HA | yok | HA | — |
| 94 | mtf-analiz | HA | RL 30/dk + evren doğrulaması (2026-12-22; bellek önbelleği en çok evren boyu) | HA + RL + doğrulama | — |
| 95 | news-impact | HA | RL :27, sanitizeTicker :30, ai-budget ✓ | HA | — |
| 96 | ohlcv | HA | RL :13, sembol regex :38 | HA | — |
| 97 | peer-valuation | HA | RL :31 | HA | — |
| 98 | portfolyo | SÖ | getUser (oturum istemcisi + RLS) ✓ | ✓ | — |
| 99 | portfolyo/sinyaller | HA | RL 10/dk + her sembol evren, en çok 20 (2026-12-22); yanıt `{ sinyaller, kapsamDisi, alinamadi }` | HA + RL | — |
| 100 | price-alerts | SÖ | getUser :13/:28/:75 ✓ | ✓ | — |
| 101 | profile | SÖ | getUser :28/:76, alan izin listesi ✓ | ✓ (+RLS sütun kısıtı) | — |
| 102 | profile/avatar | SÖ | getUser :24 (service-role storage, tür/boyut ✓) | ✓ | — |
| 103 | push/subscribe | SÖ | getUser + user_id (service-role) | SÖ, oturum istemcisi + RLS | — |
| 104 | risk | HA | RL :21 | HA | — |
| 105 | scan-cache | HA | yok | HA | — |
| 106 | scanner-stats | WH | SOCIAL_API_KEY :36-40 (**sır yoksa açık**) | sır yoksa kapalı | Make.com (?) |
| 107 | screener | HA | yok | HA | — |
| 108 | sectors | HA | RL :32 | HA | — |
| 109 | sectors/ai-summary | OG | getUser :101, RL :93 (AI bütçesiz, istemci girdili global önbellek) | OG + ai-budget + sunucu verisi | — |
| 110 | signal-performance | OG | getUser :52, RL :45 (service-role, kendi user_id) | ✓ | — |
| 111 | signal-stats | HA | yok | HA | — |
| 112 | signal-stats-summary | HA | yok | HA | — |
| 113 | signal-tracker | SÖ | getUser + user_id (service-role) | SÖ, oturum istemcisi | — |
| 114 | signals/latest | WH | SOCIAL_API_KEY :29-33 (**sır yoksa açık**), eski | kapat | Make.com (eski) |
| 115 | simulasyon | OG | getUser :257, RL :248, ai-budget ✓ | ✓ | — |
| 116 | sinyal-gecmisi | SÖ | getUser :58 + user_id (service-role) | SÖ, oturum istemcisi | — |
| 117 | smart-signal | HA | yok | HA | — |
| 118 | stripe/checkout | OG | getUser :21 | ✓ | Stripe |
| 119 | stripe/portal | SÖ | getUser :20 (profildeki stripe_customer_id'ye güvenir) | ✓ (+RLS sütun kısıtı) | Stripe |
| 120 | stripe/webhook | WH (imzalı) | constructEvent :99 ✓ | ✓ | **Stripe** |
| 121 | symbol-search | HA | yok | HA | — |
| 122 | tarama/ai-summary | OG | getUser :97, RL :89 (AI bütçesiz, istemci girdili önbellek) | OG + ai-budget | — |
| 123 | ~~tema-haberleri~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~HA~~ | ~~yok (izin listesi :28; `ai_cache` yazar)~~ | — | — |
| 124 | ~~tema-performans~~ silindi (2026-12-14, ABD kaldırma PR-B) | ~~HA~~ | ~~yok~~ | — | — |
| 125 | ters-portfolyo | SÖ | getUser :214, RL :206 (AI bütçesiz) | SÖ + ai-budget | — |
| 126 | ~~ticker~~ silindi (2026-12-13, D-1) | ~~HA~~ | ~~yok (sabit liste)~~ | — | — |
| 127 | tradingview-alert | WH | `?key` :36-41 (sır yoksa kapalı ✓), Telegram | ✓ (belgeli istisna) | **TradingView** |
| 128 | user/alert-preferences | SÖ | getUser :23/:47 | ✓ | — |
| 129 | uzun-vade-firsatlar | HA | yok | HA | — |
| 130 | viop | OG | bakım :23 + getUser :30 | ✓ | — |
| 131 | watchlist | SÖ | getUser :13/:28/:49 | ✓ | — |
| 132 | weekly-picks | HA | bakım :34 (503, ilk deyim); ardından RL 20/dk (2026-12-22 — bakım açıkken devreye girmez; paylaşılan RL ön koşulu açık) | HA + RL | — |
| 133 | yukselis-adaylari | HA | yok | HA | — |
| 134 | ~~chart-image/[symbol]~~ (`route.tsx`) silindi (2026-12-22, G5; tüketici yok — kullanıcı teyidi) | ~~HA~~ | — | — | — |

**Sınıf özeti (ana oturum sayımı; D-1 + G-1 sonrası):** HA 51 · OG 17 · SÖ 15 · CR 40 · WH 5 (yalnız `tradingview-alert` ve
`stripe/webhook` sır yoksa kapalı/imzalı) · DH 5 = **133** (`route.ts` 132 + `chart-image` `route.tsx` 1; pilotta `route.ts` 133 sayılmıştı — D-1'de `ticker` silindi, G-1'de pilotun kaçırdığı `route.tsx` tabloya eklendi). Yetki kontrolü olmadan yazan: `earnings-quality`,
`tema-haberleri`, `hisse-analiz` (`ai_cache`), sır yoksa `evaluate-signals`, `changelog/latest`, `signals/latest`; pratikte
39 cron. Yetkisiz kullanıcı verisi döndüren route bulunmadı (asıl açığa çıkma yolu RLS: `profiles`, `reports`, `signal_performance`).

## Canlı doğrulama sorguları (yalnız SELECT; BistAi projesine erişen oturumda)

```sql
SELECT schemaname, tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;
SELECT tablename, policyname, cmd, roles, qual, with_check FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename;
SELECT p.proname, p.prosecdef, p.proconfig, has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public';
```
Ayrıca Supabase `get_advisors(security)`.

## Hızlı eylem sırası (müdür birleştirmesinde kesinleşir)

1. Cron başlık dalı (önce Vercel'de `CRON_SECRET` doğrula). 2. Canlıda RLS doğrulaması → `increment_ai_budget`,
`profiles`, `reports`, `signal_performance`. 3. explain/sectors/tarama önbellek zehirlenmesi + tüm AI çağrıları bütçeye.
4. Rate-limit IP kaynağı + paylaşılan depo. 5. Next yükseltmesi (ayrı spec). 6. Başlıklar, open-redirect, sır yoksa
kapalı uçlar, hata mesajları.


### K2 Hisse Detay son turundan notlar (2026-12-29)

| Konu | Durum | Öneri |
|---|---|---|
| `/api/haber` haber bağlantıları RSS'ten geliyor ve K2 Haberler sekmesi `href` olarak basıyor; şema filtresi yok (`javascript:` gibi bir bağlantı teorik olarak geçebilir) | açık | uçta `link` için `^https?://` filtresi (uymayan satır düşer) + test |
| `/api/kap` hata yanıtında ham `err.message` dönüyor (`app/api/kap/route.ts` catch) ve `sembol` girdisini evrene karşı doğrulamıyor | açık | sabit hata metni (G4) + `bistSembolu` doğrulaması (M5/G5 deseni; evren dışında 400 `evren_disi`) |
| `/api/earnings-quality` yanıtına İş Yatırım tek çeyrek net kâr rakamları (`quarterlyNetIncome`) eklendi — ham tablo değil ama tablo satırına yakın türetilmiş değer | soru → borsa müdürü | İş Yatırım verisinin lisans/kullanım koşulu bu biçimde sunuma izin veriyor mu (route başlığı "türetilmiş analiz döner, ham tablo DEĞİL" diyor) |
| Aynı seride TMS-29 (enflasyon muhasebesi) öncesi ve sonrası çeyrekler farklı birim/ölçüde olabilir; yıllık değişim karışık birimden hesaplanabilir | soru → istatistik denetçisi | kıyaslanan iki çeyreğin aynı raporlama esasında olduğu doğrulanmalı; değilse değişim yazılmaz ya da etiketlenir |
