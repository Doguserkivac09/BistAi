# D-1 — Landing sayfasındaki uydurma sinyaller ve doğrulanmamış iddialar
> 2026-12-13 · Durum: UYGULANDI (denetim bekliyor) — kullanıcı onayı: seçenek (c) + kapsam 8, 9, 10 + madde 12 (sitemap/robots) · dal `claude/d1-on-kapi` · İsteyen: yol haritası D-1 (`docs/denetim/2026-12-ozet.md` Faz 2, "En çok yanıltan 3 yüzey" #1; `docs/denetim/2026-12-durustluk-envanteri.md` bulgu 1, tablo B `/` satırı)

## Amaç
Eski tasarımdaki ana sayfa (`components/LandingPage.tsx`), koda elle yazılmış 6 AL/SAT "sinyalini",
uydurma başarı oranlarını ve güven yüzdelerini "Canlı Önizleme · gerçek zamanlı · Şu an aktif olan
sinyaller" başlığıyla gösteriyor. Ayrıca "295 hisse" (evren 619), "7/24 Canlı Analiz", "%95 işlem hacmi
kapsamı", "10 sinyal tipi" gibi iddiaları var. Bu iş yatırımcıya (ve aday kullanıcıya) **hayal satan**
bu yüzeyi kaldırıyor ya da dürüst hâle getiriyor. Hedef: `LandingPage.tsx` için İ1 ihlali 7 → 0, ilke
testi tabanı (`lib/__tests__/fixtures/bilinen-ihlaller.json`) buna göre küçülür.

**Spec yazarken bulunan, kararı değiştiren olgu:** Landing sayfası **2026-09-09'dan beri hiçbir ziyaretçiye
gösterilmiyor.** `middleware.ts:31-33` oturumlu kullanıcıyı `/` → `/bugun`'a, `middleware.ts:39-41`
oturumsuz ziyaretçiyi `/` → `/giris`'e yönlendiriyor (matcher `'/'`'yu kapsıyor, `:68`). Değişiklik
`2a256af` (2026-09-09) ile geldi; yorumda gerekçesi yazılı ("ESKİ tasarım landing … redesign'ın dışında
kalan tek giriş noktasıydı"). `LandingPage`'i yalnız `app/page.tsx:4,19` içe aktarıyor; başka yol, rewrite
ya da redirect yok (`next.config.mjs:21-28`). Yani bugünkü zarar **potansiyel**: uydurma veri
dağıtılan pakette ve taban dosyasında duruyor, ilk middleware değişikliğinde yeniden yayına çıkar.
Oturumsuz ziyaretçinin **gerçekte** gördüğü ön kapı `/giris` (`components/new/GirisScreen.tsx`); orada da
doğrulanmamış üç vaat var (aşağıda, Açık soru 2).

## Bugün nasıl çalışıyor (dosya:satır)
- `app/page.tsx:4-19` — `LandingPage`'i dinamik içe aktarır; metadata "AI Destekli Sinyal Analizi" (`:13-15`). Middleware yüzünden bu sayfa render edilmez (yukarıda).
- `components/LandingPage.tsx:42-49` — `MOCK_SIGNALS` sabit dizisi (THYAO/EREGL/PGSUS/ASELS `'AL'`, KCHOL/ARCLK `'SAT'`; `winRate` 44-75, `btSample` 11-20, `confidence` 49-82, `macro` "+12…+55").
- `LandingPage.tsx:517-596` `SignalRow` — "Bt %X" rozeti (`:547-558`, tooltip "Geçmiş N sinyalde %X başarı oranı" `:549`), `D1·W✓` (`:560-571`), makro (`:573-576`), güven çubuğu (`:578-588`), `'AL'`→"Pozitif"/"Zayıf" rozeti (`:520,590-592`); oturumsuzken son 3 satır bulanık + `/giris`'e bağlı (`:522-537`).
- `LandingPage.tsx:836-906` — "Canlı Önizleme" / "Anlık sinyaller, gerçek zamanlı" / "Şu an aktif olan sinyaller" (`:844-852`), "Karar" ve "Güven" sütunları (`:864-865`), `MOCK_SIGNALS.map` (`:869-871`), "+3 sinyal … 295 hissedeki tüm sinyaller" (`:881-882`).
- `LandingPage.tsx:53-58, 62-72, 781-784, 929-983, 384-411, 655-682, 985-1032` — istatistik şeridi, özellik kartları, mini istatistikler, "3 katman, 1 karar / AI Kararı", sabit yedekli piyasa şeridi, kayan fiyat bandı, CTA (iddialar tablosu aşağıda).
- İlke tarayıcısı (`lib/ilkeler/tarama.ts`) bu dosyada 7 İ1 sayıyor: satır 43, 44, 45, 46 (`'AL'`), 47, 48 (`'SAT'`), 520 (`'AL'`) — 2026-12-13'te `taraKararEtiketi` çalıştırılarak doğrulandı. Tarayıcı **"Pozitif/Zayıf/Karar/Güven" yeniden adlandırmalarını yakalamıyor** (`:591, :737, :864-865, :940, :948`); bunlar da İ1 kapsamında (ILKELER İ1: "hüküm gibi sunulan skor").

## Landing'deki sayısal ve zamansal iddialar — doğruluk denetimi

| # | İddia (satır) | Doğru mu? | Kanıt | Öneri |
|---|---|---|---|---|
| 1 | "295" BIST Hissesi (`:54`), "295 hisse" (`:782`), "295 BIST hissesinde" (`:63`), "295 hissedeki" (`:882`) | **Yanlış** | `types/index.ts:137-271` `BIST_SYMBOLS.length === 619` (tsx ile sayıldı, 619 benzersiz) | Kalırsa sayı `BIST_SYMBOLS.length`'ten türetilir, metin "619 sembollük BIST listesi" (her gün hepsinin taranabildiği iddia edilmez); yoksa kaldır |
| 2 | "%95" İşlem Hacmi Kapsamı (`:55`, `:782`) | **Kanıtsız** | Kodda BIST toplam işlem hacmi kaynağı YOK; `scan_cache` yalnız evren içi hacmi tutar → oran hesaplanamaz | Kaldır |
| 3 | "10" Farklı Sinyal Tipi (`:56`), "10 farklı teknik sinyal" (`:63`), "10 sinyal tipi" (`:783`) | **Yanlış** | `lib/signals.ts:1940-1962` `detectAllSignals` 22 dedektör çağırıyor (11 temel + 4 erken uyarı + 7 formasyon); dışa açık tip listesi yok | Kaldır (Önerim) ya da tek kaynaktan türet (yeni sabit gerekir, kapsam dışı) |
| 4 | "7/24" Canlı Analiz (`:57`) | **Yanlış** | `vercel.json` `scan-cache` yalnız hafta içi 3 kez: `30 4`, `0 9`, `50 14` UTC (07:30 / 12:00 / 17:50 TSİ); hafta sonu tarama yok | Kaldır; gerekirse "Hafta içi günde 3 tarama (07:30, 12:00, 17:50)" |
| 5 | "Canlı Önizleme", "Anlık sinyaller, gerçek zamanlı", "Şu an aktif olan sinyaller" (`:844-852`) | **Uydurma** | Gösterilen veri `MOCK_SIGNALS` sabiti (`:42-49`), hiçbir kaynaktan okunmuyor | Kaldır |
| 6 | Başarı oranı "Bt %44…%75", n 11-20, güven %49-82, makro +12…+55, haftalık uyum (`:43-48, :547-588`) | **Uydurma** + D29 (n<30) + İ1 (sicil yok) | Sabit dizi; `SICIL_DEFTERI`'nde (`lib/sicil.ts:77-`) yalnız `fon-sert-dusus` (risk uyarısı) var | Kaldır |
| 7 | "+3 sinyal ve çok daha fazlası" (`:881`) | **Uydurma** | `MOCK_SIGNALS.length - 3` | Kaldır |
| 8 | "~15DK GECİKME" (`:659`) | **Kısmen / kanıtlanamaz** | Kaynak Yahoo (`app/api/ticker/route.ts:16`), üstüne CDN önbelleği `s-maxage=300, stale-while-revalidate=60` (`:37`) → Yahoo gecikmesine ek ≤6 dk. Yahoo'nun BIST gecikmesi kodda kanıtlanamaz (aynı varsayım `components/Footer.tsx:133`, `HisseDetailClient.tsx:608`). Bantta kaynak ve saat yok (İ2) | Kalırsa "Yahoo · en az 15 dk gecikmeli olabilir"; yoksa bant kalkar |
| 9 | Piyasa şeridi sabit değerleri: Altın 3 284 / USD/TRY 38.42 / BIST 100 9 812 / Petrol 71.40 ve değişimleri (`:384-389`) | **Sabit yedek gerçek gibi** (İ3) | `/api/commodity` hata verir ya da sembol eşleşmezse sabit değer ekranda kalır (`:392, :401, :410`); `/api/commodity` `asOfDate` döndürüyor (`lib/commodity.ts:25,132`) ama gösterilmiyor (İ2) | Sabit kaldırılır; veri yoksa "veri yok"; kaynak + tarih görünür |
| 10 | "Anlık Uyarılar … İzleme listeni tanımla. Sinyal tespit edildiğinde e-posta … Her iş günü sabahı tarama özeti" (`:71`) | **Yanlış** | `/api/cron/alerts` hafta içi **günde 1 kez** `30 7` UTC (`vercel.json`), kaynak `portfolyo_pozisyonlar` (`app/api/cron/alerts/route.ts:9`), izleme listesi değil; "anlık" değil. Bülten haftalık (`/api/cron/bulten` `30 6 * * 1`) | Kaldır ya da "Portföyündeki hisselerde sinyal çıkarsa hafta içi günde bir e-posta" |
| 11 | "Portföy Takibi … anlık gör" (`:69`) | **Yanlış** | Fiyatlar Yahoo, gecikmeli | "anlık" kelimesi kalkar |
| 12 | "AI Sohbet … gerçek zamanlı makro + teknik bağlamla" (`:70`) | **Kanıtsız** | Makro cron'la günde bir (`/api/cron/macro` `0 6`, `macro-refresh` `30 6` UTC hafta içi) | "gerçek zamanlı" kalkar |
| 13 | "win-rate geçmişi … Güçlü sinyalleri ilk bul" (`:66`) | **Yanıltıcı** (İ1/D29) | Win-rate okuması `lib/edge-engine.ts` D1 çift çevirme hatalı, kontrol/GA yok (envanter bulgu 4) | Kaldır |
| 14 | "Backtesting … Gerçek veriye dayalı istatistik" (`:67`) | **Eksik** | Geriye dönük; canlı sicil değil (envanter tablo B `/backtesting`) | Kalırsa "geriye dönük — canlı sicil değildir" |
| 15 | "Pozitif / Nötr / Zayıf görünüm değerlendirmesi" (`:737`), "Karar"/"Güven" sütunları (`:864-865`), "Pozitif/Zayıf" rozet (`:591`) | **İ1** (yeniden adlandırılmış hüküm) | `lib/decision-engine.ts` kaynaklı hüküm; sicil yok | Kaldır |
| 16 | "3 katman, 1 karar", "AI Kararı … kompozit skor üretilir" (`:940, :948`) | **İ1 + İ6** | Skor kural tabanlı; Claude yalnız açıklama yazar | Kaldır |
| 17 | "AI Destekli Sinyal Analizi" (`:715, :719`, `app/page.tsx:13`), "BIST // AI SIGNALS" (`:652`) | **İ6** | Sinyal tespiti kural tabanlı (`lib/signals.ts`); AI yalnız açıklama | "Kural tabanlı tarama, AI ile açıklama" |
| 18 | "5 dakikada hesap oluştur" (`:1007`) | **Ölçülmemiş** | Kanıt yok | Kaldır |
| 19 | "Free plan · Kredi kartı yok · İstediğin zaman iptal" (`:1025`) | **Doğru ama bağlamsız** | `lib/tier-guard.ts:8` `'free'` tier var; Stripe kurulu değil (CLAUDE.md bekleyen adımlar), `PREMIUM_PREVIEW = true` (`:21`) → iptal edilecek ücretli plan yok | "Ücretsiz · kredi kartı istenmez" yeterli |
| 20 | "Hemen başla, ücretsiz" (`:1003`) | **İ5 (hafif aciliyet)** | `YASAK_KALIPLAR`'da yok ("hemen al" var); tarayıcı yakalamıyor | "Ücretsiz başla" |
| 21 | Kullanıcı sayısı | **İddia yok** | `Users` ikonu içe aktarılmış ama kullanılmıyor (`:17`) | — |
| 22 | Uydurma satırları bulanıklaştırıp kayda yönlendirme (`:522-537, :874-887`) | **İ5** (manipülatif tasarım) | Var olmayan veriyi "kilitli" göstermek | Kaldır |
| 23 | `YasalFeragat` | **İ8 eksik** | Sayfada yok | Landing kalırsa eklenir |

## Seçenekler

| | (a) Tabloyu kaldır, dürüst "ne yapar" bölümü | (b) Gerçek gözlem verisi | (c) Ölü sayfayı kaldır (**spec'te eklendi**) |
|---|---|---|---|
| Ne | `MOCK_SIGNALS`, `SignalRow`, bölüm 3 ve "1 karar" bölümü silinir; iddialar tablosundaki tüm satırlar düzeltilir; ürünün ne yaptığını anlatan statik bölüm (kural tabanlı tarama, gözlem dili, AI yalnız açıklama, veri gecikmesi, bakımdaki özellikler yok) | (a) + bölüm 3 yerine `/api/bugun`'dan toplu gözlem: piyasa genişliği, sektörlerin günlük değişimi, `asOf`/`taramaGunu`, kaynak, "gözlem, tavsiye değil" | `components/LandingPage.tsx` silinir; `app/page.tsx` içerik render etmez, `redirect('/giris')` (middleware'in yedeği); yalnız bu sayfanın kullandığı `/api/ticker` ve 10 CSS sınıfı temizlenir |
| Ziyaretçiye etkisi | **Yok** — middleware değişmezse sayfa görünmez. Görünmesi için `middleware.ts:39-41` değişmeli = ön kapı `/giris`'ten eski tasarıma döner (ürün kararı) | (a) ile aynı | Yok (bugünkü davranış korunur) |
| İ1 sayısı | 7 → 0 | 7 → 0 | 7 → 0 (dosya yok) |
| Yeni ilke riski | Düşük | Orta: tek hisse gözlemleri ("tavan yakın", "sert yükseliş") pazarlama sayfasında FOMO yemi olur (İ5); hafta sonu cuma verisi bayat görünür (İ2) | Yok |
| Boyut | S | S–M | XS |
| Bakım yükü | Eski temada (eski Navbar/Footer, framer-motion) ikinci bir ön kapı yaşatılır — M7'ye aykırı | (a) + veri bağımlılığı | Azalır |

**Seçenek (b) veri kanıtı** (seçilirse):
- Route: `GET /api/bugun` (`app/api/bugun/route.ts:37`). Yetki kontrolü yok, middleware matcher'ında yok → fiilen **herkese açık okuma**; route başlığında sınıf yazılı değil (G1 açığı → (b)'de başlık yorumuna "Yetki: herkese açık okuma" eklenir).
- Veri: `scan_cache` (`sembol, change_percent, last_close, last_volume, rel_vol5, pct_from_52w_high, sector, scanned_at`, `market.eq.BIST,market.is.null`, `.limit(2000)` — `:40-43`) → `lib/bugun-ozet.ts` `buildOzet` (`breadth`, `sectors`, `highlights`; modül başlığı "HÜKÜM ÜRETMEZ", `:4-13`). Tarih: `asOf` (en yeni `scanned_at`, `:66`) ve `taramaGunu` (`:101-103`). Kaynak: scan-cache cron'u (Yahoo).
- Maliyet: CDN kaçırma başına 1 `scan_cache` okuma (≤2000 satır) + 5 Yahoo isteği (`fetchCommodityQuote` ×5, süreç içi önbellekli, `lib/commodity.ts:115-116`) + 1 `ai_cache` okuma (`getStoredFundamentals`). LLM yok. `Cache-Control: public, s-maxage=300, stale-while-revalidate=300` (`:113`) → bölge başına saatte en çok ~12 kaynak çağrısı; aynı yanıtı `/bugun` zaten kullanıyor. Paylaşılan rate limit yok (G5 notu; CDN önbelleği pratik koruma).
- Önerim (b) seçilirse: yalnız **toplu** gözlem (genişlik + sektör günlük); tek hisse `highlights` gösterilmez; `taramaGunu` bugünün işlem günü değilse "son tarama: <tarih>" bayat etiketi.

