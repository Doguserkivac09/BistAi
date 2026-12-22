# Takas / AKD / derinlik verisi: ücretsiz kaynak araştırması
> 2026-12-22 · Durum: TASLAK · İsteyen: kullanıcı ("takas verisini ücretsiz kullanmak istiyorum; DeepSeek tablosunu incele, işe yarayan varsa direkt kullanalım")

## Amaç
Kullanıcı BIST takas verisini (varsa AKD ve derinliği de) ücretsiz ve **ticari olmayan** amaçla
göstermek istiyor. Bu spec önce DeepSeek'in verdiği 4 adayı birincil kaynaklarla doğruluyor ya da
çürütüyor. Sonra "ücretsiz ve izinli kaynak var mı" sorusuna dürüst bir cevap veriyor ve mevcut
"takas" kartının gerçekte neyi gösterdiğini ortaya koyuyor.

### Kavramlar (birbirinin yerine geçmez; kullanıcıya bu ayrımla anlatılacak)
| Kavram | Ne | Sıklık | Örnek soru |
|---|---|---|---|
| **Takas** (saklama dağılımı) | Bir hissenin halka açık paylarının hangi aracı kurumun MKK/Takasbank hesabında saklandığı ve bunun değişimi; "yabancı takas oranı" bunun yerli/yabancı kırılımı | Gün sonu (yabancı/uyruk kırılımı MKK'da 10 iş günü gecikmeli) | "X kurumu bu hissede payını artırdı mı?" |
| **AKD** (aracı kurum dağılımı) | Gün içi/gün sonu **işlem** dağılımı: hangi kurum ne kadar aldı/sattı | Anlık veya gün sonu | "Bugün en çok kim aldı?" |
| **Derinlik** (emir defteri) | Bekleyen alış/satış emirlerinin fiyat kademeleri (5/10/25 kademe) | Anlık | "Şu an 42,10'da kaç lot satış bekliyor?" |

**Derinlik takas değildir.** Derinlik sağlayan bir kaynak takas sorusuna cevap vermez.

## Bugün nasıl çalışıyor (dosya:satır)
- `components/TakasKarti.tsx:4-10` adı "Takas" ama **takas verisi değil**. Kaynak Yahoo
  `heldPercentInstitutions` / `heldPercentInsiders` / `shortRatio` (`lib/yahoo-fundamentals.ts:176-178`),
  `/api/fundamentals/[sembol]` üzerinden geliyor.
- `app/hisse/[sembol]/HisseDetailClient.tsx:1583-1589` bu kartı "Yabancı Yatırımcı Analizi" başlığıyla,
  Hisse Detay → Temel sekmesinde Gelişmiş modda gösteriyor. Bu sekme canlıda,
  `components/new/HisseDetayScreen.tsx` içinden açılıyor.
- `TakasKarti.tsx:106-112, 141`: kurumsal pay ≥ %40 ise **"bullish" / "Güçlü Kurumsal İlgi"** etiketi
  basılıyor ve "güçlü kurumsal / **yabancı** ilgiye işaret eder" deniyor. Satır 248 ve 262'de
  "açığa satış baskısı", "yönetim inancı güçlü" yazıyor. Sicil kaydı yok. Ayrıca Yahoo'nun
  kurumsal sahiplik oranı "yabancı" anlamına gelmiyor.
- `app/api/bugun/route.ts:12-15`: "Yabancı takas hareketi" bloğu bilerek konmadı (ücretsiz kaynak yok, 2026-09-12 ölçümü).
- `lib/smart-signal/provider-ohlcv.ts:2`, `types.ts:13`: "Akıllı para" bir OHLCV proxy'si ve kendini öyle
  etiketliyor (`'ohlcv-proxy' | 'takas'`). `AkilliPara.tsx` ölü dosya (mimari envanter).
- Önceki ölçüm (`scripts/veri-fizibilite.ts`, arşiv `docs/arsiv/CLAUDE-tarihce-2026.md:388-403`):
  İş Yatırım günlük yabancı oranları evrenin yalnız %2'sini kapsıyor (NO-GO). İş Yatırım takas sayfası 404 veriyor.
  MKK / BIST DataStore'da makine-okunur ücretsiz uç yok. Kurum bazlı takas ücretli. KAP bot korumalı (D19).

## Aday kaynaklar: kanıt tablosu
Not: Bu oturumun ağı itick.org, bisthub, forinvest.com ve borsaistanbul.com hostlarına kapalı
(proxy 403). Aşağıdakiler web aramasıyla bulunan sağlayıcı sayfalarına dayanıyor. Hiçbir uç
**çağrılmadı**, hiçbir erişim sonucu uydurulmadı.

| Aday | Var mı? | BIST? | Hangi veri | Ücretsiz katman | Gösterim izni (son kullanıcıya) | Karar |
|---|---|---|---|---|---|---|
| **itick API** | Var. Resmî doküman [Stock Depth](https://docs.itick.org/en/rest-api/stocks/stock-depth) | Var. `region=TR` piyasa listesinde. BIST kapsamını üçüncü taraf blog ve ürün sayfası söylüyor | **Yalnız derinlik** (5/10 kademe) + kotasyon + mum. Takas ve AKD **yok** | [Free plan](https://itick.org/en/free-market-data-api): 5 REST/dk, 1 WS bağlantısı, 3 abonelik. Kendi blogunda çelişkili rakam var (8/dk, 800/gün). Free plan **kişisel/değerlendirme kullanımı** | Yeniden dağıtım/gösterim maddesi bulunamadı. itick'in BIST lisanslı dağıtıcı olduğuna dair kanıt **YOK**. BIST verisini (gecikmeli dahil) bir sitede göstermek BIST [Veri Dağıtım Sözleşmesi](https://borsaistanbul.com/tr/sayfa/186/borsa-istanbul-veri-dagitim-sozlesmesi) gerektiriyor ([SSS](https://www.borsaistanbul.com/sss/veri-dagitim-ve-endeks-lisanslama)) | ❌ Takas sorusunu çözmüyor. Derinlik için de gösterim izni yok. 5 çağrı/dk ile 619 sembol hizmet edilemez |
| **BistHub** | **Kanıt YOK**. "BistHub" adıyla hiçbir arama sonucu çıkmadı. Benzer iddialı Telegram botları var (ör. [@ucretsizderinlikbot](https://t.me/ucretsizderinlikbot), [forum ilanı](https://forum.donanimhaber.com/canli-veri-akd-takas-ucretli-degil-bedava-telegram-bot--163090714)) | ? | İddia: 25 kademe, AKD, takas | API yok | Lisanslı dağıtıcı olduğuna dair kanıt yok. Ücretli BIST verisini bedava dağıtıyor görünmesi lisans riski | ❌ Ne kullanılır ne kazınır (D19, etik). Dış bağlantı da **önerilmez** (aşağıya bakın) |
| **Bürküt SDK** | **Kanıt YOK**. Bu adla ürün, doküman veya fiyat sayfası bulunamadı | ? | DeepSeek'e göre fiyat/hacim | ? | ? | ❌ Kapsam dışı. Fiyat/hacim zaten Yahoo'dan geliyor |
| **ForInvest MCP** | Var. Foreks'in resmî sunucusu ([PulseMCP](https://www.pulsemcp.com/servers/forinvest), `mcp.forinvest.com/mcp`, API anahtarı gerekli) | Var | Ücretsiz planda 15 dk gecikmeli piyasa verisi. 10 kademe derinlik, hisse/kurum bazlı aracı kurum dağılımı ve takas ekranı **ücretli** planlarda ([planlar](https://www.forinvest.com/planlar), [Pro](https://www.forinvest.com/pro-plan)) | Var ama sınırları yayımlanmamış. MCP araç listesi doğrulanamadı | MCP bir AI istemcisine kişisel erişim için. Uygulamamızın kullanıcılarına yeniden yayın izni bulunamadı | ❌ Ücretsiz katmanda takas/AKD yok. Gösterim izni belirsiz |

### Resmî zemin (neden ücretsiz takas yok)
- **1 Ocak 2025'ten bu yana** saklama bakiyesi (takas) verileri Borsa İstanbul kararıyla **ücretli ve
  veri yayın lisansına bağlı**. Ücretsiz sunan Fintables bu verileri kapattı ([duyuru](https://x.com/fintables/status/1871884891274514674)).
  Bugün Fintables'ta takas analizi "paket + MKK Verileri lisansı" ile sunuluyor ([sayfa](https://fintables.com/sirketler/AKBNK/takas-analizi)).
- BIST ücret tablosunda "MKK Verileri" kalemi var ([ücretlendirme tablosu PDF](https://www.borsaistanbul.com/files/borsa-istanbul-ucretlendirme-tablosu.pdf)).
  Aracı kurum fiyat listelerinde AKD ("gün sonu aracı kurum dağılımı", "PITE") ve 25 kademe derinlik
  ayrı ücretli paketler ([Alnus](https://www.alnusyatirim.com/data-ucretleri), [infoyatırım](https://infoyatirim.com/hesap-ac/2024-ucretler)).
- Bir sitede BIST verisi göstermek için Dağıtıcı/Alt Dağıtıcı lisansı gerekiyor (Veri Dağıtım Sözleşmesi;
  türetilmiş ve gösterimsiz kullanım da sözleşmeye tabi). "Ticari değil" olmak bu şartı kaldıran bir
  istisna olarak **bulunamadı**. Doğrudan kaynak metnin bu oturumda okunamadığını not ediyorum.

### Ek aday: ücretsiz ve resmî ama **toplam (piyasa geneli)**
| Aday | Veri | Sıklık | Kanıt | Durum |
|---|---|---|---|---|
| **MKK Aylık Piyasa Bülteni / Sistem İstatistikleri (PDF)** | Piyasa geneli yerli/yabancı saklama oranı (halka açık piyasa değerine göre), yatırımcı sayıları | Aylık. Uyruk kırılımı 10 iş günü gecikmeli | [Bülten Tem 2026](https://www.mkk.com.tr/sites/default/files/2026-08/MKK-Aylik-Piyasa-Bulteni-Temmuz-2026.pdf), [Sistem ist. Haz 2026](https://www.mkk.com.tr/sites/default/files/2026-07/MKK_S%C4%B0STEM_ISTATISTIKLERI_HAZ%C4%B0RAN_2026.pdf) | Herkese açık yayın. **Hisse bazlı değil, kurum bazlı değil**. Makine-okunurluk ve yeniden kullanım şartı **ölçülmedi** |
| İş Yatırım günlük yabancı oranları | Top-N hisse | Günlük | Önceki ölçüm %2 kapsam | ❌ NO-GO (2026-09-12) |

## Önerilen yol
**Dürüst sonuç:** Hisse bazlı ve aracı kurum bazlı takas, AKD ve derinlik için **ücretsiz, izinli,
makine-okunur bir kaynak bulunamadı.** DeepSeek tablosundaki 4 adaydan hiçbiri takas sorununu
çözmüyor. itick yalnız derinlik veriyor. BistHub ve Bürküt'ün varlığı doğrulanamadı. ForInvest'te
takas/AKD ücretli planlarda. Bu yüzden "direkt kullanalım" diyebileceğimiz bir kaynak yok.

Önerim, üç bağımsız adım (her biri ayrı onaya tabi):

**A. Mevcut kartın düzeltilmesi (önerilen, öncelikli; veri gerektirmiyor).** `TakasKarti` bugün İ1 ve İ3'ü ihlal ediyor.
1. Başlık "Yabancı Yatırımcı Analizi" yerine "Sahiplik yapısı (Yahoo)" olacak. Bileşen adı da `SahiplikKarti` olacak.
   Kartta şu not yer alacak: "Takas (aracı kurum saklama) verisi değildir. Kurumsal pay yabancı payı anlamına gelmez."
2. "bullish/bearish", "Güçlü/Düşük Kurumsal İlgi", "açığa satış baskısı" ve "yönetim inancı güçlü"
   yorumları ile kırmızı/yeşil eşik renkleri kalkacak. Yerlerine nötr sayılar gelecek: "%x kurumsal · %y içeriden · Yahoo · <tarih>" (İ2).
3. BIST hisselerinde Yahoo `shortRatio` anlamlı değil (BIST'te ABD tipi açığa satış raporlaması yok).
   Bu alan **"veri yok"** gösterilir ya da kaldırılır (İ3). Önerim: kaldır.

**B. Piyasa geneli yabancı saklama oranı (isteğe bağlı, ölçüm sonrası).** MKK aylık PDF'ten piyasa
geneli yabancı oranı alınır ve "Büyük resim" ekranında tek satırla gösterilir. Örnek:
"Yabancı saklama oranı %36,9 · MKK · Eylül 2026 (aylık)". Bayatlık eşiği 45 gün, etiket 🟢/🟡 (İ2/İ3).
Yorum ve yön yazılmaz.
- **Ölçüm adımı (önce):** GitHub Actions işi (`workflow_dispatch`, sır yok). İş MKK PDF URL kalıbını, HTTP
  durumunu, içerik türünü ve PDF'ten tabloyu ayıklayıp ayıklayamadığını raporlar. Container'dan değil
  Actions'tan çalışır, çünkü bu oturumun ağı kapalı. Eşik önceden yazılır: son 3 ayın PDF'i
  bulunmalı ve oran 3/3 ayıklanmalı. Tutmazsa B iptal edilir.
- MKK yayınlarının yeniden kullanım şartı okunur. Atıf yeterli değilse B iptal edilir.
- Uygulanırsa: aylık cron → `ai_cache` tek satır (MIMARI deseni) → okuma route'u herkese açık ve
  salt okunur olur (yeni sır yok). G5'e göre IP bazlı RL `lib/rate-limit.ts` ile sağlanır.

**C. Dış bağlantı (isteğe bağlı).** Hisse Detay'da şöyle bir not olur: "Hisse bazlı takas/AKD
verisi lisanslı ve ücretlidir. Aracı kurumunuzun uygulamasında veya lisanslı platformlarda
görebilirsiniz." Bağlantı yalnız lisanslı olduğu belgelenen platformlara verilir (ör. aracı kurum
platformları, Fintables). Lisans durumu belirsiz Telegram botlarına ve BistHub benzeri kaynaklara
**bağlantı verilmez**, çünkü yatırımcıyı lisanssız olabilecek veriye yönlendirmek "gereken bilgiyi
ver" ilkesine aykırı. Belirli bir markaya bağlantı tanıtım gibi okunabilir. Önerim: genel metin, marka yok.

**Kapsam dışı:** Lisanslı ücretli veri (MKK Verileri, PITE, PD2+) satın alma kararı, ayrı bir
iş kararı olarak ele alınır. Arşivdeki kural geçerli: ücretli veri ancak ileriye dönük kayıtla anlam
kazanır. Scraping, bot aşma ve Telegram botu kullanma da kapsam dışı. `smart-signal` proxy'sinin
"takas" sağlayıcısı da kapsam dışı.

## İlke riskleri
- **İ1:** `TakasKarti` "Güçlü Kurumsal İlgi/bullish" etiketini sicilsiz basıyor (`SICIL_DEFTERI`'nde kayıt yok) → A.2 ile gözlem sayısına dönüşür.
- **İ3:** Yahoo kurumsal payı "yabancı takas" gibi sunuluyor; BIST için `shortRatio` anlamsız → A.1/A.3. B'de aylık veri bayatlık etiketi taşır.
- **İ2:** Kartta veri tarihi yok → A.2 kaynak + tarih ekler.
- **İ5/İ7:** "açığa satış baskısı", "yönetim inancı" yorumları → kaldırılır.
- **İ9:** Takas/yabancı akışından getiri veya edge iddiası yok ve kurulmayacak.
- **Hukuki:** Gösterim lisansı olmayan kaynaktan BIST verisi yayınlamak (itick free, botlar) → kapsam dışı.

## Güvenlik yüzeyi (route → yetki sınıfı)
- A: yeni route yok. `/api/fundamentals/[sembol]` değişmiyor.
- B (uygulanırsa): yeni cron route → `requireCron` (G-1, Bearer). Okuma route'u herkese açık, salt okunur, RL'li.
  Dış istek yalnız `mkk.com.tr` hostuna gider. API anahtarı yok.
- itick veya ForInvest seçilirse (önerilmiyor): anahtar yalnız sunucu env'inde tutulur (`NEXT_PUBLIC_` yok),
  çağrılar cron'dan yapılır ve önbellekten sunulur. İstemci doğrudan dış API'ye gitmez.

## Kabul ölçütleri
1. (A) THYAO Hisse Detay → Temel → Gelişmiş açılır. Kart başlığı "Sahiplik yapısı (Yahoo)" olur. Kartta "Takas verisi değildir" notu ve veri tarihi görünür. "bullish", "Güçlü Kurumsal İlgi", "açığa satış baskısı", "yönetim inancı" metinleri sayfada **yoktur**.
2. (A) Yahoo kurumsal ve içeriden payın ikisi de null ise kart "veri yok" gösterir; 0 veya boş gauge göstermez.
3. (A) `npm test` ilke testi geçer; `bilinen-ihlaller.json` büyümez.
4. (B, yalnız ölçüm GO ise) Actions ölçüm çıktısı spec'e eklenmiştir. "Büyük resim" ekranında yabancı saklama oranı satırı "MKK · <ay>" etiketiyle görünür. Veri 45 günden eskiyse 🟡 "bayat" etiketi çıkar. Veri yoksa "veri yok" yazar.
5. (C) Hisse Detay'da takas notu görünür ve lisanssız kaynağa bağlantı içermez.

## Etkilenen dosyalar
A: `components/TakasKarti.tsx` (→ `SahiplikKarti.tsx`), `app/hisse/[sembol]/HisseDetailClient.tsx:1583-1589`, `lib/__tests__/` (yeni metin testi), `changelog.json`.
B: `.github/workflows/` (ölçüm işi), `app/api/cron/...` (yeni), `lib/...` (MKK ayrıştırıcı), `vercel.json`, Büyük resim bileşeni.
C: Hisse Detay Temel sekmesi metni (`lib/` tek kaynak metin).

## Açık sorular (yalnız kullanıcı cevaplayabilir)
1. Hisse bazlı ücretsiz takas bulunamadı. A (mevcut yanıltıcı kartı düzeltmek) hemen yapılsın mı?
2. B için önce piyasa geneli **aylık** yabancı saklama oranının ölçümü yapılsın mı? Bu hisse bazlı değil.
3. C: Takas için dışarıya yönlendiren bir not ister misin? Markasız mı olsun, yoksa lisanslı bir platform adı mı verilsin?
4. Ücretli lisans (MKK Verileri / AKD paketi) seçeneği hiç masada mı, yoksa "yalnız ücretsiz" kesin mi?
5. "BistHub" ile kastettiğin sitenin veya botun adresi var mı? Varsa lisans durumu ayrıca incelenir. Bu spec onu bulamadı.
