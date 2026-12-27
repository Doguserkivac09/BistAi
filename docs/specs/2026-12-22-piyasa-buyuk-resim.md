# Piyasa "Büyük Resim": dünya haberi ↔ varlık ↔ sektör bağlantıları
> 2026-12-22 · Durum: **✅ TAMAMLANDI (2026-12-22) — Faz 1b rev.4: uygulandı, iki müdür ONAY; route istisnası (mimari M7) ve okuma hatası davranışı kabul 12, B4, B6'ya işlendi** · rev.3: saklama resmi 365 gün (kullanıcı) · Faz 1a ONAYLANDI (rev.3) ve ✅ canlıda (PR #42) · Faz 1b kullanıcı kararları alındı · İsteyen: kullanıcı (sözlü, 2026-12-22) · Okuma tabanı: `origin/main` `3a37985`
> İlgili: `docs/specs/2026-12-20-dunya-gundemi.md` (rev. 5, onaylı; Faz 1a canlıda, Faz 1b kararı 7 günlük ölçüme bağlı)

## Amaç
Kullanıcı: Dünya sekmesindeki haberler "o sayfada kalıyor"; Emtia, döviz, Sektörler, Gündem ve Dünya birbiriyle bağlantılı
ama ayrı ayrı gösteriliyor. **Kim için:** BIST yatırımcısı; büyük resmi kaçıran kullanıcı. **Ne:** (1) her resmi dünya
haberinin **konusunu** (petrol, altın, dolar, ABD faizi) göstermek; (2) Piyasa'yı "Büyük resim → varlık sınıfları → ayrıntı"
hiyerarşisine çevirmek; (3) bağlantıyı iki yönlü kurmak (haber kartında konu rozeti, varlık kartında ilgili haber).
**Ne değil:** "bu haber → X yükselir" ekranı (DENEY-DEFTERI: 16 hipotez, 0 doğrulandı).
**Beklenti (açıkça):** Faz 1'in haber kaynağı **yalnız 4 resmi akış** (Fed, ECB, AB Komisyonu, EIA). Petrol/altın/jeopolitik
haberlerin çoğu (OPEC, savaş, ambargo) bu akışlarda yok; onlar dünya spec'inin **Faz 1b (GDELT)** kararına bağlı. Kullanıcı
Faz 1'de rozetli haber sayısını az görecek; ekran bunu "kaynak: yalnız resmi açıklamalar" diye yazar.

## Bugün nasıl çalışıyor (dosya:satır)
- **Piyasa hub** `components/new/PiyasaScreen.tsx`: 3 sekme (`PiyasaSekmeleri.tsx:9-13`, varsayılan `sektorler` `:123`,
  `?tab=` derin bağlantısı `:125-127`) + ayrı sayfa Dünya (`/makro/dunya`). Sekmeler birbirine atıf yapmaz.
- **D-5 metinleri:** `:57` "Güçlü Pozitif"; `:187-188` "Risk-On/Off"; `:215-216` "Para girişi hızlanan sektörler";
  `:385` "Para girişi olan sektörler" — hepsi `perf20d − perf60d/3` fiyat ivmesi (`:193`), gerçek akış değil (envanter D-5).
  `:355` "Güç skoru: fiyat momentumu + makro uyumu"; makro uyum `lib/sectors.ts:38-48` elle yazılmış duyarlılıklar, ölçülmemiş.
- **Dünya Faz 1a:** her öğeye eklemede `varlik_gruplari` yazılır (`topla.ts:122`) ama upsert `ignoreDuplicates`
  (`depo.ts:167`) → sözlük genişleyince eski satırlar güncellenmez; sütun anon'a kapalı (migration `:204`, BM-1 testi
  `dunya-migration.test.ts:103-107`). Okuma ucu yalnız `baslik_gosterilir` taşır (`okuma.ts:11,96-103`); tazelik eşiği
  `TAZELIK_BAYAT_SAAT=12` (`okuma.ts:13`). Sözlükte `faiz_karari` bir **varlık grubu** kimliği (`varlik-sozlugu.ts:51`),
  `KATALOG_SURUMU=1` (`:11`).
- **Fixture kanıtı** (`lib/__tests__/fixtures/dunya-rss/`): Fed 3/3 başlık denetim/ceza/yorum çağrısı; ECB "Decisions taken
  by the Governing Council (in addition to decisions setting interest rates)" faiz kararı **değil**; EIA "diesel exports",
  "refineries" sözlükte yok; AB "attacks by Russia on commercial vessels" yalnız ülke eşleşir.
- **Haber etkisi** `lib/news-impact.ts`: tek hisse betimlemesi; `SICIL_DEFTERI`'nde kaydı yok (`lib/sicil.ts:77-86`, yalnız F3).

## Yön sorusu: neden "iyi/kötü" yok
Fed/ECB kararının piyasa yönü **sürprize** bağlı; konsensüs verisi **YOK** → "karardan sonra BIST ortanca %x" ters yönlü
sonuçların ortalaması olur. Yerine iki betimleyici ölçü (Faz 2–3, istatistik denetçisi zorunlu):
- **b1 — Olay günü oynaklığı:** "Son N karar günü XU100 ortanca |hareket| %a; diğer günler %b (n, aralık)". **Olay günü =
  kararın ardından ilk BIST kapanışı:** FOMC (TR 21:00 yaz / 22:00 kış) → sonraki işlem günü; ECB (TR 15:15/16:15, seans içi)
  → aynı gün. Tatil/yarım gün `lib/time-align.ts` `trTatilMi`/`trYarimGunMu` (`:96,102`). TCMB PPK (14:00) Faz 3 adayı.
- **b2 — Varlık→sabit sepet eş hareketi:** **Zaman hizalama:** Brent/vadeliler/ABD göstergeleri NY kapanışıyla, BIST 18:10'da
  kapanır → BIST günü t, dış gösterge t−1 NY kapanışıyla eşlenir (aynı gün eşleme önden bakma sayılır). Sepet getirisi
  **XU100'e göre göreli**. Sepetler **kanal kataloğuna bağlı sabit liste** (ör. Brent↔havayolu/rafineri); "en çok birlikte
  hareket eden 3 sepet" taraması **YOK** (çoklu karşılaştırma). Çıktı: korelasyon + %95 aralık + n + tarih; aralık 0'ı
  kesiyorsa "belirgin ilişki yok".
- Gerçek yön iddiası yalnız ileriye dönük: DENEY-DEFTERI'ne önce kayıt, yayın `SICIL_DEFTERI` + eşik sonrası (İ1, İ9).

## Kapsam / Kapsam dışı
**Kapsam:** Piyasa bilgi mimarisi; resmi haberlere olay türü + konu rozeti (okuma anında türetilir); varlık kartında ilgili
haber; D-5'in **yalnız PiyasaScreen gösterimi**; Faz 2 TEFAS kategori akışı + b2; Faz 3 b1.
**Kapsam dışı:** GDELT/yayıncı başlıkları (dünya Faz 1b) · Türk RSS ve Google News etiketlenmez/AI'a verilmez · KAP (D19) ·
yabancı takas, CDS, doğalgaz/EUR-TRY göstergesi, navlun (YOK) · yön/AL/SAT, hisse sıralaması · **`lib/sector-engine.ts` skor
davranışı ve diğer tüketicileri** (`SektorDetayScreen`, `SektorlerClient`, `lib/claude.ts`, `app/api/sectors`) — ayrı iş ·
`lib/sectors.ts` ↔ kanal kataloğu birleştirmesi (ayrı iş) · eski `/emtia-endeks`, `/sektorler` kaldırma (mimari envanter K1).

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| Resmi haber başlık/tarih/URL | `dunya_haberleri` (`resmi`), `/api/dunya-gundemi` | VAR | `okuma.ts:11,96` |
| Olay türü | — | **YOK** → yeni saf fn `lib/dunya-gundemi/olay-turu.ts` (kaynak + başlık) | — |
| Konu grupları | `varlik-sozlugu.ts` başlık eşlemesi, **okuma anında** `baslik_gosterilir`'den | Fonksiyon VAR, okuma ucunda YOK | `varlik-sozlugu.ts:91`, `okuma.ts:103` |
| Brent, altın, gümüş, bakır, USDTRY, DXY, US10Y, VIX, XU100 | Yahoo `MACRO_SYMBOLS`, `/api/macro` | VAR | `lib/macro-data.ts:50-61` |
| 20g değişim | `calculateTrend` | VAR | `lib/macro-data.ts:296-302` |
| XU100 USD bazlı değişim | XU100 / USDTRY (aynı kaynak, bölme) | Ham VAR, hesap YOK → yeni | `macro-data.ts:50-61` |
| Sektör sepet mumları (b2) | `scan_cache.candles_json` (60 mum) | VAR (60 gün sınırı) | dünya spec |
| Kanal kataloğu K01–K21 | dünya spec | Spec'te VAR, **kodda YOK** | dünya spec :205-233 |
| FOMC/ECB karar tarihleri (b1) | federalreserve.gov / ecb.europa.eu takvimleri | **YOK** → sabit liste + kaynak yorumu | — |
| Konsensüs/sürpriz | — | **YOK** | yön ölçümü kapsam dışı |
| Fon kategori akışı | `fund_prices.shares`×fiyat, `fund_meta.category_name` | Fon başına VAR (`lib/fund-flows.ts:65`), kategori toplamı **YOK** → yeni | `20260909_fund_prices.sql:22` |