**Önerim: (c).** Gerekçe: (1) sayfa 3 aydır kimseye gösterilmiyor; (a)/(b) için harcanacak emek ancak ön kapıyı eski tasarıma döndüren ayrı bir ürün kararıyla görünür olur; (2) dürüst ön kapı zaten yeni tasarımda (`/giris`) — düzeltilmesi gereken vaatler orada (Açık soru 2); (3) İ1 hedefi en küçük değişiklikle ve geri dönüş riski olmadan (uydurma veri pakette kalmaz) karşılanır; (4) M7 (eski kabuk/ölü kod). Kullanıcı landing'in yaşamasını isterse (a) önerilir; (b) yalnız (a)'nın üzerine ve yalnız toplu gözlemle.

## Kapsam / Kapsam dışı
**Kapsam ((c) için)**
1. `components/LandingPage.tsx` silinir.
2. `app/page.tsx`: `LandingPage` içe aktarımı ve "AI Destekli Sinyal Analizi" metadata'sı kalkar; sayfa `redirect('/giris')` döner (oturumlu kullanıcıyı `/giris` → `/bugun` zaten `middleware.ts:31` taşır).
3. `lib/__tests__/fixtures/bilinen-ihlaller.json`: `"components/LandingPage.tsx": 7` satırı silinir.
4. **Önerim:** `app/api/ticker/route.ts` silinir — tek tüketicisi `LandingPage.tsx:620`; geride sahipsiz, kimliksiz, 14 Yahoo isteği yapan bir uç kalmasın (G2'deki "sahipsiz uçlar" ilkesiyle aynı). `docs/GUVENLIK.md` dış tüketiciler tablosunda yok. (Açık soru 3.)
5. **Önerim:** `app/globals.css`'ten yalnız Landing'in kullandığı sınıflar silinir: `ticker-track`, `side-label`, `orb-1/2/3`, `scan-line`, `stat-number`, `gradient-text-animated`, `glow-btn`, `card-glow`, `dot-grid`, `gradient-text` (app/ ve components/ içinde Landing dışı kullanım 0 — grep, 2026-12-13). Geliştirici silmeden önce yeniden grep'ler.
6. e2e smoke'a `/` → `/giris` yönlendirme testi.
7. Envanter/özet durum notları (Görev tamamlama kuralı).

**Kapsam dışı**
- `/giris`, `/kayit` vaatleri (Açık soru 2 — kullanıcı D-1'e katarsa kapsam 8. madde olur).
- `Footer.tsx` ve diğer eski ekranlardaki "15 dk gecikmeli" metni; `/api/commodity` (başka tüketicisi var: `app/sektorler/SektorlerClient.tsx`).
- İlke tarayıcısının "Pozitif/Zayıf/Karar" yeniden adlandırmalarını yakalayacak şekilde genişletilmesi (ayrı iş; taban büyür, D-3/D-5 ile birlikte ele alınmalı).
- Middleware'in kök yönlendirme davranışı (değişmez).

**Kapsam ((a) seçilirse, (c) yerine)** — iddialar tablosundaki her satırın "Öneri" sütunu uygulanır; `MOCK_SIGNALS`/`SignalRow`/bölüm 3/bölüm 5 silinir; sayılar `lib/landing-iddialari.ts` (yeni, saf) içinden `BIST_SYMBOLS.length` ile türetilir; `MARKET_ITEMS_STATIC` kalkar; kaynak+tarih görünür; `YasalFeragat` eklenir; middleware kararı Açık soru 1'e bağlıdır.

## Veri kaynakları
| Alan | Kaynak (route/fonksiyon/tablo) | Var mı? | Kanıt |
|---|---|---|---|
| Evren sayısı (619) | `BIST_SYMBOLS` | Var | `types/index.ts:137,271`; `.length === 619` |
| Sinyal tipi sayısı | `detectAllSignals` içindeki satır içi metinler | Var ama dışa açık liste **YOK** | `lib/signals.ts:1940-1962` (22) |
| "%95 hacim kapsamı" | BIST toplam işlem hacmi | **YOK** | Kodda kaynak yok |
| Tarama zamanları | `vercel.json` scan-cache | Var | `30 4`, `0 9`, `50 14` UTC, `1-5` |
| Kayan bant fiyatları | `GET /api/ticker` → `fetchOHLCV` (Yahoo) | Var | `app/api/ticker/route.ts:13-38`; tek tüketici `LandingPage.tsx:620` |
| Piyasa şeridi | `GET /api/commodity` → `fetchAllCommodities` | Var (`asOfDate` dahil) | `app/api/commodity/route.ts:7-12`, `lib/commodity.ts:25,132` |
| Gözlem (yalnız b) | `GET /api/bugun` → `scan_cache` + `buildOzet` | Var | `app/api/bugun/route.ts:37-116`, `lib/bugun-ozet.ts:75-83,157-200` |
| "Aktif sinyaller", başarı oranı, güven | — | **YOK** (sabit dizi) | `LandingPage.tsx:42-49` |
| Sicil (AL/SAT için) | `SICIL_DEFTERI` | Karar kaydı **YOK** | `lib/sicil.ts:77-82` (yalnız `fon-sert-dusus`) |

## İlke riskleri
- **İ1:** Sicilsiz AL/SAT + "Pozitif/Zayıf/Karar/Güven" yeniden adlandırması → (c) dosyayı kaldırır; (a)/(b)'de hiçbir yön/hüküm metni kalmaz (kabul 3).
- **İ3 / D29:** Uydurma başarı oranları ve n 11-20 oranlar, sabit yedek piyasa fiyatları → (c) kaldırır; (a)/(b)'de sabit yedek yok, veri yoksa "veri yok".
- **İ2:** Kayan bant ve piyasa şeridinde kaynak/tarih yok → (c) kaldırır; (a)/(b)'de "Yahoo · <tarih/saat> · gecikmeli olabilir".
- **İ5:** "Hemen başla", uydurma veriyi bulanıklaştırıp kayda yönlendirme, "gerçek zamanlı/canlı/anlık" → (c) kaldırır; (b)'de tek hisse "tavan yakın" gözlemi FOMO yemi → yalnız toplu gözlem.
- **İ6:** "AI Kararı", "AI SIGNALS", metadata "AI Destekli Sinyal Analizi" → (c) kaldırır.
- **İ8:** `YasalFeragat` yok → (c)'de sayfa yok; (a)/(b)'de eklenir.
- **İ9:** Edge/performans iddiası eklenmiyor (kaldırılıyor) → istatistik denetçisi gerekmez.
- **Kalan risk (kapsam dışı ama aynı ilke):** `/giris` ve `/kayit` "Kişiselleştirilmiş AI sinyalleri" (İ6; sinyaller kural tabanlı), "Gerçek zamanlı BIST verisi" (İ2/İ5; Yahoo gecikmeli), "Risk profiline göre model portföyler" (var olmayan özellik) — `GirisScreen.tsx:159,163,167`, `KayitScreen.tsx:137,141,145`. Oturumsuz ziyaretçinin bugün gördüğü tek pazarlama metni budur.

## Güvenlik yüzeyi (route → yetki sınıfı)
- `/` (`app/page.tsx`) → herkese açık; içerik yok, yönlendirme. Middleware değişmez.
- `/api/ticker` → bugün herkese açık okuma (sınıf yazılı değil, rate limit yok, 14 Yahoo isteği / CDN kaçırma) → **silinir** (Önerim). Silme bir route değişikliği olduğu için güvenlik denetçisi kısa koşar.
- Auth, env, DB, bağımlılık değişikliği yok.
- (b) seçilirse: `/api/bugun` herkese açık okuma — route başlığına sınıf yazılır; yeni route yok.

## Kabul ölçütleri
(c) için; (a)/(b) seçilirse 9-12 de geçerli.
1. `components/LandingPage.tsx` yok; `grep -rn "LandingPage" app components lib` → 0 satır.
2. `bilinen-ihlaller.json` `I1` nesnesinde `components/LandingPage.tsx` anahtarı yok; İ1 toplamı **268 → 261**, dosya sayısı **42 → 41**; `npm test` yeşil (repo tabanı testi "eksik" ya da "fazla" vermez).
3. `app/page.tsx` hiçbir bileşen render etmez, `next/navigation` `redirect('/giris')` çağırır; dosyada "AI Destekli" metni yok.
4. Yerel dev, oturumsuz: `curl -sI http://localhost:3000/` → `307` ve `location: /giris`. Oturumlu (`E2E_EMAIL/E2E_PASSWORD` varsa): `/` → `/bugun`; yoksa rapora **"doğrulanamadı"** yazılır.
5. `e2e/04-sayfa-sagligi.spec.ts`'e test: `page.goto('/')` sonrası `page.url()` `/giris` ile biter.
6. (Önerim kabul edilirse) `app/api/ticker/route.ts` yok; `grep -rn "api/ticker" app components lib` → 0; yerelde `GET /api/ticker` → 404.
7. (Önerim kabul edilirse) madde 5'teki CSS sınıflarının her biri için `grep -rn "<sınıf>" app components` → 0 satır.
8. `npx tsc --noEmit` ve `npm run build` yeşil.
9. `docs/denetim/2026-12-ozet.md` D-1 satırı ve `2026-12-durustluk-envanteri.md` bulgu 1 / tablo B `/` satırı "✅ TAMAMLANDI (tarih) — sayfa kaldırıldı; 2026-09-09'dan beri erişilemezdi" notunu alır.

(a)/(b) seçilirse ek ölçütler:
10. `taraKararEtiketi(LandingPage.tsx)` → 0; ek birim testi dosyada `MOCK_`, `'Pozitif'`, `'Zayıf'`, `>Karar<`, `>Güven<`, `AI Kararı`, `1 karar` geçmediğini doğrular.
11. Birim testi: `lib/landing-iddialari.ts` `hisseSayisi === BIST_SYMBOLS.length` (619); `LandingPage.tsx` metninde `\b295\b`, `7/24`, `%95`, `gerçek zamanlı`, `canlı`, `anlık` (büyük/küçük harf duyarsız) literal'i yok.
12. Yerel dev (middleware değişikliği onaylanmışsa): `/api/commodity` kapalıyken (ağ bloklanarak) piyasa şeridi "veri yok" gösterir, sabit sayı göstermez; şerit "Yahoo · <asOfDate>" taşır; sayfada `YasalFeragat` görünür. (b) için: `taramaGunu` bugün değilse "son tarama: <tarih>" görünür; tek hisse sembolü listelenmez.

## Etkilenen dosyalar
- Silinir: `components/LandingPage.tsx`, (Önerim) `app/api/ticker/route.ts`
- Değişir: `app/page.tsx`, `lib/__tests__/fixtures/bilinen-ihlaller.json`, `e2e/04-sayfa-sagligi.spec.ts`, (Önerim) `app/globals.css`, `docs/denetim/2026-12-ozet.md`, `docs/denetim/2026-12-durustluk-envanteri.md`, `CLAUDE.md` "Güncel durum"
- `changelog.json`: ziyaretçiye görünen değişiklik yok → giriş gerekmez (Önerim); kullanıcı isterse patch.

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **Seçenek:** (c) eski landing'i tamamen kaldır (Önerim) / (a) dürüst "ne yapar" sayfası olarak yaşat / (b) (a) + toplu gerçek gözlem? (a) veya (b) ise: oturumsuz ziyaretçinin ön kapısı `/giris`'ten bu sayfaya mı dönsün (`middleware.ts:39-41` değişir)? Dönmezse (a)/(b) kimseye görünmez.
2. **`/giris` ve `/kayit` vaatleri D-1'e katılsın mı?** Bugün oturumsuz ziyaretçinin gördüğü tek pazarlama metni: "Kişiselleştirilmiş AI sinyalleri", "Gerçek zamanlı BIST verisi", "Risk profiline göre model portföyler" (`GirisScreen.tsx:159,163,167`, `KayitScreen.tsx:137,141,145`). Katılırsa bu metinlerin yerine ne yazılacağı da sizin kararınız (Önerim: "Kural tabanlı tarama, AI ile sade açıklama" · "BIST verisi, ~15 dk gecikmeli (Yahoo)" · üçüncü madde kaldırılır ya da var olan bir özellik, ör. "Fon ve portföy takibi").
3. **`/api/ticker` silinsin mi?** Kod içinde tek tüketici Landing; repo dışı bir tüketici (Make.com, harici widget) olup olmadığını yalnız siz/Vercel logları gösterebilir (son 30 günde `/api/ticker` çağrısı var mı?).

---
Müdür görüşü bekleniyor: borsa + yazılım.

## Müdür görüşleri ve kesinleşen kapsam (2026-12-13)

| Müdür | Karar | Özet |
|---|---|---|
| bistai-borsa-muduru | DÜZELT | (c) doğru; ama ziyaretçinin gerçekte gördüğü ön kapı `/giris`/`/kayit` ve karşılama ekranı — kapsam oraya genişlemeli |
| bistai-yazilim-muduru | DÜZELT (küçük) | (c) silme kapsamı grep ile doğrulandı; e2e ölçütü, CSS keyframe artıkları ve envanter listesi düzelmeli; yeniden müdür turu gerekmez |

Ana oturum doğruladı: `middleware.ts:39-41` (`/`→`/giris`), `KarsilamaScreen.tsx:20-22` (`~%14/~%26/~%41/yıl`).
Envanter ve özet düzeltmesi (Landing "potansiyel") ana oturum tarafından hemen yapıldı.

Bu bölüm, yukarıdaki metinle çelişen yerlerde geçerlidir:

1. **Önerilen seçenek (c):** `components/LandingPage.tsx` + `app/api/ticker/route.ts` silinir; `app/page.tsx` yalnız `redirect('/giris')`
   (middleware varken gözlenemeyen savunma katmanı; repoda yerleşik desen). (a)/(b) yalnız kullanıcı ön kapıyı değiştirmek isterse.
2. **`/api/ticker` maliyeti düzeltmesi:** `revalidate = 300` statik GET + ISR — en çok 5 dakikada bir yenilenir ("her CDN kaçırmada 14 istek" değil).
   Repo dışı tüketici bilinmiyorsa silinir; en kötü sonuç zararsız 404. Vercel log saklama süresi 30 günü göstermez.
3. **CSS:** 12 sınıf (`orb-1/2/3` ayrı) + yalnız onların kullandığı 7 keyframe (`orb-float-1/2/3`, `glow-pulse`, `ticker-scroll`,
   `gradient-shift`, `scan`; `app/globals.css:65-181`). Ölçüt 7 `grep -w` ile keyframe adlarını da kapsar (`gradient-text` yanlış eşleşmesin).
4. **Kapsam 8 — ön kapı vaatleri** (`GirisScreen.tsx:159,163,167`, `KayitScreen.tsx:137,141,145`): kanıtlanabilir metin —
   örn. "Kural tabanlı tarama, yapay zekâ ile sade açıklama" · "Gecikmeli BIST verisi (Yahoo); tarama hafta içi günde 3 kez" ·
   "Fon ve portföy takibi". "~15 dk" yazılmaz (kodda kanıtlanamıyor). Birim testi: iki dosyada "Gerçek zamanlı",
   "Kişiselleştirilmiş AI sinyal", "model portföy" geçmez.
5. **Kapsam 9 — karşılama getiri rakamları** (`KarsilamaScreen.tsx:20-22`, gösterim `:135`): rakamlar kalkar; yerine yalnız
   dalgalanma/kayıp toleransı tanımı. Birim testi: dosyada `%…/yıl` kalıbı yok. (`risk_profile` yalnız yazılıyor, okunmuyor — bilgi.)
6. **Kapsam 10 — kök metadata** (`app/layout.tsx:31,56,62,89`, `app/kayit/layout.tsx:5`): "AI Destekli Sinyal Analizi" →
   "Kural tabanlı BIST taraması, yapay zekâ ile açıklama" yönünde (İ6).
7. **Ölçüt 5 (e2e) yeniden:** oturumsuz bağlam `test.use({ storageState: { cookies: [], origins: [] } })`, `page.goto('/')` → URL `/giris`
   ile biter; setup projesine bağımlı olmadan koşturulabilir olmalı. Kimlik bilgisi/ortam yoksa rapora "doğrulanamadı".
8. **Ölçüt 4 notu:** `curl -sI localhost:3000/` → 307 `/giris` middleware'i ölçer; `page.tsx` redirect'i kod incelemesi + tsc + build ile.
9. **Etkilenen dosyalara ek:** `docs/denetim/2026-12-mimari-envanteri.md` — K5 (`:141`) ✅, eski kabuk listesi (`:72`) `/` çıkar,
   M1 notu (`:45`) `@supabase/ssr` 3→2, M3 listesi (`:58`) `LandingPage.tsx 1036` düşer. Ölçüt 9 bu envanteri de kapsar.
10. **Denetçiler:** dürüstlük (metin değişiyor) + mimari + güvenlik (route siliniyor; dar kapsam) + doğrulayıcı. İstatistik gerekmez.
11. **changelog.json:** ziyaretçiye görünen metin değiştiği için patch girişi gerekir.
12. **Kapsam dışı, envantere:** `app/sitemap.ts:11-16` `/` öncelik 1.0 (307 dönen adres) ve `sitemap.ts:4`/`public/robots.txt`
    alan adı `investableedge.vercel.app` (canlı `bistai.vercel.app`) — kullanıcı isterse bu işe tek satırlık ek.

**Kullanıcıya sorular (öneriyle):**
1. Eski landing + `/api/ticker` silinsin mi (c)? — **Öneri: evet.**
2. Kapsam 8–10 (giriş/kayıt vaatleri, karşılama getiri rakamları, metadata) bu işe katılsın mı? — **Öneri: evet** (hepsi metin, toplam S).
3. Sitemap/robots alan adı düzeltmesi bu işe eklensin mi? — Öneri: evet, tek satır.
