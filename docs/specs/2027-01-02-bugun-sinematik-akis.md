# Bugün (masaüstü) — Sinematik giriş + Zaman çizelgesi
> 2027-01-02 · Durum: TASLAK · İsteyen: kullanıcı ("Tamam buna göre kodla", 2027-01-02; 3. seçenek "Sinematik + Akış" v2)
> Onaylanan görsel (örnek veriyle): `/tmp/claude-0/s/022175703360/scratchpad/giris-ornek/8-sinematik-akis-v2.html` ve aynı klasördeki `8-v2-*.png` (geçici klasör; kalıcı kopya için `docs/tasarim/2027-01-bugun-sinematik/` önerilir) — yalnız görsel referans, port edilmez (MIMARI "Yeni tasarım ekranı").
> Bu spec, `claude/genis-duzen` dalındaki push edilmemiş "geniş ızgara" denemesinin (4 commit, `lib/__tests__/bugun-genis-duzen.test.ts`) **yerine geçer**; o commit'ler yeni dala taşınmaz, dal kapatılır.

## Amaç
Masaüstünde (≥ 1024 px) Bugün'ü dar tek sütundan (`max-w-[760px]`) tam genişlik, iki katmanlı bir ekrana çevirmek:
1) tam yükseklik kahraman (piyasa nabzı: BIST 100 büyük rakamı + tazelik + günün özeti), 2) kaydırınca tam genişlik
BIST 100 zaman çizelgesi (1G · 1H · 1A · 6A · 1Y; her aralıkta "son veri" noktası belirgin, zaman damgalı resmi yayın
işaretleri), 3) dört sütunlu alt şerit (Radarım · Gözlemler · Sektörler · Bilançolar), 4) sağ altta AI Asistan baloncuğu.
Kimin için: masaüstünde günü tek bakışta görmek isteyen yatırımcı. Ekran gözlem akışıdır, hüküm vermez (İ1, İ7).

## Bugün nasıl çalışıyor (origin/main e9c389c)
- `components/new/BugunScreen.tsx:100-143` tek `useEffect` ile `/api/bugun`, `/api/haber`, `/api/ohlcv?symbol=XU100|XU030|USDTRY=X&days=365`, kişisel uçları **bir kez** çeker; `:101-102` saat her 60 sn ilerler ama veri yeniden çekilmez. `:190` içerik `max-w-[760px]`, tek sütun (mobil ve masaüstü aynı).
- `app/api/bugun/route.ts:58-66` `scan_cache` (BIST) + THYAO `candles_json` + `fetchCommodityQuote('XU100.IS')` + bilanço `ai_cache`; `:90` `veriGunuBul` (verinin günü), `:95-107` kural tabanlı özet cümleleri (`lib/ozet-cumlesi/bugun.ts:67-121`, LLM yok). `breadth` hesaplanıyor (`lib/bugun-ozet.ts:196-201`) ama yanıta **girmiyor**.
- Piyasa hub'ında BIST 100 aralıklı grafik zaten var: `components/new/piyasa/BistEndeksi.tsx:32` (`tf=15m`), saf yardımcılar `lib/piyasa/endeks.ts` (`ENDEKS_ARALIKLARI` 1G/1H/1A/3A/1Y `:20`, `gunlukDilim :101`, `gunIciDilim :118`, `endeksOzeti :61` — D8 gereği değer/tarih son mumdan).
- Resmi kurum yayınları `dunya_haberleri`'nde; olay türü ve kademe sırası saf modüllerde (`lib/dunya-gundemi/olay-turu.ts`, `gundem-listeleri.ts:41-49`).
- AI sohbet `POST /api/chat` (`app/api/chat/route.ts`: auth zorunlu `:95-100`, misafir kapalı, IP 20/dk `:29`, günlük kota `lib/sohbet/girdi.ts:18` free 7/pro 20/premium 50, AI bütçesi); istemci `components/new/AiAsistanScreen.tsx:58`.

## Kapsam / Kapsam dışı
**Kapsam:** yalnız `/bugun` ekran içeriği, ≥ 1024 px (`lg`). Faz A/B/C aşağıda. Günün Özeti tarih hatasının düzeltmesi (Faz A0).
**Kapsam dışı:**
- **Mobil/tablet (< 1024 px): mevcut K2 Bugün olduğu gibi kalır.** Gerekçe: (a) 390 px'te dev rakam + etiketli grafik sığmaz, işaret etiketleri çakışır; (b) mobil düzen K3 Faz A'da onaylandı (`docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md`); (c) 390 px K1_GORSEL referansları değişmeden kalır → regresyon bekçisi olur. Önerim: mobil kahraman uyarlaması ayrı, küçük bir sonraki iş.
- Kabuk (AppShell/kenar çubuğu): değişmez. Görseldeki üst yatay menü kabuk değişikliğidir, bu işte yok; içerik kenar çubuğunun sağında tam genişlik.
- Görseldeki **Gram altın** kutusu (kaynak YOK), **ORTALAMA / OYNAKLIK / DİP** gözlem türleri (kodda YOK; yalnız Hacim, Zirve, Sert hareket, Düşüş var — `lib/bugun-ozet.ts:114-140`), Türkçe haber başlıkları ve "Merkez Bankası faiz kararı" (TCMB kaynağı YOK, `gundem-listeleri.ts:42`). Yeni gözlem türü = sinyal mantığı → ayrı spec.
- Portföy kartı ve "Piyasada bugün" (hacmi artanlar, en çok işlem görenler, gündem RSS) masaüstü tasarımda yok → Açık soru 2.