## Bilgi mimarisi (öneri)
1. **Büyük resim** sekmesi — sayfa başı: *"Şeritler aynı dönemi gösterir; aralarında ölçülmüş bir ilişki iddia edilmez."*
   Dört şerit, her satır kendi kaynak + veri tarihi (İ2): *Varlıklar* (Brent, altın, USDTRY, DXY, US10Y, VIX, XU100 TL ve USD
   bazlı; 1g/20g) · *Dünyada son 7 gün* (olay türlü resmi haberler, konu rozetli) *(Faz 1b'de iki liste, sabit pencere yok — "Teknik tasarım (Faz 1b)" B2–B3; TEFAS şeridi Faz 2)* · *Fon yatırımcısının parası nereye gitti*
   (Faz 2) · *Sektörlerde ne oluyor* (fiyat ivmesi, "para akışı ölçülmedi").
2. **Varlık sınıfları:** Emtia & Döviz, Sektörler, Gündem (TR), Dünya — tek sekme satırı.
3. **Bağlantılar:** haber kartında "Konu: Petrol" rozeti (nötr renk; tıklanınca kart) · varlık kartında "ilgili resmi haber
   (7 gün)" · ilişki haritası/ok diyagramı Faz 3'e ve yalnız ölçülmüş kenarlarla.

## Teknik tasarım (Faz 1a)
- **Olay türü — ayrı ad alanı, kapalı union:** `type OlayTuru = 'karar' | 'tutanak' | 'konusma' | 'denetim' | 'veri' | 'diger'`.
  Varlık grubu kimlikleriyle (`faiz_karari` dahil) karışmaz. Kaynak başına kural (Fed/ECB/AB/EIA); bilinmeyen → `diger`.
  `denetim`/`diger` konu rozeti almaz.
- **Okuma anında türetme:** `okumaYaniti` (`okuma.ts:93`) her resmi öğe için `olay_turu` + `konular` alanını
  `baslik_gosterilir`'den saf fonksiyonla üretir. Migration, GRANT, kullanıcı SQL adımı **yok**; BM-1 testi aynen geçer;
  sözlük değişince eski satırlar da yeni kuralla görünür.
- **Sözlük:** EIA/AB terimleri eklenir (ör. "diesel", "refinery/refineries", "crude oil", "gasoline"); **genel terim
  yasak**: "fuel", "nuclear capacity", "energy" tek başına grup tetiklemez. `KATALOG_SURUMU` 1 → 2.
- **`grup → kart[]` sabit eşleme** (`lib/dunya-gundemi/konu-kart.ts`): `petrol→[Brent]`, `altin→[Altın]`, `metal→[Bakır]`,
  `fed→[US10Y, DXY]`, `tahvil_dolar→[US10Y, DXY]`, `ecb→[]`, … Gümüş/USDTRY/VIX/XU100 yalnız eşlemede açıkça adı geçen
  gruptan bağlanır. Karşılığı olmayan grup (ör. `gazze`, `nato`) **yalnız metin rozeti, bağlantı yok**. Tablo testle kilitli.

## Teknik tasarım (Faz 1b) — rev.2
> Kullanıcı kararları (2026-12-22, "Kararlar" 3) bağlayıcıdır. Bu bölüm "Bilgi mimarisi" 1'deki "Dünyada son 7 gün" şeridinin,
> "Fazlar"daki Faz 1b satırının ve aşağıdaki Faz 1b etkilenen dosyalar satırının yerine geçer. Kod: `origin/main` `5149773`.
> **rev.2 (2026-12-22):** yazılım müdürü DÜZELT D1–D8 + borsa müdürü DÜZELT (engelleyici: saklama 30 gün) işlendi.
> Değişiklik özeti bölüm sonunda "rev.2 değişiklik listesi"nde. **Resmi kayıt saklama: kullanıcı (b) seçti — yalnız resmi 365 gün (B3a).**

**Bugün (dosya:satır):** sekme anahtarları `sektorler|emtia|gundem` (`PiyasaSekmeleri.tsx:7-13`), Dünya ayrı sayfa bağlantısı
(`:33-37`); varsayılan `sektorler` (`PiyasaScreen.tsx:99`); `?tab=` yalnız mount anında bir kez okunur (`PiyasaScreen.tsx:101-105`,
boş bağımlılıklı `useEffect`) → `/makro?tab=emtia` açıkken AppShell'den `/makro?tab=gundem` ("Haberler", `AppShell.tsx:78`) ya da
`/makro` ("Sektör Analizi", `:72`) tıklanınca bileşen yeniden bağlanmadığı için sekme **değişmez** (bugünkü hata). Açılışta tüm
sekmelerin verisi çekilir (`:128-158`); `/api/sectors` ve `/api/movers` tek `allSettled`'da (`:128-138`), `/api/sectors`'ta `r.ok`
bakılmaz (500 → "veri yok" gibi görünür); canlı `/api/macro` ve `?history` tek `allSettled`'da (`:140-147`), ikisinde de `r.ok` yok.
`/api/dunya-gundemi` yalnız Emtia açılınca bir kez (`:160-176`). Dünya sayfası 7 günlük düz liste (`DunyaGundemiScreen.tsx:72`,
`ResmiAciklamalar.tsx:40-44`, `RESMI_GUN=7` `sabitler.ts:4`). Kart okuması 90 gün/1000 satır (`dunya-gundemi/route.ts:51-53`,
`okuma.ts:141-148`) — **ama resmi kayıt zaten en çok 30 gün tutulur** (aşağıda B3a). `PiyasaScreen.tsx` bugün 541 satır.

### B1. Sekme satırı, URL ve bağlantılar
- Sekmeler: **Büyük resim · Emtia & Döviz · Sektörler · Gündem · Dünya**. Kimlikler değişmez (`emtia` etiketi "Emtia & Döviz").
- **Sekme URL'den türetilir (D1).** Yeni `lib/piyasa-sekmeleri.ts`: `type PiyasaSekme = 'buyuk' | 'emtia' | 'sektorler' | 'gundem'`,
  `PIYASA_SEKMELERI` (sıra + etiket), `piyasaSekmesiCoz(x: string | string[] | null | undefined): PiyasaSekme` — dizi ise ilk eleman;
  `undefined`/`null`/boş dizi/bilinmeyen değer (ör. `'dunya'`, `'xyz'`) → `'buyuk'`. `PiyasaSekmeleri.tsx` sabitleri buradan alır
  (kendi listesi kalmaz).
- `PiyasaScreen`: `const tab = piyasaSekmesiCoz(useSearchParams().get('tab'))` — yerel `tab` durumu yok. Sekme tıklanınca
  `window.history.replaceState(null, '', '?tab=<k>')` (Next 14.1+ `useSearchParams` ile senkron); bu sürümde senkron değilse yedek
  `router.replace('/makro?tab=<k>', { scroll: false })`. Geliştirici hangisini kullandığını PR'da yazar.
- `app/(uygulama)/makro/page.tsx`: `useSearchParams` için ya sayfa `searchParams` alıp dinamik olur ya da `<Suspense fallback={<iskelet>}>`
  sarmalı. **`tab = null` + iskelet ara durumu ve mount-once `useEffect` (`PiyasaScreen.tsx:101-105`) kalkar.** Önerim: Suspense +
  iskelet (statik kabuk korunur); seçim geliştiricide, PR'da gerekçeyle.
- **`/makro/dunya` ayrı sayfa kalır** (yönlendirme yok; metadata/canonical ve "Nasıl çalışır" sayaçları orada; müdür kararı).
- `?tab` olmayan eski bağlantılar artık Büyük resim'e açılır. Sektör niyetli olanlar `/makro?tab=sektorler` olur:
  `BugunScreen.tsx:441,457`, `AppShell.tsx:72` ("Sektör Analizi"), `SektorDetayScreen.tsx:218` (Geri). Genel "Piyasa"
  bağlantıları (`AppShell.tsx:43`, `firsatlar/viop/ai-portfoyler/page.tsx` "sektör · emtia · gündem" notu → "büyük resim · emtia ·
  sektör · gündem") ve eski tasarım (`Footer`, `NavbarClient`, `DashboardClient`) `/makro` kalır.

### B2. Büyük resim sekmesi — üç şerit (TEFAS şeridi yok)
Sayfa başı not (tek cümle, sabit): *"Bu sekme varlık fiyatlarını, resmi kurum yayınlarını ve sektör fiyat hareketini yan yana
gösterir; her bölümün kaynağı ve tarihi kendi başlığında. Aralarında ölçülmüş bir ilişki iddia edilmez."* **TEFAS şeridi Faz 1b'de
hiç görünmez** (yer tutucu "yakında" bir vaattir; dünya spec BM-2 emsali). Her şerit kendi `durum: 'yukleniyor' | 'hata' | 'hazir'`
durumunu taşır; **hata ≠ boş** (hata "alınamadı", boş "veri yok"; kabul 9).

**(a) Varlıklar — kaynak: `macro_snapshots` günlük kaydı** (`/api/macro?history=true`, `app/api/macro/route.ts:68-105`; yazan cron
`cron/macro/route.ts:43-71`, hafta içi 06:00 UTC = 09:00 TSİ `vercel.json:4-5`). Satırlar: Brent, Altın, USD/TRY, DXY, ABD 10Y,
VIX, BIST 100 (TL), BIST 100 (USD bazlı). Sütunlar: son kayıt değeri + tarihi · **önceki kayda göre** · **20 kayıt önceye göre**.
**Neden snapshot (düzeltilmiş gerekçe):** kayıt **aynı anda** alınır ama göstergeler aynı anın fiyatı **değildir** — cron 06:00 UTC'de
Yahoo `regularMarketPrice` yazar (`cron/macro/route.ts:43-63`, `macro-data.ts:130`): **BZ=F, GC=F, DX-Y.NYB, USDTRY=X kayıt anındaki
işlem fiyatı; ^TNX, ^VIX, XU100.IS önceki kapanış** (o saatte piyasaları kapalı). Snapshot'ın getirisi: XU100/USDTRY aynı satırdan
bölünür ve kayıt tarihleri sabittir; "tam hizalı" iddiası yapılmaz. Kurallar:
- Şerit dipnotu (sabit): *"Kayıt 09:00 TSİ'de alınır. BIST 100, ABD 10Y ve VIX o anda önceki kapanıştır; Brent, altın, DXY ve
  USD/TRY kayıt anındaki işlem fiyatıdır."* BIST 100 (TL) satırında değer yanında "önceki kapanış". Brent ve Altın satır etiketinde
  "yakın vade kontrat" (BZ=F, GC=F vadeli).
- "1g/20g" yazılmaz; `fiyat-durumu.ts:3-5` emsali: kayıt sayısı ve tarihler yazılır (eksik gün atlanır, "20 gün" denmez).
- **Referans kayıt gösterge başına (D4):** "önceki" ve "20 kayıt önce" her gösterge için **kendi boş olmayan kayıtlarında** sayılır
  (`pointsOf` mantığı, `PiyasaScreen.tsx:225-226`); bir göstergede `null` olan gün o göstergeyi kaydırır, diğerlerini değil. Yeni saf
  fn `lib/piyasa/buyuk-resim.ts` `varlikSatiri(satirlar, alan)` → `{ son, onceki, yirmiOnce, n }` (her biri `{ tarih, deger }`).
- **Tarihler:** şerit başlığı ortak tarih çiftini yazar (çoğunluğun son ve 20-önce kayıt tarihi); **bir satırın tarihleri ortak
  başlıktan farklıysa satırda yazılır** (ör. "son 19 Ara · 20 kayıt önce 19 Kas"). Başlık: "Günlük kayıt · son kayıt <tarih> 09:00
  TSİ · Yahoo Finance".
- **XU100 USD** = `bist100 / usdtry`, yalnız **iki alanın birlikte dolu olduğu satırlar** (`buyuk-resim.ts`); referanslar bu süzülmüş
  seride sayılır. Değer sütununda sayı yerine "XU100 ÷ USD/TRY"; yalnız değişimler. Dipnot: *"Endeks önceki kapanış, kur ertesi
  sabah 09:00; ikisi aynı anın fiyatı değildir. BIST tatilinde ve hafta sonundan sonra değişimin bir kısmı yalnız kurdan gelir."*
- **ABD 10Y değişimi baz puan** (`(son − önceki) × 100`, "+15 bp"), yüzde değil (D9 birim). Diğerleri %. `us10y` değeri 0–20
  dışıysa (^TNX ölçek kayması) satır değeri yerine "veri hatası şüphesi", değişim gösterilmez (test).
- Değişim rakamları **nötr renk** (+/− işaretiyle; yeşil/kırmızı yok). _Not (2026-12-27): K1 kullanıcı kararıyla yerini aldı — gerçekleşmiş fiyat değişimi yeşil/kırmızı + işaret; bkz. `2026-12-27-tasarim-k1.md` "Kullanıcı kararları"._
- Göstergenin boş olmayan kaydı 21'den azsa "20 kayıt önceye göre" sütunu "yetersiz kayıt (n)"; hiç kayıt → "veri yok", 0 değil.
- Veri yükü: `/api/macro?history=true&days=40` tek çağrı. `MacroHistRow` tipine `dxy`, `us10y`, `vix` eklenir (D3; uç zaten seçiyor,
  `route.ts:89`). **Emtia 20 gün süzmesi (D3):** saf `sonGunler(satirlar, 20, simdi)` (`lib/piyasa/buyuk-resim.ts`); çapa sunucuyla
  aynı: `kesim = (UTC bugün − 20 gün).toISOString().slice(0,10)`, `snapshot_date >= kesim` **string karşılaştırması**
  (`app/api/macro/route.ts:80-85,93`). Emtia görünümü değişmez. 40 takvim günü ≈ 28 iş günü → 21 kayıt için yeterli.

**(b) Dünya — iki liste, kaynak: `/api/dunya-gundemi` yeni `gundem` alanı** (B3). Şerit başında: "Yalnız Fed, ECB, Avrupa Komisyonu
ve ABD EIA yayın başlıkları". Büyük resim'de kısa görünüm + "Tümü → Dünya" (`/makro/dunya`); Dünya sayfasında tam görünüm. Dünya
sayfasındaki 7 günlük `ResmiAciklamalar` listesi **iki listeyle değişir**; tazelik/bayat satırı aynen kalır.

**(c) Sektörler — kaynak `/api/sectors`** (`asOf` hesap anı, `eksik` sembol listesi; `sektorler-okuma.ts:27-29`). Şerit alt başlığı:
*"Her sektör temsilci n hisse, eşit ağırlıklı ortalama"* (`sektorler-okuma.ts:50-53` temsilci listesi, `sector-engine.ts:104-110`
eşit ağırlık; n sektör başına yanıttan). İki liste, ilk 3'er: **"Fiyatı hızlanan sektörler (para akışı ölçülmedi)"** — tanım satırı
*"20 günlük getirisi pozitif ve 60 günlük ortalama hızının üstünde"* (`perf20d > 0` ve `perf20d − perf60d/3 > 0`) — ve "20 işlem
gününde en çok düşen" (`perf20d`). İvme hesabı `PiyasaScreen.tsx:188-191`'den saf fn'e çıkar (`lib/piyasa/sektor-ivme.ts`); Sektörler
sekmesi ve şerit aynı fn'i kullanır. `compositeScore`/`signal`/güç skoru **kullanılmaz**. `eksik.length > 0` → "n hissenin verisi
alınamadı". "Sektörler →" `?tab=sektorler`.

### B3. Dünya listeleri — pencere, tür sırası, konu gruplaması
**B3a. Pencere — gerçek saklamadan (ENGELLEYİCİ düzeltme).** Resmi kayıt **30 günden uzun tutulmaz**: `SAKLAMA_GUN = 30`
(`lib/dunya-gundemi/saklama.ts:5`), `topla.ts:116-118` 30 günden eski resmi öğeyi kaydetmez, `depo.ts` saklama temizliği siler.
Canlı SELECT (borsa müdürü, 2026-12-22): resmi 50 satır, en eski 2026-11-24, en yeni 2026-12-21; tablo 224 kB. Bu yüzden
"Taranan: son 90 gün" **yanlıştır**; pencere metni sabitten değil **okunan satırların en eski `haber_zamani`'ndan** yazılır:
- Başlık: *"<en eski kayıt tarihi>'nden bu yana kaydedilen yayınlar"*; satır sınırı dolduysa *"son 1000 resmi kayıt (en eski
  <tarih>)"* (`kartHaberleri.sinir` mantığı).
- Yanıt alanı `pencereGun` yerine **`enEski: string | null`** (taranan resmi satırların en eski zamanı; satır yoksa `null` →
  "kayıtlı resmi yayın yok").
- **Faz 1a'daki aynı hata bu işte düzeltilir:** `kartHaberleri.pencereGun = KART_HABER_GUN (90)` (`okuma.ts:130-138`, `sabitler.ts:14`)
  Emtia kartında "son 90 gün tarandı" yazdırıyor (`IlgiliResmiHaber.tsx:21`). `kartHaberleri` de `enEski` döner; boş metin
  *"İlgili resmi haber yok (<tarih>'ten bu yana kaydedilen yayınlar tarandı)"*. `KART_HABER_GUN` sorgu sınırı olarak kalabilir, ekranda
  yazılmaz. (`okumaYaniti` çıktısında `kartHaberleri.pencereGun` → `enEski`; Faz 1a testi buna göre güncellenir — kabul 12 istisnası.)

**Saklama kararı — kullanıcı (2026-12-22): (b) "1 yıl sakla" (açık soru 6):**
- **(a)** 30 gün kalır; yalnız dürüst pencere metni (yukarıdaki). Ek kod yok. Sonuç: Fed (yılda 8) / ECB (yılda 8) kararı çoğu zaman
  pencerede bulunmaz; kademe 1 sık sık "… kararı yok" der.
- **(b)** Yalnız `kaynak_turu='resmi'` için saklama 365 gün: `topla.ts` süzgeci ve saklama temizliği resmi için ayrı sınır
  (`SAKLAMA_GUN_RESMI = 365`), GDELT/yayıncı 30 gün kalır. **Onaylı dünya spec'inin (`2026-12-20-dunya-gundemi.md` "Saklama")
  kuralını değiştirir.** Akışta bulunan 365 güne kadarki öğeler ilk koşuda geri gelebilir (`url` çakışması `ignoreDuplicates`, çift kayıt yok); bunlar AI kuyruğunda 36 saatten eski olduğu için `bayat` kapanır → bayat sayacında tek seferlik artış beklenir (AI maliyeti yok). Akış durumu `eski` artık "tüm öğeler 365 günden eski" demektir. Doğrulayıcı deploy sonrası ilk koşuda yazılan resmi satır sayısını SELECT ile not eder.
  Tablo büyümesi küçük (bugün 50 resmi satır / 30 gün). Güvenlik/veri denetçisi + saklama testleri (`dunya-saklama`) güncellenir.
- Önerim: (b) — kullanıcının "merkez bankası kararları en üstte" isteği 30 günlük pencerede çoğu gün boş kalır. **Her iki seçenekte de
  pencere metni gerçek en eski tarihten yazılır.** **Karar (b): Faz 1b işine dahil.** Okuma geri bakışı da buna uyar:
  `KART_HABER_GUN` (ve `gundem` okuması) 365 gün; satır sınırı `KART_HABER_SATIR = 1000` kalır (resmi ≈ 600 satır/yıl). Dünya spec'inin
  "Saklama" bölümüne "resmi kayıt 365 gün (kullanıcı, 2026-12-22; piyasa spec B3a)" notu düşülür. Testler: 31 günlük hikâyesiz
  GDELT silinir; 31 ve 364 günlük resmi kalır; 366 günlük resmi silinir; `topla` 31 günlük resmi öğeyi kaydeder, 366 günlüğü kaydetmez.

**Saklama uygulaması (rev.3, yazılım müdürü D-S1; borsa müdürü NOT 2):**
- Saf `saklamaSiniri(simdi, tur: 'resmi' | 'diger')` (`saklama.ts`): resmi 365, diğer 30 gün (`SAKLAMA_GUN_RESMI = 365`, `SAKLAMA_GUN = 30`).
  `topla.ts:116` resmi süzgeci `saklamaSiniri(simdi, 'resmi')` kullanır; `topla-ortam.ts` sahte deposu aynı imzaya uyar.
- `depo.saklamaAdaylari` **iki ayrı sorgu** yapar, her biri kendi 2000'lik penceresiyle: GDELT/yayıncı `.neq('kaynak_turu','resmi')`
  + 30 gün sınırı; resmi `.eq('kaynak_turu','resmi')` + 365 gün sınırı. İki sınır tek `.or()` içinde birleştirilmez (mevcut `.or()`
  ile çakışır). Mevcut `(kaynak_turu, haber_zamani)` dizini (`20261220_dunya_gundemi.sql:57`) yeterli; **migration yok**.
- Hikâyeye bağlı resmi satırda `baslik_ai_girdisi` NULL'laması da **365. günde** (resmi başlıkta `baslik_ai_girdisi` =
  `baslik_gosterilir`, erken NULL'lamanın gizlilik getirisi yok; tek sınır).
- Testler: 2000+ eski GDELT satırı ile 600 resmi satır birlikteyken GDELT temizliği resmi satırlar yüzünden kısalmaz; 31 günlük
  hikâyeye bağlı resmi satırın başlığı NULL'lanmaz.
- Dünya spec'i `2026-12-20-dunya-gundemi.md` "Saklama" (:272) ve kabul 16 (:732) güncellenir; `dunya-kuyruk.test.ts:45`
  (`SAKLAMA_GUN === 30`) korunur, yanına resmi 365 testi eklenir. Bu değişiklikler kabul 12'nin istisna listesindedir.
- **Emtia kartı (Faz 1a) penceresi 90 gün kalır** (borsa müdürü NOT 1, seçenek i): sorgu geri bakışı `KART_HABER_GUN = 365`
  (`gundem` için), kart süzgeci ayrı sabit `KART_ILGILI_GUN = 90`; kart boş metnindeki tarih max(`enEski`, şimdi−90 gün).
  Böylece aylar önceki bir yayın Altın/USD-TRY kartında "ilgili" diye durmaz; kart içeriği Faz 1a ile aynı kalır.

**Satır görünümü:** her satır tarihli; 1 günden eskiyse "N gün önce" — **istemcide `zaman`'dan hesaplanır** (D8; sunucu metni
`s-maxage=600` ile bayatlamasın; `IlgiliResmiHaber.tsx:63` emsali). Üst sınırlar sabit (D6, `sabitler.ts`): `GUNDEM_KADEME_SATIR = 5`,
`GUNDEM_KONU_SATIR = 5` — **"Konu eşleşmesi yok" grubu dahil** her kademe/grup bu sınıra kesilir; `adet` kesilmeden önceki sayıdır.
Kısa görünüm sabitleri: `GUNDEM_KISA_KADEME_SATIR = 2`, `GUNDEM_KISA_KONU = 5` (grup sayısı).

