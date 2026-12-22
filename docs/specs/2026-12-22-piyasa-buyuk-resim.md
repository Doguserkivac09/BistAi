# Piyasa "Büyük Resim": dünya haberi ↔ varlık ↔ sektör bağlantıları
> 2026-12-22 · Durum: **Faz 1b teknik tasarım — müdür görüşü bekliyor** · Faz 1a ONAYLANDI (rev.3) ve ✅ canlıda (PR #42) · Faz 1b kullanıcı kararları alındı · İsteyen: kullanıcı (sözlü, 2026-12-22) · Okuma tabanı: `origin/main` `3a37985`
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

## Teknik tasarım (Faz 1b)
> Kullanıcı kararları (2026-12-22, "Kararlar" 3) bağlayıcıdır. Bu bölüm "Bilgi mimarisi" 1'deki "Dünyada son 7 gün" şeridinin,
> "Fazlar"daki Faz 1b satırının ve aşağıdaki Faz 1b etkilenen dosyalar satırının yerine geçer. Kod: `origin/main` `5149773`.

**Bugün (dosya:satır):** sekme anahtarları `sektorler|emtia|gundem` (`PiyasaSekmeleri.tsx:7-13`), Dünya ayrı sayfa bağlantısı
(`:33-37`); varsayılan `sektorler` (`PiyasaScreen.tsx:99`), `?tab=` beyaz listesi `PIYASA_SEKMELERI` (`:102-105`); açılışta
tüm sekmelerin verisi çekilir (`:128-158`), `/api/sectors` yanıtında `r.ok` bakılmaz (`:130`, 500 → "veri yok" gibi görünür);
`/api/dunya-gundemi` yalnız Emtia açılınca bir kez (`:160-176`). Dünya sayfası 7 günlük düz liste (`DunyaGundemiScreen.tsx:72`,
`ResmiAciklamalar.tsx:40-44`, `RESMI_GUN=7` `sabitler.ts:4`). Kart okuması 90 gün/1000 satır zaten her istekte yapılıyor
(`dunya-gundemi/route.ts:51-53`, `okuma.ts:141-148`).

### B1. Sekme satırı ve bağlantılar
- Sekmeler: **Büyük resim · Emtia & Döviz · Sektörler · Gündem · Dünya**. `PiyasaSekme = 'buyuk' | 'emtia' | 'sektorler' | 'gundem'`
  (kimlikler değişmez, `emtia` etiketi "Emtia & Döviz" olur). Varsayılan `buyuk`.
- `?tab=` beyaz listesi `PIYASA_SEKMELERI`'nden; listede olmayan değer (ör. `?tab=dunya`, `?tab=xyz`) → `buyuk`. Parametre
  okunana kadar `tab` `null` → içerik yerine iskelet (yanlış sekmenin bir kare görünüp istek atması önlenir). Sekme değişince
  `history.replaceState` ile `?tab=` güncellenir (Sektör detayından "Geri" doğru sekmeye döner).
- **`/makro/dunya` ayrı sayfa olarak kalır** (yönlendirme yok; metadata/canonical ve "Nasıl çalışır" sayaçları orada). Önerim
  bu, çünkü durum satırı + iki not + sayaçlar hub'a taşınırsa Büyük resim ağırlaşır. Alternatif: `?tab=dunya` + 308 → müdürler seçer.
- `?tab` olmayan eski bağlantılar artık Büyük resim'e açılır. Sektör niyetli olanlar `/makro?tab=sektorler` olur:
  `BugunScreen.tsx:441,457`, `AppShell.tsx:72` ("Sektör Analizi"), `SektorDetayScreen.tsx:218` (Geri). Genel "Piyasa"
  bağlantıları (`AppShell.tsx:43`, `firsatlar/viop/ai-portfoyler/page.tsx` "sektör · emtia · gündem" notu → "büyük resim · emtia ·
  sektör · gündem") ve eski tasarım (`Footer`, `NavbarClient`, `DashboardClient`) `/makro` kalır.

### B2. Büyük resim sekmesi — üç şerit (TEFAS şeridi yok)
Sayfa başı not (tek cümle, sabit): *"Bu sekme varlık fiyatlarını, resmi kurum yayınlarını ve sektör fiyat hareketini yan yana
gösterir; her bölümün kaynağı ve tarihi kendi başlığında. Aralarında ölçülmüş bir ilişki iddia edilmez."* ("Aynı dönemi gösterir"
cümlesi kalkar: şeritlerin dönemleri farklı.) **TEFAS şeridi Faz 1b'de hiç görünmez** — yer tutucu "yakında" bir vaattir
(dünya spec BM-2 emsali); Faz 2 onayında eklenir. Her şerit kendi `durum: 'yukleniyor'|'hata'|'hazir'` durumunu taşır, kendi
iskeletini gösterir; biri hata verince yalnız o şerit "alınamadı" der (kabul 10).

**(a) Varlıklar — kaynak: `macro_snapshots` günlük kaydı** (`/api/macro?history=true`, `app/api/macro/route.ts:68-105`; yazan cron
`cron/macro/route.ts:43-71`, hafta içi 06:00 UTC = 09:00 TSİ `vercel.json:4-5`). Satırlar: Brent, Altın, USD/TRY, DXY, ABD 10Y,
VIX, BIST 100 (TL), BIST 100 (USD bazlı). Sütunlar: son kayıt değeri + tarihi · **önceki kayda göre** · **20 kayıt önceye göre**
(başlıkta iki kaydın tarihleri). Neden canlı `/api/macro` değil: (i) yedi göstergenin hepsi aynı kayıt anında → tarih hizası
kendiliğinden (D8); (ii) XU100/USDTRY bölmesi aynı satırdan yapılır. Kurallar:
- "1g/20g" yazılmaz; `fiyat-durumu.ts:3-5` emsali: kayıt sayısı ve tarihler yazılır (eksik gün atlanır, "20 gün" denmez).
- **XU100 USD** = `bist100 / usdtry` aynı satırdan (yeni saf fn `lib/piyasa/buyuk-resim.ts`); iki alandan biri null olan satır
  seriden düşer. Değer sütununda sayı yerine "XU100 ÷ USD/TRY"; yalnız değişimler. Dipnot: *"09:00 kaydında endeks önceki
  kapanış, kur kayıt anıdır; BIST tatilinde endeks değişmez, kur değişir."*
- **ABD 10Y değişimi baz puan** (`(son − önceki) × 100`, "+15 bp"), yüzde değil (D9 birim). Diğerleri %.
- Değişim rakamları **nötr renk** (+/− işaretiyle; yeşil/kırmızı yok — USD/TRY'de "yukarı = iyi" okunmaz; Faz 1a DÜZELT 2 emsali).
- 21'den az kayıt → "20 kayıt önceye göre" sütunu "yetersiz kayıt (n)"; hiç kayıt → "veri yok", 0 değil. Şerit başlığı:
  "Günlük kayıt · son kayıt <tarih> 09:00 TSİ · Yahoo Finance".
- Veri yükü: Emtia'nın `days=20` çağrısı (`PiyasaScreen.tsx:143`) **tek `days=40` çağrısına** birleşir; Emtia yalnız son 20 takvim
  gününü kullanmaya devam eder (Emtia görünümü değişmez). 40 takvim günü ≈ 28 iş günü → 21 kayıt için yeterli.

**(b) Dünya — iki liste, kaynak: `/api/dunya-gundemi` yeni `gundem` alanı** (aşağıda B3). Şerit başında `KAPSAM_NOTU` kısaltması:
"Yalnız Fed, ECB, Avrupa Komisyonu ve ABD EIA yayın başlıkları". Büyük resim'de kısa görünüm (tür listesinde kademe başına 2,
konu listesinde ilk 5 konu × 2 haber) + "Tümü → Dünya" (`/makro/dunya`); Dünya sayfasında tam görünüm (kademe/konu başına 5).
Dünya sayfasındaki 7 günlük `ResmiAciklamalar` listesi **iki listeyle değişir**; tazelik/bayat satırı aynen kalır.

**(c) Sektörler — kaynak `/api/sectors`** (`asOf` hesap anı, `eksik` sembol listesi; `sektorler-okuma.ts:27-29`). Yalnız fiyat ivmesi:
"Fiyatı hızlanan sektörler (para akışı ölçülmedi)" ilk 3 + "20 işlem gününde en çok düşen" ilk 3, `perf20d` ile. İvme hesabı
`PiyasaScreen.tsx:188-191`'den saf fn'e çıkar (`lib/piyasa/sektor-ivme.ts`), Sektörler sekmesi ve şerit aynı fn'i kullanır.
`compositeScore`/`signal`/güç skoru **kullanılmaz** (makro uyumu ölçülmemiş varsayım). `eksik.length > 0` → "n hissenin verisi
alınamadı". "Sektörler →" `?tab=sektorler`.

### B3. Dünya listeleri — pencere, tür sırası, konu gruplaması
**Pencere (7 gün yerine):** mevcut kart okuması (90 gün, ≤1000 satır, `dunya-gundemi/route.ts:51-53`) — **yeni sorgu yok**. Yeni saf fn
`gundemListeleri(satirlar, simdi)` `okuma.ts`'te; `okumaYaniti` `kartSatirlari`'ndan `gundem` üretir (kart okuması başarısızsa
`gundem: null` → şerit "alınamadı", "yok" demez). Başlık taranan dönemi söyler: "Taranan: son 90 gün" ya da satır sınırı dolduysa
"son 1000 resmi kayıt (en eski <tarih>)" (`kartHaberleri.sinir` mantığı). Her satır tarihli; 1 günden eskiyse "N gün önce"
(`IlgiliResmiHaber.tsx:63` emsali). Sabitler `sabitler.ts`: `GUNDEM_KADEME_SATIR = 5`, `GUNDEM_KONU_SATIR = 5`.
Liste uzunluğu kademe/konu başına sınırlı olduğundan sık yayın yapan kaynak (AB, EIA) seyrek merkez bankası kararını itemez.

**Tür sırası (kullanıcının "önem sırası"):** `yayinci_kimligi` + `olay_turu` ile sabit kademe (sunucuda; istemcide kimlik yok):
1. Merkez bankası kararları (Fed/ECB · `karar`) — **her zaman gösterilir**, boşsa "taranan dönemde Fed/ECB para politikası kararı yok"
2. Merkez bankası tutanakları (Fed/ECB · `tutanak`)
3. Diğer kurum kararları (AB Komisyonu · `karar` — "adopts/agrees" de buraya düşer, `olay-turu.ts:38`; bu yüzden 1'den ayrı)
4. Konuşmalar (`konusma`) · 5. Veri yayınları (`veri`) · 6. Sınıflanamayan (`diger`) · 7. Denetim/ceza (`denetim`)

Kademe içinde en yeni önce; eşit zamanda kaynak sırası fed > ecb > ab_komisyonu > eia, sonra `id` (kararlı sıra; test). Boş kademe
(1 hariç) gizlenir. **UI'da "önem" kelimesi geçmez** (ölçülmemiş büyüklük iddiası, İ1/İ5): başlık *"Yayın türüne göre"*, alt satır
*"Sıra yayının türüne göredir (merkez bankası kararları önce); piyasa etkisinin büyüklüğü ölçülmedi."*

**Konuya göre:** grup = `konular` öğesi (Faz 1a, okuma anında). **Bir haber birden çok konudaysa her grupta tekrar görünür**
(satırında diğer konular rozet olarak durur). Grup başlığı `konuAdi(grup)` + "(n kayıt)" — n taranan dönemdeki sayı, betimleyici.
Grup sırası: en yeni haberi en yeni olan önce; eşitlikte `VARLIK_SOZLUGU` sırası. Konusuz haberler (her tür; `denetim`/`diger`
dahil) en sonda **"Konu eşleşmesi yok"** grubunda, alt satır "denetim ve sınıflanamayan yayınlar konu almaz". Rozet bağlantısı
Faz 1a `konuBaglantisi` ile aynı; alt satır `KONU_NOTU`.

**Yanıt biçimi (eklemeli):** `gundem: { turSirasi: { kademe: 1..7; baslik: string; haberler: ResmiAciklama[] }[]; konular:
{ grup: string | null; adet: number; haberler: ResmiAciklama[] }[]; pencereGun: number; sinir: … | null } | null`. Alanlar yalnız
`aciklama()` (`okuma.ts:117-128`) çıktısından kurulur (BM2 açık kopya). `resmi` (7 gün) alanı ve sorgusu Faz 1b'de **kalır**
(mevcut testler `dunya-okuma.test.ts:42-49`), UI tüketicisi kalmaz; kaldırma ayrı küçük iş (mimari denetçi takip).

### B4. Veri yükü ve performans
Yeni uç **yok**. Büyük resim açılışında istemcide paralel: `/api/macro?history=true&days=40` (Cache `s-maxage=3600`,
`cache-headers.ts:21`), `/api/dunya-gundemi` (`s-maxage=600`, `dunya-gundemi/route.ts:67`), `/api/sectors` (`sektorler-okuma.ts` paylaşımlı
önbellek 300 sn). Her biri `Promise.allSettled` değil **ayrı** zincir (biri yavaşken diğer şerit çizilir); hepsinde `r.ok` kontrolü →
`hata`. `/api/dunya-gundemi` tek kez çekilir, Büyük resim ve Emtia aynı durumu paylaşır (`buyuk` ya da `emtia` ilk açılışında).
Mevcut eager yüklemeler (`/api/macro`, `/api/movers`, `/api/haber`, `/api/kap`) değişmez — Gündem'i tembel yüklemek ayrı iş.

### B5. "Katalog sürümü satırda yok" notu — neyi engeller
**Dünya spec'inin GDELT Faz 1b geçiş ölçüsünü** engeller, bu UI'ı değil: ölçü DB'deki `varlik_gruplari`'nı okur
(`depo.ts:239-253`; yazım `topla.ts:122`, `ignoreDuplicates` `depo.ts:167`), v1/v2 satırları karışır. Büyük resim listeleri
konuyu her istekte `baslik_gosterilir`'den türetir (`olay-turu.ts:56-59`, `okuma.ts:117-128`) → sürüm karışması UI'a yansımaz.
Not "Faz 1b öncesi çözülecek" → "dünya spec Faz 1b (GDELT) kararı öncesi çözülecek" diye okunur.

### B6. Güvenlik yüzeyi
Route eklenmez/silinmez, yetki sınıfı değişmez: `GET /api/dunya-gundemi` herkese açık (RL 60/dk, `dunya-gundemi/route.ts:27`), yanıt eklemeli,
yeni alanlar zaten açık `baslik_gosterilir`'den; `route.ts` diff'i beklenmez. `GET /api/macro?history` herkese açık (RL 30/dk),
yalnız `days` değeri değişir. `/api/sectors` değişmez. `/makro`, `/makro/dunya` sayfaları herkese açık kalır. Migration/GRANT/env yok.

### B7. Kabul ölçütleri (Faz 1b)
1. `/makro` parametresiz → Büyük resim etkin; `?tab=sektorler|emtia|gundem` → o sekme; `?tab=dunya`, `?tab=xyz` → Büyük resim.
   Sekme satırı sırası: Büyük resim · Emtia & Döviz · Sektörler · Gündem · Dünya (render testi, `dunya-ekran.test.ts:198` genişler).
2. `BugunScreen.tsx` iki sektör bağlantısı, `AppShell` "Sektör Analizi", `SektorDetayScreen` Geri → `/makro?tab=sektorler` (kaynak testi).
3. Varlıklar: kayıtlar `bist100=[10000, 11000]`, `usdtry=[40, 44]` → BIST 100 TL "+10,0%", USD bazlı "0,0%"; bir satırda
   `usdtry=null` → o satır USD serisinden düşer. `us10y` 4,20 → 4,35 → "+15 bp" (% yok).
4. 21'den az kayıt → "yetersiz kayıt (n)"; boş seri → "veri yok"; başlıklarda iki kaydın tarihleri yazılı; yeşil/kırmızı renk yok.
5. Tür sırası: Fed `karar` (60 gün önce) + EIA `veri` (dün) + AB `karar` (dün) → sıra: Fed kararı, AB kararı, EIA verisi. Aynı
   zamanlı Fed ve ECB kararı → Fed önce; aynı kaynak+zaman → `id` sırası. Hiç Fed/ECB kararı yok → kademe 1 "…kararı yok" metniyle görünür.
6. Kademe başına en çok 5; 40 AB kararı + 1 ECB kararı → ECB kararı listede (kademe 1).
7. Konu: `konular=['petrol','opec']` haber hem Petrol hem OPEC grubunda; `konular=[]` ve `denetim` haberi "Konu eşleşmesi yok"
   grubunda; grup "(n kayıt)" sayısı doğru.
8. Pencere metni "son 90 gün"; satır sınırı dolu → "son 1000 resmi kayıt (en eski …)"; 10 gün önceki satırda "10 gün önce".
   `kartSatirlari` null → `gundem: null`, şerit "alınamadı" (yok demez), Varlıklar ve Sektörler görünür.
9. Herhangi bir uç 500/ağ hatası → yalnız o şerit "alınamadı"; diğer iki şerit veriyle; yüklenirken üç ayrı iskelet (kabul 10).
10. Sektör şeridi `compositeScore`/"Güç skoru" içermez; "para akışı ölçülmedi" ve `asOf` yazılı; ivme fn'i Sektörler sekmesiyle aynı.
11. Metinlerde "önem", "Güçlü", "Risk-On/Off", "Para girişi", "olumlu/olumsuz", yön fiili ("yükselir/düşer/baskı") yok;
    `YASAK_KALIPLAR` temiz; `bilinen-ihlaller.json` büyümez. TEFAS/"yakında" metni yok.
12. `okumaYaniti` yanıtında `gundem` dışındaki alanlar değişmez (Faz 1a testleri aynen geçer); `lib/sector-engine.ts`,
    `app/api/dunya-gundemi/route.ts`, `supabase/migrations/` diff'i boş. Emtia kartları ve "son 20 gün" satırı aynı görünür.

### B8. Etkilenen dosyalar ve denetçiler
`components/new/PiyasaSekmeleri.tsx`, `components/new/PiyasaScreen.tsx` (sekme durumu, yükleme, Emtia `days=40` süzmesi), yeni
`components/new/piyasa/{BuyukResim,VarliklarSeridi,SektorSeridi}.tsx`, yeni `components/new/dunya/DunyaListeleri.tsx` (iki sayfa
ortak), `components/new/DunyaGundemiScreen.tsx`, `lib/dunya-gundemi/{okuma,sabitler}.ts`, yeni `lib/piyasa/{buyuk-resim,sektor-ivme}.ts`,
`components/new/{BugunScreen,AppShell,SektorDetayScreen}.tsx`, `app/(uygulama)/{firsatlar,viop,ai-portfoyler}/page.tsx` (not metni),
testler (`piyasa-buyuk-resim-faz1b.test.ts`, `dunya-ekran.test.ts`), `changelog.json` (minor), `CLAUDE.md`.
**Denetçiler:** dürüstlük (sayfa notu, "Yayın türüne göre", dipnotlar) · veri (XU100 USD hizası, bp birimi, kayıt sayımı) · mimari
(ortak `DunyaListeleri`, ölü `resmi` alanı takibi) · güvenlik (kısa: yanıt genişlemesi BM2 açık kopya) · doğrulayıcı (herkese açık
sayfa → yerel dev; `/makro`, `?tab=sektorler`, `/makro/dunya`, bir ucu bloklayarak kabul 9). İstatistik: gerekmez (performans iddiası yok).

**Yan bulgu (doğrulanmadı, kapsam dışı):** `fetchMacroQuote` `range=5d` ile `meta.chartPreviousClose`'u önceki kapanış sayıyor
(`macro-data.ts:109,140`); Yahoo'da bu alan grafik aralığının başından önceki kapanış olabilir → Emtia kartı "günlük %" değeri
birkaç günlük değişim olabilir (`yahoo.ts:327` aynı alanı `range=1d` ile kullanıyor). Bu oturumdan Yahoo'ya erişilemedi; veri
denetçisine ayrı madde. Büyük resim snapshot kullandığı için etkilenmez.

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
