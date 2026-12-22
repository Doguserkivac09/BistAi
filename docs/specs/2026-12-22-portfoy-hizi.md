# Portföyüm sayfası hızı

> 2026-12-22 · Durum: TASLAK · İsteyen: kullanıcı ("portföyüm sayfası yavaş kalıyor", "portföyüm sayfasıyla devam et")
> İlgili: `docs/specs/2026-12-22-sunucu-onbellegi.md` (Faz 4 deseni: `lib/sunucu-onbellek.ts`)

## Sorun (kod incelemesi, ölçüm değil)
Oturumlu sayfa; canlı ölçüm E2E kimlik bilgisi olmadığından yapılamadı. Kod yolundan:
1. **Şelale + N istek** — `components/new/PortfoyumScreen.tsx:86-101`: önce `/api/portfolyo`, yanıt gelince her sembol için ayrı `/api/ohlcv?days=30`. Açılış ≈ JS + (Auth `getUser` + DB) + en yavaş Yahoo çağrısı (timeout 8 sn).
2. **OHLCV paylaşımlı önbelleği yok** — `lib/yahoo.ts:10-45` yalnız örnek başına bellek; soğuk örnekte her sembol Yahoo'ya gider.
3. **Render** — `HoldingCard` render içinde tanımlı (`PortfoyumScreen.tsx:327`), her `setSeries` (N kez) tüm kartları söküp takıyor; `setLoading(false)` fiyatlardan önce → değer kartı önce maliyeti gösterip sonra zıplıyor (İ3: yükleniyor değeri gerçek sayı gibi görünüyor).
4. **`?tab=` derin bağlantı** — ilk boyamada Özet bağlanıp istekleri boşuna başlatıyor.
5. (Kapsam dışı, envanter) okuma uçlarında `getUser()` → `getClaims()`; sekmeler arası tekrar istekler; `/api/smart-signal` 700 satır.

## Yapılacak (tek PR)
- **A. Toplu kapanış ucu** `GET /api/ohlcv/toplu?semboller=A,B,…&days=30`: oturum gerektirmez (herkese açık piyasa verisi, mevcut `/api/ohlcv` ile aynı sınıf); Zod; en çok 25 sembol; BIST evren kontrolü (`lib/sembol-evreni.ts`); hız sınırı (`hizSiniriYaniti`); `ohlcvCacheHeader`. Yanıt `{ seriler: Record<sembol, {tarih,kapanis}[]>, alinamadi: string[] }` — alınamayan sembol boş seri değil `alinamadi` (İ3).
- **B. Paylaşımlı önbellek** sembol+aralık başına `paylasimliOnbellek` (Faz 4 deseni; boş sonuç yazılmaz). Hem tekil `/api/ohlcv` hem toplu uç aynı yardımcıyı kullanır (M1).
- **C. PortfoyumScreen**: pozisyonlar gelince **tek** toplu istek, tek `setSeries`; `HoldingCard` modül düzeyine; fiyat gelene kadar değer/K-Z kartlarında iskelet ("fiyatlar yükleniyor"), sembol `alinamadi` ise o kartta "fiyat şu an alınamadı" (maliyet fiyat gibi gösterilmez).
- **D. PortfolyoHubScreen** Takip listesi de toplu ucu kullanır (15 sembol); `?tab=` sunucuda `searchParams` ile okunup başlangıç sekmesi olarak verilir.

## Kabul
1. Özet açılışında istemci `/api/ohlcv` isteği sayısı N → 1 (render testi / fetch sayacı).
2. Toplu uç: 26 sembol → 400; evren dışı sembol → 400 `evren_disi` (G5 ile tutarlı); RL aşımı 429 + Retry-After.
3. Bir sembolün Yahoo hatası diğerlerini düşürmez; o sembol `alinamadi`'da; ekranda "alınamadı", 0 ya da maliyet değil.
4. Fiyat yüklenirken değer kartı maliyet sayısı göstermez.
5. `HoldingCard` render içinde tanımlı değil.
6. tsc, npm test, build yeşil; oturumlu UI **doğrulanamadı** (E2E yok) — canlıda kullanıcı gözü.

## Denetçiler
Mimari, güvenlik (yeni route), veri (önbellek/bayatlık), dürüstlük (yeni metinler), doğrulayıcı.