**Tür sırası (kullanıcının "önem sırası"):** `yayinci_kimligi` + `olay_turu` ile sabit kademe (sunucuda; istemcide kimlik yok):
1. **"Fed ve ECB para politikası kararları (TCMB bu kaynaklarda yok)"** (Fed/ECB · `karar`) — **her zaman gösterilir**; boşsa
   *"<en eski tarih>'ten bu yana kaydedilen yayınlarda Fed/ECB kararı yok"*; satır sınırı dolduysa (D7) *"son 1000 resmi kayıtta
   Fed/ECB kararı yok"*. **Kısa görünümde kurum başına en son karar** (Fed son 1, ECB son 1): Fed "FOMC statement" ve "implementation
   note" aynı karar için iki satır (`olay-turu.ts:20`) kısa görünümü doldurmasın. Tam görünümde tüm kararlar (≤5).
2. Merkez bankası tutanakları (Fed/ECB · `tutanak`)
3. Diğer kurum kararları (AB Komisyonu · `karar` — "adopts/agrees" de buraya düşer, `olay-turu.ts:38`; bu yüzden 1'den ayrı)
4. Konuşmalar (`konusma`) · 5. Veri yayınları (`veri`) · 6. Sınıflanamayan (`diger`) · 7. Denetim/ceza (`denetim`)

Kademe içinde en yeni önce; eşit zamanda kaynak sırası fed > ecb > ab_komisyonu > eia, sonra `id` (kararlı sıra; test). Boş kademe
(1 hariç) gizlenir. **UI'da "önem" kelimesi geçmez** (İ1/İ5): başlık *"Yayın türüne göre"*, alt satır *"Sıra yayının türüne göredir
(merkez bankası kararları önce); piyasa etkisinin büyüklüğü ölçülmedi."*

**Konuya göre:** grup = `konular` öğesi (Faz 1a, okuma anında). Bir haber birden çok konudaysa her grupta tekrar görünür. Grup
başlığı `konuAdi(grup)` + "(n kayıt)" — n taranan pencerede, betimleyici. Grup sırası: en yeni haberi en yeni olan önce; eşitlikte
`VARLIK_SOZLUGU` sırası. Konusuz haberler en sonda **"Konu eşleşmesi yok"**, alt satır "denetim ve sınıflanamayan yayınlar konu almaz".
Rozet bağlantısı Faz 1a `konuBaglantisi`; alt satır `KONU_NOTU`.

**Yanıt biçimi (eklemeli):** `gundem: { turSirasi: { kademe: 1..7; baslik: string; haberler: ResmiAciklama[] }[]; konular:
{ grup: string | null; adet: number; haberler: ResmiAciklama[] }[]; enEski: string | null; sinir: … | null } | null`, `okumaYaniti`
içinde `kartSatirlari`'ndan (`gundemListeleri(satirlar, simdi)`, `okuma.ts`; kart okuması başarısızsa `gundem: null` → "alınamadı").
**Yeni sorgu yok, `s-maxage=600` yeterli** (müdür teyidi). ~~`route.ts` diff'i boş~~ → rev.4: aşağıdaki DÜZELT notu. Alanlar yalnız `aciklama()`
(`okuma.ts:117-128`) çıktısından (BM2 açık kopya). ~~`resmi` (7 gün) alanı kalır, tüketicisi kalmaz → envanter (B9).~~ (rev.4: kaldırıldı, aşağıda)
**DÜZELT (2026-12-22, mimari M7):** `resmi` alanı ve onu besleyen 7 günlük `haberler` sorgusu kaldırıldı (tüketici yok; sorgu hata
verirse tüm uç 503 olup Dünya listeleri ve Emtia kartlarını düşürüyordu). Route diff'i boş kuralına mimari gereği istisna; yanıtın
geri kalanı ve yetki sınıfı değişmedi.

### B4. Veri yükü ve durumlar (D2)
Yeni uç **yok**. `PiyasaScreen.tsx:128-149`'daki ortak `allSettled`'lar **bölünür**; her uç **ayrı zincir**, **hepsinde `r.ok`**
kontrolü, durum `'yukleniyor' | 'hata' | 'hazir'` (hata ≠ boş):
- `/api/sectors` → Sektörler sekmesi + Sektör şeridi · `/api/movers` → Sektörler "hareketliler" (ayrı durum; biri düşünce diğeri çizilir)
- canlı `/api/macro` → Emtia kartları · `/api/macro?history=true&days=40` → Emtia "son 20 gün" + Varlıklar şeridi (Emtia'nın canlı ve
  geçmiş yükleme durumları ayrı; biri hata verince diğeri görünür)
- `/api/dunya-gundemi` → tek kez (`buyuk` ya da `emtia` ilk açılışında), Büyük resim + Emtia paylaşır
- `/api/haber`, `/api/kap` → Gündem (mevcut davranış; tembel yükleme ayrı iş)
Cache: `?history` `s-maxage=3600` (`cache-headers.ts:21`), `/api/dunya-gundemi` `s-maxage=600`, `/api/sectors` paylaşımlı önbellek 300 sn.

### B5. "Katalog sürümü satırda yok" notu — neyi engeller
**Dünya spec'inin GDELT Faz 1b geçiş ölçüsünü** engeller, bu UI'ı değil: ölçü DB'deki `varlik_gruplari`'nı okur
(`depo.ts:239-253`; yazım `topla.ts:122`, `ignoreDuplicates` `depo.ts:167`), v1/v2 satırları karışır. Büyük resim listeleri
konuyu her istekte `baslik_gosterilir`'den türetir (`olay-turu.ts:56-59`, `okuma.ts:117-128`) → sürüm karışması UI'a yansımaz.

### B6. Güvenlik yüzeyi
Route eklenmez/silinmez, yetki sınıfı değişmez: `GET /api/dunya-gundemi` herkese açık (RL 60/dk, `dunya-gundemi/route.ts:27`), yanıt
eklemeli (`gundem`; `kartHaberleri.pencereGun` → `enEski` değişimi), yeni alanlar zaten açık `baslik_gosterilir`'den. **rev.4:** `route.ts`
mimari M7 üzerine değişti: tüketicisiz `resmi` alanı + 7 günlük sorgu kalktı (yanıt daraldı; RL/anon/`HABER_SUTUNLARI`/önbellek aynı;
güvenlik 2. tur TEMİZ). Resmi kayıt okuması hata verirse uç artık 503 değil, 200 + `kartHaberleri: null`, `gundem: null`; tazelik
ve sayaçlar kalır, ekran "alınamadı" yazar. `GET /api/macro?history` herkese açık (RL 30/dk), yalnız istemcinin `days` değeri değişir. `/api/sectors` değişmez. `/makro`,
`/makro/dunya` herkese açık kalır. Migration/GRANT/env yok. Saklama (b, karar): cron yazma süzgeci + temizlik değişir (cron yetki
sınıfı aynı, `requireCron`); migration yok.

### B7. Kabul ölçütleri (Faz 1b)
1. **Sekme (D1):** birim testi `piyasaSekmesiCoz(undefined)`, `('xyz')`, `('dunya')`, `(['emtia','x'])` → `buyuk`, `buyuk`, `buyuk`,
   `emtia`; `([])`, `(null)` → `buyuk`. Sekme satırı sırası: Büyük resim · Emtia & Döviz · Sektörler · Gündem · Dünya (render testi,
   `dunya-ekran.test.ts:198` genişler); `PiyasaSekmeleri.tsx` kendi listesini tanımlamaz (kaynak testi). **Doğrulayıcı UI adımı
   (yerel dev):** `/makro?tab=emtia` açıkken AppShell "Haberler" → Gündem, "Sektör Analizi" → Sektörler sekmesi etkin olur; sekmeye
   tıklayınca adres çubuğu `?tab=<k>` olur; tarayıcı Geri bir önceki sayfaya/sekmeye döner (Sektör detayı → Geri → Sektörler).
2. `BugunScreen.tsx` iki sektör bağlantısı, `AppShell` "Sektör Analizi", `SektorDetayScreen` Geri → `/makro?tab=sektorler` (kaynak testi).
3. Varlıklar: kayıtlar `bist100=[10000, 11000]`, `usdtry=[40, 44]` → BIST 100 TL "+10,0%", USD bazlı "0,0%"; bir satırda
   `usdtry=null` → o satır USD serisinden düşer. `us10y` 4,20 → 4,35 → "+15 bp" (% yok); `us10y = 42` → "veri hatası şüphesi".
4. **Gösterge başına referans (D4):** 22 kayıt, ortadaki bir kayıtta `brent=null` → Brent'in "20 kayıt önce" tarihi kendi dolu
   kayıtlarında 20 geri (diğer göstergelerden bir gün önce) ve **o tarih Brent satırında yazılı**; diğer satırlar ortak başlık tarihini
   kullanır. Göstergenin dolu kaydı 21'den az → "yetersiz kayıt (n)"; boş seri → "veri yok"; yeşil/kırmızı renk yok.
5. **`sonGunler` (D3):** `simdi = 2026-12-22T03:00Z`, kayıtlar 2026-11-30…2026-12-22 → yalnız `snapshot_date >= '2026-12-02'` kalır;
   sunucu kesimiyle aynı (string karşılaştırma testi). Emtia "son 20 gün" satırı rev öncesiyle aynı görünür.
6. Tür sırası: Fed `karar` (20 gün önce) + EIA `veri` (dün) + AB `karar` (dün) → Fed kararı, AB kararı, EIA verisi. Aynı zamanlı Fed ve
   ECB kararı → Fed önce; aynı kaynak+zaman → `id` sırası. Kademe 1 başlığı "Fed ve ECB para politikası kararları (TCMB bu
   kaynaklarda yok)". **Kısa görünüm:** aynı gün Fed "FOMC statement" + "implementation note" + bir ECB kararı → kademe 1'de 2 satır
   (Fed en son 1, ECB en son 1).
