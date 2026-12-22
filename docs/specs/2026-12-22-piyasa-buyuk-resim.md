# Piyasa "Büyük Resim": dünya haberi ↔ varlık ↔ sektör bağlantıları
> 2026-12-22 · Durum: TASLAK · İsteyen: kullanıcı (sözlü, 2026-12-22) · Okuma tabanı: `origin/main` `3a37985`
> İlgili: `docs/specs/2026-12-20-dunya-gundemi.md` (rev. 5, onaylı; Faz 1a canlıda, Faz 1b kararı 7 günlük ölçüme bağlı)

## Amaç
Kullanıcı: Dünya sekmesindeki haberler "o sayfada kalıyor"; Emtia, döviz, Sektörler, Gündem ve Dünya birbiriyle bağlantılı
ama ayrı ayrı gösteriliyor. **Kim için:** BIST yatırımcısı; teknik analize gömülüp büyük resmi kaçıran kullanıcı.
**Ne:** (1) her dünya haberinin **ne ile ilgili** olduğunu (petrol, altın, dolar, ABD faizi, sektör sepeti) göstermek;
(2) Piyasa'yı ayrı sekmeler yerine **"Büyük resim" özet katmanı → varlık sınıfları → ayrıntı** hiyerarşisine çevirmek;
(3) bağlantıyı iki yönlü kurmak (haber kartında varlık rozeti, varlık kartında ilgili haber). **Neden:** bilgi var ama
ilişkisi kullanıcıya bırakılmış. **Ne değil:** "bu haber → X yükselir" ekranı (DENEY-DEFTERI: 16 hipotez, 0 doğrulandı).

## Bugün nasıl çalışıyor (dosya:satır)
- **Piyasa hub** `components/new/PiyasaScreen.tsx` (546 satır): 3 düz sekme (`PiyasaSekmeleri.tsx:9-13`) + ayrı sayfa
  Dünya (`:35-39`, `/makro/dunya`). Sekmeler birbirine hiç atıf yapmaz. Sektörler `/api/sectors`+`/api/movers`
  (`:150-151`); Emtia 6 kart (`:241-248`) + Makro rayı (TCMB, enflasyon, CDS, DXY); Gündem = NTV/Sabah/Hürriyet/
  Habertürk/Haber7 RSS + KAP (`app/api/haber/route.ts:100-105`, `PiyasaScreen.tsx:250-256`).
- **"Para akışı"** (`PiyasaScreen.tsx:196-205`) gerçek akış değil: `perf20d − perf60d/3` fiyat ivmesi. Dürüstlük
  envanteri bunu İ3, "Güçlü Pozitif" (`:56-60`) etiketini İ1 diye işaretledi (`docs/denetim/2026-12-durustluk-envanteri.md:47`, özet D-5).
- **Gizli ikinci "bağlantı kataloğu":** sektör skoru `fiyat ivmesi×0,6 + makro uyum×0,4` (`lib/sector-engine.ts:258`);
  makro uyum `lib/sectors.ts:38-46` elle yazılmış duyarlılıklar (`benefitsFromWeakTRY` vb.), ölçülmemiş.
- **Dünya Faz 1a:** yalnız 4 resmi akış (Fed, ECB, AB Komisyonu, EIA; `lib/dunya-gundemi/resmi-akislar.ts:23-26`).
  Her öğeye başlıktan `varlik_gruplari` yazılıyor (`topla.ts:122`, `varlik-sozlugu.ts:91`) ama anon'a GRANT yok
  (migration `20261220_dunya_gundemi.sql:204`), okuma ucu kullanmıyor (`okuma.ts:11`). Onaylı spec'in **kanal kataloğu**
  (K01–K21, "baskı/destek/belirsiz", "Bu yolun BIST'teki gücü ölçülmedi") Faz 1b'ye bağlı, henüz kodda yok.
- **Haber etkisi motoru** `lib/news-impact.ts`: tek hisse, tek haber için "fiyatlandı mı" betimlemesi; geçmiş olay
  sınıfı için yön/ortanca **ölçmez**; `SICIL_DEFTERI`'nde kaydı yok (`lib/sicil.ts:77-86`, yalnız fon F3).