## Veri kaynakları
| Alan | Kaynak (route/fonksiyon/tablo) | Var mı? | Kanıt |
|---|---|---|---|
| BIST 100 büyük rakam, günlük değişim, puan farkı | `/api/ohlcv?symbol=XU100&days=365` → `endeksOzeti` (son mum) | Var | `lib/piyasa/endeks.ts:61`; `BugunScreen.tsx:71` (aynı CDN anahtarı) |
| Gün içi aralık (düşük–yüksek) | aynı seri, son günlük mumun `high/low` | Var | `lib/yahoo.ts` `fetchOHLCV` mum alanları (open/high/low/close/volume) |
| 1G gün içi seri | `/api/ohlcv?symbol=XU100&tf=15m` (Yahoo `range=5d&interval=15m`) → `gunIciDilim` | Var | `app/api/ohlcv/route.ts:52-65`; `lib/yahoo.ts:79-80`; `BistEndeksi.tsx:32` |
| 1H / 1A / 6A / 1Y | XU100 `days=365` günlük kapanış (tek istek, yeniden kullanılır); 6A = son 182 takvim günü | Var (6A yeni dilim) | `gunlukDilim` `lib/piyasa/endeks.ts:101` (TAKVIM_GUNU 7/30/91/365; 6A için 182 eklenir, Piyasa'nın 3A'sı değişmez) |
| Gecikme | Yahoo BIST ~15 dk; kapanış 18:45'e kadar "kesinleşmedi" | Kodda varsayım | `lib/cache-headers.ts:27-31`; canlı `exchangeDataDelayedBy` **doğrulanamadı** (Yahoo bu ortamdan erişilemedi, proxy 403) |
| Önbellek | `/api/ohlcv`: seans içi/15m `s-maxage=60,swr=300`, kapalı `300/3600`; boş yanıt `no-store` | Var | `lib/cache-headers.ts:11-12,50-53,75-78` |
| BIST 30, USD/TRY | `/api/ohlcv?symbol=XU030|USDTRY=X&days=365` | Var | `BugunScreen.tsx:72-73`, `lib/bugun/endeks-kutulari.ts` |
| Artıda / ekside hisse | `buildOzet().breadth` (up/down/flat/total) | Hesap var, yanıtta YOK → `/api/bugun` yanıtına eklenir | `lib/bugun-ozet.ts:196-201`, `route.ts:109-124` |
| Gram altın | — | **YOK** | kodda kaynak yok (`git grep gram altın` yalnız VİOP sözleşme notu) → kapsam dışı |
| Günün Özeti | `/api/bugun` `summaryParts` (kural tabanlı) | Var | `lib/ozet-cumlesi/bugun.ts:67` |
| Seans durumu, veri günü | `borsaDurumu`, `veriGunu`, `taramaNotu`, `endeksTazeligi` | Var | `lib/bugun-ozet.ts:278`; `lib/bugun/gorunum.ts:67`; `lib/piyasa/endeks.ts:171` |
| Haber işaretleri (zaman, başlık, link, kaynak) | `dunya_haberleri` (`kaynak_turu='resmi'`): `haber_zamani`, `baslik_gosterilir`, `url`, `yayinci_kimligi` | Var (yalnız Fed, ECB, AB Komisyonu, EIA; İngilizce) | `supabase/migrations/20261220_dunya_gundemi.sql`; `lib/dunya-gundemi/resmi-akislar.ts:24-29`; anon sütun listesi `lib/dunya-gundemi/okuma.ts:14` |
| İşaret kategorisi | olay türü (karar/tutanak/konuşma/veri/denetim/diğer) + kademe 1–7 — okuma anında başlıktan türetilir | Var | `olay-turu.ts:13-54`; `gundem-listeleri.ts:41-49` |
| "Önem" skoru | — | **YOK — uydurulmaz** | Kademe yalnız yayın TÜRÜ sırasıdır ("piyasa etkisinin büyüklüğü ölçülmedi", `gundem-listeleri.ts:5-6`) |
| Haber geçmişi derinliği | resmi 365 gün saklanır; toplama 2026-12-21'de başladı | Var (kısa) | `lib/dunya-gundemi/saklama.ts:8-9`; CLAUDE.md "Dünya Gündemi Faz 1a (2026-12-21)" → 6A/1Y penceresinin başı **boş** |
| Haber tazeliği | `dunya-gundemi?part=topla` günde 1 kez 03:00 UTC (06:00 TSİ) | Var | `vercel.json:216-217` → gün içi yayın en erken ertesi sabah görünür |
| TR ekonomi RSS (NTV, Sabah, Hürriyet, Habertürk, Haber7) | `/api/haber` canlı RSS, **saklanmaz**, yalnız son öğeler | Var (yalnız anlık) | `app/api/haber/route.ts` (kaynak listesi `:101-105`, `revalidate 900`) → geçmiş aralıklar için kullanılamaz |
| Radarım | `/api/watchlist` + `/api/ohlcv/toplu` → `takipSatirlari` (son 20 kapanış çizgisi) | Var | `lib/bugun/gorunum.ts:182-201` (`TAKIP_SPARK_GUN=20`); `BugunScreen.tsx:133-140` (bugün ilk 3, tasarım 5 → `slice(0,5)`) |
| Gözlemler | `/api/bugun` `highlights` (4 tür) | Var | `lib/bugun-ozet.ts:109-158` |
| Sektörler | `/api/bugun` `sectors` (likit üyelerin medyanı, üst 3 + alt 3) | Var | `lib/bugun-ozet.ts:175-194` |
| Bilançolar | `/api/bugun` `earnings` (Yahoo calendarEvents, **"Tahmini tarih"**) | Var | `lib/bugun-ozet.ts:231-263` |
| AI sohbet | `POST /api/chat` (SSE), bağlam: makro + portföy | Var | `app/api/chat/route.ts`; `lib/sohbet/baglam-veri.ts` — tarama/gözlem/endeks bağlamı **YOK** |

