# BistAi Mimari İlkeleri

> Denetleyen ajan: `bistai-mimari-denetcisi` → rapor `bistai-yazilim-muduru`'ne.
> Bulgu kodu: `M<n>`. Aşağıdaki durum ölçümleri 2026-12-13 kaba ölçümüdür; kesin hâli
> `docs/denetim/2026-12-mimari-envanteri.md`'de.

## Mevcut durum ve ilkeler

Keşif sırasında görülen durum (2026-12-13, kaba ölçüm): 133 API route, `lib/` 137 dosya /
~31,7 bin satır; 2.000 satıra yaklaşan dosyalar (`lib/signals.ts` 2.095,
`HisseDetailClient.tsx` 1.781, `SektorlerClient.tsx` 1.661); Supabase admin istemcisi
69 dosyada ayrı ayrı kopyalanmış (`function createAdmin`); ~102 dosya service-role
anahtarını doğrudan okuyor; eski ve yeni tasarım iki kabuk olarak yan yana; in-memory
rate limiter (serverless'ta örnekler arası paylaşılmaz). Bunlar envanterde **ölçülerek**
doğrulanır; aşağıdaki ilkeler denetçinin ölçütleridir:

- **M1 Tek kaynak:** Aynı iş tek yerde yapılır (Supabase istemcileri, auth/cron kontrolü,
  OHLCV erişimi, market filtresi, sinyal ufukları). Kopya → paylaşılan modül.
- **M2 Katmanlar:** route = girdi doğrulama + yetki + servis çağrısı; iş mantığı `lib/`
  içinde saf fonksiyon; veri erişimi ayrı. UI bileşeni veri hesaplamaz, sunar.
- **M3 Dosya boyutu:** yeni dosya ~400 satırı geçmez; 800+ satırlık mevcut dosyalar
  envantere "bölünmeli" olarak girer (dokunulduğunda bölünür, kendiliğinden değil).
- **M4 Sessiz hata yok:** boş `catch {}` yok; veri kaynağı hatası tipli sonuç olarak
  yukarı taşınır ve İ3 gereği kullanıcıya "veri yok" olarak görünür.
- **M5 Doğrulanmış girdi:** her route dış girdisini şemayla doğrular (sembol, market,
  tarih, sayısal aralık).
- **M6 Ortam değişkenleri tek noktada** doğrulanır (`lib/env.ts`); eksik kritik anahtar
  sessizce `undefined` ile devam etmez.
- **M7 Ölü kod ve eski kabuk:** kullanılmayan route/bileşen envantere girer; eski
  tasarım ekranları yeni kabuğa geçince eski kabuk kaldırılır.
- **M8 Test:** saf hesap fonksiyonlarının birim testi olmadan yeni skor/sinyal mantığı
  girmez.

## Yerleşik desenler (yeni kod bunları izler)

- **Yeni tasarım ekranı:** `components/new/<Ekran>Screen.tsx` (`'use client'`, tasarım
  token'ları, mevcut API'leri tüketir) → `app/(uygulama)/<route>/page.tsx` = yalnız metadata + `<Ekran/>`
  (kabuk `app/(uygulama)/layout.tsx`'te BİR KEZ sarılır, sayfa `<AppShell>` sarmaz; grup adı URL'ye
  girmez; yükleme/hata/belirme grup düzeyinde: `loading.tsx`, `error.tsx`, `template.tsx`)
  → `lib/new-design-routes.ts` (`NEW_DESIGN_ROUTES` / `NEW_DESIGN_EXACT` / `NEW_DESIGN_CHILD_ONLY`;
  grup ↔ liste eşleşmesi `lib/__tests__/uygulama-grubu.test.ts`'te) · `router.push` ile gezinen yer
  önce `useSayfaGecisi().gecisBaslat()` çağırır (geçiş çizgisi; bağlantı tıklamaları kendiliğinden yakalanır)
  → auth gerekiyorsa `middleware.ts` matcher + koruma listesi. Tasarım kaynağı `design_handoff_*/README.md`
  (`*.dc.html` yalnız görsel referans, port edilmez).
- **Tema:** renkler token sınıflarıyla (`ink`, `onink`, `page`, `panel`, `fill`, `hairline`, `t2-t4`,
  `up`, `down`, `ai`…; açık/koyu CSS değişkeni `app/globals.css`). Kalıcı koyu kart → `bg-surface-dark`.
  Sayılar `font-mono`.
- **Ağır hesap → cron precompute → `ai_cache` tek satır** (migration gerektirmez); route istek anında
  dış kaynağa fan-out yapmaz. Uzun cron'lar `?part=1|2` ile bölünür, `maxDuration` açık yazılır.
- **Market filtresi:** BIST sorgularında `market.eq.BIST,market.is.null` (US sızıntısı dersi, `docs/DERSLER.md`). ABD kodu 2026-12'de silindi, DB'deki eski ABD satırları duruyor; filtre kalır.
- **Sinyal ufukları tek kaynak:** `lib/signal-horizons.ts`.
- **Bakım/önizleme bayrakları tek anahtar:** `lib/maintenance.ts`, `lib/tier-guard.ts` (`PREMIUM_PREVIEW`).