## Sınama: koordinatörün iki katmanlı çerçevesi
**(a) "ne ile ilgili" etiketi — doğru, Faz 1.** Ama düz terim eşlemesi yetmez. Fixture kanıtı (`ulkeDisiGruplar`,
`lib/__tests__/fixtures/dunya-rss/`): Fed 3/3 "fed" eşleşti ama üçü de **banka denetim/ceza duyurusu** (piyasayla ilgisiz);
EIA 0/3 ("diesel exports", "refineries" sözlükte yok); AB 0/3 ("Russia attacks on commercial vessels" kaçtı).
→ Önerim: **kaynak başına olay türü kuralı** (Fed: FOMC açıklaması/tutanak/konuşma/denetim; ECB: para politikası
kararı/konuşma/diğer; EIA: petrol/doğalgaz/elektrik/diğer) + genişletilmiş sözlük. "Denetim/diğer" türü varlık rozeti almaz.
**(b) "iyi/kötü yönü" yalnız ölçümle — ilke olarak doğru, ama karar haberleri için ölçülemez.** Fed/ECB kararının
yönü **sürprize** bağlıdır (beklenti vs gerçekleşen); konsensüs verisi **YOK** → "Fed kararından sonra BIST ortanca %x"
iki ters yönlü sonucun ortalamasıdır, yanıltır. Önerim, yön yerine iki dürüst ölçü:
- **b1 — Olay günü oynaklığı (karar haberleri):** "Son N FOMC günü: XU100 ortanca |günlük hareket| %a; diğer günler %b
  (n=…, tarih aralığı)". Yön iddiası yok, "bu günlerde fiyatlar daha çok oynuyor mu" bilgisi var.
- **b2 — Varlık→sepet eş hareketi (fiyat haberleri):** "Son 60 işlem gününde havayolu sepeti, Brent'in günlük
  hareketiyle korelasyon −0,31 (%95 aralık −0,52…−0,06, n=59)". Aralık 0'ı kesiyorsa "belirgin ilişki yok". Betimleyici,
  geçmiş; tahmin ya da nedensellik değil. Kanal kataloğundaki iktisadi yol (K01: "yakıt maliyeti") **mekanizma** olarak
  yanında yazılır; "iyi/kötü" kelimesi kullanılmaz.
- Gerçek "iyi/kötü" iddiası (ör. "Brent %5+ yükseldiğinde havayolu sonraki 5 günde endeksi geride bırakır") **ileriye
  dönük** ölçülür: önce DENEY-DEFTERI'ne yeni alan, yayın ancak `SICIL_DEFTERI` kaydı + eşik geçince (İ1, İ9).