**Canlı Supabase SELECT: bu alt ajanda Supabase aracı ve kimlik bilgisi yok → yapılamadı.** Aşağıdaki sorgular koordinatörün/veri denetçisinin çalıştırması için (yalnız SELECT):
```sql
-- S1 THYAO temsilci satırı: son mum günü, hacmi, tarama anı; çift satır (market NULL) var mı?
select sembol, market, scanned_at, candles_json->-1->>'date' son_mum, candles_json->-1->>'volume' hacim
from scan_cache where sembol = 'THYAO';
-- S2 Evrende son mum günlerinin dağılımı (tek sembol mü bayat, herkes mi?)
select candles_json->-1->>'date' son_mum, count(*), min(scanned_at), max(scanned_at)
from scan_cache where market = 'BIST' or market is null group by 1 order by 2 desc limit 10;
-- S3 Resmi yayın derinliği ve seans içi oranı
select yayinci_kimligi, count(*), min(haber_zamani), max(haber_zamani),
  count(*) filter (where to_char(haber_zamani at time zone 'Europe/Istanbul','HH24:MI') between '10:00' and '18:10') seans_ici,
  count(*) filter (where to_char(haber_zamani at time zone 'UTC','HH24:MI:SS') = '00:00:00') yalniz_tarih
from dunya_haberleri where kaynak_turu = 'resmi' group by 1;
```

