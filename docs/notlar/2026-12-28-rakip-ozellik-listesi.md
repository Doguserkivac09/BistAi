# Rakip uygulamanın özellikleri: biz ne yapabiliriz, neyi yapamayız
> 2026-12-28 · Karar notu (spec değil) · İsteyen: kullanıcı ("bunlarla nasıl yarışacağız", "ilk aşamada ücretsiz sunmamız gerek muhtemelen")
> Ağ notu: borsaistanbul.com, spk.gov.tr, kap.org.tr, mkk.com.tr ve vercel.com bu oturumda **doğrudan okunamadı** (proxy 403).
> Aşağıdaki dış bilgiler web aramasıyla bulunan birincil sayfa özetlerine dayanıyor. Rakamlar o sayfalardan alındı; hiçbiri uydurulmadı.
> Bu belge hukuki görüş değildir.

## 0. Kısa cevap
Rakibin ekranlarının yarısından fazlası **lisanslı BIST/MKK verisinin** (anlık fiyat, AKD, takas, teorik eşleşme, KAP akışı)
ekrana dökülmüş hâli. Bu, mühendislikten çok **veri sözleşmesi** meselesi. Bunlarda ücretsiz veriyle yarışamayız.
Bizim fırsatımız şu üç alanda: (1) ücretsiz ve resmî kaynaklı şirket olayları (SPK bülteni), (2) zaten sahip olduğumuz temel
analiz verisinden **dürüst etiketli** hazır taramalar, (3) "bu tarama geçmişte ne yaptı" sorusunu cevaplayan ölçüm.
Rakipte bu sonuncusu görünmüyor. Ama **önce** bir şeyi çözmemiz gerekiyor: Yahoo'dan aldığımız BIST fiyatlarını
gösterme hakkımız var mı? Bu soru şu an açık (bölüm 4).

