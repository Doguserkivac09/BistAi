# K3: Ana Sayfa (/bugun) ve Portföy (/portfolyo) ekranlarına referans tasarım
> 2026-12-30 · Durum: TASLAK rev. 3 (müdür DÜZELT'leri işlendi; kullanıcı 4 soruyu cevapladı; Faz A0 eklendi, A0 için 2 soru ve müdür görüşü bekleniyor) · İsteyen: kullanıcı (K2'nin devamı)
> Referans: `docs/tasarim/2026-12-k2/referans.png`. Üst satırdaki 1. telefon "Ana Sayfa", alt satırdaki 1. telefon "Portföyüm".
> Örnek spec ve geçerli talimatlar: `docs/specs/2026-12-29-k2-hisse-detay.md`.

## Amaç
Ana Sayfa ve Portföy, K2'de Hisse Detay'a uygulanan referans dile geçecek. Kullanıcının K2 talimatı burada da aynen geçerli:
- Önce görsel sadakat, sonra işlevsellik. Kendi tasarımımızı yapmıyoruz.
- Palet ve kart düzeni değişmez. Gradient ve parlama her yere yayılmaz.
- Rastgele rakam yok. Veri yoksa "veri bulunamadı" ya da "veri yok" yazılır.
- Mevcut API, auth ve backend'e dokunulmaz. Gereksiz bağımlılık eklenmez.

Bugün'de kullanıcının "C" kararı (K1 Faz 2) geçerli kalır: ekran gözlem akışıdır, hüküm vermez. Çalışan bölümler kalır.
Referansta gerçek verisi olmayan ya da İ1–İ9'a takılan öğeler için aşağıda dürüst bir karşılık öneriliyor.

## Kullanıcı kararları (2026-12-30)
1. **Selam ve endeks kutuları:** geri gelsin (önerilen seçenek). K1 kararı 2'nin bu kısmı bu ekran için değişti.
2. **Vitrin kartı:** kullanıcının kendi cevabı: *"Fotoğrafları bul ve çek her hissenin logosu olsun."* Bunun anlamı:
   - Vitrin kartında gerçek bir fotoğraf olacak.
   - **Her hissenin gerçek şirket logosu** görünecek: Radarım, Hisse Detay başlığı, portföy listesi, Bugün listeleri.
     K2 kararı 4'teki harf dairesinin yerine geçer. Logo yoksa harf dairesi yedek olarak kalır.
   - Kartın metni müdürlerin hero kararıyla aynı: kural tabanlı günün özeti, "Piyasa özeti →" düğmesi.
   - Uygulama yolu: **Faz A0** (aşağıda).
3. **Portföy grafiği:** yalnız 1H ve 1A. Aralıkta alınmış pozisyon için not ve işaret zorunlu (kabul 13).
4. **Dağılım ve alt kart:** sektör halkası + kural tabanlı "Portföy özeti" satırı. Kupa kartı yok.

