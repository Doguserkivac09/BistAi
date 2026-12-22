# Portföyüm sayfası hızı

> 2026-12-22 · Durum: ✅ TAMAMLANDI (2026-12-22; denetçiler 2 tur, iki müdür ONAY; oturumlu UI doğrulanamadı) · İsteyen: kullanıcı ("portföyüm sayfası yavaş kalıyor", "portföyüm sayfasıyla devam et")
> İlgili: `docs/specs/2026-12-22-sunucu-onbellegi.md` (Faz 4 deseni: `lib/sunucu-onbellek.ts`)

## Sorun (kod incelemesi, ölçüm değil)
Oturumlu sayfa; canlı ölçüm E2E kimlik bilgisi olmadığından yapılamadı. Kod yolundan:
1. **Şelale + N istek** — `components/new/PortfoyumScreen.tsx:86-101`: önce `/api/portfolyo`, yanıt gelince her sembol için ayrı `/api/ohlcv?days=30`. Açılış ≈ JS + (Auth `getUser` + DB) + en yavaş Yahoo çağrısı (timeout 8 sn).
2. ~~OHLCV paylaşımlı önbelleği yok~~ — yanlış: `lib/yahoo.ts:122-126` fetch `next:{revalidate:300}` ile zaten paylaşımlı Data Cache'te (yazılım müdürü). Asıl maliyet N ayrı istek + şelale.
3. **Render** — `HoldingCard` render içinde tanımlı (`PortfoyumScreen.tsx:327`), her `setSeries` (N kez) tüm kartları söküp takıyor; `setLoading(false)` fiyatlardan önce → değer kartı önce maliyeti gösterip sonra zıplıyor (İ3: yükleniyor değeri gerçek sayı gibi görünüyor).
4. **`?tab=` derin bağlantı** — ilk boyamada Özet bağlanıp istekleri boşuna başlatıyor.
5. (Kapsam dışı, envanter) okuma uçlarında `getUser()` → `getClaims()`; sekmeler arası tekrar istekler; `/api/smart-signal` 700 satır.