## Kapsam / Kapsam dışı
**Kapsam:** Piyasa bilgi mimarisi; resmi dünya haberlerine olay türü + varlık rozeti; varlık kartında ilgili haber;
b1/b2 betimleyici ölçüleri; TEFAS fon kategorisi akışı (gerçek para akışı); D-5'in Piyasa kısmı (İ1/İ3 etiketleri).
**Kapsam dışı:** GDELT hikâyeleri ve yayıncı başlıkları (Faz 1b kararı ayrı) · Gündem'in Türk RSS'leri ve Google News
etiketlenmez/AI'a verilmez (lisans; dünya spec'i "Kapsam dışı") · KAP (D19) · yabancı takas, CDS, doğalgaz, navlun (YOK) ·
yön/AL/SAT, "fırsat", hisse sıralaması · eski `/emtia-endeks`, `/sektorler` sayfalarının kaldırılması (mimari envanter K1).

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| Resmi haber başlık/tarih/URL | `dunya_haberleri` (`kaynak_turu='resmi'`), `/api/dunya-gundemi` | VAR | migration :30-48, `okuma.ts:96` |
| Haber varlık grubu | `dunya_haberleri.varlik_gruplari` | VAR, anon'a kapalı | `topla.ts:122`, migration :204 |
| Olay türü (FOMC/karar/denetim) | — | **YOK** → yeni saf fonksiyon (başlık kuralları) | — |
| Brent, altın, gümüş, bakır, USDTRY, DXY, US10Y, VIX, EEM, XU100 | Yahoo `MACRO_SYMBOLS` | VAR | `lib/macro-data.ts:50-61` |
| Gösterge geçmişi | `macro_snapshots` (2026-03'ten) / Yahoo `fetchOHLCV` (yıllar) | VAR | `20260313_macro_snapshots.sql`, `app/api/macro/route.ts:88` |
| EUR/TRY, doğalgaz, Bitcoin | — | **YOK** | `PiyasaScreen.tsx:14-17` notu |
| Sektör/grup sepet mumları | `scan_cache.candles_json` (60 mum) | VAR (b2 için 60 gün sınırı) | dünya spec "Bugün nasıl" |
| Kanal kataloğu, etki grupları | dünya spec K01–K21 | Spec'te VAR, **kodda YOK** | spec :205-233 |
| FOMC/ECB geçmiş karar tarihleri (b1) | federalreserve.gov / ecb takvim sayfaları | **YOK** (kodda) → yeni kaynak, sabit liste + kaynak yorumu | — |
| Beklenti/konsensüs (sürpriz) | — | **YOK**, ücretsiz kaynak bilinmiyor | yön ölçümü bu yüzden kapsam dışı |
| Fon kategorisi para akışı | `fund_prices.shares` × fiyat, `fund_meta.category_name` | Fon başına VAR (`lib/fund-flows.ts:65`), **kategori toplamı YOK** → yeni hesap | `20260909_fund_prices.sql:22`, `20260910_fund_real_category.sql` |

## Bilgi mimarisi (öneri)
1. **Büyük resim (yeni varsayılan sekme)** — tek ekranda dört şerit, her satır kaynak+tarih (İ2):
   *Varlıklar* (Brent, altın, USDTRY, DXY, US10Y, VIX, XU100: 1g/20g) · *Dünyada son 7 gün* (olay türlü resmi haberler,
   rozetli) · *Para nereye gidiyor* (TEFAS kategori akışı: hisse/altın-kıymetli maden/döviz-eurobond/para piyasası; "yalnız
   TEFAS fon yatırımcısı") · *Sektörlerde ne oluyor* (fiyat ivmesi, "para akışı ölçülmedi" etiketiyle).
2. **Varlık sınıfları:** Emtia & Döviz (bugünkü Emtia), Sektörler, Gündem (TR), Dünya — aynı sekme satırında; Dünya
   hub içine alınır (ayrı sayfa kalabilir ama sekme davranışı tek olur).
3. **Bağlantılar:** haber kartında varlık rozetleri (tıklayınca ilgili varlık kartı) · varlık kartında "ilgili son
   haberler (7 gün)" · varlık kartında b2 satırı ("en çok birlikte hareket eden 3 sepet", aralıklı). **İlişki haritası/
   akış diyagramı Faz 3'e**: ölçülmüş kenar olmadan çizilen ok, ilişki iddiasıdır.

## Fazlar (her biri tek başına yayınlanabilir)
- **Faz 1 (en küçük değerli parça, AI yok):** olay türü kuralları + sözlük genişletme (EIA/AB terimleri) ·
  `varlik_gruplari` + olay türü okuma ucuna (GRANT değişikliği migration'la) · Dünya kartında rozet, Emtia kartında
  "ilgili resmi haber" · "Büyük resim" sekmesi (varlık + dünya + sektör şeritleri) · D-5 Piyasa kısmı: "Güçlü Pozitif"
  → bileşen gösterimi, "Para girişi" → "Fiyat ivmesi hızlanan sektörler (para akışı ölçülmedi)".
- **Faz 2:** TEFAS kategori akışı (cron precompute → `ai_cache`, M-deseni) · b2 eş hareket (60 gün, aralıklı).
- **Faz 3:** b1 olay günü oynaklığı (FOMC/ECB tarih listesi kaynakla girilir; istatistik denetçisi) · ilişki görünümü
  yalnız ölçülmüş kenarlarla · dünya Faz 1b gelirse hikâyeler aynı rozet sistemine bağlanır.
- **Ölçüm hattı (paralel, yayın değil):** "fiyat şoku → sepet göreli getirisi" hipotezleri DENEY-DEFTERI'ne yeni alan
  olarak önceden kaydedilir, ileriye dönük kayıt başlar; **ayrılmış dönem tükendi** (2021-09→2025-12), geriye dönük
  doğrulama sayılmaz. n ≥ 30 olay birikene kadar yön ekranı yok.

## İlke riskleri
- **İ1:** rozet + mekanizma metni hüküm gibi okunabilir (yeşil/kırmızı renk, "iyi/kötü") → rozet nötr renk, yön kelimesi
  yok; "Güçlü Pozitif"/`getSignal` Piyasa'dan kalkar; `SICIL_DEFTERI` kaydı olmayan yön gösterilmez.
- **İ2:** her şerit kaynak + "son güncelleme"; b2 "son 60 işlem günü, <tarih>" taşır.
- **İ3:** "para akışı" yalnız TEFAS pay adedinden; fiyat ivmesi "ölçülmedi" etiketli; EUR/TRY, doğalgaz "gösterge yok".
- **İ5/İ7:** "petrol fırladı → havayolu çöker" yok; "neye bakmalı" dili. Korelasyonda "birlikte hareket etti, neden-sonuç
  değil" alt notu. **D29/D13:** n<30 olayda oran yok; 2 hisseli sepet "küçük sepet" etiketli.
- **İ6:** Faz 1–2'de AI yok. AI sınıflandırma ileride gerekirse: yalnız resmi akış (kamu malı/CC BY), Haiku, `ai-budget`
  (150/gün, `lib/ai-budget.ts:20`; fail-open açığı envanterde) — 4 akış ≈ 10–60 öğe/gün, bütçe yeterli; talimat İ6 listesine.
- **İ9:** b1/b2 edge iddiası değil; ama "olay günü daha oynak" cümlesi istatistik denetçisinden geçer.
- **Gizli katalog çatışması:** `lib/sectors.ts` duyarlılıkları ile dünya spec'inin K01–K21'i farklı iki ölçülmemiş katalog
  → tek katalog olmalı (açık soru 3).

## Güvenlik yüzeyi (route → yetki sınıfı, G1)
- `GET /api/dunya-gundemi` → **herkese açık** (değişmez; yeni alanlar `olay_turu`, `varlik_gruplari` sütun GRANT'iyle,
  RL 60/dk kalır). `baslik_ai_girdisi` ve GDELT satırları açılmaz.
- Faz 2 cron (`piyasa-buyuk-resim` precompute) → **cron** (`requireCron` ilk deyim, D31). Yeni okuma ucu yoksa `/api/macro`
  ve `/api/sectors` aynen; varsa herkese açık + RL + istek anında dış fan-out yok.

## Kabul ölçütleri
1. Fixture "Federal Reserve Board issues enforcement action…" → olay türü `denetim`, varlık rozeti **yok**.
2. Başlıkta "FOMC statement" / "Monetary policy decisions" → `faiz_karari` türü, rozetler: US10Y+DXY (Fed) / ECB.
3. EIA "Global seaborne diesel exports…" → rozet `petrol` (Brent kartına bağlanır).
4. Brent kartı son 7 günde rozetli resmi haber varsa en çok 3'ünü tarih+kaynakla listeler; yoksa "son 7 günde ilgili resmi
   haber yok".
5. Piyasa'da "Güçlü Pozitif", "Pozitif", "Zayıf", "Risk-On/Off" metni yok; "Para girişi" yerine "(para akışı ölçülmedi)".
6. İlke testi: yeni metinlerde `YASAK_KALIPLAR` ve "iyi etki/kötü etki/olumlu/olumsuz etkiler" yok; `bilinen-ihlaller.json`'da
   `lib/sector-engine.ts` sayısı artmaz.
7. b2: n<40 ortak gün → "ölçülemedi"; aralık 0'ı kesiyor → "belirgin ilişki yok" (sayı yok).
8. TEFAS akışı: kategori toplamı pay adedi farkından; "pay sabit + fiyat değişti → akım 0" testi kategori düzeyinde de geçer.
9. Kaynağı bayat şerit (beklenen tazelikten eski) "bayat" etiketi taşır; veri yoksa "veri yok", 0 değil.

## Etkilenen dosyalar
`components/new/PiyasaScreen.tsx` (bölünür: `components/new/piyasa/*`), `PiyasaSekmeleri.tsx`, `DunyaGundemiScreen.tsx`,
`components/new/dunya/ResmiAciklamalar.tsx`, `lib/dunya-gundemi/{varlik-sozlugu,okuma}.ts` + yeni `olay-turu.ts`,
`app/api/dunya-gundemi/route.ts`, yeni migration (GRANT + `olay_turu` sütunu), `lib/sector-engine.ts` (yalnız gösterim
etiketi; skor davranışı ayrı iş), Faz 2: `lib/fund-flows.ts` (kategori toplamı), yeni cron + `vercel.json`, `changelog.json`,
`CLAUDE.md`, `DENEY-DEFTERI.md` (ölçüm hattı satırları).

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **"İyi/kötü" yerine** mekanizma ("petrol → yakıt maliyeti → havayolu") + geçmiş eş hareket (b2) + olay günü oynaklığı
   (b1) kabul mü? Önerim: evet; yön ancak ileriye dönük ölçüm eşiği geçince.
2. Onaylı dünya spec'i katalog yönlerini "baskı altında kalabilir · ölçülmedi" diye göstermeyi kabul etmişti. Bu spec onu
   daraltıyor (yön kelimesi yok). Hangisi geçerli? Önerim: daraltılmış hâl, iki ekranda tek kural.
3. `lib/sectors.ts` elle duyarlılıkları ile kanal kataloğu tek katalogda birleşsin mi (sektör skorundaki makro uyum
   kalkar/değişir)? Önerim: evet, ayrı iş olarak; bu spec yalnız etiketleri düzeltir.
4. "Büyük resim" Piyasa'nın varsayılan sekmesi olsun mu, yoksa Sektörler varsayılan kalsın mı? (Bugün'deki 3 bağlantı
   `/makro`'ya gidiyor, `BugunScreen.tsx:441,457,512`.)
5. Faz 2'de TEFAS kategori akışı "para nereye gidiyor" başlığıyla gösterilsin mi? Kapsamı yalnız fon yatırımcısıdır.