7. **Sınırlar (D6):** kademe/konu başına en çok `GUNDEM_KADEME_SATIR`/`GUNDEM_KONU_SATIR`; 40 AB kararı + 1 ECB kararı → ECB kararı
   kademe 1'de; 12 konusuz haber → "Konu eşleşmesi yok" 5 satır, `adet = 12`. Konu: `['petrol','opec']` haber iki grupta; `denetim`
   haberi "Konu eşleşmesi yok"ta.
8. **Pencere (B3a):** en eski resmi satır 2026-11-24 → başlık "24 Kasım 2026'dan bu yana kaydedilen yayınlar" (metinde "90 gün"
   yok); hiç Fed/ECB kararı yok → kademe 1 "24 Kasım 2026'dan bu yana kaydedilen yayınlarda Fed/ECB kararı yok"; satır sınırı dolu
   (D7) → "son 1000 resmi kayıtta Fed/ECB kararı yok". Emtia kartı boş metni de `enEski`'den, "90 gün" yok (Faz 1a düzeltmesi).
   "N gün önce" istemcide `zaman` + `simdi`'den (10 gün önceki satır → "10 gün önce"; sunucu metni yok). `kartSatirlari` null →
   `gundem: null`, şerit "alınamadı".
9. **Durumlar (D2):** `/api/sectors` 500 → Sektör şeridi ve Sektörler sekmesi "alınamadı" (boş "veri yok" değil), hareketliler yine
   görünür; `/api/macro` canlı 500 → Emtia kartları "alınamadı", "son 20 gün" ve Varlıklar şeridi görünür; `?history` 500 → Varlıklar
   "alınamadı", Emtia kartları görünür. Yüklenirken her şeritte ayrı iskelet. Doğrulayıcı bir ucu bloklayarak dener.