## 1. Grup A: Ücretsiz/izinli veriyle yapılabilir
| Özellik | Bizde | Veri kaynağı | İş | Not |
|---|---|---|---|---|
| Favoriler (takip listesi) | **Var** · `app/api/watchlist`, Portföyüm › Takip Listem (`PortfolyoHubScreen`) | Supabase + Yahoo | — | Var olan; sadece mobil ergonomi |
| Portföy (toplam varlık, günlük/toplam K/Z) | **Var** · `app/api/portfolyo`, `PortfoyumScreen` | Yahoo kapanış | — | Var |
| Fiyat alarmı | **Kısmen** · `app/api/price-alerts`, cron `price-alerts` günde **1 kez** (10:00 UTC, `vercel.json`) | Yahoo | Orta | Hobby planda cron günde en fazla 1 kez çalışır ([Vercel cron limitleri](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)). Sık alarm = Pro plan + lisans sorusu (bölüm 4) |
| Piyasa / hisse haberleri | **Var** · `app/api/haber` (NTV, Sabah, Hürriyet, Habertürk, Haber7 RSS + Google News RSS) | Basın RSS | — | Başlık + bağlantı gösteriliyor. RSS kullanım şartları ayrıca okunmadı |
| Yükselen / düşen | **Var** · `app/api/movers` (`scan_cache`) | Yahoo | — | Var |
| Endekse katkı (hangi hisse XU100'ü ne kadar oynattı) | **Yok** | Yahoo fiyat + endeks ağırlıkları | Orta | Fiyat var; **endeks ağırlıkları kaynağı YOK** (BIST endeks bileşen/ağırlık dosyası lisans kapsamında olabilir, doğrulanmadı). Ağırlıksız yaklaşık hesap İ3 gereği "tahmini" etiketlenmeli |
| Hazır **temel** taramalar (FAVÖK iskontosu, Kaliteli&Makul, Güçlü Bilanço, Nakit Makinesi, PEG, Marjı Genişleyen, Kâra Geçenler, Sihirli Formül, Enflasyon Üstü) | **Kısmen** · `BilancoTaramaScreen` (kâr kalitesi), `buyuyen-sirketler`, `lib/peer-valuation.ts`, `lib/fundamental-health.ts` (Piotroski/Altman), GARP | İş Yatırım mali tablolar (`lib/isyatirim-financials.ts`), Yahoo | Orta | En değerli boşluk. Veri büyük ölçüde elimizde. Adlandırma ve ölçüm biçimi Grup C'de |
| Teknik tarama (filtre kurucu) | **Kısmen** · `TaramaScreen` (yön, RSI, skor, hacim; **kaydetme yok**) | `scan_cache` (Yahoo) | Orta | "Kendi taramanı kaydet" eklenebilir. Hazır strateji adları Grup C'de |
| Sermaye artırımı (bedelli/bedelsiz), halka arz, borçlanma aracı ihracı **SPK onayları** | **Yok** | SPK haftalık bülteni (PDF, [arşiv](https://spk.gov.tr/spk-bultenleri/gecmis-yillara-ait-bultenler/2017-yili-spk-bultenleri), [bülten](https://spk.gov.tr/bulten)) | Orta | Kaynak herkese açık ve haftalık. Haberler de bu bültenden alıntı yapıyor ([örnek](https://www.ekonomist.com.tr/borsa/spk-bulteni-cikti-2-yeni-halka-arz-6-bedelsiz-onayi-var-52572)). **Yeniden kullanım şartı bulunamadı** (SPK site kullanım koşulları okunamadı). PDF ayrıştırma ölçümü önce yapılmalı (takas spec'i B deseni) |
| Yaptırım radarı (SPK işlem yasakları, idari para cezaları) | **Yok** | SPK bülteni | Küçük (bülten okunuyorsa) | Aynı PDF'ten çıkar. Kişi adları geçer → KVKK değerlendirmesi gerekir |
| Pay alım teklifi, birleşme, geri alım, iş anlaşmaları | **Yok** | Asıl kaynak **KAP**. SPK bülteni pay alım teklifi/birleşme onaylarını kısmen içerir | — | Geri alım ve iş anlaşmaları KAP'ta. KAP bot korumalı, aşılmaz (DERSLER **D19**). `lib/kap.ts` canlıda ölü (arşiv BUG-D). Meşru kanal: `kapdestek@mkk.com.tr` |
| Tedbirli hisseler (VBTS, açığa satış/kredi yasağı) | **Yok** | BIST duyuruları (KAP üzerinden) | Orta | BIST tedbirleri KAP'ta duyuruluyor; ayrı makine-okunur ücretsiz liste **bulunamadı** |
| Açığa satış istatistikleri | **Yok** | BIST | — | Pay bazlı resmî ücretsiz sayfa **bulunamadı** (aramada yalnız haber siteleri çıktı). Not: Yahoo `shortRatio` BIST için anlamsız (takas spec'i A.3) |
| Piyasa geneli yabancı saklama oranı | **Yok** | MKK aylık bülteni (PDF) | Küçük-orta | Takas spec'i B maddesi; hisse bazlı değil, aylık |
| Fonlar / fon akışı | **Var** · `FonlarScreen`, `lib/fund-flows.ts` | TEFAS | — | Var |
| VİOP | **Bakımda** · `MAINTENANCE.viop` | — | — | Bilinçli kapalı (kaldıraçlı giriş/stop sunumu) |

## 2. Grup B: Lisans gerektirir
Ayrıntılı ücretsiz-kaynak araştırması: `docs/specs/2026-12-22-takas-verisi.md` (tekrar edilmedi). Özeti: hisse ve kurum bazlı
takas, AKD ve derinlik için ücretsiz, izinli, makine-okunur kaynak **yok**. 1 Ocak 2025'ten beri takas verisi BIST kararıyla ücretli.

| Özellik | Gereken veri | Kabaca maliyet (kaynak) | Not |
|---|---|---|---|
| Neredeyse anlık fiyat (saniyeli saat) | BIST Düzey 1 gerçek zamanlı | Kullanıcı başı ücretli; dağıtıcı sözleşmesi şart ([BIST SSS](https://www.borsaistanbul.com/sss/veri-dagitim-ve-endeks-lisanslama)). Toplam tutar **yayımlanmış tek rakam olarak bulunamadı, teklif gerekir** | Ücretsiz uygulamada kullanıcı başı ücret bizim cebimizden çıkar |
| 15 dk gecikmeli fiyatı yayınlamak | BIST gecikmeli veri | BIST ücret tablosunun bir sürümünde gecikmeli veri **10.800 TL / 600 USD**, yıllık teknik bağlantı **70.000 TL / 2.600 USD** ([tablo PDF](https://www.borsaistanbul.com/files/borsa-istanbul-ucretlendirme-tablosu.pdf)). 2022 sürümünde 2.100 TL ([PDF](https://www.borsaistanbul.com/files/borsa-istanbul-ucretlendirme-politikasi.pdf)). **Dönem (aylık/yıllık) ve güncellik doğrulanamadı** | Alt dağıtıcı yolu da var (aşağıda). Bölüm 4 |
| AKD (ilk 5 alan/satan kurum, kurum bazlı hacim), AKD tarama | Gün sonu aracı kurum dağılımı (PITE) | Perakende paket örneği: gün sonu AKD 115 TL+KDV/ay/kişi ([infoyatırım](https://infoyatirim.com/hesap-ac/2024-ucretler)). **Dağıtıcı tarifesi bulunamadı, teklif gerekir** | Perakende fiyatı yeniden yayın hakkı vermez |
| Takas tarama, kurumsal/yabancı takas | MKK Verileri | BIST tablosunda MKK Verileri sabit **15.600 TL/ay**, yurtiçi 1.000 kullanıcı paketi **65.000 TL/ay**, sınırsız **1.105.000 TL/ay** ([tablo PDF](https://www.borsaistanbul.com/files/borsa-istanbul-ucretlendirme-tablosu.pdf)); 2023 sürümünde sabit 19.250 TL ([Ziraat kopyası](https://www.ziraatyatirim.com.tr/Documents/Features/ZFG_YATIRIM_borsa-istanbul-ucretlendirme-tablosu-pdf_891.pdf)). **Sürüm tarihi teyit edilemedi** | Perakende: 65 TL+KDV/ay ([infoyatırım](https://infoyatirim.com/hesap-ac/2024-ucretler)) |
| Teorik eşleşme listesi, derinlik | Düzey 2 / seans verisi | Teklif gerekir | Gerçek zamanlı lisansla birlikte gelir |
| Para giriş-çıkış | Genelde AKD/işlem verisinden türetilir | Teklif gerekir | Türetilmiş kullanım da sözleşmeye tabi (BIST SSS) |
| KAP akışı (özel durum, geri alım) | KAP bildirim verisi | KAP veri dağıtım lisans/fiyatı **bulunamadı**. MKK tarifeleri yalnız şirket üyelik/bildirim ücretlerini gösteriyor ([2025 KAP tarifesi](https://www.mkk.com.tr/sites/default/files/2025-10/2025_Yili_KAP_Hizmet_Bedeli_Tarifesi.pdf)) | `kapdestek@mkk.com.tr` ile yazılı soru |
| Dağıtıcıdan hazır API (Foreks, Matriks) | Hepsi | **Yayımlanmamış, teklif gerekir** ([Matriks DB tanıtımı](https://www.matriksdata.com/website/uploads/DB%20Matriks%20Tan%C4%B1t%C4%B1m%20Dok%C3%BCman%C4%B1_2025.pdf), ForInvest ücretli planlar: takas spec'i) | Dağıtıcı üzerinden alt dağıtıcı olmak, doğrudan BIST teknik bağlantısından ucuz olabilir; doğrulanmadı |

## 3. Grup C: İlkelerimiz gereği bilerek yapmıyoruz ya da farklı yapıyoruz
`lib/sicil.ts` `SICIL_DEFTERI`'nde eşiği geçen kural **yok** (CLAUDE.md "Sicil"). Bu yüzden İ1 gereği hiçbir tarama AL/SAT gibi sunulamaz.

| Rakipteki biçim | Sorun | Bizim biçimimiz |
|---|---|---|
| "Momentum Alfa", "Roket Rampa", "Dipten Dönüş" gibi hazır teknik stratejiler | Ad bir sonuç vaat ediyor (İ5 manipülatif dil), sicil yok (İ1) | Aynı filtre **betimleyici adla**: "20 günde %X üstü yükselen, hacmi 2 katı". Yanında "bu filtrenin geçmiş ölçümü: yok / n=…" etiketi. Ölçüm `DENEY-DEFTERI.md`'ye önce yazılır (İ9) |
| "Akıllı Para", "Kurumsal Alım", "Mal Toplama" | Yön ve niyet ima ediyor. Bizdeki "akıllı para" zaten OHLCV proxy'si (`lib/smart-signal/provider-ohlcv.ts`), gerçek kurum verisi değil | Bu adlar kullanılmaz. Lisanslı AKD gelirse bile "X kurumu net alıcı" gibi **gözlem**, "toplama yapıyor" gibi hüküm değil |
| Golden/Death Cross, 52H kırılım, VWAP "sinyalleri" | Sinyal gibi sunulursa İ1; 118 bin sinyalli ölçümümüz yazı-tura çıktı (`MAINTENANCE.firsatlar`) | "Bugün kesişme olan hisseler" listesi; sinyal/karar dili yok, geçmiş başarı iddiası yok |
| "Sihirli Formül", "Nakit Makinesi" gibi adlar | Abartılı ad (İ5) | Formülü açık yazan ad: "Yüksek sermaye getirisi + düşük F/K (Greenblatt sıralaması)". Kaynak + tarih (İ2) |
| Teknik tarama "TradingView göstergeleriyle" | TradingView verisi/lisansı bize ait değil | Kendi hesapladığımız göstergeler (`lib/indicators.ts`) |
| Telegram/forum kaynaklı ücretsiz AKD/derinlik | Lisanssız olabilir (takas spec'i) | Ne kullanılır ne bağlantı verilir |

**Farklılaşma fikri (önerim):** her hazır taramanın yanında "bu tarama ileriye dönük kaydediliyor · başlangıç · n · kıyasa göre fark"
satırı. Sicil yoksa "henüz ölçüm yok" yazar. Rakip "Roket Rampa" diyor; biz "bunun geçmişte işe yaradığına dair kanıt yok" diyebiliyoruz.
Ürün ilkemiz bu.

## 4. Hukuki risk: BIST verisini göstermek
**Bulduklarım (BIST SSS ve sözleşme özetleri, doğrudan okunamadı):**
- "Borsa İstanbul verilerini dağıtabilmek için Dağıtıcı veya Alt Dağıtıcı olunarak lisans alınması gerekmektedir." ([BIST SSS](https://www.borsaistanbul.com/sss/veri-dagitim-ve-endeks-lisanslama))
- Alt Dağıtıcı, "kullanıcı başına ücrete tabi olmayan veriler (sınırlı düzey 1, **gecikmeli veri**, referans veri vb.)" için dağıtım yetkisi alabilir (aynı SSS). Yani gecikmeli veri de **yetki** gerektiriyor ama kullanıcı başı ücret yok.
- Veri Dağıtım Sözleşmesi (v21.a, 01.01.2026; yalnız [üçüncü taraf kopyası](https://www.scribd.com/document/1042178812/Borsa-Istanbul-Veri-Dagitim-Sozlesmesi-21a) bulundu): gecikmeli veri "en az 15 dakika geciktirilerek kullanılan ya da dağıtılan veri".
- Gösterimsiz kullanım (ör. sinyal/skor hesaplamak, ekranda fiyat göstermeden) için de doğrudan BIST ile sözleşme gerekiyor (SSS). **Bu önemli:** taramalarımız ve skorlarımız BIST fiyatından türetiliyor.
- Lisanslı dağıtıcılar da verinin "BIST'in yazılı izni olmaksızın yeniden yayımlanamayacağını" yazıyor ([Matriks blog](https://www.matriksdata.com/website/blog/borsa-istanbul-bist-veri-lisanslari)).
- 2023 ücret tablosunda "Endeksler için ücret alınmaz" satırı var ([Ziraat kopyası](https://www.ziraatyatirim.com.tr/Documents/Features/ZFG_YATIRIM_borsa-istanbul-ucretlendirme-tablosu-pdf_891.pdf)). Ücretsiz olması lisanssız olduğu anlamına gelmiyor.

**Bulamadıklarım:** ücretsiz/ticari olmayan site için muafiyet maddesi **bulunamadı**. Kişisel/eğitim istisnası **bulunamadı**.
Güncel ücret tablosunun hangi sürüm olduğu ve rakamların aylık mı yıllık mı olduğu doğrulanamadı.

**Bizim durumumuz:** 619 BIST hissesinin fiyatını Yahoo'dan alıp herkese açık sitede gösteriyor ve onlardan skor/tarama türetiyoruz.
Yahoo'nun kendi BIST lisansı bize geçmez. Yahoo şartları da yalnız kişisel, geri alınabilir lisans veriyor ve yazılı izin olmadan ticari ya da yüksek hacimli
kullanımı yasaklıyor ([Yahoo ToS](https://legal.yahoo.com/us/en/frontier/terms/otos/index.html), [API şartları](https://legal.yahoo.com/us/en/yahoo/terms/product-atos/apiforydn/index.html)).
Yani iki ayrı açık var: **BIST dağıtım yetkisi** ve **Yahoo kullanım şartı**. Bu risk rakip özellik eklemekten bağımsız, bugün zaten var.
Ücretsiz sunmak sorunu çözmüyor: bulduğum hiçbir metin "ücretsiz" ya da "ticari değil" diye bir istisna tanımıyor.

**Önerim:** (1) `vyk-marketing@borsaistanbul.com` adresine yazılı soru (SSS'teki iletişim): "Ücretsiz, reklamsız bir web uygulamasında
15 dk gecikmeli kapanış/fiyat göstermek ve bunlardan gösterge hesaplamak için hangi yetki ve ücret gerekir; bir dağıtıcı
üzerinden alt dağıtıcı olmak yeterli mi?" (2) Cevap gelene kadar sermaye piyasası hukukunda deneyimli bir avukata danışma.
(3) Halka açık lansmandan **önce** bu sorunun cevabı. Bu bir hukuki tavsiye değildir.

## 5. Ücretsiz sunma
**Maliyet kalemleri (bugünkü durum, repodan):**
| Kalem | Bugün | Ücretsiz büyümede ne olur | Kaynak |
|---|---|---|---|
| Vercel | **Hobby** (`docs/denetim/2026-12-g1-deploy-runbook.md:72`) | Hobby "yalnız kişisel, ticari olmayan kullanım"; ticari kullanım Pro ister. Ticari: "projede emeği geçen herhangi birinin maddi kazancı" için kullanılan dağıtım ([fair use](https://vercel.com/docs/limits/fair-use-guidelines), [Hobby](https://vercel.com/docs/plans/hobby)). Gelecekte abonelik veya reklam planı varsa Pro gerekir. Sık alarm için de Pro gerekir (Hobby cron günde 1 kez). Pro fiyatı bu oturumda **doğrulanamadı** | vercel.com |
| Supabase | DB 378/500 MB (`docs/specs/2026-12-20-dunya-gundemi.md:282`) → Free plan sınırına yakın | Free: 500 MB DB, bir hafta düşük etkinlikte proje duraklatılır. Pro **$25/ay**: 8 GB disk, duraklatma yok, günlük yedek ([fiyatlar](https://supabase.com/pricing), [duraklatma](https://supabase.com/docs/guides/platform/free-project-pausing)) | supabase.com |
| Anthropic | `lib/ai-budget.ts`: global **150 istek/gün**, fail-open. `PREMIUM_PREVIEW = true` → herkes premium limitlerinde (`aiExplanationsPerDay: Infinity`) | Kullanılan modeller Haiku 4.5 (**$1 / $5** milyon token giriş/çıkış) ve Sonnet 4.6 (**$3 / $15**) ([fiyatlar](https://platform.claude.com/docs/en/about-claude/pricing)). Dosyadaki "~$3/gün" tahmini **ölçülmüş değil**. Kullanıcı arttıkça 150 sınırı herkes için erken dolar | repo + Anthropic |
| BIST veri lisansı | Yok | Bölüm 4. Ücretsiz olmak maliyeti kaldırmıyor; kullanıcı başı ücretli veride maliyet kullanıcı sayısıyla artar | BIST |

**Ücretsiz başlangıcın sonuçları:**
- Ücretsiz sürümü açmadan önce `PREMIUM_PREVIEW`'in kalıcı ücretsiz katmana dönüşmesi gerekir. Bunun için AI'da kullanıcı başı günlük sınır şart: bugünkü global sayaç bir kullanıcının herkesin hakkını bitirmesine izin veriyor.
- "Ücretsiz" demek BIST lisans durumunu değiştirmiyor (bölüm 4). Vercel'de ise ancak hiç gelir amacı yoksa Hobby savunulabilir. Pre-alpha sonrası gelir planı varsa Pro'ya geçmek dürüst olan.

**Gelir modeli seçenekleri (kısa):**
1. **Freemium abonelik** (Stripe kodu var, `lib/stripe.ts`, env anahtarları yok): ücretsiz = gözlem ve tarama; ücretli = AI analiz kotası, sınırsız alarm, kayıtlı tarama.
2. **Lisanslı veri eklentisi:** takas/AKD paketi lisans maliyeti kadar ücretli ek. Maliyet kullanıcı sayısıyla ölçeklendiği için ücretsizde verilemez.
3. **Reklam / aracı kurum yönlendirmesi:** önermiyorum. Yatırım tavsiyesi algısı ve çıkar çatışması doğurur, "manipüle etme" ilkesiyle çatışır.

## 6. Önerilen sıra
**Önce (her şeyden bağımsız):** BIST'e yazılı soru + avukat görüşü (bölüm 4). Cevap gecikmeli fiyatı göstermemizi bile etkileyebilir.

**Ücretsiz verilerle en yüksek değerli işler:**
1. **Hazır temel taramalar** (betimleyici adlar, kaynak + tarih, "ölçüm yok/var" etiketi). Veri elimizde, en çok kullanılan rakip menüsü bu. *Büyük iş → spec.*
2. **SPK bülteni ile şirket olayları:** halka arz, bedelli/bedelsiz, borçlanma ihracı, işlem yasakları. Önce PDF ayrıştırma ölçümü ve SPK yeniden kullanım şartı. *Orta.*
3. **Kayıtlı tarama + tarama sonucu alarmı** (`TaramaScreen`'e kaydetme). *Orta.*
4. **Takas kartının düzeltilmesi** (takas spec'i A maddesi; bugün yanıltıcı "Güçlü Kurumsal İlgi" basıyor). *Küçük, bekliyor.*
5. **Alarm sıklığı:** Vercel Pro kararına bağlı. Lisans cevabı gelmeden "neredeyse anlık" yapılmamalı.

**Lisans için ilk alınacak tek veri (önerim): BIST gecikmeli veri dağıtım yetkisi** (doğrudan BIST'ten ya da bir dağıtıcı üzerinden alt dağıtıcı olarak).
Gerekçe: (a) bugün zaten gösterdiğimiz verinin yasal zemini, diğer her özellik bunun üzerine kuruluyor. (b) SSS'e göre kullanıcı başı ücreti yok, yani ücretsiz
uygulamada maliyet kullanıcı sayısıyla büyümüyor. (c) Gösterimsiz kullanım (skor/tarama) da aynı görüşmede netleşir.
AKD veya MKK takas verisi bundan sonra gelir: rakibi en çok ayıran veri bu ama kullanıcı paketleri ücretli (MKK 1.000 kullanıcı 65.000 TL/ay görünüyor, doğrulanmadı) ve ücretsiz modelle uyumsuz.

## Doğrulanamayanlar
- BIST ücret tablosunun güncel sürümü, rakamların dönemi (aylık/yıllık). Kaynak sayfalar doğrudan okunamadı.
- Ticari olmayan/ücretsiz kullanım istisnası (bulunamadı; yokluğu da kesinleşmedi).
- SPK bülteni ve RSS kaynaklarının yeniden kullanım şartları.
- Endeks ağırlıkları için ücretsiz kaynak; BIST tedbirli/açığa satış verisinin makine-okunur ücretsiz yayını.
- KAP veri lisansı ve Foreks/Matriks kurumsal API fiyatları (yayımlanmamış, teklif gerekir).
- Vercel Pro fiyatı; AI'nın gerçek günlük maliyeti (ölçülmedi).