## A0 — Günün Özeti'nin eski tarih göstermesi (25 Ara / tarama 30 Ara)
Özet cümlesindeki tarih yalnız `veriGunu`'dan gelir (`lib/ozet-cumlesi/bugun.ts:77,95`); endeks cümlesi de yalnız `endeks.tarih === veriGunu` iken girer. `veriGunuBul` (`lib/bugun/zaman.ts:25-39`) THYAO'nun son mumunu "aynı koşu + hacim > 0 + işlem günü" ise **tarihine bakmadan** kabul eder; aksi hâlde tarama anından türetir (o yol 30 Ara verirdi). Kök neden adayları (S1/S2 ile ayrıştırılacak; canlıda **doğrulanamadı**):
- **K1 — Açık sekme hiç yenilenmiyor (kodda kesin boşluk):** `BugunScreen.tsx:100-143` veriyi yalnız ilk yüklemede çeker; saat her dakika ilerler (`:101-102`), üst satır "Bugün · 30 Aralık" olur ama veri ilk açılıştaki (25 Ara) kalır. Mobil Safari/PWA sayfayı bellekten geri getirince (`pageshow`/bfcache) istek atılmaz.
- **K2 — Tek temsilci bayat:** S1'de THYAO `son_mum` < S2'deki çoğunluk günü ise THYAO satırı bayat mum taşıyor (ör. Yahoo'nun eksik OHLC satırı atlanıyor `lib/yahoo.ts` `open==null → continue`, ya da cron içindeki `fetch(..., { next: { revalidate: 300 } })` Next veri önbelleğinin eski yanıtı) ve `veriGunuBul` bunu yakalamıyor.
- **K3 — Bütün tarama bayat:** S2'de çoğunluk da 25 Ara ise fiyatlar bayat; o zaman sorun cron/Yahoo'dadır ve ekran tarihi doğru söylüyor, ama "bayat" demiyor (İ2).
**Düzeltme (hangi aday çıkarsa çıksın, üçü de yapılır):**
1. Görünürlük dönüşünde yeniden çekme: `visibilitychange`→`visible` ve `pageshow(persisted)` olayında, son başarılı çekim > 10 dk ise `/api/bugun` + endeks uçları yeniden istenir (saf karar fonksiyonu `yenidenCekilmeli(sonCekim, an)`).
2. Çoğunluk temsilci: `/api/bugun` tek THYAO yerine 5 likit sembolün (THYAO, GARAN, AKBNK, ASELS, KCHOL) son mumunu okur; üç koşulu geçenlerin **en sık** günü `veriGunu` olur (eşitlikte yeni olan).
3. Bayat bayrağı: `veriGunu` < tarama anından türetilen beklenen gün ise yanıt `veriBayat: true` taşır; kahraman ve özet satırı "tarama verisi 25 Ara — bayat" der (tarih gizlenmez, 30 Ara gibi gösterilmez).
4. Kök neden kesinleşince `docs/DERSLER.md` D41 yazılır.

## İlke riskleri
- **İ1/İ7:** ekranda AL/SAT/hedef/skor yok; `SICIL_DEFTERI` gerekmez. Yeni metinler ilke testinden geçer. Dikey "Gözlem akışı · al/sat önerisi değil" şeridi kalır.
- **İ2/İ5 — dev rakam tazeliği gölgeler:** tazelik yalnız sağ üst köşede küçük yazı olamaz. Önlem: rakamın hemen altında/yanında ≥ 14 px, aynı blokta "30 Ara kapanışı · Yahoo · gecikmeli olabilir" (seans içinde "seans içi · 14:05 · ~15 dk gecikmeli", 18:10–18:45 "kapanış henüz kesinleşmedi"); `endeksTazeligi` bayat diyorsa "bayat" etiketi değişim yüzdesiyle aynı görsel ağırlıkta. Seans kapalıyken nabız/yanıp sönen "canlı" animasyonu yok; sayı sayma animasyonu yok.
- **İ2/İ5 — "Şu an" etiketi:** veri gecikmeli; "Şu an" yerine **"Son veri"** yazılır (nokta + dikey çizgi + "Son: 11.516,85 · 30 Ara kapanış").
- **İ3/İ6 — haber → fiyat nedensellik imalası (en yüksek risk):** işaretler yalnız zamanlamayı gösterir. Önlemler: (a) not grafik kartının içinde, işaretlerle aynı görünümde: "Haber işaretleri zamanlamayı gösterir; fiyat hareketinin nedeni olduğu anlamına gelmez."; (b) işaretin fiyat noktasına "etki"/ok/renk (yeşil-kırmızı) bağlanmaz, işaret rengi nötr; (c) işaret seçimi fiyat hareketine **bakmaz** (büyük hareketin yanına haber seçmek nedensellik kurgusudur); (d) başlık "önemli başlıklar" değil **"resmi kurum yayınları"**; (e) başlık olduğu gibi (EN) + kaynak + link, çevrilmez/özetlenmez.
- **İ3 — eksik kapsam:** TCMB/BIST/KAP yok; toplama 2026-12-21'de başladı. Önlem: grafik altında "Kaynak: Fed, ECB, AB Komisyonu, EIA (TCMB bu kaynaklarda yok) · kayıt başlangıcı 21 Ara 2026"; kayıt başlangıcından önceki bölge işaretsizdir ve öyle söylenir; 1G'de işaret yoksa "Bu seansta toplanmış resmi yayın yok (yayınlar ertesi sabah 06:00 TSİ toplanır)".
- **İ3 — yalnız tarihli yayın:** `haber_zamani` saati 00:00:00 UTC olanlar (S3 `yalniz_tarih`) 1G'de saat ekseninde gösterilmez; günlük aralıklarda güne oturur.
- **İ3 — bilanço tarihleri:** her satırda "tahmini" görünür (bugünkü `note: 'Tahmini tarih'` korunur); görseldeki "açıklama bekleniyor" tek başına kullanılmaz.
- **İ4:** dönem değişimi, en yüksek ve en düşük aynı tipografide; değişim daha büyük/daha vurgulu yazılmaz. 1G'de dönem başı = **önceki kapanış** (D36: kahramandaki değişimle aynı taban).
- **İ6 — AI baloncuğu:** (a) sayfa açılışında ve baloncuk açılışında istek yok; istek yalnız kullanıcı gönderince; (b) öneri çipleri yalnız `K1_METINLERI.asistan.oneriler` (bağlamın karşıladığı sorular) — görseldeki "Radarımı özetle / Bugünkü gözlemler / Yaklaşan bilançolar" çipleri **yok**, çünkü `/api/chat` bağlamında tarama/takip/bilanço yok ve model boşluğu uydurur; (c) alt satır `K1_METINLERI.asistan.altSatir`; (d) çıktı filtresi (AI talimatı spec'i PR-1b) canlıya alınmadan Faz C birleşmez — Önerim.
- **İ9:** performans/edge iddiası yok → istatistik denetçisi gerekmez.

## Güvenlik yüzeyi (route → yetki sınıfı)
- `GET /api/bugun` (değişir: `breadth`, çoğunluk temsilci, `veriBayat`) → **herkese açık okuma**; sınıf değişmez; service-role okuma mevcut desen (`route.ts:36-42`), yeni kullanıcı verisi yok.
- `GET /api/ohlcv` → herkese açık okuma, değişmez (IP 400/dk).
- **Faz B yeni:** `GET /api/bugun/haber-isaretleri?aralik=1G|1H|1A|6A|1Y` → **herkese açık okuma**; anon istemci (RLS + sütun GRANT, `HABER_SUTUNLARI` açık liste, `*` yok), zod ile `aralik` enum (M5), IP rate limit (`dunya-gundemi` ile aynı 60/dk), dış kaynağa fan-out ve AI yok, URL `guvenliUrl` ile, CDN `s-maxage=600, swr=300`; hata → 503 (boş ≠ hata, M4).
- `POST /api/chat` → **oturum gerekli**, değişmez (misafir kapalı, günlük kota, AI bütçesi). Baloncuk yeni bir AI ucu açmaz.

## Fazlar ve kabul ölçütleri
Ortak: görünüm K2 token'larıyla (Bugün'ün bugünkü deseni; sabit hex yok), koyu zemin açık temada da aynı (K1_GORSEL notu). Masaüstü ağacı yalnız `matchMedia('(min-width:1024px)')` doğruysa mount edilir (iki ağaç aynı anda istek atmaz); veri durumu `BugunScreen`'de tek yerde.

### Faz A0 — Tarih düzeltmesi (Faz A'dan önce, ayrı PR olabilir)
1. `veriGunuBul` 5 temsilciden 4'ü 2026-12-30, biri (THYAO) 2026-12-25 iken → `2026-12-30`.
2. Tüm temsilciler 2026-12-25, tarama anı 2026-12-30T14:50Z → `veriGunu='2026-12-25'`, `veriBayat=true`; özet "25 Ara işlem gününde…" ve yanında "bayat".
3. Son çekim 11 dk önce, `visibilitychange→visible` → `/api/bugun` yeniden istenir; 5 dk önce → istenmez.
4. Mevcut `bugun-k1-duzelt.test.ts` senaryoları (Pazartesi 07:30 → Cuma) aynı sonucu verir.

### Faz A — Kahraman + zaman çizelgesi (işaretsiz) + alt şerit
1. 1440×900'de ilk ekran `100svh` kahraman: "PİYASA NABZI", selam (+ad), BIST 100 rakamı, değişim % + puan + gün içi aralık, tazelik satırı (yukarıdaki kural), Günün Özeti (`summaryParts`, "AI" etiketi yok), alt kutular **BIST 30 · USD/TRY · Artıda/Ekside** (gram altın yok), "aşağı kaydır".
2. Kahraman arka plan grafiği = son işlem gününün 15 dk serisi, eksensiz; küçük etiket "BIST 100 · 30 Ara gün içi". Seri yoksa grafik çizilmez (düz çizgi uydurulmaz).
3. XU100 ucu hata → rakam yerine "BIST 100 şu an alınamadı" (0 ya da "—" büyük rakam değil); `/api/bugun` hata → özet yerine hata metni, rakam etkilenmez (M4).
4. Zaman çizelgesi sekmeleri 1G · 1H · 1A · 6A · 1Y; 1G `tf=15m`, diğerleri mevcut `days=365` isteğinden dilim (sekme değişimi yeni istek atmaz, 1G hariç ilk seçimde bir kez).
5. Her aralıkta "Son veri" noktası + dikey kesikli çizgi + kutu: "Son: <serinin son değeri> · <zaman>" (1G "30 Ara 18:00", günlük "30 Ara kapanış" / seans içi "seans içi, gecikmeli"). Son nokta yoksa kutu yok.
6. Dönem kutuları: 1G "Önceki kapanış · En yüksek · En düşük · Değişim" — değişim kahramandakiyle **aynı sayı**; diğer aralıklarda "Dönem başı · En yüksek · En düşük · Değişim" (kapanışlara göre; etiket söyler). Örnek: seri [100, 120, 90, 110] → 100 / 120 / 90 / +%10,00.
7. 6A = son mumdan geriye 182 takvim günü; Piyasa hub'ının 3A sekmesi ve `ENDEKS_ARALIKLARI` değişmez.
8. Alt şerit dört sütun: Radarım (ilk **5**, satırda son 20 kapanış çizgisi + değişim + satır tarihi; oturum yok → sütun "Takip listesi için giriş yap"), Gözlemler (mevcut 4 tür, tazelik notu `taramaNotu`), Sektörler (üst 3 + alt 3, bar + %), Bilançolar (gün, sembol, "tahmini"). Her sütun kendi hata/boş metnini taşır (hata ≠ boş).
9. < 1024 px görünüm bayt bayt bugünkü gibi: 390 K1_GORSEL referansları değişmeden geçer.
10. Haber işareti gösterilmez; grafik kartında işaret açıklaması/efsane de yok (Faz B'ye kadar).

### Faz B — Haber işaretleri
1. Aday = pencere içindeki `kaynak_turu='resmi'` kayıtlar, kademe 1–5 (Fed/ECB kararı, tutanak, diğer kurum kararı, konuşma, veri); kademe 6 (sınıflanamayan) ve 7 (denetim/ceza) hariç.
2. Seyreltme (deterministik, fiyata bakmaz): x ekseni eşit kovaya bölünür (1G 6, 1H 5, 1A 8, 6A 10, 1Y 12); her kovada en çok 1 işaret: önce düşük kademe numarası, eşitse en yeni, eşitse `id`. Aynı girdi → aynı çıktı (birim test).
3. Seansa hizalama: 1G yalnız o seans günü 10:00–18:10 TSİ arası, saati olan yayınlar; günlük aralıklarda yayın TSİ gününe, o gün işlem günü değilse ya da 18:10 sonrasıysa **sonraki işlem günü** mumuna oturur ve etiket "seans sonrası yayımlandı" / "tatil günü yayımlandı" der.
4. İşaret etiketi: "<saat veya gün> · <Kaynak> · <olay türü TR>" + başlık olduğu gibi (EN rozetli) + link (yeni sekme, `rel="noopener noreferrer"`); kova dışında kalanlar "+N yayın" olarak açılır listede.
5. Not (madde "İ3/İ6" a) ve kaynak/kayıt başlangıcı satırı her aralıkta görünür; kayıt başlangıcından önceki bölge soluk ve "kayıt yok" etiketli.
6. Uç hatası → grafik çizilir, işaret yerine "Yayın işaretleri şu an alınamadı"; sıfır aday → "Bu aralıkta resmi yayın kaydı yok".
7. Hiçbir işaret "etki", "tetikledi", "nedeniyle", "sonrası yükseldi/düştü" içermez (ilke testi kelime listesine eklenir).

### Faz C — AI Asistan baloncuğu
1. Sağ altta sabit baloncuk (klavye ile odaklanabilir, `aria-expanded`); tıklayınca ~380×520 pencere, Esc/✕ kapatır; odak pencereye taşınır ve kapanınca baloncuğa döner.
2. Ağ kaydı: sayfa yükü ve baloncuk açılışı `/api/chat` isteği **üretmez**; ilk istek kullanıcı mesaj gönderince.
3. Gönderim mevcut `/api/chat` SSE akışıyla; akış/kota mantığı `AiAsistanScreen`'den ortak bir hook'a çıkarılır (M1, kopya yok). 429 → `limitMetni`; 401 → "Sohbet için giriş yap" + link, istek tekrarlanmaz; misafir → `GUEST_BLOCKED_MESSAGE`, istek atılmaz.
4. Öneri çipleri = `K1_METINLERI.asistan.oneriler`; alt satır = `K1_METINLERI.asistan.altSatir`; "Tam ekranda aç → /sohbet".
5. Yalnız masaüstü ağacında; mobilde alt menüdeki AI Asistan girişi değişmez.

## Test listesi
- `lib/__tests__/bugun-zaman-a0.test.ts`: çoğunluk temsilci, `veriBayat`, `yenidenCekilmeli` (A0 kabul 1–4).
- `lib/__tests__/bugun-sinematik.test.ts`: dönem kutuları (1G önceki kapanış tabanı, D36), 6A dilimi, "Son veri" metni (seans/seans sonu/kapandı/bayat), tazelik satırı, hata ≠ boş render (renderToStaticMarkup), kahramanda yasak öğe yok (gram altın, "Şu an", "AI" etiketi).
- `lib/__tests__/haber-isaretleri.test.ts`: kademe süzgeci, kova seyreltmesi determinizmi, seans/tatil hizalaması, yalnız-tarihli yayın, nedensellik kelimeleri yok.
- `lib/__tests__/bugun-asistan-baloncugu.test.ts`: mount/açılışta fetch çağrılmaz (fetch sahtesi), 401/429/misafir dalları.
- İlke testi (`npm test`) yeni metinlerde temiz; `bilinen-ihlaller.json` büyümez.
- Güvenlik (Faz B): zod reddi 400, rate limit 429, yanıtta yalnız izinli sütunlar.

## K1_GORSEL etkisi
- 390 px `bugun*` referansları (6 dosya × 2 tema): **değişmez** — kabul ölçütü.
- 1440 px `bugun-1440-*`, `bugun-bos-1440-*`, `bugun-hata-1440-*` (6 dosya): Faz A'da bilinçli yenilenir; `e2e/yardimci/bugun-ornek.ts` XU100 `tf=15m` örneği ve `breadth` ile genişler. Görüntü 1440×900 ilk ekranı (kahraman) yakalar; ek olarak tam sayfa `bugun-tam-1440-koyu` referansı önerilir (alt şerit dahil). Faz B'de örnek resmi yayınlarla yenilenir; Faz C'de baloncuk kapalı hâli referansa girer (açık hâl ayrı referans).
- `claude/genis-duzen` dalındaki yenilenmiş 1440 referansları kullanılmaz; origin/main referansları taban alınır.

## Etkilenen dosyalar
- Değişir: `components/new/BugunScreen.tsx` (veri katmanı + `lg` ağacı seçimi, yeniden çekme), `app/api/bugun/route.ts`, `lib/bugun/zaman.ts`, `lib/bugun/gorunum.ts` (tazelik/son veri metinleri), `lib/k1-metinleri.ts`, `components/new/AiAsistanScreen.tsx` (hook çıkarımı, Faz C), `e2e/yardimci/bugun-ornek.ts`, `e2e/k1-gorsel.spec.ts`, `e2e/k1-gorsel-referans/bugun*-1440-*.png`, ilke testi kelime listesi, `docs/DERSLER.md` (D41), `CLAUDE.md` güncel durum, `changelog.json`.
- Yeni: `components/new/bugun/sinematik/{Kahraman,ZamanCizelgesi,AltSerit,AsistanBaloncugu}.tsx`, `lib/bugun/zaman-cizelgesi.ts` (saf: aralık dilimi, dönem kutuları, son veri), `lib/bugun/haber-isaretleri.ts` (saf seçim/hizalama, Faz B), `app/api/bugun/haber-isaretleri/route.ts` (Faz B), `lib/sohbet/useSohbet.ts` (Faz C), yukarıdaki testler.
- Değişmez: `lib/piyasa/endeks.ts` davranışı (yalnız gerekirse `gunlukDilim`'e gün sayısı parametresi, Piyasa çıktısı aynı), `components/new/piyasa/*`, `/api/chat`, kabuk.

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **Haber işaretlerinin kaynağı:** bugün gösterilebilen tek geçmişli kaynak Fed/ECB/AB Komisyonu/EIA'nın İngilizce yayınları (TCMB, KAP, Türkçe başlık yok; kayıt 21 Ara 2026'dan beri; günde bir toplama → 1G çoğu zaman boş). Bu hâliyle mi yapalım, yoksa Faz B'ye (a) toplamayı seans içinde saatlik yapmak (cron maliyeti) ve/veya (b) 1G'de canlı Türkçe RSS başlıklarını (saklanmayan, yalnız o gün) eklemek de girsin mi? Önerim: bu hâliyle + (a).
2. **Masaüstünde kaybolan bloklar:** tasarımda Portföyün kartı ve "Piyasada bugün" (hacmi artanlar, en çok işlem görenler, gündem) yok. Kaldıralım mı, yoksa alt şeride ikinci satır olarak mı ekleyelim? Önerim: Portföyün kartı kahraman altı kutu satırına 5. kutu ("Portföyün · bugün ±%"), "Piyasada bugün" ikinci satır.
3. **AI baloncuğunun kapsamı:** baloncuk bugünkü bağlamla (makro + portföy) mı sınırlı kalsın, yoksa ekrandaki gözlem/endeks/takip verisini de bilen bir bağlam genişletmesi (AI talimatı değişikliği → ayrı spec ve müdür görüşü) istiyor musun? Önerim: Faz C mevcut bağlamla; genişletme ayrı spec.

## Koordinatör ekleri — canlı SELECT sonuçları (2027-01-02)

- **S1/S2:** `scan_cache` güncel: 603 BIST sembolünün son mumu 2026-12-31, 7'sinin 2026-12-30 (scanned_at 2026-12-31 15:25 UTC); THYAO son mum 2026-12-31. K2 ve K3 adayları elendi. Kullanıcının ekranı 31 Ara 02:57'de "25 Ara" gösteriyordu, o sırada tarama 30 Ara'yı içeriyordu → kök neden istemci/önbellek tarafı (K1: açık sekme yeniden çekmiyor, ya da CDN/`ai_cache` bayat yanıt). Faz A0'da geliştirici K1 + CDN yolunu ayrıştırıp kesinleştirir.
- **S3:** `dunya_haberleri` resmi 67 kayıt (eia 19, ecb 17, fed 21, ab_komisyonu 10; yalnız-tarih damgası 0). gdelt 41 kayıt.
- **Yeni bulgu — toplama durmuş görünüyor:** son `alinma_zamani` 2026-12-28 11:13 UTC (resmi ve gdelt); son resmi `haber_zamani` 2026-12-21, son gdelt 2026-12-27. Günlük 03:00 UTC cron'u 29 Ara'dan beri kayıt eklememiş. Faz B'den önce kök neden (cron çalışıyor mu, kaynaklar mı boş, hata mı) bulunmalı; haber işaretleri bu düzelmeden anlamlı değil.

## Müdür kararları (2027-01-02) — ikisi de DÜZELT; aşağıdakiler spec'in bağlayıcı parçasıdır

Olgu düzeltmesi: `dunya-gundemi?part=topla` günde **3 kez** (03/11/19 UTC = 06/14/22 TSİ) çalışır (`vercel.json:216-226`). "Günde 1 kez / ertesi sabah 06:00" ifadeleri geçersiz; boş 1G metni: "Seans içi yayınlar en geç 22:00 TSİ'de toplanır." Saatlik toplama gerekmez.

**Faz sırası:** A0 → A1 (kahraman + alt şerit + breadth) → A2 (zaman çizelgesi) → C ve B paralel; **B'nin kapısı:** toplama sorunu çözülmüş ve son 72 saatte yeni `alinma_zamani` var (ayrı iş "T-1 toplama", kök neden DERSLER'e).

**A0:** (1) görünürlük/bfcache dönüşünde son çekim 10 dk'dan eskiyse yeniden çek; (3) `veriBayat` bayrağı + ekranda "bayat". (2) 5 temsilci savunma amaçlı, isteğe bağlı; yapılırsa yalnız `candles_json->-1`. D41 için yeniden üretim testi (eski sekme + saat ilerletme).

**Yerleşim (S-4):** ortak `useGenisEkran(): boolean | null` hook'u (`GenelSekmesi.tsx:86-93` deseni buraya taşınır); `null` iken yerleşime özel hiçbir şey çizilmez; masaüstüne özel istekler (15m, haber, Radarım 5) yalnız `genis === true`; `components/new/bugun/sinematik/*` `next/dynamic`; `/bugun` First Load JS farkı raporlanır; `hidden lg:block` ile iki ağaç YOK. Mobil Radarım 3 satır/3 istek kalır; < 1024 çıktısı değişmez.

**15m seri (S-3):** masaüstü ağacı mount olunca bir kez çekilir, kahraman ve 1G paylaşır; varsayılan sekme 1G; sekme değişimi yeni istek atmaz (günlük seri tek istek). 1G "Son veri" kutusu kahramanın günlük kapanışıyla çelişirse kutu günlük kapanışı gösterir, seri noktası "son 15 dk mum" etiketlenir; `gunIciDilim.gun ≠ asOfDate` ise 1G değişim yüzdesi yazılmaz. 6A için `EndeksAraligi`/`TAKVIM_GUNU` değişmez; `lib/bugun/zaman-cizelgesi.ts`'te parametreli iç yardımcı + Piyasa çıktısı aynı testi.

**Breadth:** yalnız son mumu `veriGunu` olan satırlar; gösterim "N artıda · M ekside · K yatay / toplam"; dışarıda kalan sayısı söylenir.

**Tazelik:** bayatsa dev rakam soluklaşır, "bayat" etiketi değişim yüzdesiyle aynı boyutta; her kutu kendi zamanını taşır (USD/TRY saatli, endeksler kapanış).

**Haber işaretleri (Faz B):** fiyat çizgisinin üstünde değil, x ekseni altındaki ayrı zaman şeridinde; grafikte yalnız soluk dikey çizgi; işaretin y'si fiyattan bağımsız (test). Günlük aralıkta seans dışı yayın gün sınırına konur, etiket "30 Ara 21:00 · seans sonrası". Uç yanıtı son toplama zamanını (maks `alinma_zamani`) ve kayıt başlangıcını (min `alinma_zamani`) taşır; son toplama 24 saatten eskiyse metin "Resmi yayın toplama <tarih>'ten beri güncellenmedi" (boş ≠ bayat). 503 ile boş sonuç ayrı test edilir. Kaynak yalnız resmi (Fed/ECB/AB/EIA), TR RSS eklenmez.

**Bilançolar:** satırda "tahmini", sütun başlığında "Kaynak: Yahoo tahmini; kesin tarih KAP'ta".

**Kaybolan bloklar:** "Piyasada bugün" alt şeridin 2. satırı (gündem RSS "anlık, saklanmaz" notuyla); Portföy kutusu alt şeritte Radarım sütununun üstünde, "bugün" ve "maliyete göre" ayrı, oturum yoksa görünmez.

**AI baloncuğu (Faz C):** mevcut bağlam; pencerede kalıcı satır: "Asistan bu ekrandaki grafik, gözlem ve takip listesini görmez; makro veriler ve portföyün üzerinden yanıtlar." `/sohbet` K1 referansları değişmeden geçer. PR-1b (çıktı filtresi) ön koşulu mu — **kullanıcı kararı**.

**K1_GORSEL:** 390 referansları değişmez; `bugun-tam-1440-*` (iki tema) zorunlu yeni referans.

**Denetçiler:** A0/A: dürüstlük, veri, mimari, doğrulayıcı + kısa güvenlik (`/api/bugun` yanıtı değişiyor). B: tam güvenlik (yeni route). C: güvenlik atlanabilir (yazılır), dürüstlük zorunlu.

## Faz A0 sonucu (2027-01-02) — iki müdür ONAY

✅ A0 TAMAMLANDI (merge bekliyor): açık sekme tazelemesi (görünürlük, bfcache, focus, 60 sn tik; 10 dk eşik, tek uçuş, hata sonrası 60 sn), `veriBayat` + "bayat, beklenen veri günü X", `veriGunuKaynak` mum/tahmin + "veri günü doğrulanamadı", tek 10:30 eşiği (`VERI_GUNU_ESIGI_DK`).
- Kabul 1 (5 temsilci çoğunluğu) **ertelendi** (müdür kararında isteğe bağlı); yapılırsa yalnız `candles_json->-1`.
- D41 kök neden adayı K1 (açık sekme) canlıda doğrulanmadı; merge sonrası bir sekme ertesi güne kadar açık bırakılıp gözlenecek, sonra DERSLER'e yazılacak.
- Envanter NOT'ları: `beklenenVeriGunu` ≈ `sonIslemGunu` (3. kopya portfoy-sekme), `veriGunuBul` ince kabuk, bileşen bağlantısı yalnız kaynak-metin testi, kutu yenileme hatasında "alınamadı", tarama cron'u tümden durursa "bayat" çıkmaz (üst satır `eskiVeriGunu` yakalar).

## Faz A1 sonucu (2027-01-02) — iki müdür ONAY

✅ A1 TAMAMLANDI (PR ile merge): ≥1024 px masaüstü kahraman (BIST 100 dev rakam, aynı günün 15 dk serisi arka planda + gün içi düşük/yüksek ölçek ipucu, tazelik/bayat satırı, BIST 30 / USD/TRY / Artıda–Ekside kutuları, her kutu kendi zamanıyla) + alt şerit (Radarım 5, Portföy "bugün"/"maliyete göre", Gözlemler, Sektörler, Bilançolar "tahmini"). <1024 px çıktısı değişmedi (390 referansları aynı).
- Breadth tek kaynak: `breadthHesapla` (yalnız son mumu veriGunu olan satırlar) hem kutuda hem Günün Özeti cümlesinde; null ya da total < 50 ise oran cümlesi yok. `breadthYanitindan`: satır var ama hiçbirinde geçerli `son_mum` yoksa null + hata ("alınamadı").
- PostgREST `candles_json->-1->>date`: PostgREST kaynağında (`QueryParams.hs` pJIdx, `SqlFragment.hs` `'-1'::int`) negatif dizin destekli; canlı SQL `candles_json->-1->>'date'` doğru. Deploy sonrası canlı `/api/bugun` `breadth != null` bir kez bakılacak.
- Sapmalar (yazılım müdürü kabul): 1024–1279 px alt şerit 2 sütun; sektörler "Piyasada bugün"de tekrarlanmıyor; parıltı blur yerine radial gradient.
- Oturumlu bloklar (Radarım 5, portföy kutusu) yalnız örnek veriyle doğrulandı; gerçek oturumla **doğrulanamadı**.
- Envanter NOT'ları: `GUN_KALIBI` regex 9 kopya, uzun ay dizisi 3 kopya, `/api/bugun` `process.env` doğrudan, breadth `limit(2000)` evren büyürse sessiz kesilir, bazı testler kaynak regex'i.
- Sıradaki: A2 (zaman çizelgesi 1G/1H/1A/6A/1Y).

## Faz A2 sonucu (2027-01-02) — ✅ iki müdür ONAY

Zaman çizelgesi (`components/new/bugun/sinematik/ZamanCizelgesi.tsx`, saf `lib/bugun/zaman-cizelgesi.ts`) kahramanın altında, yalnız ≥1024 px ağacında. 1G A1'in 15 dk serisini, 1H/1A/6A/1Y endeks kutularının `days=365` günlük serisini paylaşır: yeni istek yok, sekme değişimi istek atmaz (ağ kaydı 1920: 15m=1, sekme tıklamalarında 0; 390: 15m=0). Dönem kutuları aynı tabandan (1G önceki kapanış = kahraman `chg`), gün kapısı (`gunIciDilim.gun ≠ asOfDate` → değişim yok, nedeni yazılı), "Son veri" kutusu (1G'de günlük kapanış farklıysa günlük kapanış + nokta "son 15 dk mum"), ölçek (en düşük/orta/en yüksek), bayat etiketi, seri aralığı kapsamıyorsa kapsam notu. 6A için `takvimDilimi(mumlar, 182)`; `EndeksAraligi`/`TAKVIM_GUNU` değişmedi (`gunlukMumlar` yalnız dışa açıldı). `/bugun` First Load 128 kB (main ile aynı).

**A2 denetim özeti:** dürüstlük tur1 ÖNEMLİ (iki farklı "en yüksek/en düşük") → kutular "En yüksek/En düşük kapanış"; veri tur1 ÖNEMLİ (eski 15 dk seri "son veri" gibi) → kutu günlük kapanış + "15 dk seri güncel değil"; ikisi tur2 TEMİZ. Mimari TEMİZ (takvimDilimi/GUN_MS/islemMumlari tek tanım). Güvenlik atlandı (route/auth/env/DB yok). Doğrulayıcı 6d4fef7: tsc 0, test 2290/0, K1_GORSEL 110/110, konsol 0 (1920/1024/390). Sekme tıklamasında veri isteği 0; sayfa kaydığında 4 Next Link RSC prefetch (veri değil, yazılım müdürü kabul). Envanter: GUN_MS buyuk-resim.ts/gorunum.ts kopyaları; tatil listesi olmayan yıl canlıda konsol hatası verir (2028 listesi yıl bitmeden girilmeli).