## Yapılacak (tek PR, rev.2)
- **A. Toplu kapanış ucu** `GET /api/ohlcv/toplu?semboller=A,B,…` (gün sabit 30; `range=1mo`): oturumsuz (herkese açık piyasa verisi). Zod; sunucu sembolleri büyük harf + tekrarsız + sıralı kanonik biçime getirir; 400 yalnız biçim hatası / boş liste / >25 sembol. **Evren dışı semboller 400 değil**, 200 yanıtta `evren_disi: string[]` (Yahoo'ya gidilmez); istemci bunları mevcut tekil `/api/ohlcv`'ye düşürür (bugünkü davranış korunur). Ayrı RL kovası `ohlcv-toplu:${ip}`, 20/dk, `hizSiniriYaniti`. Sunucuda Yahoo eşzamanlılığı 8'li havuz. Yanıt: `{ seriler: Record<sembol,{tarih,kapanis}[]>, sonTarih: Record<sembol,string>, alindi: ISO, alinamadi: string[], evren_disi: string[] }`. CDN başlığı: hepsi alınamadı → `ONBELLEK_YOK`; kısmi (alinamadi/evren_disi dolu) → `EKSIK_ONBELLEK` (60 sn, swr yok); tam → `ohlcvCacheHeader(null,false,now)`. Not: sembol listesi URL'de (CDN anahtarı/log) — herkese açık veri, kabul.
- **B.** Ek paylaşımlı önbellek YOK (Data Cache zaten var; gerekçe ölçümle gelirse ayrı iş, yerleşik `asOf`+`onbellekBayatMi` deseniyle ve route katmanında).
- **C. PortfoyumScreen**
  - İstemci sembolleri kanonik sıralı listeyi 25'lik parçalara böler, paralel ister (çoğu kullanıcıda 1 istek); tek `setSeries`.
  - `HoldingCard` modül düzeyine.
  - **Maliyetle doldurma yok (İ3):** toplam değer, K/Z, getiri, günlük değişim yalnız fiyatı alınan pozisyonlar üzerinden; eksik varsa "Toplam değer (8/9 pozisyon) · ASELS fiyatı alınamadı"; toplam maliyet ayrı etiketle tam gösterilebilir; hiç fiyat yoksa değer/K-Z "—" + "fiyatlar şu an alınamadı". Dağılım: eksik varsa maliyet bazlı ve "maliyet bazlı" yazılı, ya da eksik dışarıda ve belirtilmiş — karışık toplam yok.
  - **Fiyat yaşı (İ2):** değer kartında tek satır: seans içi "Yahoo · seans içi, gecikmeli · HH:MM itibarıyla", seans dışı "Yahoo · kapanış · 19 Ara Cum" (`lib/time-align.ts`); bir sembolün `sonTarih`'i son işlem gününden eskiyse kartında "bayat · son fiyat 17 Ara".
  - Günlük değişim "bugün" değil: seans içi "bugün, gecikmeli", dışı "son işlem günü (19 Ara)"; eksik varsa kapsam ("8/9 pozisyon").
  - Değer eğrisi **tarihe göre** hizalanır (sıra numarasına göre değil); eğri ve toplam aynı sembol kümesi; eğri altında "bugünkü pozisyonların son 30 gündeki seyri"; dosya yorumundaki "GERÇEK portföy değeri" düzeltilir.
  - Fiyatlar gelene kadar toplam K/Z, getiri, günlük değişim, "AI notu" ve değer bazlı dağılım hiçbir yüzeyde sayı göstermez (iskelet). Eksik fiyat varken "AI Portföy notu" gizlenir.
  - Değer kartında küçük not: "brüt; komisyon ve temettü hariç".
  - Sıralama `karPct` null iken kararlı (null'lar sonda).
- **D. PortfolyoHubScreen**: Takip listesi de toplu ucu kullanır (30 gün çekip son 20'yi alır); `page.tsx` `searchParams.tab`'ı `HUB_TABS` beyaz listesiyle doğrulayıp `initialTab` geçer, `:463-466` useEffect kalkar.

## Kabul (rev.2)
1. Özet açılışında istemci OHLCV isteği N → ⌈N/25⌉ (+ yalnız evren dışı semboller için tekil); test: 3 sembol → 1 istek, 30 sembol → 2 istek.
2. Toplu uç: 26 sembol → 400; evren dışı sembol → 200 ve `evren_disi`'da, Yahoo çağrılmaz; RL aşımı 429 + Retry-After; kısmi yanıt `EKSIK_ONBELLEK`.
3. Bir sembolün Yahoo hatası diğerlerini düşürmez; o sembol `alinamadi`; toplam değer maliyetle doldurulmaz, "n/N pozisyon" işaretlenir; hiç fiyat yoksa "—".
4. Fiyatlar gelene kadar toplam K/Z, getiri, günlük değişim, AI notu, değer dağılımı sayı göstermez.
5. `HoldingCard` render içinde tanımlı değil; eğri tarihe göre hizalı (eksik günlü sembol testi).
6. Fiyat yaşı satırı seans içi/dışı doğru; bayat sembol işaretli; günlük değişim etiketi "bugün" değil (seans dışı).
7. tsc, npm test, build yeşil; oturumlu UI **doğrulanamadı** (E2E yok).

## Uygulama notları (DÜZELT turu, 2026-12-22)
- `alindi` sunucu saatidir (yanıtın üretildiği an); Yahoo verisi Data Cache (`revalidate:300`) ve sunucu belleği nedeniyle bundan 5–10 dk daha eski olabilir. Fiyat yaşı satırındaki "gecikmeli" etiketi bunu kapsar.
- Kapanış, seans bitişinde değil oturma eşiğinde kesinleşir: `lib/cache-headers.ts` `KAPANIS_OTURMA_DK` (18:45) / `YARIM_GUN_KAPANIS_OTURMA_DK` (12:55). Arada satır "Yahoo · seans sonu, kapanış henüz kesinleşmedi · HH:MM itibarıyla".
- "AI Portföy notu" → "Portföy özeti" (kural tabanlı olgu metni, `portfoyOzetMetni`; AI etiketi ve yargı yok).

## Envanter (kapsam dışı)
`getUser`→`getClaims` (4 uç, ayrı güvenlik işi) · `/api/smart-signal` 700 satır filtresi · sekmeler arası tekrar istek · bedelsiz/bölünme sonrası K/Z (Yahoo düzeltilmiş kapanış vs düzeltilmemiş alış) · ~~"AI Portföy notu" aslında şablon (İ6 etiket)~~ (DÜZELT turunda yapıldı) · örnek başına bellek RL.
- `fmtTL`/`fmtPct` tekrarı (PortfoyKartlari, PortfolyoHubScreen ve diğer ekranlar) → ortak biçim modülü.
- TR saat yardımcıları (`trAn`/`trGun`/`trDakika`, `lib/portfoy-ozet.ts` ve `lib/cache-headers.ts`) → `lib/time-align.ts`.
- `PortfoyumScreen` içindeki gruplama (`groups`) → `lib/` saf fonksiyonu (`gruplariHesapla`) + test.
- `PortfolyoHubScreen` bölünmesi (sekme başına bileşen; dosya büyük).
- Export temizliği: yalnız test için dışa açılan yardımcılar (`SECTOR_COLORS`, `pnlColor`, `kapsamMetni` vb.) gözden geçirilecek.
- Bedelsiz/bölünme sonrası kayıtlı lot düzeltilmiyor → sahte K/Z; "kurumsal işlem sonrası lot uyarısı" ayrı iş (borsa müdürü).
- "AI ile analiz et" → `/sohbet`: sohbet talimatının İ1 (hüküm) denetimi ayrı kalem.
- `PortfolyoHubScreen` sinyal haritası (`sigMap`) ham sembolle aranıyor → kanonik anahtar.
- Oturumlu UI Vercel preview/canlıda gözle kontrol: değer kartı, eksik fiyat, bayat etiketi, hata + Tekrar dene.
- Ekleme/düzenleme sonrası kartlar kısa süre iskelete dönüyor (İ3 açısından doğru; istenirse eski fiyat "yenileniyor" etiketiyle tutulur) · toplu uçta kanonik olmayan sorgu → 308.

## Denetçiler
Mimari, güvenlik (yeni route), veri, dürüstlük, doğrulayıcı.