10. Sektör şeridi `compositeScore`/"Güç skoru" içermez; "para akışı ölçülmedi", "temsilci n hisse, eşit ağırlıklı ortalama", ivme
    tanım satırı ve `asOf` yazılı; ivme fn'i Sektörler sekmesiyle aynı (`sektor-ivme.ts` birim testi).
11. Metinlerde "önem", "Güçlü", "Risk-On/Off", "Para girişi", "olumlu/olumsuz", yön fiili ("yükselir/düşer/baskı") yok; `YASAK_KALIPLAR`
    temiz; `bilinen-ihlaller.json` büyümez. TEFAS/"yakında" metni yok.
12. `okumaYaniti` yanıtında `gundem` eklenir; `kartHaberleri.pencereGun` → `enEski` dışındaki alanlar değişmez (istisnalar: saklama sabitleri/testleri ve dünya spec kabul 16, B3a rev.3); `lib/sector-engine.ts`,
    `supabase/migrations/` diff'i boş. **rev.4:** `app/api/dunya-gundemi/route.ts` istisna — yalnız `resmi` alanı/7 günlük sorgu kaldırıldı
    (mimari M7, güvenlik TEMİZ); okuma hatası 503 yerine `null` alanlar (B6).
13. **Boyut (D5):** yeni dosyalar ≤ 400 satır; `PiyasaScreen.tsx` ≤ 400 satır ve yalnız veri durumu + sekme + kompozisyon (hesap yok).

