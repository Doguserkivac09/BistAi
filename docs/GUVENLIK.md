# BistAi Güvenlik İlkeleri

> Denetleyen ajan: `bistai-guvenlik-denetcisi` → rapor `bistai-yazilim-muduru`'ne.
> Bulgu kodu: `G<n>`. Aşağıdaki durum ölçümleri 2026-12-13 kaba ölçümüdür; kesin hâli
> `docs/denetim/2026-12-guvenlik-envanteri.md`'de.
> Önem derecesi: kritik / yüksek / orta / düşük.

## Mevcut durum ve ilkeler

Keşifte görülen durum (2026-12-13, kaba ölçüm): üretim bağımlılıklarında **14 açık
(1 kritik, 8 yüksek)** (`npm audit --omit=dev`); `@anthropic-ai/claude-code` üretim
bağımlılığı olarak listelenmiş; CSP / X-Frame-Options gibi güvenlik başlıkları yok;
133 route'un ~52'sinde görünür bir yetki kontrolü yok (bir kısmı bilerek herkese açık
okuma olabilir — envanter ayırır); rate limit yalnız 33 route'ta ve bellek içi;
`app/api/dev/*` uçları üretimde; bazı uçlarda sır sorgu parametresinde (`?apiKey`,
`?key` — TradingView zorunluluğu belgeli); Next.js 14 hattı. Denetçi ölçütleri:

- **G1 Yetki her route'ta açık:** her route şu sınıflardan birine **açıkça** girer:
  herkese açık okuma / oturum gerekli / sahibine özel / cron (CRON_SECRET) / webhook
  (imzalı) / dahili. Sınıfsız route yok.
- **G2 Service-role en az yetki:** service-role istemcisi yalnız sunucuda, yalnız
  RLS'in yetmediği işlerde (cron, sistem tabloları) ve tek paylaşılan modül üzerinden.
  Kullanıcı verisi kullanıcının oturumuyla + RLS ile okunur.
- **G3 RLS:** kullanıcı verisi taşıyan her tabloda RLS açık ve politikası test edilmiş
  (Supabase advisor + elle sorgu).
- **G4 Girdi ve çıktı:** M5 doğrulaması; LLM'e giden kullanıcı metni prompt
  enjeksiyonuna karşı sınırlandırılmış; hata mesajları iç ayrıntı sızdırmaz.
- **G5 Kötüye kullanım koruması:** maliyetli uçlar (AI, Yahoo fan-out, tarama) için
  örnekler arası paylaşılan rate limit + AI bütçe koruması.
- **G6 Sırlar:** sır koda/repoya/loga girmez; sorgu parametresinde sır yalnız belgeli
  zorunlulukta (TradingView) ve uzun/rastgele; `NEXT_PUBLIC_` önekiyle sır yok.
- **G7 Başlıklar:** CSP, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`,
  `Permissions-Policy`, HSTS.
- **G8 Bağımlılıklar:** üretimde kritik/yüksek açık yok (CI'da kontrol); geliştirme
  araçları `devDependencies`'te; framework destek hattı içinde.
- **G9 Dev/debug uçları** üretimde kapalı veya CRON_SECRET arkasında.
- **G10 Kimlik akışları:** open-redirect, oturum çerezi ayarları, OAuth callback
  doğrulaması.

**Güvenlik testi sınırı:** denetim kod okuma + yerel/preview ortamda doğrulama ile yapılır.
Canlı siteye saldırı benzeri test (yük, fuzz) yapılmaz.

## Ajanların canlı veritabanı erişimi

Kullanıcı izni yalnız **SELECT** (2026-12-13). `mcp__Supabase__execute_sql` ise her SQL'i
çalıştırabilir; "yalnız SELECT" bugün yalnız ajan talimatıyla korunuyor. Ajanlar güvenilmeyen
metin okur (topluluk gönderisi, haber, web), yani prompt enjeksiyonu canlıya yazmaya giden
gerçek bir yoldur. Bu yüzden canlı projeye bağlanmadan önce Supabase MCP **salt okunur
modda** (`read_only=true`, salt okunur Postgres rolüyle çalışır) ve yalnız BistAi projesine
kapsamlı bağlanır (özet M-5). Dosya tarafındaki "salt okur" kuralının `git status`
karşılaştırması da `.gitignore`'daki dosyalara (`.env.local`) ve repo dışına yazımı görmez.

## Dış tüketiciler (güvenlik değişikliğinde kırılmamalı)

| Tüketici | Uç | Yetki |
|---|---|---|
| Make.com (Telegram yama notu) | `/api/changelog/latest` (eski: `/api/signals/latest`) | `SOCIAL_API_KEY` (`x-api-key` / `?apiKey`) |
| TradingView alarmı | `/api/tradingview-alert` | `?key=` (TradingView header gönderemez — belgeli zorunluluk) |
| Vercel cron | `vercel.json`'daki `/api/cron/*` (+ `/api/dev/*`, elle) | `CRON_SECRET` — yalnız birebir `Authorization: Bearer <sır>`; tek kapı `lib/auth/guards.ts` `requireCron` (sır yoksa 503) |
| Stripe | `/api/stripe/webhook` | imza |

**Cron notu (G-1, D31):** `x-vercel-cron` başlığı **yetki değildir** — her istemci gönderebilir. Cron ve dev
uçlarında tek yetki `requireCron`'dur: her handler'ın ilk deyimi, `bistGuard`/bakım kontrolü/ilk `await`'ten
önce. Sır yoksa ya da baş/son boşluk içeriyorsa uç kapalıdır (503 + değer içermeyen log); ortam
(`NODE_ENV`) ayrımı yoktur, yerelde de `.env.local`'da `CRON_SECRET` gerekir. Bakımdaki `/api/firsatlar`'ın iç
ölçüm istisnası `isCronAuthorized`, iç çağrı başlığı `cronAuthHeader()`. `lib/__tests__/cron-guard.test.ts`
(yapısal) ve ilke testi (başlık tavanı 0) bunu korur.
