# Hız sınırı IP kaynağı, kimliksiz fan-out uçlarında RL, açık yönlendirme (G5/G10)
> 2026-12-22 · Durum: TASLAK · İsteyen: güvenlik envanteri #5, #10 (open-redirect kısmı), [ÖNEMLİ] G5 listesi, [NOT] G10, route satırları 64/78/79/94/99/132/134
> Satır numaraları `origin/main` 3a37985'e göre.

## Amaç
Maliyetli dış çağrı (Yahoo, İş Yatırım, AlphaVantage) yapan kimliksiz uçlar, rastgele sembolle ve uydurulmuş IP başlığıyla sınırsız tetiklenebiliyor. IPv6 kullanıcıları tek bir kovayı paylaştığı için gerçek kullanıcılar da 429 alabiliyor. Giriş akışında `/\evil.com` dış siteye yönlendirmeye izin veriyor. Hedef: kullanıcı tarafı değişmesin, kötüye kullanım pahalı olsun, giriş akışı dışarı yönlendirmesin.

## Bugün nasıl çalışıyor
- `lib/rate-limit.ts:83-94` `getClientIP`: `cf-connecting-ip` → `x-real-ip` → `x-forwarded-for[0]`, yalnız IPv4 kabul ediyor, aksi halde `'127.0.0.1'`. Önde Cloudflare olmadığı için `cf-connecting-ip` istemcinin yazdığı değer. IPv6 hep `127.0.0.1` kovasına düşüyor. Depo bellek içi `Map` (`:11`), yani sayaçlar her sunucu örneğinde ayrı.
- RL kullanan 37 dosya var. Örnek desen: `app/api/bank-health/route.ts:31-33` (`getClientIP` → `checkRateLimit(\`${ip}:bank-health\`, 30, 60_000)` → 429). 429 yanıtlarında `Cache-Control`/`Retry-After` yok.
- G5 uçlarında RL yok: `mtf-analiz/route.ts:42` (yalnız trim/upper, 4 zaman dilimi × Yahoo, `:9` sınırsız `Map` önbellek → rastgele sembolle bellek şişer) · `portfolyo/sinyaller/route.ts:15-19` (20 sembol × Yahoo, biçim doğrulaması yok) · `fundamentals/route.ts:11-17` (AlphaVantage 25/gün, doğrulama yok, hata mesajı aynen dönüyor) · `fundamentals/[sembol]/route.ts:19` (yalnız `[^A-Z0-9]` siliniyor) · `earnings-quality/route.ts:29` (aynı temizlik; service-role ile `ai_cache` yazıyor) · `weekly-picks/route.ts:34` (bakım 503, ilk deyim) · `chart-image/[symbol]/route.tsx:14` (regex `^[\w^.\-=]{1,20}$`, `runtime='edge'`).
- Açık yönlendirme: `components/new/GirisScreen.tsx:43` ve `app/auth/callback/route.ts:19-22` yalnız `startsWith('/') && !startsWith('//')` kontrol ediyor.

## Kapsam / Kapsam dışı
**Kapsam**
1. `getClientIP` yeniden yazılır (saf, Edge uyumlu, `net` modülü kullanılmaz). Okuma sırası: `x-vercel-forwarded-for[0]` → `x-real-ip` → `x-forwarded-for[0]`. `cf-connecting-ip` hiç okunmaz. IPv4 olduğu gibi kullanılır. IPv6 genişletilir ve **/64 önekine** indirgenir (`2001:db8:1:2::/64`). `::ffff:a.b.c.d` IPv4 sayılır. Geçersiz ya da eksik değer `'bilinmeyen'` kovasına gider (yerel geliştirme).
2. `lib/rate-limit.ts` dosyasına `hizSiniriYaniti(rl)` eklenir: 429 + `Cache-Control: no-store` + `Retry-After: ceil(resetMs/1000)` + `{ error: 'Çok fazla istek.' }`. Web `Response` döner, Edge'de de çalışır. Yeni uçlar bunu kullanır. Eski 37 uç bu işte değişmez (Açık soru 3).
3. Ortak sembol doğrulayıcı `lib/sembol-evreni.ts`: `bistSembolu(x): string | null` (trim, büyük harf, `BIST_SYMBOLS` kümesinde mi). `lib/hisse-kapsam.ts:15`'teki küme buraya taşınır, böylece tek kaynak olur.
4. G5 uçları: önce RL, sonra doğrulama, sonra dış çağrı. Evren dışı sembol 400 alır ve dış çağrı yapılmaz.

