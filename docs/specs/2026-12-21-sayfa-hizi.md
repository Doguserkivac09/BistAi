# Sayfa hızı — Faz 3 (önbellek + istek çığı)

Tarih: 2026-12-21 · Durum: rev.2 (müdür DÜZELT'leri işlendi; kullanıcı yönü onayladı: "evet önerine göre devam et") · Kullanıcı isteği: "sektörler sayfası vs 5 saniyede açılıyor … hızlandırmak için yol bul"
(önceki: `2026-12-20-sayfa-gecisi.md`; sin1 denemesi geri alındı, iad1'de kalındı)

## Bulgular (kodla doğrulanmış)

1. **`/api/ohlcv` hiç önbelleklenmiyor.** Yanıtta `Cache-Control` yok, Vercel CDN her isteği fonksiyona
   gönderiyor. `lib/yahoo.ts`'in 5 dk bellek önbelleği fonksiyon örneği başına; paralel isteklerde
   her yeni örnek soğuk. Bu uç 12 ekranda kullanılıyor (Bugün, Portföy, Hisse Detay, Grafik, Fırsatlar, Sektör detay…).
2. **Sektörler sayfası açılışta 61 ayrı `/api/ohlcv` isteği** atıyor (14 sektör × temsilci hisseler). Tarayıcı →
   61 fonksiyon çağrısı → 61 Yahoo isteği. Kullanıcının 5 sn'si büyük ölçüde budur. Gelen mumların
   yalnız 4 sayısı kullanılıyor (5/20/60 günlük getiri + son fiyat); `candlesBySymbol` durumu yazılıyor ama hiç okunmuyor.
3. `/api/macro` (`s-maxage=60, swr=120`) ve `/api/fonlar` (`s-maxage=1800`, swr yok) önbellekli ama süre bitince
   ilk gelen kullanıcı soğuk hesabı bekliyor (adil ölçüm: macro ~2,6 sn, fonlar ~2,3 sn; fonlar satırı 1,2 MB).

## Yapılacaklar (rev.2 — iki müdürün DÜZELT'i işlendi)

- **A. `/api/ohlcv` önbelleği, seansa duyarlı:** saf yardımcı `ohlcvCacheHeader(tf, bos, simdi)`
  (`lib/cache-headers.ts`). BIST seansı açık veya seans öncesiyken (`getBISTMarketStatus` → `open`/`pre_market`)
  ya da gün içi `tf` (15m/30m/1h) istendiğinde `public, s-maxage=60, stale-while-revalidate=300`;
  seans sonrası/hafta sonu/tatil günlük veri `public, s-maxage=300, stale-while-revalidate=3600`.
  Boş yanıt, hata yolu (`catch` → `{candles:[]}`) ve 429 `no-store`. `days` sayı değilse 90 (NaN anahtarı yok).
- **B. Yeni uç YOK — `/api/sectors` yanıtı genişler:** `handleAllSectors` zaten aynı 61 temsilci hisseyi
  `fetchOHLCV(s,120)` ile çekiyor. Yanıta `asOf` (yanıtın üretildiği an, ISO), `semboller`
  (`{[sembol]: {change5d, change20d, change60d, lastPrice, sonMum}}`) ve `eksik: string[]` eklenir.
  Son mumundan sonra 2'den fazla BIST işlem günü geçmiş sembol `eksik`e düşer (işlem durması / veri gecikmesi; hafta sonu ve bayram sayılmaz).
  `getPeriodReturn`/`getLastPrice` istemciden `lib/sector-returns.ts`'e taşınır (tek kaynak), `fetchSectorData`
  eşzamanlılık sınırı 8 ile çalışır. Başlık: `eksik` boşsa A'daki seans kuralıyla aynı; `eksik` doluysa
  `public, s-maxage=60` (swr yok); hiç veri yoksa `no-store`. Sayfa 61+1 istek yerine yalnız `/api/sectors` çağırır;
  "son güncelleme" `asOf`'tan gelir (tarayıcı saati değil); ölü `candlesBySymbol` kalkar; "N/M yüklenemedi"
  uyarısı `eksik`ten aynen çıkar. Mevcut `macroAlignment`/`compositeScore` alanları değişmez.
- **C. swr:** `/api/macro` güncel yanıt `s-maxage=60, stale-while-revalidate=600` (kısmi/yedek değerli makro
  yanıtı da en çok ~11 dk kalabilir; yanıttaki `fetchedAt` zaten gösteriliyor — kabul). `/api/fonlar` başarılı
  yanıt `s-maxage=1800, stale-while-revalidate=86400` (veri günde 1 cron; `scannedAt` gösteriliyor),
  `available:false` 300 sn kalır.
- **D. Ölçüm:** `scripts/hiz-olcum.sh` değişmez (`/api/sectors` zaten ölçülüyor).

Denetim sonrası eklenenler (rev.3): `next.config.mjs` ohlcv/macro/sectors genel başlıkları kaldırıldı (tek kaynak
`lib/cache-headers.ts`), 400/404/429/500 yanıtları `no-store`; kısa önbellek 18:45'e kadar; özet çubuğu verisi olmayan
sektörü "yatay" saymaz, hiç veri yoksa gösterilmez (`sektorYonDagilimi`).

Envantere (bu işte yapılmadı, önceden var): `/api/sectors` ve `/api/macro` 500'de `err.message` dışarı veriyor ·
`/api/macro?history` `days=abc` → 500 · `/api/sectors?id=` boş veride de 300 sn önbellek · bilinmeyen `id` tümüne düşüyor ·
`sector-engine.calculatePerformance` hacimsiz mumları elemiyor (iki farklı 20g getiri) ve bayat sembolleri skora katıyor ·
`KarsilastirClient.tsx:70` `tradingDays` kopyası · `fetchSectorData` rejected'ları loglamıyor · `avgByPeriod` bileşende ·
SektorlerClient 1600+ satır · uyarı metni bayat ile gelmeyeni ayırmıyor ("çekilemedi") · "Veri X önce" gecikmeyi söylemiyor;
Portföy/Bugün/Hisse Detay fiyatlarının yanında zaman/gecikme etiketi yok · `countTradingDaysBetween` yerel saat dilimine bağlı ·
veri gelmezse sektör kartları "Yükleniyor"da kalıyor.

## Dürüstlük / veri notları

- Bayatlık üst sınırı (CDN katmanı): seans içinde ve kapanış oturana kadar (18:45 TR) ~6 dk (60+300 sn), sonrasında ~1 saat.
  Altta `lib/yahoo.ts` 5 dk bellek önbelleği ve Yahoo'nun ~15 dk gecikmesi var; toplamda seans içi en kötü ~11 dk + kaynak gecikmesi.
  `asOf` yanıtın üretildiği an, fiyatın zamanı değil. Yahoo verisi zaten gecikmeli;
  Sektörler sayfası "son güncelleme" zamanını yanıttaki `asOf`'tan gösterir (tarayıcı saati değil), böylece
  bayat veri taze gibi sunulmaz.
- Metin değişmiyor (uyarı metni aynı). Yeni hüküm/etiket yok.
- Kapsam dışı: fon yanıtını küçültmek (ekran değişikliği gerektirir), diğer ekranların fan-out'u (A'dan dolaylı fayda alır).

## Doğrulama

Birim testler (Cache-Control başlıkları, boş yanıt no-store, toplu uç biçimi ve eksik listesi, ortak getiri
fonksiyonu) önce kırmızı; tsc, npm test, build; yerel tarayıcıda /sektorler tek `/api/sectors/performans` isteği
(veri ağı erişilemezse "doğrulanamadı"); canlıda `hiz-olcum` iş akışı.
