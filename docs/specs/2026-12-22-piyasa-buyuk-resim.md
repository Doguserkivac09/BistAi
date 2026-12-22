# Piyasa "Büyük Resim": dünya haberi ↔ varlık ↔ sektör bağlantıları
> 2026-12-22 · Durum: ONAYLANDI Faz 1a (rev.3; yazılım müdürü ONAY; kullanıcı 2026-12-22: etki dili kabul) · Faz 1a ✅ canlıda (PR #42) · Faz 1b kararları alındı · İsteyen: kullanıcı (sözlü, 2026-12-22) · Okuma tabanı: `origin/main` `3a37985`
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
   bazlı; 1g/20g) · *Dünyada son 7 gün* (olay türlü resmi haberler, konu rozetli) · *Fon yatırımcısının parası nereye gitti*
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
`changelog.json`. Faz 1b: `PiyasaSekmeleri.tsx`, `components/new/piyasa/*` (bölme), `DunyaGundemiScreen.tsx`,
`BugunScreen.tsx`. Faz 2: `lib/fund-flows.ts`, yeni cron + `vercel.json`, `DENEY-DEFTERI.md`. Her faz sonunda `CLAUDE.md`.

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
  `KATALOG_SURUMU` tutulmaz → Faz 1b geçiş ölçüsü v1 ve v2 satırlarını karıştırabilir. **Faz 1b öncesi çözülecek**
  (sürüm sütunu ya da ölçüde okuma anında yeniden türetme).
- **metal → copper:** `GRUP_KART.metal = ['copper']` bakır kartı Emtia sekmesinde yokken etkisizdir; bakır kartı eklenirse
  eşleme (çelik/alüminyum/demir cevheri de `metal` grubunda) gözden geçirilecek.
- **DXY:** Emtia sekmesinde yalnız "Makro göstergeler" sayısıdır (haber bölümü yok) → `fed`/`tahvil_dolar` rozetleri düz metin.