### B8. Etkilenen dosyalar ve denetçiler (D5)
- Yeni: `lib/piyasa-sekmeleri.ts`, `lib/piyasa/{buyuk-resim,sektor-ivme}.ts` (tüm hesap: `varlikSatiri`, `xu100Usd`, `sonGunler`,
  bp/% değişim, ivme), `components/new/piyasa/{BuyukResim,VarliklarSeridi,SektorSeridi,EmtiaSekmesi,SektorlerSekmesi}.tsx`,
  `components/new/dunya/DunyaListeleri.tsx` (iki sayfa ortak). Her yeni dosya ≤ 400 satır.
- Değişen: `components/new/PiyasaScreen.tsx` (yalnız veri durumu + sekme + kompozisyon, ≤ 400; Emtia ve Sektörler gövdeleri yeni
  dosyalara taşınır), `components/new/PiyasaSekmeleri.tsx`, `app/(uygulama)/makro/page.tsx` (Suspense ya da dinamik),
  `components/new/DunyaGundemiScreen.tsx`, `components/new/piyasa/IlgiliResmiHaber.tsx` (boş metin `enEski`),
  `lib/dunya-gundemi/{okuma,sabitler}.ts`, `components/new/{BugunScreen,AppShell,SektorDetayScreen}.tsx`,
  `app/(uygulama)/{firsatlar,viop,ai-portfoyler}/page.tsx` (not metni). Saklama (b, karar) ek: `lib/dunya-gundemi/{saklama,topla}.ts`,
  `depo.ts` temizlik, ilgili testler, dünya spec'ine not.
- Testler: `piyasa-buyuk-resim-faz1b.test.ts`, `piyasa-sekmeleri.test.ts`, `dunya-ekran.test.ts`, `dunya-okuma.test.ts`
  (`enEski`). `changelog.json` (minor), `CLAUDE.md`.
- **Denetçiler:** dürüstlük (sayfa notu, "Yayın türüne göre", Varlıklar dipnotları, pencere metni) · veri (kayıt anı/önceki kapanış
  ayrımı, XU100 USD hizası, bp birimi, gösterge başına referans, `sonGunler` çapası, `enEski`) · mimari (ortak `DunyaListeleri`,
  `PiyasaScreen` bölünmesi, satır sınırları) · güvenlik (kısa: yanıt genişlemesi BM2 açık kopya; saklama (b): iki sorgulu temizlik, yazma süzgeci) · doğrulayıcı
  (yerel dev: kabul 1 UI adımı, kabul 9 uç bloklama, `/makro/dunya`). İstatistik: gerekmez.

### B9. Notlar ve envanter (ayrı işler, bu işte yapılmaz)
- **NOT — cron yeniden çalıştırma:** `cron/macro` `snapshot_date = UTC bugün` ile upsert eder (`cron/macro/route.ts:40-45`); gün içinde
  elle yeniden çalıştırılırsa aynı tarihin satırı **ezilir** (09:00 değil o anın fiyatı olur). Dipnot "09:00 TSİ" bu durumda yanlış
  olur; Faz 1b'de ele alınmaz, işletim notu.