| Uç | Bugünkü tüketici (grep) | Limit / dk / IP / örnek (Önerim) | Doğrulama |
|---|---|---|---|
| `mtf-analiz` | `HisseDetayScreen.tsx:287`, `MtfSinyalTablosu.tsx:17` | 30 | evren |
| `portfolyo/sinyaller` | `app/watchlist/page.tsx:495` | 10 | her sembol evren, evren dışı olan sessizce atlanır, en çok 20 |
| `fundamentals/[sembol]` | `HisseDetayScreen.tsx:307`, `TemelAnalizKarti.tsx:110`, `TakasKarti.tsx:59` (sayfa başına 3 çağrı) | 60 | evren |
| `fundamentals?symbol=` | **yok** (grep = 0) | 5 | evren; hata gövdesi genel metin olur (G4) |
| `earnings-quality` | `components/new/KarKalitesi.tsx:45` | 20 | evren (geçmezse `ai_cache` yazılmaz) |
| `weekly-picks` | `BugunScreen.tsx:244`, `AiPortfoyleriScreen.tsx:84`, `haftalik-secimler/page.tsx:163` | 20 | bakım kontrolü **ilk deyim kalır** (`ai-portfoy-gizleme.test.ts:194`), RL ondan sonra gelir |
| `chart-image/[symbol]` | **yok** (grep = 0) | 10 | evren (Edge: sayaç isolate başına, daha zayıf) |