## Bugün nasıl çalışıyor
- **Bugün** (`components/new/BugunScreen.tsx:79-168`): tek sütun, en fazla 760 px, K1 jetonları (`k1-*`, açık/koyu tema). Sıra şöyle:
  `SayfaBasligi` (`:134`; üst satır tarih + borsa durumu, başlık `buildSummary`'nin ilk cümlesi) → gözlem çerçevesi metni (`:135`) →
  `PortfoyBolumu` (`:137`) → `TakipBolumu` (ilk 3 sembol, `:138-140`) → `GozlemlerBolumu` (`:142`) → `PiyasadaBugun` (hacmi olağan dışı artanlar,
  en çok işlem görenler, sektörler, gündemden 2 haber; `:150`) → `BilancolarBolumu` (`:163`) → `YasalFeragat` (`:165`).
  Veri akışı: `/api/bugun`, `/api/haber`, `/api/portfolyo` ve `/api/watchlist` (401 gelirse blok gizlenir), tek toplu istekle `/api/ohlcv/toplu` (`:92-110`).
  Her uç kendi durumunu taşır; hata boş sayılmaz.
- **K1 kararı 2** (`docs/specs/2026-12-27-tasarim-k1.md:375`): BIST 100 kartı, döviz ve altın kartları, genişlik şeridi ve **selamlama Bugün'den kalktı**,
  Piyasa ekranında duruyor. `lib/__tests__/bugun-k1-duzelt.test.ts:236-239` testi, `/api/bugun`'un XU030/USDTRY okumadığını doğruluyor.
- **Portföy hub** (`components/new/PortfolyoHubScreen.tsx:448-481`): alt çizgili sekmeler (Özet, Takip Listem, Alarmlar, Sinyal Takip; `lib/portfolyo-sekmeleri.ts`).
  Özet sekmesi `PortfoyumScreen`'dir. Diğer sekmeler eski "liquid glass" dilinde, sabit hex renkli.
  Takip Listem ve Sinyal Takip "Güçlü İzle…Uzak Dur" verdict etiketlerini taşıyor (`:34-39`). Bu dürüstlük envanterinde açık bir maddedir
  (`docs/denetim/2026-12-durustluk-envanteri.md:46-47`).
- **Portföy Özet** (`components/new/PortfoyumScreen.tsx:31-318`): değer kartı (`DegerKarti`, `components/new/portfoyum/PortfoyKartlari.tsx:81-170`).
  Kart şunları gösterir: toplam değer, son işlem günü değişimi, 30 günlük eğri ("bugünkü pozisyonların son 30 gündeki seyri"),
  K/Z / Getiri / Maliyet şeridi, fiyat yaşı satırı ve "brüt; komisyon ve temettü hariç" notu. Ayrıca şunlar var:
  sektör dağılımı (`DagilimKarti`), kural tabanlı özet metni (`portfoyOzetMetni`, `lib/portfoy-ozet.ts:154`), Varlıklarım listesi,
  ekle/düzenle/sil modali, CSV indirme ve "AI ile analiz et" bağlantısı.
- **K2 kapsamı**: `lib/k2.ts:34` `k2EkraniMi` bugün yalnız `/hisse/<sembol>` için doğru döner. AppShell bu rotada mobil üst çubuğu gizler,
  zemini ve alt menüyü K2'ye çevirir (`components/new/AppShell.tsx:64,88,98,101`). Jetonlar `app/globals.css:89` içindeki `.k2` bloğunda.

## Kapsam / Kapsam dışı
**Faz A0: Logo ve görsel varlıklar** (A'dan önce ayrı PR; kullanıcı kararı 2)

*Kaynak araştırması (2026-12-30, web araması):*

| Kaynak | BIST kapsaması | Lisans / kullanım koşulu | Anahtar | Gizlilik | Değerlendirme |
|---|---|---|---|---|---|
| **Clearbit Logo API** | — | Kapandı (Aralık 2025; HubSpot duyurusu 1 Ara, satıcı belgeleri 8 Ara diyor) | — | — | Kullanılamaz. |
| **Logo.dev** (Clearbit'in halefi) | Alan adına göre; BIST oranı bilinmiyor, ölçülmeli | Ücretsiz plan: aylık 500 bin istek (sert sınır). Ticari kullanımda sayfada "Logos provided by Logo.dev" bağlantısı zorunlu, kişisel projede değil. Kendi sunucunda saklama hakkında kaynaklar çelişiyor: fiyat sayfası "her planda saklayabilirsin" diyor, self-hosting ve caching belgeleri bunu Pro/Enterprise'a bağlıyor. Fair-use sayfası toplu otomatik indirmeyi yasaklıyor ("no scraping"). | `pk_` anahtarı (istemcide açık) | Doğrudan bağlantıda kullanıcının tarayıcısı img.logo.dev'e istek atar, IP sızar | Kendi sunucumuzda sunmak için yazılı teyit gerekir. 619 logoyu toplu indirmek fair-use'a aykırı olabilir. |
| **Brandfetch Logo API** | Alan adına göre | Ücretsiz (belgeler aylık 1 milyon, bazı sayfaları 500 bin diyor), atıf yok. **Doğrudan bağlantı zorunlu**; önbellek ve kendi sunucunda saklama yalnız özel anlaşma ya da Enterprise ile; programatik indirme engellenir. | Client ID | Her görüntülemede kullanıcının IP'si Brandfetch'e gider | Tercihimizle (indir, kendimiz sunalım) çelişiyor. |
| **Google `s2/favicons`, DuckDuckGo ikon servisi** | Sitesi olan herkes | Resmî belgesi ya da kullanım koşulu yok; Google'ınki "resmî değil, desteklenmiyor" diye anılıyor. Logo değil favicon döner (PNG, boyut yoksa 16×16). | Yok | Doğrudan bağlantıda alan adı ve IP Google/DDG'ye gider | Kalite düşük, garanti yok. Yalnız son yedek olabilir. |
| **Şirketin kendi sitesi** (`apple-touch-icon`, `<link rel=icon>`, `og:image`, sitedeki SVG logo) | Sitesi bilinen her şirket | Logo şirketin kendi yayımladığı varlık. Telif ve marka hakkı şirkette kalır; bize lisans verilmez. Hisseyi **tanımlamak** amacıyla kullanılır (borsa uygulamalarındaki yaygın uygulama). Hukuki görüş değildir. | Yok | Bir kez indirilip kendi alan adımızdan sunulursa kullanıcı tarayıcısı üçüncü tarafa gitmez | **Önerilen birincil kaynak.** Alan adı Yahoo `assetProfile.website`'tan gelir. |
| **Wikimedia Commons** | Yalnız bilinen büyük şirketlerin bir kısmı | Dosyaya göre değişir: `PD-textlogo` (özgünlük eşiğinin altında, serbest) ya da "non-free" (Commons'ta değil, Vikipedi'de adil kullanım; bizde kullanılamaz). Commons'un Türkiye sayfası logolar için eşiği "Might be OK / duruma göre" diye işaretliyor. | Yok | İndirilip kendimiz sunarız | Yalnız `PD-textlogo` etiketli dosyalar için ikincil kaynak; her dosyanın lisans şablonu tek tek okunur. |
| **Açık GitHub depoları** (`M-GOK/Bist-Logolar` MIT, `MuhammedBesir/bist-logos` ve `umitio1986/bist-logos` lisanssız; `gh search repos`, 2026-12-30) | Bilinmiyor (bu oturumun depo erişimi yok, içerik incelenemedi) | Depo sahibinin MIT lisansı yalnız kendi emeğini kapsar; logolar şirketlerindir, MIT onlar için hak vermez. Lisanssız depo hiçbir kullanım hakkı vermez. | Yok | İndirilir | **Kaynak olarak kullanılmaz.** En fazla, eksik logo listesini karşılaştırmak için başvurulur. |

*Önerilen yol:*
1. **Betik `scripts/logolar/indir.ts` (tek seferlik, yeniden çalıştırılabilir).**
   - Girdi: `BIST_SYMBOLS` (`types/index.ts:137`, 619 sembol).
   - Her sembol için Yahoo `quoteSummary(<SEMBOL>.IS, { modules: ['assetProfile'] })` ile `website` alınır.
   - Sitenin ana sayfasından sırayla SVG logo, `apple-touch-icon` (180 px), ≥ 128 px `<link rel=icon>`, `og:image` aranır.
   - Bulunan görsel 128×128 WebP'ye çevrilir (şeffaflık korunur) ve `public/logolar/<SEMBOL>.webp` olarak yazılır. Görüntü işleme için mevcut bağımlılık yoksa betik yalnız `scripts/` altında geliştirme bağımlılığı kullanır; uygulamaya yeni bağımlılık girmez.
   - Wikimedia yalnız `PD-textlogo` dosyaları için ikinci adımdır.
   - İstekler sıralı ve yavaştır (sembol başına 1–2 sn); `robots.txt` okunur, bot koruması aşılmaz (D19). Engel çıkan site "yok" sayılır.
2. **Rapor ve manifest.** Betik `scripts/logolar/rapor.json` üretir: sembol, alan adı, kaynak URL, yöntem (svg / touch-icon / favicon / og / commons), boyut, tarih.
   Ayrıca `lib/logolar.ts` üretilir: logosu olan sembollerin listesi. Bileşen yalnız listede olan sembol için `<img>` ister; listede olmayan için harf dairesi çizer, 404 isteği atılmaz.
3. **Depolama: `public/logolar/`** (Önerim; Supabase Storage değil).
   - Gerekçe: statik dosya Vercel CDN'den kendi alan adımızla sunulur; çalışma anı maliyeti ve yeni yetki yüzeyi yok.
   - Supabase Storage gereksiz bir istek zinciri ve bucket politikası (G yüzeyi) ekler. DB 378 MB ile zaten izleniyor.
   - Boyut tahmini: 128 px WebP logo başına 3–8 KB → 619 × ~5 KB ≈ **3 MB** (en kötü ~5 MB). Depo ve dağıtım için kabul edilebilir.
4. **Nerede çalışır: GitHub Actions `workflow_dispatch`** (Önerim).
   - Bu konteyner yalnız GitHub/npm gibi hostlara çıkabiliyor; Yahoo ve şirket siteleri buradan erişilemez.
   - İş akışı betiği koşar ve çıktıyı (WebP'ler + `rapor.json` + `lib/logolar.ts`) **artifact** olarak yükler. Otomatik commit ya da push yapmaz, sır gerekmez.
   - Geliştirici artifact'ı indirip manuel kontrolden sonra A0 PR'ına ekler.
   - Alternatif: kullanıcının bilgisayarında `npx tsx scripts/logolar/indir.ts` (`fund-categories` betiği gibi). CI'ya iş akışı eklemez ama kullanıcıya iş bırakır.
   - Actions seçilirse yeni iş akışı dosyası güvenlik denetçisinden geçer (izinler `contents: read`, dış ağ, artifact).
5. **Manuel kontrol listesi** (`docs/notlar/<tarih>-logo-kontrolu.md`; PR'da tamamlanır):
   - (a) Alan adı doğru şirketin mi (holding / iştirak karışması, aynı adlı yabancı şirket)?
   - (b) Görsel logo mu (genel favicon, CMS/hosting ikonu, banner, fotoğraf değil mi)?
   - (c) Güncel logo mu (eski unvan)?
   - (d) Koyu K2 zemininde görünür mü? Görünmüyorsa açık daire içinde gösterilir; logo yeniden renklendirilmez, değiştirilmez.
   - (e) BIST 30 sembollerinin hepsi tek tek gözle kontrol edilir; diğerlerinden rastgele 50 örnek.
   - Şüpheli logo silinir ve harf dairesine düşer. Yanlış logo, logosuz göstermekten kötüdür.
6. **Bileşen `components/new/k2/SembolLogosu.tsx`:** `<img src="/logolar/<SEMBOL>.webp" alt="" loading="lazy" width height>`; `onError`'da ve listede yoksa harf dairesi (K2'deki mevcut rozet).
   Hisse Detay başlığı, Radarım, portföy Varlıklarım ve Bugün listelerinde kullanılır.
7. **Ticari marka notu:** logolar yalnız hisseyi tanımlamak içindir; ortaklık, onay ya da öneri ima etmez. Yardım veya feragat altında tek satır:
   "Şirket logoları yalnız tanımlama amaçlıdır; marka hakları sahiplerine aittir." Bir şirket kaldırılmasını isterse dosya silinir, harf dairesine düşer.
   **Borsa İstanbul logosu vitrinde kullanılmaz** (kurumla ilişki ima eder).
8. **Vitrin fotoğrafı:** serbest lisanslı tek sabit fotoğraf (Önerim). Konu Soru A0-2.
   - Kaynaklar:
     - **Unsplash:** ticari kullanım serbest, atıf istenmez. Tanınabilir marka ya da kişi için ayrıca izin gerekebilir.
     - **Pexels:** CC0 benzeri. Koşulları tanınabilir marka, logo, kişi ve **bina** içeren içeriğin ticari kullanımını açıkça kısıtlıyor.
     - **Wikimedia Commons:** CC BY / CC BY-SA ise atıf ve lisans adı zorunlu. Borsa İstanbul binasının Vikipedi'deki 2007 fotoğrafının lisansı bu araştırmada teyit edilemedi.
   - Seçilen dosyanın kaynak sayfası, yazarı ve lisansı `public/gorseller/KAYNAKLAR.md`'ye yazılır.
   - Kartın köşesinde "Fotoğraf: <yazar> / <kaynak>" yazılır. Unsplash'ta zorunlu değil ama İ2 ruhuyla yazılır.
   - WebP olarak en fazla 1200 px ve ~120 KB tutulur; `fetchpriority` yok, LCP'yi bozmaz (First Load ölçümünde görülür).
   - **Sektöre göre birden çok fotoğraf önerilmez:** günün özetine göre fotoğraf seçmek ("bankacılık öne çıktı" → banka fotoğrafı) metne yorum katar (İ1/İ7) ve hayal satma riski taşır.

*A0 kabul ölçütleri:*
- A0-1. `public/logolar/` içindeki her dosyanın `scripts/logolar/rapor.json`'da kaynak URL'si ve yöntemi var. `lib/logolar.ts` listesi dosyalarla birebir aynı (test).
- A0-2. Listede olmayan sembolde (ör. yeni halka arz) `SembolLogosu` ağ isteği atmadan harf dairesi çizer. Dosya 404 dönerse de harf dairesine düşer (test).
- A0-3. Uygulamada üçüncü taraf logo alan adına (`logo.dev`, `brandfetch`, `google.com/s2`, `duckduckgo`) istek yok (statik test: kaynak kodda bu adresler geçmez).
- A0-4. Manuel kontrol listesi PR'da doldurulmuş. BIST 30'un tamamı kontrol edilmiş. Kapsama oranı (logolu / 619) PR'da yazılı; hedef oran yok, eksik harf dairesine düşer.
- A0-5. Vitrin fotoğrafının lisansı `KAYNAKLAR.md`'de, atıf kartta görünür. Fotoğrafta Borsa İstanbul logosu ya da başka bir marka logosu okunur biçimde yok.
- A0-6. Toplam `public/logolar/` boyutu ≤ 6 MB. Hisse Detay, Bugün ve Portföy First Load JS boyutu değişmez (logolar JS'e girmez).
- A0-7. Yasal feragat ya da Yardım altında marka notu satırı var.

**Faz A: Ana Sayfa (`/bugun`)**, referans 1. telefon, yukarıdan aşağı:
1. **Başlık:** solda BISTAI logosu (mevcut `Wordmark`), sağda bildirim zili ve avatar. Ekran K2 kapsamına girer, mobil üst çubuk gizlenir.
   Başlık yalnız mobilde (`lg:hidden`); masaüstünde kabuğun üst çubuğu ve kenar çubuğu zaten var. Selam satırı masaüstünde de kalır.
   Avatar düz `<img referrerPolicy="no-referrer" alt="">` (ProfilScreen deseni, `components/new/ProfilScreen.tsx:67`), `next/image` değil;
   `onError`'da baş harfe düşer.
2. **Selam satırı:** "Günaydın / İyi günler / İyi akşamlar <ad>" (İstanbul saatine göre). Altında "<tarih> · <borsa durumu>".
   Borsa durumu mevcut `bugunUstSatiri` ile yazılır. Mobil üst çubuktaki `BorsaDurumu` kalktığı için seans bilgisi buraya taşınır (D35).
3. **Hero kart:** başlık, 2 satır metin ve bir düğme. Metin kural tabanlı günün özetidir (`summaryParts`), düğme "Piyasa özeti →".
   Arkada Faz A0'da seçilen serbest lisanslı fotoğraf ve okunabilirlik için koyu örtü olur. Atıf satırı küçük yazıyla kartın içinde yer alır.
   Fotoğraf yüklenemezse kart, aynı yerde aynı boyutta düz `.k2` kartına döner.
4. **Endeks kutuları (3 sütun):** BIST 100 · BIST 30 · USD/TRY. Kutuda değer, ▲/▼ günlük % ve küçük tarih notu olur.
   İstekler `days=365` ile atılır (`BuyukResim.tsx:37` ile aynı CDN anahtarı) ve `Promise.allSettled` ile birbirinden bağımsızdır.
   XU100/XU030 değeri, değişimi ve tarihi mevcut `lib/piyasa/endeks.ts` özetinden gelir. USD/TRY için ayrı saf ve testli fonksiyon yazılır:
   önceki mum Yahoo'nun gününe göre alınır (BIST takvimine göre değil); tarih + saat notu zorunlu.
   Endeks kutusunda "kapanış" sözü yalnız kapanışı oturmuş mumda (`fiyatDurumu`, 18:10 sonrası) yazılır; seans içinde "gecikmeli".
   Bu öğe K1 kararı 2'yi geri alır (kullanıcı kararı 1, 2026-12-30).
5. **"Radarım":** takip listesinin ilk 3 sembolü. Her satırda sembol, olay çipi, değişim % ve sparkline olur. Sağda "Tümünü gör →". **Faz C canlıya çıkana dek** bağlantı
   Bugün'deki tam takip listesine gider (sayfa içi `#takip-listen`; Takip sekmesi sicilsiz verdict taşıyor, İ1, envanter 46).
   C canlıya çıkınca `/portfolyo?tab=takip`'e döner.
   Rozet "N gözlem" yazar ve mavidir, kırmızı değildir (gerekçe aşağıda).
6. **Referansta olmayan ama kalan bölümler:** aşağıdaki tabloya bakın. Hepsi K2 kart dilinde, referanstaki kart, liste ve sparkline biçiminde çizilir.
7. Alt menü zaten K2'de (K2 "G"). Bu ekranda da K2 görünümü açılır.

**Mevcut Bugün bölümleri: referansta yeri var mı, ne olacak?**

| Bölüm (bugün) | Referansta | Önerim |
|---|---|---|
| Başlık (`buildSummary` ilk cümlesi, h1) | Selam satırı + hero kart | Cümle hero karta taşınır (kullanıcı kararı 2). h1 selam satırı olur. |
| Gözlem çerçevesi metni | Yok | Kalır. Hero kartın altında küçük not: "Gözlem akışı · al/sat önerisi değil" (İ1, İ7). |
| Portföyün (değer + günlük değişim) | Yok (Portföy sekmesinde var) | **Kalır**, Radarım'ın altında tek satırlık kart olarak, "Portföy →" bağlantısıyla. |
| Takip listen (ilk 3) | **Radarım** | Radarım'a dönüşür. Aynı veri (`takipSatirlari`) kullanılır, üstüne olay çipi eklenir. |
| Gözlemler (piyasa geneli) | Yok | **Kalır**, ilk 3 + "Tümü →". Radarım çiplerinin kaynağı da budur. |
| Piyasada bugün (4 alt liste) | Yok | **Kalır** (C kararı), her listede ilk 3. Gündem 2 haber olarak kalır. |
| Yaklaşan bilançolar | Yok | **Kalır**. Yahoo'nun tahmini tarihi olduğu etiketi korunur. |
| Yasal feragat | Yok | Kalır (İ8). |

**Faz B: Portföy (`/portfolyo`, Özet sekmesi)**, referans alt satır 1. telefon:
1. **Başlık:** "Portföyüm" ve sağda bir seçici. Önerim: referanstaki "Tümü ⌄" bir varlık sınıfı filtresi; bizde yalnız hisse olduğu için
   seçici yerine hub sekmeleri (Özet / Takip Listem / Alarmlar / Sinyal Takip) gelir. Seçili sekme hap biçiminde gösterilir.
   Mevcut alt çizgili sekme şeridi kalkar. `?tab=` derin bağlantısı korunur.
   Başlık ve sekme seçici **yeni dosyada** yazılır: `components/new/portfoyum/HubBasligi.tsx`. Yalnız bu dosya `K2_DOSYALAR`'a girer.
   `PortfolyoHubScreen.tsx` (27 sabit hex / glass kullanımı) Faz C'ye kadar bilinçli olarak K2 listesinin dışında kalır.
   `k2EkraniMi` yolu gördüğü için `/portfolyo?tab=takip|alarmlar|sinyal` da K2 zeminini alır. Eski sekmelerin bu zeminde okunabildiği,
   B'de en az bir K1_GORSEL ara referansıyla kanıtlanır.
2. **Büyük değer + getiri:** "523.750 ₺ ▲ +%18,7" biçimi. Getiri **maliyete göre**, brüt (`PortfoyOzeti.karPct`). Hemen altında küçük not:
   "maliyete göre · brüt · nominal · ilk alım <tarih>" (tarih = pozisyonların en eski `alis_tarihi`'si). Sağda mini eğri olur.
   Getirinin yanında **aynı punto ve ağırlıkta** iki risk satırı (İ4): "bugünkü pozisyonların son <pencere> içindeki en derin düşüşü −%X"
   (pencere yazılı, ör. "son 1A"; kısa bir pencere olduğu etikette açık) ve "en büyük pay: <sektör> %X".
3. **Aralık hapları ve grafik:** yalnız 1H ve 1A (kullanıcı kararı 3). `degerEgrisi` bugünkü lotu alış tarihinden önceye de yansıtıyor (`lib/portfoy-ozet.ts:51`).
   Seçili aralıkta alınmış pozisyon varsa grafik altında "n pozisyon bu aralıkta alındı; alım öncesi fiyatlar varsayımsaldır" yazar,
   tercihen eğride alış günleri işaretlenir (`portfolyo_pozisyonlar.alis_tarihi`).
4. **Varlık dağılımı:** halka grafik ve lejant. Sektör dağılımını gösterir, başlık "Sektör dağılımı" (kullanıcı kararı 4). Lejantta en büyük payın yüzdesi yazılır.
5. **Alt kart (referansta kupa + "Bu ayki getirin"):** yerine aynı kart biçiminde, ikonsuz ya da nötr ikonlu "Portföy özeti" satırı gelir
   (`portfoyOzetMetni`); › ile "AI ile analiz et"e gider (kullanıcı kararı 4).
6. **Referansta görünmeyen ama kalanlar:** Varlıklarım listesi, + Ekle, CSV, düzenle/sil modali, fiyat yaşı ve bayatlık satırı,
   kapsam (n/N pozisyon), "AI ile analiz et" bağlantısı, giriş gerektiren durum, hata/boş durumları. Hepsi K2 jetonlarıyla çizilir,
   işlevleri değişmez.

**Faz C (ZORUNLU, B'den hemen sonra ayrı PR; karar: ana oturum, iki müdürün ortak önerisi):** Takip Listem, Alarmlar ve Sinyal Takip
sekmeleri K2 jetonlarına geçer ve `PortfolyoHubScreen.tsx` `K2_DOSYALAR`'a girer. Bunu yaparken dürüstlük envanterinin 46-47. maddeleri kapanır:
verdict sütunu kalkar, "Akıllı para (tahmini, OHLCV)" etiketi eklenir, "✦" yalnız LLM metninde kalır. Alarmlar sekmesi de
`bugunTetiklenenSayisi`'ni kullanır (bkz. zil). C canlıya çıkınca Radarım "Tümünü gör →" bağlantısı `/portfolyo?tab=takip`'e döner.
Gerekçe: bu sekmeleri yeni dile ihlalleriyle birlikte taşımak, ihlali yeni görünüme kopyalamak olur.

**PR düzeni:** A0, A, B ve C ayrı PR'lardır (A0 → A → B → C). Her faz kendi K1_GORSEL referanslarını ve `/bugun` ya da `/portfolyo` First Load ölçümünü (önce/sonra) getirir.

**K2 ortak parçalar (yazılım müdürü):** `components/new/hisse/ortak.tsx` içindeki genel parçalar `components/new/k2/` altına taşınır
(ya da oradan içe aktarılır); hisse ve K3 aynı yerden kullanır. K2 sparkline `lib/grafik/yol.ts` üstünde tek bileşendir;
`k1/Sparkline` kullanılmaz. Biçim `lib/hisse/bicim.ts`'ten, tarih notu `lib/hisse/gunluk.ts` `endeksTarihNotu`'ndan alınır.
Selam, çip ve rozet hesapları `lib/bugun/gorunum.ts`'te saf ve testlidir.

**Kapsam dışı:**
- "Net kâr %24 arttı" çipi (gerekçe Veri bölümünde).
- "318 TL üzeri kapanış" çipi.
- Bildirim gelen kutusu (tablo yok).
- Hisse / fon / nakit varlık sınıfı (fon ve nakit verisi yok).
- 3A / 1Y / Tümü portföy geçmişi (kullanıcı kararı 3).
- "Bu ayki getirin" kupa kartı.
- Backend, API ve şema değişikliği. Yeni bağımlılık.
- Referanstaki diğer 6 telefon (Radar, AI Analiz, Sektörler, Asistan, Detaylı Analiz).

## Veri kaynakları
| Alan | Kaynak (route / fonksiyon / tablo) | Var mı? | Kanıt |
|---|---|---|---|
| Selamdaki ad | `GET /api/profile` → `profiles.display_name` | Var (koşullu) | `app/api/profile/route.ts:25,37`. Tetikleyici varsayılan olarak **e-postanın @ öncesini** yazar (`supabase/migrations` `handle_new_user`: `split_part(new.email,'@',1)`). Kullanıcı Profil'de değiştirmediyse "Günaydın dogus.erk09" gibi bir şey görünür. Önerim: ad null ise ya da e-posta önekine eşitse (istemcide `supabase.auth.getUser()` e-postayla karşılaştırılır) yalnız "Günaydın" yazılır. |
| Avatar | `profiles.avatar_url` (aynı uç) | Var | Aynı select. Yoksa ya da resim yüklenemezse adın baş harfi dairede gösterilir. Uçtaki `avatar_url` doğrulaması gevşek; güvenlik envanterine madde olarak yazılır (bu işte düzeltilmez). |
| Bildirim rozeti | Bildirim/gelen kutusu tablosu | **YOK** | `supabase/migrations`'da notification tablosu yok. Önerim: zil, Alarmlar sekmesine gider. Rozet = **bugün tetiklenen fiyat alarmı** sayısı (`GET /api/price-alerts` → `triggered_at`). Hesap `lib/` altında yeni saf `bugunTetiklenenSayisi(alerts, simdi)` ile yapılır, gün sınırı Europe/Istanbul. `PortfolyoHubScreen.tsx:244`'teki `toDateString()` (tarayıcının günü) kopyalanmaz. 0 ise rozet gösterilmez. Uydurma "3" yazılmaz. |
| Tarih + borsa durumu | `bugunUstSatiri`, `borsaDurumu` | Var | `BugunScreen.tsx:117`, `lib/bugun/gorunum.ts:29` |
| Hero başlık / metin | `/api/bugun` → `summaryParts` (kural tabanlı, `lib/ozet-cumlesi/bugun.ts:67`) | Var | `app/api/bugun/route.ts:94-106`. Editoryal başlık ("BIST'te Yeni Dönem…") için kaynak **YOK**: Dünya Gündemi yalnız dünya gündemini kapsar, iç piyasa ve TCMB kapsam dışı (B11, `docs/specs/2026-12-20-dunya-gundemi.md`) ve yayıncı başlığı göstermez. Karşılık: kullanıcı kararı 2 (metin kural tabanlı özet, fotoğraf A0). |
| Hero görseli (fotoğraf) | Faz A0: serbest lisanslı fotoğraf, `public/` altında | **YOK** (A0'da eklenecek) | Repoda fotoğraf yok (`public/`: yalnız `avatars`, `icons`, manifest; 84 KB). Borsa İstanbul logosu kullanılmaz; binası Soru A0-2. |
| Şirket logosu | Faz A0: `public/logolar/<SEMBOL>.webp` + `lib/logolar.ts` listesi | **YOK** (A0'da eklenecek) | Repoda logo da şirket alan adı verisi de yok (`lib/`, `supabase/migrations` taraması). Alan adı kaynağı: Yahoo `quoteSummary` `assetProfile.website` (`node_modules/yahoo-finance2/esm/src/modules/quoteSummary-iface.d.ts:37,49` `website?: string`). BIST kapsaması ölçülmedi; betik ölçer. |
| BIST 100 | `GET /api/ohlcv?symbol=XU100&days=365` (son günlük mum, D8) | Var | Piyasa ekranı da bunu kullanıyor (`components/new/piyasa/BuyukResim.tsx:37`, `lib/piyasa/endeks.ts`). Değer, değişim ve tarih son mumdan alınır. `regularMarketPrice` kullanılmaz. |
| BIST 30 | `GET /api/ohlcv?symbol=XU030` → Yahoo `XU030.IS` | Var | `lib/yahoo.ts:48-58` `toYahooSymbol` `.IS` ekler. Route doğrulaması `app/api/ohlcv/route.ts:43`. Endeks tanımı `lib/emtia-instruments.ts:13`. |
| USD/TRY | `GET /api/ohlcv?symbol=USDTRY=X&days=365` | Var | `=` içeren sembole ek konmaz (`lib/yahoo.ts:55`). Döviz BIST takvimi dışında da işlem görür. Önceki mum Yahoo'nun gününe göre seçilir (BIST tatilinde de değişim hesaplanır). Tarih + saat notu "Yahoo · <gün saat>" zorunlu (İ2). |
| Radarım satırı (fiyat, %, sparkline) | `takipSatirlari` + `/api/ohlcv/toplu` (30 gün kapanış) | Var | `lib/bugun/gorunum.ts:154`, `app/api/ohlcv/toplu/route.ts:27` |
| Çip "Hacim 5 g. ort. ×2,1" | `/api/bugun` → `hacimliler[].relVol5` (eşiği geçen ilk 5 likit hisse) | Var (kısmi) | `lib/bugun-ozet.ts:164-169`. Yalnız sembol bu listedeyse yazılır. Diğer semboller için per-sembol hacim katı ucu yok; liste dışında kalan sembolde çip yazılmaz, "hacim normal" de denmez. Seans sürerken ve yarım günde hacim katı yazılmaz (D38, `hacimOlcumu`). |
| Çip "<gözlem başlığı>" | `/api/bugun` → `highlights[]` (`Gozlem`) | Var | `lib/bugun-ozet.ts:63,109` |
| Çip "Bilanço <n> gün sonra" | `/api/bugun` → `earnings[]` | Var | `BugunScreen.tsx:163`. Yahoo'nun tahmini tarihidir, metin "tahmini" der. |
| Çip "Net kâr %24 arttı" | `/api/earnings-quality` → `quarterNetIncome.yoyFact` (sembol başına bir istek) | Var ama **kapsam dışı** | `lib/hisse/ceyrek-kar.ts:91`. Gerekçe: her takip sembolü için ayrı ağır istek gerekir. D10 gereği TÜFE bağlamı tek satırlık çipe sığmaz (K2 borsa müdürü kararı). Bu bilgi yalnız Hisse Detay'da kalır. |
| Çip "318 TL üzeri kapanış" | `lib/hisse/teknik.ts:63` `gecmisSeviyeler` (91 günlük mum ister) | Hesap var, **kapsam dışı** | Sembol başına ayrı `/api/ohlcv` isteği gerekir. "Üzeri kapanış" ifadesi kırılım ima eder (İ7). K2 kararı 2 seviyeyi yalnız "geçmiş seviye" olarak gösterir. |
| Portföy toplam değer, K/Z, getiri % | `portfoyOzeti` (`/api/portfolyo` + `/api/ohlcv/toplu`) | Var | `lib/portfoy-ozet.ts:75`, `PortfoyumScreen.tsx:98` |
| Portföy değer eğrisi | `degerEgrisi` = **bugünkü lot × geçmiş kapanış**, en fazla 30 gün; lot alış tarihinden önceye de yansır | Var (yalnız 30 gün) | `lib/portfoy-ozet.ts:51`, `app/api/ohlcv/toplu/route.ts:27` (`GUN = 30`, sabit). Gerçek portföy geçmişi **YOK**: işlem/satış tablosu yok, silinen pozisyon iz bırakmıyor (`portfolyo_pozisyonlar` yalnız açık pozisyon). 3A/1Y/Tümü için toplu ucuna gün parametresi gerekir, bu da backend değişikliği demek. |
| Varlık dağılımı: hisse / fon / nakit | — | **YOK** | `portfolyo_pozisyonlar` yalnız hisse sembolü tutuyor. Fon pozisyonu ve nakit tablosu yok. |
| İlk alım tarihi / aralıkta alınan pozisyon | `portfolyo_pozisyonlar.alis_tarihi` (`/api/portfolyo` select'inde) | Var | `app/api/portfolyo/route.ts:40` |
| Sektör dağılımı | `dagilimHesapla` | Var | `lib/portfoy-ozet.ts:130` (fiyat eksikse dağılım maliyete göre hesaplanır, bu da etiketlenir) |
| "Bu ayki getirin %12,4" | Ay başı portföy değeri | **YOK** | Ay içinde alınan pozisyonlar ve satışlar yüzünden doğru tabana ulaşılamaz. Bugünkü pozisyonların ay başına geri yansıtılması "getirin" sayılamaz. |

## İlke riskleri
- **İ1 (hüküm):** Referanstaki "Güncel **Analiz**" ve hero metnindeki "bankacılık **öne çıkıyor**" yorum diline kayıyor. `SICIL_DEFTERI`'nde geçerli kural yok.
  Önlem: hero metni yalnız ölçülen olguyu yazar ("BIST 100 %1,2 yükseldi; bankacılık sektörü bugün en çok yükselen sektör"). Düğme "Piyasa özeti →" olur ve `/makro`'ya gider.
  K2'deki `OZET_YASAK` listesi (destekliyor, pozitif, devam edebilir, güçleniyor…) bu metinde de testle aranır.
- **İ1 / İ7 (Radarım):** "318 TL üzeri kapanış" ve "3 **yeni gelişme**" sinyal ve aciliyet ima ediyor. Okunma durumu tutulmadığı için "yeni" sözü de doğru değil.
  Önlem: çipler yalnız ölçülen olgu olur (hacim katı, gözlem başlığı, tahmini bilanço günü). Rozet "N gözlem" yazar.
- **İ1 (bağlantı):** Radarım "Tümünü gör →" sicilsiz verdict taşıyan Takip sekmesine (`PortfolyoHubScreen.tsx:34-39`, envanter 46) gitmemeli.
  Önlem: Faz C canlıya çıkana dek bağlantı Bugün'deki tam takip listesine gider (kabul 9). Faz C zorunlu.
- **K1 kararı 1 (renk):** Referanstaki kırmızı rozet ("3 yeni gelişme") ve kırmızı bildirim rozeti, kırmızıyı düşüş dışında kullanıyor.
  Önlem: rozetler K2 mavisinde olur. Yeşil ve kırmızı yalnız gerçekleşmiş fiyat değişiminde ve K/Z'de kullanılır.
- **İ2 (kaynak + tarih):** Endeks kutularında tarih yok. Önlem: her kutuda küçük "<gün> kapanış / seans içi, gecikmeli" notu, kaynak `title`'da.
  USD/TRY'nin saati ayrıca yazılır. Endeksin günü hisse verisinin gününden farklıysa kutu kendi gününü yazar (K2 `endeksTarihNotu`).
- **İ3 (eksik veri):** Portföy kapsamı (n/N), bayat fiyat ve maliyetle doldurmama kuralları korunur. Uçlardan biri düşerse
  ilgili kutu "veri bulunamadı" yazar, sıfır ya da sabit değer gösterilmez. Hisse/fon/nakit halkası **gösterilmez**: %100 hisse halkası boş bir bilgi olur,
  fon/nakit yüzdesi uydurulamaz (kullanıcı kararı 4).
- **İ4 (risk görünürlüğü):** Portföy kartında büyük yeşil "+%18,7" var, risk yok. Bu bir potansiyel değil, gerçekleşmemiş K/Z.
  Karar (borsa müdürü): getirinin yanında aynı punto ve ağırlıkta "bugünkü pozisyonların son <pencere> içindeki en derin düşüşü" ("portföyünün" değil;
  zirveden dibe, `degerEgrisi`'nden) ve "en büyük pay: <sektör> %X" gösterilir. Pencere etikette yazılıdır ve kısa olduğu açıktır.
- **İ3 / D35 (varsayımsal geçmiş):** `degerEgrisi` lotu alış tarihinden önceye yansıtıyor. Önlem: aralıkta alınmış pozisyon varsa
  "n pozisyon bu aralıkta alındı; alım öncesi fiyatlar varsayımsaldır" notu, tercihen eğride alış işareti.
- **İ7 (eski metin):** `portfoyOzetMetni` için envanterde "çeşitlendirme iyi" ihlali kayıtlı (envanter 45). Bugünkü fonksiyonda bu ifade yok;
  yeni kartta da çıkmadığı statik testle korunur.
- **İ5 (oyunlaştırma / manipülasyon):** Kupa ikonu ve "Bu ayki getirin" kullanıcıyı ödül diliyle kısa vadeli getiriye odaklıyor; tabanı da ölçülemiyor.
  Önlem: kart kalkar (kullanıcı kararı 4).
- **İ6:** "Güncel Analiz" ve "AI ile analiz et" ifadeleri. Hero metni kural tabanlıdır ve "AI" ya da "✦" taşımaz. "AI ile analiz et" bağlantısı gerçekten LLM'e
  (`/sohbet`) gittiği için kalır.
- **D36 / D35:** Portföy aralık değişimi, grafiğin ilk noktasıyla aynı tabanı kullanır. Getiri (maliyete göre) ile aralık değişimi ayrı etiketlenir,
  ikisi karıştırılmaz. "Kapanış" sözü yalnız kapanış oturduysa yazılır (`fiyatDurumu`).
- **D10:** Portföy getirisi nominaldir. Not satırı "maliyete göre · brüt · nominal · ilk alım <tarih>".
- **İ9:** Performans ya da edge iddiası yok. İstatistik denetçisi gerekmez.

## Güvenlik yüzeyi
Yeni ya da değişen route yok. İstemci şu mevcut uçları çağırır:
- Herkese açık, hız sınırlı (G1): `/api/ohlcv?symbol=XU030|USDTRY=X`
- Oturumlu, kullanıcının kendi verisi (G1): `/api/profile` GET, `/api/price-alerts` GET

Bugün ekranının istek sayısı 3–4 artar: XU100, XU030, USDTRY, profile ve gerekirse price-alerts. `/api/ohlcv` hız sınırına (`checkRateLimit`) takılırsa
kutu "veri bulunamadı" yazar.
**Faz A0 istisnası:** GitHub Actions iş akışı eklenirse (dış ağ, artifact, izinler) güvenlik denetçisi **çalışır**. `public/` altındaki statik dosyalar yeni yetki yüzeyi açmaz.
**A, B ve C için güvenlik denetçisi atlanabilir.** Gerekçe: route, auth, bağımlılık, env ve DB değişmiyor; yalnız mevcut uçlar istemciden çağrılıyor.
Bağımlılık ya da env değişirse denetçi çalışır. Atlandığı PR özetinde yazılır.

## Kabul ölçütleri
1. `k2EkraniMi('/bugun')` ve `k2EkraniMi('/portfolyo')` doğru döner. Bu iki rotada mobil üst çubuk gizlidir, zemin ve alt menü K2'dedir.
   `/bugun`, `K1_EKRANLARI`'ndan (`lib/k1-ekranlar.ts:8`) ve `lib/k1-dosyalar.ts:50-57`'den çıkarılır. Diğer K1 ekranları değişmez (`k1-kabuk.test.ts`).
2. Bugün dosyaları, `components/new/portfoyum/HubBasligi.tsx`, `PortfoyumScreen.tsx`, `portfoyum/PortfoyKartlari.tsx` ve `components/new/k2/*`
   `lib/k2.ts` `K2_DOSYALAR`'a girer. Bu dosyalarda sabit hex, `ie-glass`, `font-mono` ve `k1-*` adı bulunmaz (`K2_YASAK_KALIPLAR` testi).
   `PortfolyoHubScreen.tsx` Faz C'ye kadar listede yoktur.
3. Profil adı "Ayşe" ise "Günaydın Ayşe" (İstanbul 05:00–11:59; 12:00–17:59 "İyi günler"; diğer saatlerde "İyi akşamlar") yazılır.
   Ad null ya da e-posta önekiyse yalnız selam yazılır. 401 gelirse selam adsızdır ve avatar yerine "Giriş yap" bağlantısı çıkar.
   Avatar resmi yüklenemezse (`onError`) baş harf görünür. Ana başlık (logo/zil/avatar) 1440 px'te görünmez, selam satırı görünür.
4. Bugün (İstanbul günü) tetiklenmiş 2 alarm varsa zil rozeti "2" gösterir. 0 alarmda ya da uç hatasında rozet yoktur. Zil `/portfolyo?tab=alarmlar`'a gider.
   `bugunTetiklenenSayisi` gece yarısı testi: `triggered_at = 2026-12-29T21:30:00Z` (İstanbul 30 Ara 00:30), `simdi = 2026-12-30T09:00:00Z` → sayılır;
   `triggered_at = 2026-12-29T20:30:00Z` (İstanbul 29 Ara 23:30) → sayılmaz. Tarayıcı saat dilimi UTC ya da başka olsa da sonuç aynıdır.
5. XU030 ucu boş `candles` dönerse BIST 30 kutusu "veri bulunamadı" yazar. Diğer iki kutu etkilenmez (`Promise.allSettled`).
   Kutu değeri, değişimi ve tarihi son mumdan gelir (D8 testi: quote alanı okunmaz). XU100/XU030 `lib/piyasa/endeks.ts` özetini kullanır.
   "Kapanış" sözü yalnız kapanışı oturmuş mumda yazılır (`fiyatDurumu`); seans içinde "gecikmeli".
   **BIST tatili senaryosu:** BIST tatilinde (ör. 1 Ocak) USD/TRY'nin Yahoo'da yeni mumu varsa USD/TRY değişimi Yahoo'nun bir önceki mumuna göre
   hesaplanır ve tarih + saat notu o mumun gününü yazar. XU100/XU030 kutuları son işlem gününün kapanışını kendi tarihiyle gösterir; tatil günü "değişim yok" diye %0 yazılmaz.
6. Hero kartın metni `summaryParts`'tan gelir. `OZET_YASAK` ve `YASAK_KALIPLAR` testleri geçer. "Analiz", "AI" ve "✦" yazmaz. `/api/bugun` hata verirse kart "Günün özeti şu an alınamadı." yazar.
7. Takip listesindeki THYAO `hacimliler` içinde relVol5 = 2,14 ile geçiyorsa çip "Hacim 5 g. ort. ×2,1" yazar. Listede değilse hacim çipi yoktur.
   `hacimOlcumu !== 'olculdu'` iken hiçbir hacim çipi çıkmaz. Bilanço çipi "tahmini" sözünü taşır ("Bilanço tahmini 4 gün sonra").
   Rozet sayısı = çipli satır sayısıdır, mavidir, metni "N gözlem".
8. Ekranda "yeni gelişme", "üzeri kapanış", "net kâr … arttı" ifadeleri bulunmaz (statik test).
9. Radarım "Tümünü gör →" bağlantısı Faz C canlıya çıkana dek `/portfolyo?tab=takip`'e **gitmez**; Bugün'deki tam takip listesine gider (statik test).
   Faz C PR'ı bu testi `/portfolyo?tab=takip` olarak günceller.
10. Mevcut Bugün bölümlerinin tamamı tablodaki sırayla görünür. Hata, boş ve yükleniyor durumları ayrı metinlerle gösterilir (mevcut `bugun-k1*.test.ts` korumaları
    K2 sınıf adlarıyla güncellenir, davranış testleri değişmez). **`lib/__tests__/bugun-k1-duzelt.test.ts:236-239` değiştirilmez**: `/api/bugun`
    XU030/USDTRY okumaya başlamaz, kutular istemciden `/api/ohlcv`'yi çağırır.
11. Portföy getirisinin altında "maliyete göre · brüt · nominal · ilk alım <tarih>" yazar (tarih = en eski `alis_tarihi`).
    Fiyatı eksik pozisyon varsa "n/N pozisyon" görünür ve getiri yalnız fiyatlı pozisyonlardan hesaplanır.
12. Getirinin yanında "bugünkü pozisyonların son <pencere> içindeki en derin düşüşü" ve "en büyük pay: <sektör> %X", getiriyle **aynı font boyutu
    ve ağırlıkta** görünür (statik test sınıfları karşılaştırır). Pencere metinde yazılıdır (ör. "son 1A"). "Portföyünün en derin düşüşü" ifadesi bulunmaz.
13. Aralık hapları yalnız verisi olan aralıkları gösterir (1H ve 1A). Seçili aralığın değişimi, grafiğin ilk ve son noktasından hesaplanır.
    Grafik altında "bugünkü pozisyonların seyri; geçmiş alım/satım yansımaz" yazar. Seçili aralıkta `alis_tarihi` olan n pozisyon varsa
    "n pozisyon bu aralıkta alındı; alım öncesi fiyatlar varsayımsaldır" yazar ve (tercihen) eğride alış günleri işaretlidir. n = 0 ise not çıkmaz.
14. Hisse/fon/nakit lejantı yoktur. Sektör halkası `dagilimHesapla` sonucunu gösterir, en büyük payın yüzdesi yazılıdır. Baz maliyetse "maliyete göre" yazar.
15. Kupa ikonu ve "Bu ayki getirin" metni bulunmaz. Yeni portföy kartlarında "çeşitlendirme iyi" ifadesi bulunmaz (statik test, envanter 45).
16. Ekle, düzenle, sil, CSV ve `?tab=` derin bağlantısı eskisi gibi çalışır (mevcut `portfoy-hizi*.test.ts` geçer). Modal K2 jetonlarıyla çizilir.
    `/portfolyo?tab=takip` (K2 zemininde eski sekme) için en az bir K1_GORSEL ara referansı okunabilirliği kanıtlar.
17. `npx tsc --noEmit`, `npm test` ve `npm run build` geçer. Her faz PR'ı kendi rotasının First Load boyutunu önce ve sonra değerleriyle yazar.

## Doğrulama planı
- **K1_GORSEL referansları** (`e2e/k1-gorsel.spec.ts`, `K1_GORSEL=1 npx playwright test --project=k1-gorsel`):
  - `bugun`, `bugun-bos` ve `bugun-hata` (390/1440 × açık/koyu) bilinçli olarak yenilenir (`--update-snapshots`). K2 koyu zemin nedeniyle açık ve koyu görüntü aynı olur, K2'de de böyleydi.
    1440 referansı ana başlığın gizli, selam satırının görünür olduğunu kanıtlar.
  - `e2e/yardimci/bugun-ornek.ts` genişler: `/api/ohlcv?symbol=XU100|XU030|USDTRY=X`, `/api/profile` ve `/api/price-alerts` için dolu, boş ve hata sahteleri.
    `/api/ohlcv` ve `/api/ohlcv/toplu` ayrı eşlenir (biri ötekini yakalamaz). Selam ve rozet sabit kalsın diye `page.clock` ile sabit bir İstanbul saati kullanılır.
  - Faz B'de `portfolyo-takip` ara referansı (K2 zemininde eski Takip sekmesi) eklenir; Faz C'de yenilenir.
  - Yeni `portfolyo`, `portfolyo-bos` ve `portfolyo-hata` referansları eklenir. Bunlar için yeni yardımcı `e2e/yardimci/portfoy-ornek.ts` yazılır (sahte auth + `/api/portfolyo`, `/api/ohlcv/toplu`, `/api/price-alerts` örnekleri).
  - Örnek yanıtlardaki rakamlar test verisidir ve dosyada böyle etiketlenir.
- **Görsel kıyas:** 390 px görüntü, referans telefon kırpımıyla (`docs/tasarim/2026-12-k2/` altına `referans-ana-sayfa.png` ve `referans-portfoy.png` kırpımları eklenir) yan yana PR'a konur.
  Sapmalar "bilinçli sapma" listesinde gerekçesiyle yazılır.
- **e2e:** `npm run e2e:smoke` yerelde, `.env.local` yoksa Vercel preview'da koşulur. Oturumlu gerçek hesapla doğrulama `E2E_EMAIL` yoksa
  **"doğrulanamadı"** diye yazılır.
- **Denetçiler:** dürüstlük (metin değişiyor), veri (endeks/portföy hesap ve etiketleri), mimari, doğrulayıcı. Güvenlik atlanır (gerekçe Güvenlik yüzeyi bölümünde); bağımlılık ya da env değişirse çalışır.
- **PR'lar:** A, B ve C ayrı PR; her biri kendi K1_GORSEL referanslarını ve First Load ölçümünü getirir.

## Etkilenen dosyalar
- Faz A0: `scripts/logolar/indir.ts`, `scripts/logolar/rapor.json`, `.github/workflows/logolar.yml` (Actions seçilirse), `public/logolar/*.webp`,
  `lib/logolar.ts`, `components/new/k2/SembolLogosu.tsx`, `public/gorseller/<vitrin>.webp` + `KAYNAKLAR.md`, `docs/notlar/<tarih>-logo-kontrolu.md`;
  Hisse Detay başlığındaki harf dairesi `SembolLogosu`'na döner (`components/new/HisseDetayScreen.tsx`). K2 spec'inin karar 4'üne "yerine geçti" notu düşülür.
- `lib/k2.ts`: `k2EkraniMi` kapsamı ve `K2_DOSYALAR` genişler.
- `lib/k1-dosyalar.ts` ve `lib/k1-ekranlar.ts`: Bugün dosyaları K1 listesinden K2'ye taşınır.
- `components/new/AppShell.tsx` ve `components/new/EskiEkranZemini.tsx`: yalnız `k2` koşulu üzerinden etkilenir. Kod değişikliği gerekmeyebilir.
- `components/new/BugunScreen.tsx`, `components/new/bugun/*` (yeni: `AnaBaslik.tsx`, `HeroKart.tsx`, `EndeksKutulari.tsx`, `Radarim.tsx`; mevcutlar K2'ye).
- `lib/bugun/gorunum.ts`: selam, çip ve rozet hesapları buraya eklenir (saf, testli).
- Yeni `components/new/portfoyum/HubBasligi.tsx` (başlık + sekme seçici). `components/new/PortfolyoHubScreen.tsx` B'de yalnız eski sekme şeridini bırakıp
  `HubBasligi`'ni kullanacak kadar değişir; K2'ye geçişi Faz C'dedir. `components/new/PortfoyumScreen.tsx`, `components/new/portfoyum/PortfoyKartlari.tsx`.
- Yeni `components/new/k2/` (hisse/ortak.tsx'ten genel parçalar, `lib/grafik/yol.ts` üstünde tek K2 sparkline). `components/new/hisse/*` içe aktarımları buraya döner.
- `lib/` altında `bugunTetiklenenSayisi` (saf, Europe/Istanbul) ve USD/TRY gün özeti fonksiyonu (saf, testli).
- `lib/portfoy-ozet.ts`: aralık serisi ve en derin düşüş hesabı (saf, testli).
- `app/globals.css`: `.k2` bloğuna gerekirse yeni jetonlar (hero kart, rozet). `:root`/`.dark` değişmez.
- Testler: `lib/__tests__/bugun-k1*.test.ts` (K2'ye uyarlanır), yeni `bugun-k3.test.ts`, `portfoy-k3.test.ts`; `e2e/k1-gorsel.spec.ts`, `e2e/yardimci/portfoy-ornek.ts`.
- Faz C (zorunlu): `PortfolyoHubScreen.tsx` sekmeleri K2'ye geçer ve `K2_DOSYALAR`'a girer; dürüstlük envanterinin 46-47. satırları güncellenir;
  Radarım bağlantısı ve testi `/portfolyo?tab=takip`'e döner.
- Belgeler: bu spec'e uygulama notları, `CLAUDE.md` "Güncel durum", `changelog.json` (minor).

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
Eski dört soru 2026-12-30'da cevaplandı (yukarıdaki "Kullanıcı kararları"). Faz C soru değil, karardır. Faz A0 için iki yeni soru:

- **A0-1. Logo kaynağı ve hukuki risk kabulü.** Hiçbir ücretsiz kaynak 619 logoyu indirip kendi sunucumuzda gösterme hakkını açıkça vermiyor.
  Brandfetch bunu yasaklıyor, Logo.dev'in belgeleri çelişkili, logoların hakları şirketlerde.
  **Önerim:** logolar şirketlerin kendi sitelerinden bir kez indirilsin, kendi alan adımızdan sunulsun, "yalnız tanımlama amaçlı" notu düşülsün,
  kaldırma talebinde dosya silinsin. Bu, borsa uygulamalarının yaygın uygulamasıdır ama bir lisans değildir; riski siz kabul etmiş olursunuz.
  Ticari kullanım başladığında yeniden gözden geçirilir.
  Alternatifler: (b) Logo.dev'e yazıp saklama iznini teyit etmek (ücretli plan çıkabilir); (c) harf dairesinde kalmak.
- **A0-2. Vitrin fotoğrafının konusu.** Borsa İstanbul binası kurumla ilişki ima eder; Pexels bina/marka içeren görselin ticari kullanımını kısıtlıyor.
  **Önerim:** tanınabilir logo ya da tabela içermeyen genel bir İstanbul finans silueti (Levent/Maslak gibi), Unsplash veya CC0 kaynaklı, tek sabit fotoğraf.
  Alternatif: lisansı teyit edilmiş bir Borsa İstanbul binası fotoğrafı (Commons, CC BY-SA, atıflı); logo ve tabela kırpılır ya da okunmaz hâle getirilir.

Kaynaklar (2026-12-30 web araması):
- Logo.dev: [atıf](https://www.logo.dev/docs/platform/attribution), [fiyat](https://www.logo.dev/pricing), [self-hosting](https://logo.dev/docs/platform/self-hosting), [caching](https://docs.logo.dev/platform/caching), [fair use](https://logo.dev/docs/platform/fair-use), [Clearbit geçişi](https://www.logo.dev/docs/migrations/clearbit)
- Clearbit: [kapanış duyurusu](https://community.hubspot.com/t/clearbit-logo-api-will-be-sunset-on-december-1-2025/134244)
- Brandfetch: [Logo API kuralları](https://docs.brandfetch.com/logo-api/guidelines), [genel bakış](https://docs.brandfetch.com/logo-api/overview)
- Google favicon servisi: [Logo.dev notu](https://www.logo.dev/docs/google-favicon-api)
- Wikimedia Commons: [Türkiye telif kuralları](https://c.enwp.org/wiki/Commons:Turkey), [özgünlük eşiği](https://commons.wikimedia.org/wiki/Commons:Threshold_of_originality)
- Fotoğraf: [Unsplash lisansı](https://unsplash.com/license), [Unsplash marka/kişi yardımı](https://help.unsplash.com/articles/2646379-what-if-there-s-a-brand-or-identifiable-person-depicted-in-a-photo-that-i-download), [Pexels koşulları](https://pexels.com/terms-of-service), [Borsa Istanbul (Vikipedi)](https://en.wikipedia.com/wiki/Borsa_Istanbul)

## Açık işler (ayrı iş, bu spec'te yapılmaz)
- **Bedelsiz / bölünme:** `portfolyo_pozisyonlar.miktar` ve `alis_fiyati` bedelsiz sermaye artırımı ya da bölünmede güncellenmiyor.
  Yahoo kapanışları düzeltilmiş olabileceği için lot × fiyat ve maliyete göre getiri yanlış çıkabilir. Kullanıcıya lot uyarısı ya da otomatik düzeltme ayrı spec ister.
- **`/api/profile` `avatar_url` doğrulaması gevşek:** güvenlik envanterine madde olarak yazılır.
- **Gerçek portföy geçmişi** (işlem günlüğü tablosu): 3A/1Y/Tümü için ön koşul, ayrı spec.

Rev. 3: kullanıcı kararları işlendi; Faz A0 için müdür görüşü (borsa + yazılım; Actions iş akışı eklenirse güvenlik) ve A0-1/A0-2 cevapları bekleniyor.

## Kullanıcı kararları — Faz A0 (2026-12-30)

- **A0-1:** Şirket sitelerinden (önerilen). Logolar şirketlerin kendi sitelerinden bir kez indirilir, kendi alan adımızdan sunulur; yalnız tanımlama amaçlı, "marka hakları sahiplerine aittir" notu; kaldırma talebinde silinir. Kullanıcı küçük hukuki riski kabul etti. BIST 30 tamamı + 50 rastgele logo gözle kontrol; şüpheli → harf dairesi.
- **A0-2:** İstanbul finans silueti (önerilen). Logo/tabela içermeyen, serbest lisanslı (Unsplash/CC0) tek sabit fotoğraf; atıf kartta ve `KAYNAKLAR.md`'de.

Durum: TASLAK rev. 4 — kullanıcı kararları tamam; Faz A0 için müdür görüşü bekleniyor.