- **Envanter (veri):** `macro-data.ts:109,140` `fetchMacroQuote` `range=5d` ile `meta.chartPreviousClose`'u önceki kapanış sayıyor;
  Yahoo'da bu alan grafik aralığının başından önceki kapanış olabilir → Emtia "günlük %" ~5 seanslık değişim olabilir; ayrıca
  `macro-score.ts:153`'ü de besler. **Doğrulanmadı**, ayrı iş. Büyük resim snapshot kullandığı için etkilenmez.
- **Envanter (yazılım):** `/api/macro` `days` doğrulanmıyor (`parseInt` → NaN → geçersiz tarih → 500; `route.ts:81-83`) · AppShell
  `isActive` `?tab` içeren href'leri eşleştirmiyor (iki "Piyasa" öğesi aynı anda etkin/edilgin) · `/api/dunya-gundemi` `resmi` (7 gün)
  alanı Faz 1b sonrası tüketicisiz — ✅ Faz 1b DÜZELT'te kaldırıldı (2026-12-22, B3 notu).
- **Envanter (yazılım):** `components/new/dunya/ResmiAciklamalar.tsx` tüketicisiz (Dünya sayfası `DunyaListeleri` kullanır) — sil
  (testleri `dunya-ekran.test.ts`, `piyasa-buyuk-resim.test.ts`, `piyasa-buyuk-resim-duzelt.test.ts` ile birlikte; `RESMI_GUN` de
  yalnız onda kalır). `KonuRozetleri` kendi dosyasına taşındı, silme onu etkilemez.
- **Envanter (dürüstlük/yazılım):** Gündem sekmesinde `/api/haber` ve `/api/kap` hatası boş liste gibi görünüyor (eski davranış;
  hata ≠ boş, D2 deseni uygulanmalı).
- **Envanter (yazılım, M1):** `fmtPct`/`col` yardımcıları `EmtiaSekmesi.tsx` ve `SektorlerSekmesi.tsx`'te (ve başka ekranlarda) kopya.
- **Envanter (veri, Faz 2):** sektör şeridindeki "n hisse" istemcide `semboller`'den sayılıyor; motorun ortalamaya kattığı hisse
  sayısı (`sector-engine.ts` `symbolPerformances.length`) yanıta taşınmalı. Aynı işte 60 günlük veri yokluğu da yanıtta açık alan
  olmalı (şu an `perf60d` 0 → istemci "60 günlük veri yok" sayıyor, `lib/piyasa/sektor-ivme.ts` `altmisVerisiVar`).
- **Envanter (veri):** `us10y` ÷10 ölçek kaymasına alt eşik yok (`us10yGecerli` yalnız 0–20). Canlı SELECT 2026-12-22: `us10y`
  4,86–5,02 (yüzde), 40 günde 29 kayıt, null yok — kayma gözlenmedi; ÷10 kayması (0,49 gibi) 0–20 içinde kaldığı için yakalanmaz.
- **Envanter (veri, yan bulgu):** `macro-data.ts` `chartPreviousClose` (yukarıdaki madde) — Emtia "günlük %" ayrıca doğrulanmalı.

### rev.2 değişiklik listesi (müdür DÜZELT → bölüm)
Yazılım: D1 → B1, kabul 1 · D2 → B4, kabul 9 ("eager yüklemeler değişmez" cümlesi kalktı) · D3 → B2(a), kabul 5 · D4 → B2(a), kabul 4 ·
D5 → B8, kabul 13 · D6 → B3, kabul 7 · D7 → B3 kademe 1, kabul 8 · D8 → B3 satır görünümü, kabul 8 · `/makro/dunya` ayrı sayfa, `route.ts`
diff boş → B1, B3 · envanter → B9. Borsa: ENGELLEYİCİ saklama → B3a, kabul 8, açık soru 6 · Varlıklar gerekçesi + dipnotlar → B2(a) ·
satır tarihleri → B2(a), kabul 4 · sektör "temsilci n hisse" + ivme tanımı → B2(c), kabul 10 · kademe 1 başlığı + kurum başına son karar →
B3, kabul 6 · NOT'lar (yakın vade, ^TNX 0–20, cron ezme) → B2(a), B9 · `chartPreviousClose` → B9.

## Fazlar (her biri tek başına yayınlanabilir)
- **Faz 1a (AI yok, migration yok):** olay türü + sözlük genişletme + okuma yanıtına `olay_turu`/`konular` · Dünya kartında
  konu rozeti · Emtia kartında "ilgili resmi haber" · D-5 etiketleri (yalnız PiyasaScreen) · güç skoru makro uyumu gizlenir
  ya da "elle atanmış varsayım, ölçülmedi" etiketlenir.
- **Faz 1b (açık soru 4'e bağlı):** "Büyük resim" sekmesi + hiyerarşi; şeritler istemcide paralel yüklenir, her şerit
  bağımsız iskelet gösterir; `BugunScreen.tsx:441,457` bağlantıları `/makro?tab=sektorler` olur.
- **Faz 2:** TEFAS kategori akışı (önce) → b2 eş hareket. Cron precompute → `ai_cache`; istatistik denetçisi zorunlu.
- **Faz 3:** b1 olay günü oynaklığı (tarih listesi kaynakla) · TCMB PPK adayı · ölçülmüş kenarlarla ilişki görünümü ·
  dünya Faz 1b gelirse GDELT hikâyeleri aynı rozet sistemine.
- **Ölçüm hattı (yayın değil):** "fiyat şoku → sepet göreli getirisi" hipotezleri DENEY-DEFTERI'ne önceden kaydedilir;
  ayrılmış dönem tükendi, geriye dönük doğrulama sayılmaz; n ≥ 30 olay olmadan yön ekranı yok.

## TEFAS kategori akışı kuralları (Faz 2)
Başlık: **"Fon yatırımcısının parası nereye gitti (TEFAS, son N gün)"** — geçmiş zaman. Akım = pay adedi farkı × fiyat
(fiyat değişimi akım sayılmaz). Pencerede **yeni açılan, kapanan, birleşen, kategori değiştiren fonlar dışlanır**; **BES
hariç** (ayrı şerit ancak ayrı onayla). Para piyasası fonu girişi "risk iştahı/kaçış" diye yorumlanmaz, yalnız tutar yazılır.

## İlke riskleri
- **İ1:** rozet hüküm gibi okunabilir → dil "Konu: Petrol", nötr renk, yön kelimesi yok; "Güçlü Pozitif", "Risk-On/Off"
  Piyasa'dan kalkar; makro uyum ölçülmemiş varsayım olarak işaretlenir ya da gizlenir.
- **İ2:** her şerit ve varlık satırı kendi veri tarihini taşır; b2 "son 60 işlem günü, <tarih>".
- **İ3:** "para" yalnız TEFAS pay adedinden; fiyat ivmesi "para akışı ölçülmedi"; EUR/TRY, doğalgaz "gösterge yok".
- **İ5/İ7:** "petrol fırladı → havayolu çöker" yok; korelasyonda "birlikte hareket etti, neden-sonuç değil".
  **D29/D13:** n<30 olayda oran yok; 2 hisseli sepet "küçük sepet" etiketli.
- **İ6:** Faz 1–2'de AI yok.
- **İ9:** b1/b2 edge iddiası değil; cümleleri istatistik denetçisinden geçer.

## Güvenlik yüzeyi (route → yetki sınıfı, G1)
- `GET /api/dunya-gundemi` → **herkese açık**, değişmez (RL 60/dk). Yeni alanlar zaten açık `baslik_gosterilir`'den türetilir;
  GRANT değişmez, `varlik_gruplari`/`baslik_ai_girdisi` açılmaz.
- Faz 2 cron → **cron** (`requireCron` ilk deyim, D31). Yeni okuma ucu varsa herkese açık + RL + istek anında dış fan-out yok.

## Kabul ölçütleri
1. "Federal Reserve Board issues enforcement action…" → `olay_turu='denetim'`, `konular=[]`.
2. ECB "Monetary policy statement (with Q&A)" → `karar`; ECB "Decisions taken by the Governing Council (in addition to decisions
   setting interest rates)" → `diger` (negatif test). Hiçbir `olay_turu` değeri varlık grubu kimliği değildir (tip + test).