5. Tüketici sağlamlığı (İ3): `app/watchlist/page.tsx:495` `r.ok` kontrol etmiyor. 429 gövdesi sinyal haritası diye okunup "sinyal yok" gibi gösteriliyor. `!r.ok` olunca harita güncellenmemeli. `KarKalitesi.tsx:45` de `!r.ok` → `{applicable:false, reason:'error'}` ("veri alınamadı").
6. Açık yönlendirme: `lib/auth/yonlendirme.ts` dosyasına saf `guvenliIcYol(raw, varsayilan)` eklenir. Kural: `\`, kontrol karakteri ya da `%5c`/`%2f%2f` içeren değer reddedilir; `new URL(raw, 'https://x.invalid').origin === 'https://x.invalid'` olmalı ve sonuç `/` ile başlamalı. İki çağrı noktası bunu kullanır.

**Kapsam dışı:** paylaşılan depo (Upstash/Redis) → limitler **örnek başına** kalır. Vercel'de eşzamanlı N örnek varsa gerçek tavan yaklaşık N × limit olur, Edge'de isolate başına. G5'in "örnekler arası paylaşılan" şartı bu işle **karşılanmaz**. Oturumlu uçlarda `user.id` anahtarı, `backtesting` sayfalaması, G7 başlıkları, AI bütçesi (#6) ve `weekly-picks`'i bakımdan çıkarma da kapsam dışıdır (#132 paylaşılan RL ön koşulu açık kalır).

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| Sembol evreni | `BIST_SYMBOLS` | Var | `types/index.ts:137`; **620** benzersiz kayıt (CLAUDE.md "619" diyor; sayım `node` ile yapıldı), endeks (`XU*`) yok |
| İstemci IP | Vercel `x-vercel-forwarded-for` / `x-forwarded-for` | Var (belge) | Vercel request-headers belgesi: XFF'yi kenar sunucusu yeniden yazar, dış değeri iletmez. `x-real-ip` için belgede açık ifade bulunamadı, kabul ölçütü 8 ile preview'da doğrulanır |
| RL deposu | `lib/rate-limit.ts` `store` | Var | `:11` bellek içi |

## İlke riskleri
- İ3: 429'un "veri yok / sinyal yok" diye görünmesi → kapsam 5.
- Evren dışı yeni halka arz: `hisse-kapsam.ts:5-8`'e göre listede olmayan ama verisi gelen sembol normal ekranı görüyor. Bu işten sonra o sembolde MTF / temel / kâr kalitesi panelleri 400 alıp boş kalır → Açık soru 1.
- AL/SAT/skor/getiri hükmü yok, İ1/İ4/İ9 dokunulmuyor.

## Güvenlik yüzeyi
Yedi uç da **HA (herkese açık okuma) + RL** olarak kalır, sınıf değişmez. Callback HA olarak kalır (G10 sertleşir). Dış tüketiciler: Make.com (`signals/latest`, `changelog/latest`), TradingView (`tradingview-alert`) ve cron'lar bu yedi uca istek atmıyor. Bu uçlar `checkRateLimit` de kullanmıyor (grep = 0), yani `getClientIP` değişikliği onları kırmaz. `getClientIP` değişikliği RL kullanan 37 ucun kova anahtarını değiştirir; dağıtım anında sayaçlar sıfırlanır.

## Kabul ölçütleri (önce kırmızı testler)
1. `rate-limit.test.ts`: `cf-connecting-ip: 1.1.1.1` + `x-vercel-forwarded-for: 2.2.2.2` → `2.2.2.2`. Yalnız `cf-connecting-ip` → `'bilinmeyen'`.
2. `2001:db8:1:2:aaaa::1` ile `2001:db8:1:2:bbbb::9` aynı kovaya düşer, `2001:db8:1:3::1` ayrı kovaya. `::ffff:9.9.9.9` → `9.9.9.9`. `x-forwarded-for: 3.3.3.3, 4.4.4.4` → `3.3.3.3`.
3. Var olan `sayfa-hizi.test.ts:224` ve `sunucu-onbellek.test.ts:380` (`x-real-ip` ile kova ayırıyor) değiştirilmeden yeşil kalır.
4. Her G5 ucu: global `fetch` stub'lanır. `symbol=AAPL` / `ZZZZZ` → 400 ve `fetch` hiç çağrılmaz. Limit + 1'inci istekte 429, `Cache-Control: no-store` ve `Retry-After` var. `portfolyo/sinyaller?semboller=THYAO,AAPL` → yalnız THYAO için dış çağrı yapılır.
5. Kaynak taraması testi: 7 uç dosyasında `checkRateLimit` var. `weekly-picks`'te ilk deyim hâlâ bakım kontrolü.
6. `guvenli-yonlendirme.test.ts`: `/\evil.com`, `//evil.com`, `/%5cevil.com`, `https://evil.com`, `\t//evil.com`, `javascript:x` → varsayılan. `/hisse/THYAO?sekme=temel` → olduğu gibi. Kaynak taraması: `GirisScreen.tsx` ve `auth/callback/route.ts` içinde `startsWith('//')` kalmaz.
7. `npx tsc --noEmit`, `npm test`, `npm run build` yeşil. Hisse detayda (THYAO) MTF, temel ve kâr kalitesi panelleri dolu (preview'da; E2E bilgisi yoksa "doğrulanamadı").
8. Preview'da `curl -H 'x-forwarded-for: 6.6.6.6' -H 'x-vercel-forwarded-for: 6.6.6.6'` ile 11 istek `chart-image`'a atılır, ardından başlıksız istek **429 almaz** (uydurma başlık kovayı belirlemiyor). Canlıya yük testi yapılmaz (GUVENLIK sınırı).

## Etkilenen dosyalar
`lib/rate-limit.ts`, `lib/sembol-evreni.ts` (yeni), `lib/hisse-kapsam.ts`, `lib/auth/yonlendirme.ts`, 7 route dosyası, `components/new/GirisScreen.tsx`, `app/auth/callback/route.ts`, `app/watchlist/page.tsx`, `components/new/KarKalitesi.tsx`, `lib/__tests__/{rate-limit,g5-hiz-siniri,guvenli-yonlendirme}.test.ts` (yeni), `docs/denetim/2026-12-guvenlik-envanteri.md`.
Envanter kapanışı: #5 🔵 KISMİ (IP kaynağı + IPv6 ✅; paylaşılan depo ve `user.id` açık) · #10 🔵 KISMİ (open-redirect ✅, başlıklar açık) · [NOT] G10 ✅ · [ÖNEMLİ] G5 listesi 🔵 KISMİ (7 uç bellek içi RL; `backtesting` ve paylaşılan depo açık) · route satırları 64/78/79/94/99/132/134 "mevcut kontrol" sütunu güncellenir.

## Açık sorular (kullanıcı)
1. Evren listesinde olmayan yeni halka arzlarda MTF / temel / kâr kalitesi panelleri boş kalsın mı? Önerim: evet. Liste güncellemesi ayrı bir iş; liste dışı sembolde rastgele Yahoo çağrısı açığı kapanır.
2. Tüketicisi olmayan `GET /api/fundamentals?symbol=` (AlphaVantage) ve `chart-image/[symbol]` silinsin mi? Önerim: sil; bu spec'teki RL ancak silinmezlerse uygulansın. Dış bir tüketici (ör. Telegram/Make.com görseli) biliniyorsa söyleyin.
3. 429 yanıtında `no-store` ve `Retry-After` eski 37 uca da yayılsın mı? Önerim: ayrı küçük iş.