3. EIA "Global seaborne diesel exports…" → `konular` içinde `petrol`, Brent kartına bağlanır. "Operators plan to increase
   nuclear capacity…" → `petrol`/`nukleer` **yok**; başlıkta yalnız "fuel" geçen metin grup almaz.
4. `grup→kart` tablosu testle kilitli; eşlemesi olmayan grup bağlantısız metin rozeti üretir.
5. Brent kartı: konulu resmi haberlerin en yenisi en çok 3 tanesi tarih+kaynakla (karar 2); hiç yoksa "ilgili resmi haber yok".
6. PiyasaScreen'de "Güçlü Pozitif", "Pozitif", "Zayıf", "Risk-On", "Risk-Off", "Para girişi" metni yok; ivme listesi
   "(para akışı ölçülmedi)" taşır; "Güç skoru" açıklaması makro uyumu ya göstermez ya "elle atanmış varsayım, ölçülmedi"
   der. `lib/sector-engine.ts` diff'i boş.
7. İlke testi: yeni metinlerde `YASAK_KALIPLAR` ve "iyi etki/kötü etki/olumlu/olumsuz etkiler" yok; `bilinen-ihlaller.json` büyümez.
8. Okuma yanıtı: migration dosyası eklenmez; BM-1 testi değişmeden geçer; `KATALOG_SURUMU === 2`.
9. Bayatlık: dünya şeridi son veri alınan koşu > 12 saat (`TAZELIK_BAYAT_SAAT`) → "(bayat)"; diğer şeritler mevcut
   `veriYasiMetni` mantığı; veri yoksa "veri yok", 0 değil.
10. Faz 1b: şeritlerden biri hata verince diğerleri görünür; yüklenirken her şeritte iskelet; Bugün bağlantıları `?tab=sektorler`.
11. Faz 2 TEFAS: "pay sabit + fiyat değişti → akım 0" ve "pencerede yeni açılan fon → akıma girmez" testleri geçer; BES yok.
12. Faz 2 b2: dış gösterge t−1 NY kapanışıyla eşlenir (test); n<40 ortak gün → "ölçülemedi"; aralık 0'ı kesiyor → "belirgin
    ilişki yok" (sayı yok); sepet listesi sabit, sıralama yok.

## Etkilenen dosyalar
Faz 1a: yeni `lib/dunya-gundemi/{olay-turu,konu-kart}.ts`, `lib/dunya-gundemi/{varlik-sozlugu,okuma}.ts`,
`components/new/dunya/ResmiAciklamalar.tsx`, `components/new/PiyasaScreen.tsx` (Emtia kartı + D-5 metinleri), testler,
`changelog.json`. Faz 1b: "Teknik tasarım (Faz 1b)" B8. Faz 2: `lib/fund-flows.ts`, yeni cron + `vercel.json`, `DENEY-DEFTERI.md`. Her faz sonunda `CLAUDE.md`.

## Açık sorular (müdür görüşleriyle)
1. **"İyi/kötü" yerine** konu rozeti + mekanizma + b2 eş hareket + b1 oynaklık kabul mü? Önerim: evet. *Müdürler:* kabul,
   ama kullanıcıya **açıkça** söylenerek: istediği "iyi/kötü etki" etiketi bu spec'te yok, yalnız ileriye dönük ölçüm eşiği geçince gelir.
2. Onaylı dünya spec'i katalog yönlerini "baskı altında kalabilir · ölçülmedi" diye göstermeyi kabul etmişti. *Müdürler:*
   tek kural — **girdi değişkeninin yönü yazılabilir** (petrol ↑ → yakıt maliyeti ↑), **hisse/sektör fiyat yönü yazılmaz**.
   Bu onaylı dünya spec metnini değiştirir → kullanıcı onayı gerekir.
3. `lib/sectors.ts` duyarlılıkları ile kanal kataloğu tek katalogda birleşsin mi? *Müdürler:* evet, ayrı iş.
4. "Büyük resim" Piyasa'nın varsayılan sekmesi olsun mu? *Müdürler:* evet, şartıyla: Bugün'deki sektör bağlantıları
   `/makro?tab=sektorler` olur (kabul 10).
5. Faz 2'de TEFAS kategori akışı gösterilsin mi? *Müdürler:* evet, yukarıdaki başlık ve dışlamalarla, b2'den önce.
6. **Resmi kayıt saklama süresi (Faz 1b rev.2, borsa müdürü):** (a) 30 gün kalır + dürüst pencere metni, ya da (b) yalnız
   `kaynak_turu='resmi'` için 365 gün (onaylı dünya spec'inin saklama kuralını değiştirir). Ayrıntı B3a. **Karar (kullanıcı, 2026-12-22): (b) 1 yıl sakla.**

## Kararlar (kullanıcı, 2026-12-22)
1. Etki dili kabul: konu rozeti + iktisadi yol + ölçülmüş eş hareket + karar günü oynaklığı; hisse/sektör fiyat yönü yazılmaz (dünya spec'indeki "baskı altında kalabilir" dili de bu kurala uyar).
2. Varsayılan sekme sorusuna cevap: "Son 7 gün saçma olabilir" → sabit 7 günlük pencere Faz 1b tasarımında yeniden ele alınacak (kullanıcıyla netleştirilecek). Faz 1a'da Emtia kartındaki "ilgili resmi haber" penceresi sabit gün yerine **son N ilgili haber (en çok 3), her biri tarihli**; eski haberse tarihi açıkça görünür.
3. Faz 1b (Büyük resim sekmesi) kullanıcı netleştirmesinden sonra. **Kullanıcı (2026-12-22): dünya gündemi iki ayrı listede gösterilir — konuya göre gruplu ve önem sırasına göre (merkez bankası kararları en üstte); sabit "son 7 gün" penceresi yok.** **Kullanıcı (2026-12-22): Piyasa "Büyük resim" sekmesiyle açılır** (varsayılan sekme); BugunScreen sektör bağlantıları `/makro?tab=sektorler` olur.

## Notlar (Faz 1a DÜZELT, 2026-12-22)
- **Kart haberleri:** Emtia kartının ilgili resmi haberi, ana listenin (7 gün, en yeni 60) kesilmesinden ÖNCE, ayrı bir
  okumadan seçilir (`/api/dunya-gundemi` yanıtında `kartHaberleri`; aynı tablo, aynı `HABER_SUTUNLARI`, anon istemci;
  geri bakış `KART_HABER_GUN = 90`, satır sınırı `KART_HABER_SATIR = 1000`). Boş metin taranan pencereyi söyler; satır
  sınırı dolduysa "son N resmi kayıtta yok" der. Kartta gösterilen haber yine tarihli ve "N gün önce" ibareli.
- **Sözlük genişlemesi GDELT süzgecini de genişletir:** `varlik-sozlugu.ts` terimleri (diesel, refinery, "Federal Open
  Market Committee"…) `topla` başlık süzgecindeki `tetikleyiciVar` (`suzgec.ts`) için de geçerlidir; GDELT'ten kuyruğa
  alınan haber sayısı artabilir.
- **Katalog sürümü satırda yok:** `dunya_haberleri.varlik_gruplari` yazıldığı andaki sözlükle hesaplanır, satırda
  `KATALOG_SURUMU` tutulmaz → Faz 1b geçiş ölçüsü v1 ve v2 satırlarını karıştırabilir. **dünya spec Faz 1b (GDELT) kararı öncesi çözülecek** (Piyasa UI Faz 1b'yi engellemez, B5)
  (sürüm sütunu ya da ölçüde okuma anında yeniden türetme).
- **metal → copper:** `GRUP_KART.metal = ['copper']` bakır kartı Emtia sekmesinde yokken etkisizdir; bakır kartı eklenirse
  eşleme (çelik/alüminyum/demir cevheri de `metal` grubunda) gözden geçirilecek.
- **DXY:** Emtia sekmesinde yalnız "Makro göstergeler" sayısıdır (haber bölümü yok) → `fed`/`tahvil_dolar` rozetleri düz metin.
