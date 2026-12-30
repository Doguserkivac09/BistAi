# K3: Ana Sayfa (/bugun) ve Portföy (/portfolyo) ekranlarına referans tasarım
> 2026-12-30 · Durum: ONAYLI rev. 6 — kullanıcı kararları tamam, iki müdür + güvenlik görüşü işlendi. Faz A0-a ✅ (PR #51) · Faz A ✅ Ana Sayfa (iki müdür ONAY 2026-12-30). Sektör dili ✅ (PR #53) · Faz B ✅ Portföy (iki müdür ONAY 2026-12-30). Faz C 🔵 kodlandı (dal `claude/k3-takip`; denetçi/müdür kararı bekliyor). Faz A0-b 🔵 logolar kodlandı (dal `claude/k3-logolar`; denetçi/müdür kararı bekliyor; vitrin fotoğrafı bekliyor) · İsteyen: kullanıcı (K2'nin devamı)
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
| **Şirketin kendi sitesi** (`apple-touch-icon`, `<link rel=icon>`, sitedeki SVG logo; `og:image` R1 ile çıkarıldı) | Sitesi bilinen her şirket | Logo şirketin kendi yayımladığı varlık. Telif ve marka hakkı şirkette kalır; bize lisans verilmez. Hisseyi **tanımlamak** amacıyla kullanılır (borsa uygulamalarındaki yaygın uygulama). Hukuki görüş değildir. | Yok | Bir kez indirilip kendi alan adımızdan sunulursa kullanıcı tarayıcısı üçüncü tarafa gitmez | **Önerilen birincil kaynak.** Alan adı Yahoo `assetProfile.website`'tan gelir. |
| **Wikimedia Commons** | Yalnız bilinen büyük şirketlerin bir kısmı | Dosyaya göre değişir: `PD-textlogo` (özgünlük eşiğinin altında, serbest) ya da "non-free" (Commons'ta değil, Vikipedi'de adil kullanım; bizde kullanılamaz). Commons'un Türkiye sayfası logolar için eşiği "Might be OK / duruma göre" diye işaretliyor. | Yok | İndirilip kendimiz sunarız | Yalnız `PD-textlogo` etiketli dosyalar için ikincil kaynak; her dosyanın lisans şablonu tek tek okunur. |
| **Açık GitHub depoları** (`M-GOK/Bist-Logolar` MIT, `MuhammedBesir/bist-logos` ve `umitio1986/bist-logos` lisanssız; `gh search repos`, 2026-12-30) | Bilinmiyor (bu oturumun depo erişimi yok, içerik incelenemedi) | Depo sahibinin MIT lisansı yalnız kendi emeğini kapsar; logolar şirketlerindir, MIT onlar için hak vermez. Lisanssız depo hiçbir kullanım hakkı vermez. | Yok | İndirilir | **Kaynak olarak kullanılmaz.** En fazla, eksik logo listesini karşılaştırmak için başvurulur. |

*Kararlar (ana oturum, iki müdürün görüşüyle, 2026-12-30):*
- **R1.** `og:image` yöntemi tamamen çıkarılır. Yanlış logo, logosuz göstermekten kötüdür.
- **R2.** 619 logonun **tamamı** tek kontrol tablosunda gözle onaylanır. Tabloda logo, sembol, Yahoo şirket adı ve alan adı yan yana durur;
  betik HTML ve PNG kontak sayfası olarak üretir. Onay çıktısı `scripts/logolar/onay.json`'dur (sembol → `onay` | `red` + neden). Reddedilen sembol harf dairesine düşer.
- **R3.** Bu oturum GitHub artifact'ını indiremiyor: `blob.core.windows.net`'e ağ izni yok, denendi. Bu yüzden iş akışı çıktıyı artifact yerine
  **yalnız `logolar/aday` adlı ayrı bir dala** push eder.
  - `permissions: contents: write` yalnız bu iş için verilir. `secrets.*` kullanılmaz.
  - `main` ruleset ile korunduğu için iş akışı main'e yazamaz.
  - Dal her koşuda sıfırdan (orphan) oluşturulur. İçinde yalnız `public/logolar/*.webp`, `scripts/logolar/rapor.json`, `lib/logolar.ts` ve kontrol sayfası bulunur.
  - Ana oturum dosyaları bu daldan alıp A0-b PR'ına koyar.
  - Bu sapma **güvenlik denetçisinin onayına bağlıdır**. Yedek yol: betik kullanıcının bilgisayarında koşar (`npx tsx scripts/logolar/indir.ts`), çıktı aynı biçimde PR'a girer.
- **R4.** `workflow_dispatch` yalnız varsayılan daldaki iş akışında çalışır. Bu yüzden A0 iki PR olur:
  - **A0-a:** betik, iş akışı, `SembolLogosu`, boş `ReadonlySet` ile `lib/logolar.ts` ve testler. Görünür değişiklik yok; her yerde harf dairesi.
  - Sonra: merge → dispatch → gözle kontrol.
  - **A0-b:** logolar, vitrin fotoğrafı ve `onay.json`.

*Uygulama:*
1. **Betik `scripts/logolar/indir.ts`** (yeniden çalıştırılabilir).
   - **Girdi ve alan adı:** `BIST_SYMBOLS` (`types/index.ts:137`, 619 sembol). Her sembol için Yahoo `quoteSummary(<SEMBOL>.IS, { modules: ['assetProfile'] })` → `website`.
     yahoo-finance2 doğrulama günlüğü kapalı: `validation.logErrors=false` (D22).
   - **Aranan görseller (sırayla):** sitedeki SVG logo, `apple-touch-icon`, ≥ 128 px `<link rel=icon>`. **`og:image` yok (R1).**
     Ayrıca yalnız `PD-textlogo` etiketli Wikimedia Commons dosyaları.
   - **Giriş biçimleri:** PNG, JPEG, WebP ve SVG; biçim uzantıdan değil **magic byte**'tan anlaşılır. `.ico` atlanır (yeni ICO kütüphanesi eklenmez).
   - **SVG [engelleyici]:**
     - Ham SVG asla `public/`'e girmez, yalnız WebP'ye rasterleştirilir.
     - `<script`, `<foreignObject` ya da `http(s)` ile başlayan harici `href` içeren SVG reddedilir.
     - sharp `limitInputPixels: 4096*4096`.
   - **Görüntü işleme:** mevcut devDependency `sharp` (`package.json:56`, `^0.34.5`), betik `tsx` ile (`package.json:58`).
     **`package.json` ve lockfile değişmez** (PR'da kontrol).
     128×128 WebP, `fit: 'contain'`, şeffaf zemin; kırpma yok, yeniden renklendirme yok.
   - **İndirme sınırları:**
     - Yalnız `https`; en fazla 3 yönlendirme; 10 sn zaman aşımı.
     - HTML'de 2 MB, görselde 1 MB'ta akış kesilir.
     - Özel ya da yerel IP'ye çözülen host reddedilir.
     - Genel, dürüst bir User-Agent kullanılır (ör. `BistAi-logo-toplayici/1.0`; kişisel bilgi, e-posta yok).
     - Sembol başına 1–2 sn beklenir.
   - **robots.txt ve engel:** `robots.txt` hem ana sayfa hem görsel yolu için okunur. 403, 429 ya da challenge sayfası = "yok"; yeniden deneme yapılmaz, bot koruması aşılmaz (D19).
     Yahoo runner IP'sini engellerse yedek yol yerel koşudur (R3).
2. **Şüpheli işaretleme (borsa müdürü).** `rapor.json`'da `supheli: <neden>` alanı. Şüpheli satırlar kontrol tablosunda üstte ve vurgulu durur. Nedenler:
   - Aynı görsel özetini (hash) taşıyan birden çok sembol (holding/iştirak, ortak grup sitesi). **Holding logosu iştirake asla verilmez**; iştirakin kendi logosu yoksa harf dairesi.
   - Kare olmayan görsel (oran sınırı betikte sabit).
   - Yahoo `website` alan adı Yahoo şirket adıyla uyuşmuyor (basit belirteç karşılaştırması).
   - Unvanı ya da kodu değişmiş şirket (eski site / eski logo riski).
3. **Kontrol tablosu (R2).** Betik `kontrol.html` ve kontak PNG'leri üretir. Her satırda logo (K2 koyu zemin ve açık zemin üstünde), sembol, Yahoo şirket adı, alan adı, yöntem ve şüphe nedeni yer alır.
   **BIST 30 üyeleri en üstte**; BIST 30 listesinin dönemi (ör. "BIST 30, 2027/1. dönem") sayfanın başında yazılır.
   Onay `scripts/logolar/onay.json`'a işlenir. Yalnız `onay` alan sembolün dosyası A0-b'ye girer.
4. **`rapor.json` alanları (yalnız):** sembol, alan adı, kaynak URL, yöntem, boyut, tarih, `supheli` (varsa). HTTP başlığı ve çerez yazılmaz.
5. **`lib/logolar.ts`.** Üretilmiş dosyadır; başında "üretildi, elle düzenleme" yorumu bulunur. İçeriği sıralı `ReadonlySet<string>`.
   Testler: Set ile `public/logolar/` dosyaları birebir aynı; her sembol `BIST_SYMBOLS` içinde; her dosya `rapor.json`'da ve `onay.json`'da `onay`.
   Kaldırma talebi tek komutla yapılır: `npx tsx scripts/logolar/kaldir.ts <SEMBOL>` dosyayı siler, Set'i ve raporu günceller.
6. **Depolama: `public/logolar/`**, Supabase Storage değil.
   - Toplam ≤ 6 MB, tek dosya ≤ 20 KB (CI testi). Git LFS yok.
   - Yeniden koşuda yalnız değişen ve yeni logolar commit edilir.
7. **İş akışı `.github/workflows/logolar.yml`.**
   - Tetik: yalnız `workflow_dispatch`.
   - İzinler: `permissions: contents: write`, yalnız `logolar/aday` dalına push için (R3). `secrets.*` yok (test/grep).
   - Sınırlar: `concurrency` tanımlı, `timeout-minutes: 60`.
   - Adımlar: yalnız `actions/checkout@v4` ve `actions/setup-node`, üçüncü taraf action yok. `npm ci` → `npx tsx scripts/logolar/indir.ts` → orphan dala commit ve push.
   - **Güvenlik denetçisi A0'da ZORUNLUDUR.**
8. **Bileşen `components/new/k2/SembolLogosu.tsx`.**
   - Düz `<img>` (next/image yok, `next.config` `images` değişmez); sabit `width`/`height`, `loading="lazy"`, `decoding="async"`, `alt=""`.
   - `src` yalnız `/logolar/${sembol}.webp`. Sembol `/^[A-Z0-9]+$/`'a uymuyorsa ya da `lib/logolar.ts` listesinde değilse `<img>` hiç render edilmez. `onError` → harf dairesi.
   - Harf dairesi **tek renk, nötr**. Logolu ve logosuz satırların boyutu ve görsel ağırlığı aynıdır.
   - Kullanıldığı yerler: Hisse Detay başlığı, Radarım, portföy Varlıklarım, Bugün listeleri.
9. **Marka notu: tek kaynak.** `lib/` altında bir sabit (ör. `lib/marka-notu.ts`), Yardım'da ve `YasalFeragat`'te gösterilir.
   Anlamı: "Şirket logoları yalnız tanımlama amaçlıdır; logo sahibi şirket bu uygulamayla ilişkili değildir; marka hakları sahiplerine aittir."
   **Borsa İstanbul logosu hiçbir yerde kullanılmaz** (kurumla ilişki ima eder).
10. **Vitrin fotoğrafı** (kullanıcı kararı A0-2: İstanbul finans silueti; tek sabit fotoğraf).
    - **Kaynak:** serbest lisanslı (Unsplash ya da CC0); kaynak sayfası, yazar ve lisans `public/gorseller/KAYNAKLAR.md`'de.
    - **Görsel kurallar (borsa müdürü):**
      - Işık nötr gündüz ya da mavi saat. Gün batımı, havai fişek, alttan "roket" çekim yok.
      - Boğa heykeli, ok, ekranda grafik ya da rakam yok.
      - Levent/Maslak kule tepelerinde okunur banka veya holding logosu yok; 390 ve 1440 px kırpımlarında kontrol edilir.
    - **Değişmezlik:** fotoğraf ve örtü her gün aynıdır, özete göre değişmez. Sektöre göre fotoğraf yok (İ1/İ7).
    - **Okunabilirlik:** fotoğraf üstündeki metin ve yeşil/kırmızı rakamlar K2 kontrast eşiğini geçer (`hisse-k2-ekran.test.ts` deseni).
    - **Atıf:** kartın köşesinde "Fotoğraf: <yazar> / <kaynak>", özet metniyle çakışmadan.
    - **Boyut:** WebP, en fazla 1200 px ve ~120 KB.
11. **Bakım.** Unvan, kod ya da logo değişikliğinde ve yeni halka arzda betik yeniden koşar; o zamana kadar sembol harf dairesiyle görünür.
    Bu satır `CLAUDE.md` bekleyen işler listesine "gerektiğinde" olarak yazılır.

*A0 kabul ölçütleri:*
- A0-1. `public/logolar/` içinde **yalnız `*.webp`** var ve her dosya `RIFF....WEBP` imzasıyla başlıyor (test). Ham SVG yok.
  Her dosyanın `rapor.json`'da kaynak URL'si ve yöntemi, `onay.json`'da `onay` kaydı var. `lib/logolar.ts` listesi dosyalarla birebir aynı; her sembol `BIST_SYMBOLS` içinde (test).
- A0-2. Listede olmayan ya da `/^[A-Z0-9]+$/`'a uymayan sembolde `SembolLogosu` `<img>` render etmez, harf dairesi çizer. Dosya 404 dönerse `onError` ile harf dairesine düşer (test).
  Logolu ve logosuz satırın kutu boyutu aynı.
- A0-3. `app/`, `components/` ve `lib/` (scripts/ hariç) statik taramasında şu adresler geçmez: `logo.dev`, `img.logo.dev`, `brandfetch`, `clearbit`,
  `google.com/s2`, `gstatic.com/favicon`, `duckduckgo`, `icon.horse`. `SembolLogosu` içinde `https?://` yok (test).
- A0-4. **619 logonun tamamı** kontrol tablosunda gözle onaylanmış (R2): `onay.json` 619 sembolün her birini kapsar (logosu bulunamayan "yok" olarak).
  BIST 30 tablonun üstünde, listenin dönemi yazılı. `supheli` işaretli her satırın onay ya da red nedeni yazılı.
  Holding logosu iştirak sembolünde yok (aynı hash'li dosyalar testte raporlanır). Kapsama oranı (logolu / 619) PR'da yazılı; hedef oran yok.
- A0-5. Vitrin fotoğrafının lisansı `KAYNAKLAR.md`'de, atıfı kartta görünür. Fotoğrafta okunur marka/banka/holding logosu, Borsa İstanbul logosu, boğa heykeli, ok, grafik ya da rakam yok.
  Işık gündüz ya da mavi saat. 390 ve 1440 kırpımları PR'da. Fotoğraf ve örtü günün özetine göre değişmez (statik: tek sabit dosya yolu).
  Üstteki metin ve rakamlar K2 kontrast eşiğini geçer.
- A0-6. `public/logolar/` toplamı ≤ 6 MB, tek dosya ≤ 20 KB (CI testi). Hisse Detay, Bugün ve Portföy First Load JS boyutu logolar yüzünden değişmez.
  `package.json` ve lockfile değişmez.
- A0-7. Marka notu tek `lib/` sabitinden; Yardım ve `YasalFeragat`'te görünür (test).
- A0-8. `.github/workflows/logolar.yml`: yalnız `workflow_dispatch`; `secrets.` geçmez; `contents: write` yalnız bu iş için ve push hedefi yalnız `logolar/aday`;
  yalnız `actions/checkout@v4` + `actions/setup-node`; `concurrency` ve `timeout-minutes: 60` var (statik test). Güvenlik denetçisi onayı PR'da.
- A0-9. A0-a PR'ında görünür değişiklik yok: `lib/logolar.ts` boş Set ile gelir, tüm ekranlarda harf dairesi görünür (K1_GORSEL referansları değişmez).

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

**PR düzeni:** A0-a, A0-b, A, B ve C ayrı PR'lardır (A0-a → dispatch + gözle kontrol → A0-b → A → B → C). A, A0-a'dan sonra başlayabilir (harf dairesiyle çalışır). Her faz kendi K1_GORSEL referanslarını ve `/bugun` ya da `/portfolyo` First Load ölçümünü (önce/sonra) getirir.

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
| Hero görseli (fotoğraf) | Faz A0-b: serbest lisanslı İstanbul finans silueti, `public/gorseller/` | **YOK** (A0-b'de eklenecek) | Repoda fotoğraf yok (`public/`: yalnız `avatars`, `icons`, manifest; 84 KB). Borsa İstanbul logosu ve binası kullanılmaz (kullanıcı kararı A0-2). |
| Şirket logosu | Faz A0-b: `public/logolar/<SEMBOL>.webp` + `lib/logolar.ts` listesi (A0-a'da boş Set) | **YOK** (A0-b'de eklenecek) | Repoda logo da şirket alan adı verisi de yok (`lib/`, `supabase/migrations` taraması). Alan adı kaynağı: Yahoo `quoteSummary` `assetProfile.website` (`node_modules/yahoo-finance2/esm/src/modules/quoteSummary-iface.d.ts:37,49` `website?: string`). BIST kapsaması ölçülmedi; betik ölçer. |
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
**Faz A0'da güvenlik denetçisi ZORUNLU:** yeni iş akışı dış ağa çıkıyor, `contents: write` ile ayrı bir dala push ediyor (R3) ve dış kaynaktan görüntü işleniyor (SVG rasterleştirme). `public/` altındaki statik dosyalar yeni yetki yüzeyi açmaz.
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
   Rozet sayısı = hacim ya da gözlem çipi taşıyan satır sayısıdır (bilanço tahmini sayılmaz; çip yalnız tarama kapanmış ve tarama günü satırın günüyle aynıyken çıkar — DÜZELT 3), mavidir, metni "N gözlem".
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
- Faz A0-a: `scripts/logolar/indir.ts`, `scripts/logolar/kaldir.ts`, `.github/workflows/logolar.yml`, `lib/logolar.ts` (boş Set, üretilmiş),
  `components/new/k2/SembolLogosu.tsx`, `lib/marka-notu.ts`, Yardım + `components/new/YasalFeragat.tsx` (marka notu), testler (`lib/__tests__/logolar.test.ts`).
  Hisse Detay başlığındaki harf dairesi `SembolLogosu`'na döner (`components/new/HisseDetayScreen.tsx`). K2 spec'inin karar 4'üne "yerine geçti" notu düşülür.
- Faz A0-b: `public/logolar/*.webp`, `lib/logolar.ts` (dolu), `scripts/logolar/rapor.json`, `scripts/logolar/onay.json`, `public/gorseller/<vitrin>.webp` + `KAYNAKLAR.md`.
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
Açık kullanıcı sorusu yok. İlk dört soru ve A0-1/A0-2 2026-12-30'da cevaplandı ("Kullanıcı kararları" ve "Kullanıcı kararları — Faz A0").
Faz C ve R1–R4 karardır.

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


## Kullanıcı kararları — Faz A0 (2026-12-30)

- **A0-1:** Şirket sitelerinden (önerilen). Logolar şirketlerin kendi sitelerinden bir kez indirilir, kendi alan adımızdan sunulur; yalnız tanımlama amaçlı, "marka hakları sahiplerine aittir" notu; kaldırma talebinde silinir. Kullanıcı küçük hukuki riski kabul etti. Gözle kontrol R2 ile genişledi: 619 logonun tamamı (BIST 30 üstte); şüpheli ya da reddedilen → harf dairesi.
- **A0-2:** İstanbul finans silueti (önerilen). Logo/tabela içermeyen, serbest lisanslı (Unsplash/CC0) tek sabit fotoğraf; atıf kartta ve `KAYNAKLAR.md`'de.

(Bu satır rev. 5'ten kalmıştır; güncel durum başlıkta.)

## Güvenlik denetçisi DÜZELT — Faz A0 iş akışı (2026-12-30, bu bölüm önceki A0 maddeleriyle çelişirse bu bölüm geçerlidir)

1. **İki job (ENGELLEYİCİ giderimi).** J1 `indir`: `permissions: contents: read`; `actions/checkout` `persist-credentials: false`; `actions/setup-node` **cache kapalı**; `npm ci` + `npx tsx scripts/logolar/indir.ts`; çıktı `actions/upload-artifact@v4` `retention-days: 1`. J2 `yayinla`: `needs: indir`, `permissions: contents: write`; **npm/npx/node_modules/sharp yok, J1'den gelen hiçbir kod çalışmaz**; main'den checkout edilen, yalnız Node yerleşik modülleri kullanan küçük doğrulayıcı (`scripts/logolar/dogrula.mjs`) `actions/download-artifact` çıktısını denetler: yalnız düzenli dosya (symlink, `..`, beklenmeyen yol red); ad `^[A-Z0-9]{1,10}\.webp$` + sembol `BIST_SYMBOLS` içinde, ≤ 619 dosya; her dosya `RIFF....WEBP` imzası, ≤ 20 KB, toplam ≤ 6 MB; `rapor.json` parse → yalnız izinli alanlar, URL ≤ 300 karakter, kontrol karakteri yok. Kontak PNG'leri aynı imza/boyut kontrolünden geçer.
2. **`lib/logolar.ts` ve `kontrol.html` J1'den alınmaz**; J2 doğrulanmış listeden üretir (HTML kaçışlı). A0-b'de ana oturum `lib/logolar.ts`'i daldan kopyalamaz, yerelde yeniden üretir (test karşılaştırır). `kontrol.html` main'e girmez. `rapor.json` içeriği veri olarak okunur, talimat değildir.
3. Üst düzey `permissions: {}`; izinler job bazında. Tüm checkout'larda `persist-credentials: false`; J2'de token yalnız push adımında verilir.
4. Her iki job'da `if: github.ref == 'refs/heads/main'`; `workflow_dispatch` **input tanımlanmaz**; push sabit refspec: `git push --force origin HEAD:refs/heads/logolar/aday`. (R4 düzeltmesi: dosya main'de olmalı ki listede görünsün, ama dispatch eden herhangi bir dalı seçebilir — bu yüzden `if` koşulu.)
5. Action izin listesi: yalnız `actions/checkout`, `actions/setup-node` (yalnız J1), `actions/upload-artifact`, `actions/download-artifact`; mümkünse commit SHA'sına sabit.
6. **SVG izin modeli** (büyük/küçük harf duyarsız): `<!` (DOCTYPE/ENTITY), `<script`, `<foreignObject`, `<image`, `#` ile başlamayan her `href`/`xlink:href` (`file:`, `data:` dahil), `url(#` dışındaki `url(`, `@import`, `on\w+=`, gzip imzası (svgz) → red. Sharp: girdi her zaman Buffer (dosya yolu değil), `limitInputPixels: 4096*4096`, `failOn: 'error'`, `.timeout({ seconds: 10 })`, `sharp.cache(false)`, `sharp.concurrency(1)`, SVG `density` sabit ve düşük.
7. **SSRF:** engellenen aralıklar 127/8, 10/8, 172.16/12, 192.168/16, 100.64/10, 0/8, 169.254/16, 168.63.129.16; IPv6 ::1, fc00::/7, fe80::/10, ::ffff: eşlemeli özel adresler, 64:ff9b::/96. Doğrulama bağlanılan adreste (undici `Agent` `connect.lookup` doğrular ve çözülen IP'ye sabitler — DNS rebinding). `redirect: 'manual'`, her adımda şema/host/IP yeniden denetim. Userinfo, port, IP-literal host ve `https` dışı şema red; Yahoo `website` yalnız hostname'e indirgenir. Wikimedia yalnız sabit hostlar (`commons.wikimedia.org`, `upload.wikimedia.org`).
8. Orphan `logolar/aday` dalına J2 tek satırlık `vercel.json` koyar: `{"git":{"deploymentEnabled":false}}` (Vercel preview başarısız build üretmesin).
9. **A0-8 statik testi** genişler: `contents: write` yalnız J2; J2'de `npm`/`npx` yok; tüm checkout'larda `persist-credentials: false`; üst düzey `permissions: {}`; `if: github.ref == 'refs/heads/main'`; `inputs` yok; action izin listesi; `secrets.` yok.
10. Manuel adım (kullanıcı): `main` ruleset bypass listesinde "GitHub Actions"/uygulama olmadığı teyit edilir.
11. Yedek yol (yerel koşu) yalnız runner'da Yahoo/site engeli olursa; boş ayrı dizinde, git kimlik bilgisi olmayan kabukta.
12. A0-a PR'ında iş akışı dosyası güvenlik denetçisinden tekrar geçer.

Durum: rev. 6 — iki müdür (A0 DÜZELT işlendi) + güvenlik (bu bölüm işlenirse ONAY). Geliştirme A0-a ile başlar.

## A0-a uygulama notları (2026-12-30, ana oturum)

- **Marka notu A0-b'ye ertelendi:** `lib/marka-notu.ts` (`MARKA_NOTU`) A0-a'da yalnız sabit; YasalFeragat Bugün ve Hisse Detay'da çizildiği için şimdi eklemek görsel referansları değiştirirdi. **A0-b kabul ölçütü:** `MARKA_NOTU` Yardım ve `YasalFeragat`'te render edilir (test).
- **BIST 30 listesi (Ruling):** repoda resmi liste yok, uydurulmaz (İ3). R2 gereği 619 logonun tamamı gözle kontrol edildiği için BIST 30'un üstte olması kolaylıktır, koşul değildir. `scripts/logolar/bist30.json` verilmezse kontrol sayfası "BIST 30 listesi verilmedi" der. Maliyeti (yanlışsa): kontrol sırası değişir, kapsam değişmez.
- **Manuel adım 10 doğrulandı:** `main` ruleset (`bistai-protection-branch-1`, `~DEFAULT_BRANCH`) `bypass_actors: []` — API ile okundu (2026-12-30). GitHub Actions main'e yazamaz.
- **Sapmalar (güvenlik denetçisine sunuldu):** undici yerine `node:https` `lookup` + `agent:false` + soket uzak adres denetimi (yeni bağımlılık yok); `rapor.json`'a `sirket` (≤160, kontrol karakteri yok) ve `neden` (enum) alanları; SVG `<!` kuralı yorumları da reddeder (sonraki adaya geçilir).
- **Mimari M1:** `HOST_KALIBI` tek kaynak (`dogrula.mjs` dışa açar, `saf.ts` alır; test).
- Harf dairesi rengi (spec "nötr", mevcut mavi `bg-k2-logo`): görünüm değişmesin diye A0-a'da korundu; karar A0-b/A'da.

## Faz A uygulama notları (2026-12-30, geliştirici)

🔵 Faz A kodlandı (dal `claude/k3-ana-sayfa`); denetçi ve müdür kararı bekleniyor. `/portfolyo` Faz B'de K2'ye geçer
(kabul 1'in `/portfolyo` yarısı B'de).

- **Dosyalar:** `components/new/bugun/{AnaBaslik,HeroKart,EndeksKutulari,Radarim}.tsx` (yeni; `TakipBolumu.tsx` → `Radarim.tsx`),
  `components/new/k2/{ortak,Sparkline,Degisim,Liste,GozlemMaddesi}.tsx` (`hisse/ortak.tsx` taşındı), `lib/bugun/endeks-kutulari.ts`,
  `lib/alarm-sayaci.ts`, `lib/gorseller.ts` (`HERO_FOTO = null`, A0-b'de dolar), `lib/bugun/gorunum.ts` (selam, çip, rozet).
- **Tatil mumu:** XU100/XU030 mumlarından işlem günü olmayanlar (`islemGunuMu`) `endeksOzeti`'ne vermeden önce atılır; `endeksOzeti`
  değişmedi (Piyasa ekranı etkilenmez).
- **USD/TRY notu (DÜZELT 2):** her durumda görünür "Yahoo · 22 Ara · 19:00’da alındı, gecikmeli olabilir". Saat verinin değil
  istemcide alındığı anın saati (Yahoo günlük mumunda saat yok; kapanış sonrası uzun önbellek yüzünden saatlerce eski olabilir).
- **Endeks kutusu tazeliği (DÜZELT 1):** "kapanış / seans içi" etiketi ekranın saatinden değil verinin alındığı andan hesaplanır
  (`endeksKutusu(x, endeks.alindi)`). **Ders adayı (ana oturum DERSLER'e D41 olarak ekleyecek):** tazelik etiketi verinin alındığı
  andan hesaplanır; ekran açık kaldıkça ilerleyen saat, seans içinde alınmış veriyi "kapanış" yapmaz. Kutu notunda kaynak görünür:
  "Yahoo · 22 Ara kapanış".
- **`endeksTarihNotu` kullanılmadı (sapma):** o fonksiyon tarihi yalnız "hissenin gününden farklıysa" yazar. Kutu tarihini her zaman yazar
  ("22 Ara kapanış"; seans içinde "seans içi, gecikmeli", 18:10–18:45 arası "seans sonu, gecikmeli"). İ2 için daha sıkı.
- **Radarım "Tümünü gör →":** `#takip-listen` bu bölümün kendisidir; bağlantı listeyi yerinde açar, ilk 3 dışındaki sembollerin fiyatı o
  anda `/api/ohlcv/toplu`'dan istenir. Liste 3 hisse ya da daha azsa bağlantı çıkmaz. Satırda fiyat yok (referans gibi); fiyatın günü
  liste notunda.
- **Çip önceliği:** hacim katı → gözlem cümlesi → tahmini bilanço günü; tek çip. Hacim ve gözlem çipi yalnız tarama `kapali` iken
  (D38) ve taramanın günü (`veriGunu`) satırın son kapanış günüyle aynıysa (D8/D37, DÜZELT 3). Rozet "N gözlem" yalnız hacim + gözlem
  çiplerini sayar (bilanço tahmini hariç). Liste notu çipin ölçüsünü, tarama gününü ve `hacimNotu`'nu yazar. Bilanço günü Radarım'da
  ve Bilançolar bölümünde aynı tabandan (TR günü; `buildEarnings` UTC gününden TR gününe çevrildi).
- **Vitrin notu (DÜZELT 4):** kartta "Tarama özeti · <taramaNotu>"; BIST 100 kutusunun günü taramanın gününden farklıysa
  "· BIST 100 kutusu <gün> verisini gösterir". Kaynakları birleştirmek backend işi, yapılmadı. Aynı günde iki yüzde kaynak farkı
  yüzünden yine de farklı olabilir (özet: tarama; kutu: günlük mum).
- **Alarmlar sekmesi:** `PortfolyoHubScreen.tsx` "Bugün tetiklenen" sayısı da `bugunTetiklenenSayisi` (TR günü; görünüm aynı).
- **Harf dairesi:** Bugün listelerinde nötr (`bg-k2-balon` + kenar, spec madde 8 "tek renk, nötr"). Hisse Detay başlığındaki mavi daire
  (`bg-k2-logo`) değişmedi (hisse referansları sabit kalsın); birleştirme kararı ana oturumda.
- **Bilinçli görsel sapmalar (referansa göre):** logo mevcut `Wordmark` ("Investable Edge"; spec madde 1), el sallama emojisi yok,
  vitrin kartında fotoğraf yok (A0-b), editoryal başlık yerine özetin ilk cümlesi ve üstte "Günün özeti" etiketi, rozetler mavi,
  "Güncel Analiz" yerine "Piyasa özeti →", Radarım alt satırlarında yalnız ölçülen olgu.
- **Yüzde biçimi:** Bugün bölümleri K2 biçimine geçti ("+%1,00", `lib/hisse/bicim.ts`); `bugun-k1.test.ts`'teki iki biçim beklentisi ve
  Takip/Tümü bağlantısı testi (kabul 9 gereği) buna göre güncellendi; davranış aynı. `bugun-k1-duzelt.test.ts` değişmedi.
- **Gözlem çerçevesi:** kısa not `K1_METINLERI.bugun.gozlemNotu` ("Gözlem akışı · al/sat önerisi değil"); uzun cümle notun `title`'ında.
- **Görsel kıyas:** `docs/tasarim/2026-12-k2/referans-ana-sayfa.png` kırpımı eklendi. Portföy kırpımı Faz B'de.

## Faz B uygulama notları (2026-12-30, geliştirici)

🔵 Faz B kodlandı (dal `claude/k3-portfoy`); denetçi ve müdür kararı bekleniyor.

- **Dosyalar:** `components/new/portfoyum/{HubBasligi,PortfoyGrafigi}.tsx` (yeni), `PortfoyKartlari.tsx` ve `PortfoyumScreen.tsx`
  K2'ye geçti; `lib/portfoy-aralik.ts` (aralık serisi, en derin düşüş, ilk alım, aralıkta alınan pozisyon, getiri notu; saf,
  `lib/__tests__/portfoy-k3.test.ts`). `k2EkraniMi('/portfolyo')` doğru (sekmeler dahil).
- **Sapma — saf hesaplar ayrı modülde:** spec `lib/portfoy-ozet.ts` diyor; o dosya 309 satır, eklerle 400'ü aşardı (M3).
  `gunEkle` oradan dışa açıldı (M1).
- **Sapma — eski sekmeler ayrı dosyada, `next/dynamic` ile:** Takip Listem, Alarmlar ve Sinyal Takip `PortfolyoHubScreen.tsx`'ten
  `components/new/portfoyum/EskiSekmeler.tsx`'e **olduğu gibi** taşındı (görünüm/davranış aynı; 443 satır, Faz C'de yeniden
  yazılır). Gerekçe: kullanıcının Portföy yavaşlığı şikâyeti ve "First Load artmasın" talimatı — K2 parçaları Özet'e ~7,5 kB
  ekliyordu. Dosya Faz C'ye kadar `K2_DOSYALAR` dışında. Statik testlerin üç yolu bu dosyaya çevrildi (davranış aynı).
- **Sapma — `OzetKutulari` (masaüstü 3 özet kutu) kalktı:** riskten ayrı ikinci bir getiri kutusu İ4'e aykırıydı; getiri yalnız
  değer kartında, iki risk satırıyla aynı sınıfta (`OZET_SATIRI`). `portfoy-hizi-duzelt.test.ts`'teki ilgili test buna göre değişti.
- **Paket boyutu için yaprak modüller:** `lib/bicim-cekirdek.ts` (`sayiMetni`, `degisimYonu`; `k1-bicim` yeniden dışa açar —
  `k1-bicim` emtia tablolarını taşıyan `piyasa/buyuk-resim`'i içe aktarıyor), `k2/durum.tsx` (Iskelet/HataMetni/BosMetni;
  mimari notu: Bugün kopyaları buraya indi, `k2/ortak` yeniden dışa açar), `k2/ListeLogosu.tsx`, `k2/BolumBasligi.tsx`
  (`k2/Liste` yeniden dışa açar). Bugün ve Hisse içe aktarmaları çalışmaya devam eder.
- **First Load (CI sahte env build):** `/portfolyo` 124 → **116 kB**; `/bugun` 123 → 123 kB (gzip bayt: +0,3 kB; tek K2 sparkline'a
  eklenen alış işareti ve modül ayrımı); `/hisse/[sembol]` 156 → 157 kB (+0,2 kB gzip). İstek (K1 derlemesi, örnek veri, ekran
  görüntüsü öncesi): API 2 → 2 (`/api/portfolyo`, `/api/ohlcv/toplu`); toplam 390 px 38 → 36, 1440 px 44 → 40 (varlık satırı
  bağlantılarında `prefetch={false}`: yükleme sırasında bütün satırlar görünür alana girip hisse sayfalarını önceden istiyordu).
- **Aralık hapları:** yalnız eğrinin kapsadığı aralık (başlangıçta 5 günlük hafta sonu/tatil payı); kapsanmayan kısa seride hap
  yok, grafik satırı "Grafik: … (<ilk gün> → <son gün>)". Değişim grafiğin ilk ve son noktası, tarihleri yazılı (D36).
- **Aralıkta alınan pozisyon:** alış günü aralığın ilk noktasından sonra olan **sembol** sayısı (n/N ile aynı birim); alış günü
  (ya da sonraki ilk işlem günü) eğride nokta. Son noktadan sonraki alış sayılır, işaretlenmez.
- **En derin düşüş:** 1A kapsanıyorsa 1A serisi, değilse bütün eğri; pencere etikette gerçek ilk–son nokta tarihiyle (aşağıda
  DÜZELT turu), "(kısa pencere)" ve eksik fiyatta "n/N pozisyon". **Kırmızı kalır:** gerçekleşmiş değer değişimi (renk kuralı
  yalnız gerçekleşmiş fiyat değişimine renk verir; düşüş öyledir).
- **Kendi hedef fiyatın:** modal etiketi "Hedef fiyat" → "Kendi hedef fiyatın" (kullanıcının kendi girdisi, sistem hedefi değil;
  K2 dosyalarındaki `Hedef\b` hüküm taramasıyla da uyumlu). 🎯 emojisi kalktı ("kendi hedefin 350 ₺ (+%12,0)").
- **Eski sekmeler K2 zemininde:** `dark` dış sarmalayıcıda (`.dark .ie-*` seçicileri torun ister); `portfolyo-takip` ara referansı
  okunabilirliği gösterir. Takip Listem masaüstü ızgarasındaki sütun kayması (5 öğe / 4 sütun) önceden vardı; Faz C'de.
- **Bilinçli görsel sapmalar:** "Tümü ⌄" yerine hap sekmeler (spec madde 1); 3A/1Y/Tümü yok; varlık sınıfı halkası yerine sektör
  halkası; kupa kartı yerine ayrı "AI" etiketli AI Asistan satırı (DÜZELT turu); değer bölümünde zorunlu notlar ve risk satırları referanstan uzun; masaüstünde
  değer bölümü, halka ve özet sağ rayda.
- **Görsel kıyas:** `docs/tasarim/2026-12-k2/referans-portfoy.png` kırpımı eklendi.

### Faz B DÜZELT turu (2026-12-30; dürüstlük DÜZELT + sadeleştirme + veri/mimari notları)

- **İ6 — "Portföy özeti" kartı kalktı:** kural tabanlı metin (getiri, sektör sayısı, en büyük pay) "AI ile analiz et" ile aynı
  tıklanabilir kartta AI yorumu sanılabiliyordu; metindeki her olgu değer kartında ya da halkada zaten yazılı. Kart ve
  `portfoyOzetMetni` silindi. Yerine ayrı, "AI" rozetli tek satır: "Portföyünü AI Asistan'la incele ›" (`AiAnalizSatiri`,
  içinde rakam yok). Pozisyon varken görünür (fiyata bağlı değil).
- **Metin sadeleştirme (zorunlu bilgiler korunarak):**
  - Risk satırı: "Bugünkü pozisyonların son 1A içindeki en derin düşüşü (kısa pencere):" → **"En derin düşüş · 23 Kas–22 Ara
    (kısa pencere):"**. "Son 1 ay" yazılmadı: `KAPSAM_PAYI_GUN = 5` yüzünden 1A serisi 30 günden kısa olabilir, etiket serinin
    gerçek ilk ve son noktasından kurulur. "Bugünkü pozisyonlar" bilgisi grafik notunda. Aynı ağırlık şartı (`OZET_SATIRI`) sürer.
  - Grafik altı üç satır → iki: **"1A: ▲+%1,66 (23 Kas → 22 Ara)"** ve **"Bugünkü lotlarla hesaplanır, geçmiş alım/satım
    yansımaz; n pozisyonun alış öncesi değeri varsayımsal (nokta = alış günü)."** n = 0 iken varsayım kısmı yok; işaret yoksa
    (alış son noktadan sonra) "(nokta = alış günü)" yok. Bu, kabul 13'teki "n pozisyon bu aralıkta alındı; alım öncesi fiyatlar
    varsayımsaldır" metninin yerini alır (koordinatör kararı; anlam aynı).
  - Getiri notu: **"maliyete göre · brüt (komisyon, temettü hariç) · nominal · ilk alım …"**; ayrı "brüt; komisyon ve temettü
    hariç" dipnotu kalktı.
  - Getiri tek ondalık (değer kartı ve varlık satırı: "+%13,9"; `Degisim` `ondalik` özelliği, varsayılan 2 değişmedi). Aralık ve
    günlük değişim fiyat değişimi olarak 2 ondalıkta kalır (Hisse Detay ile aynı).
- **Veri:** ilk alım ve aralıkta alınan pozisyonlar fiyatı alınan pozisyonlardan (`fiyatliPozisyonlar`, `ozet.eksik` dışarıda) —
  getiri ve eğriyle aynı taban.
- **Mimari:** `k2/ortak` yalnız `Iskelet`'i yeniden dışa açar (HataMetni/BosMetni kullanılmıyordu); `PortfoyKartlari`
  `fmtTL`/`kapsamMetni` dışa açılmıyor; AppShell/EskiEkranZemini/AltMenu yorumları K2 ekranlarını (hisse, Bugün, Portföy) sayar;
  `noktaKonumu` birim testi.
- **Ölçüm (DÜZELT sonrası):** CI sahte env First Load `/portfolyo` 116 kB (değişmedi), `/bugun` 123 kB, `/hisse/[sembol]` 156 kB.
  İstek (K1 derlemesi, örnek veri): API 2, toplam 390 px 36 · 1440 px 40 (değişmedi). K1_GORSEL 88/88; yalnız 4 `portfolyo-*`
  dolu referansı bilinçli yenilendi (boş/hata/takip ve diğer 72 referans aynı).

## Faz C uygulama notları (2026-12-30, geliştirici)

🔵 Faz C kodlandı (dal `claude/k3-takip`, `main` 55df768'den); denetçi ve müdür kararı bekleniyor.

- **Dosyalar:** `components/new/portfoyum/EskiSekmeler.tsx` (443 satır) silindi; yerine `TakipSekmesi.tsx` (137),
  `AlarmlarSekmesi.tsx` (215), `SinyalTakipSekmesi.tsx` (170), ortak `sekmeOrtak.tsx` (74; `kisiselOku` 401 → giriş,
  hata/giriş/ray/not parçaları). Saf hesaplar `lib/portfoy-sekme.ts` (118; test `lib/__tests__/portfoy-k3c.test.ts`).
  `PortfolyoHubScreen.tsx` K2'ye geçti (`dark`/`ie-ambient` sarmalayıcısı ve sabit renkli parıltılar kalktı) ve yeni
  dosyalarla birlikte `K2_DOSYALAR`'a girdi. Her sekme kendi modülünden `next/dynamic` ile yalnız seçilince yüklenir.
- **Envanter 46 (Takip Listem):** hüküm sütunu ("Güçlü İzle…Uzak Dur") ve yan karttaki hüküm sayımı kalktı. Takip Listem
  artık `/api/smart-signal` istemez: fiyat/değişim/çizgi Bugün Radarım ile aynı `takipSatirlari`'ndan (Yahoo kapanışı,
  önceki işlem gününe göre; ardışık değilse değişim yok), fiyatın günü ("kapanış 22 Ara" / "seans içi, gecikmeli") notta
  tekrarsız (mobilde satır kesilince kaybolmasın, İ2). Satır `k2/Liste` `Satir` (logo, sektör, fiyat, değişim, çizgi);
  masaüstü ızgara kayması (5 öğe / 4 sütun) ızgara kaldırılarak bitti. "Akıllı para" Takip'te yok.
- **Envanter 47 (Sinyal Takip):** "Verdict" türü kalktı (`status === 'STRONG'` artık tür üretmez); tür yalnız kuralın ölçtüğü
  olgudan: "Akıllı para (tahmini, OHLCV)" (`smart_money_entered`), "Teknik puan" (`technical_score ≥ 6`, "6/7"), "Hacim kalıbı"
  (birikim/dağıtım). Motorun `summary` alanı **gösterilmiyor**: şablon ya da (ilk 20 POSITIVE/STRONG için) Haiku metni,
  hangisi olduğu yanıtta yazmıyor ve tonu `status`'a göre süzülüyor — "✦ AI" etiketi şablonu AI gösterir, etiketsiz bırakmak
  LLM'i gizler (İ6); yerine kuralın tanımı yazılır. Satırdaki hüküm etiketi kalktı; sıra `total_score` yerine "türü olan önce,
  sonra alfabetik" (sicilsiz puana göre sıra "daha iyi" ima eder). Yan kart "✦ Sinyal özeti" → "Bugünkü gözlemler · Kural
  tabanlı sayım". Fırsatlar'a (bakımda) yönlendirme kalktı. Not: "gerçek takas ya da kurum verisi değil … geçmiş başarısı
  ölçülmedi; al/sat önerisi değildir ve tek başına yön göstermez" + `YasalFeragat`. Tarama yoksa "Taramada veri bulunamadı".
  Performans/sicil iddiası (kazanma oranı, "başarılı") sekmede yoktu, eklenmedi.
- **Alarmlar:** "Bugün tetiklenen" `bugunTetiklenenSayisi` ile (Faz A'da bağlanmıştı, korunuyor; yeşil renk kalktı — fiyat
  değişimi değil). Tetiklenme saati TSİ ("22 Ara 14:20", `tsiZaman`). Form etiketi "Hedef fiyat" → "Alarm fiyatı"
  (`Hedef\b` K2 hüküm taramasında). 🔔 emojisi yerine `ListeLogosu`.
- **M4:** Alarmlar listesi `.catch(() => {})` → hata metni + "Tekrar dene"; alarm silme `!r.ok`'ta satır kalır ve hata
  bildirilir (eskiden yanıta bakılmadan satır siliniyordu); her sekmede 401 → "Giriş yap" (geri dönüş aynı sekme), okuma hatası
  ve boş ayrı metinler. **Özet:** pozisyon silme `!r.ok` artık listenin üstünde görünür hata ("Pozisyon silinemedi; tekrar
  dene."). Toast kullanılmadı: `sonner` Özet First Load'una ~9 kB ekliyordu (ölçüldü: 116 → 125 kB); Alarmlar'da (tembel
  modül) toast eski davranış olarak kalır.
- **Radarım (kabul 9):** "Tümünü gör →" `/portfolyo?tab=takip`'e `Link`; Bugün'deki yerinde açma (`genis`, `onGenislet`,
  `ekFiyat` ve ek toplu istek) kalktı — Radarım hep ilk 3. `bugun-k1`/`bugun-k3` testleri buna göre güncellendi;
  `bugun*` görüntüleri değişmedi (eşik 0).
- **Test yolu güncellemeleri (davranış aynı):** `portfoy-hizi.test.ts` (toplu uç) ve `portfoy-hizi-duzelt.test.ts` (kanonik
  sembol: artık `takipSatirlari` içinde) `TakipSekmesi.tsx`'e; `portfoy-k3.test.ts` hub testleri (`dark` beklentisi ve "Faz C'ye
  kadar dışında" beklentisi Faz C gereği tersine döndü); `bugun-k3.test.ts` Alarmlar yolu.
- **Ölçüm (CI sahte env build):** First Load `/portfolyo` (Özet) 116 → **115 kB**; `/bugun` 123 → 123 kB (sayfa 13,0 → 13,1 kB);
  `/hisse/[sembol]` 157 → 157 kB. Sekme yükü (seçilince inen ek gzip): önce tek `EskiSekmeler` 14,5 kB (üç sekme birlikte);
  sonra Takip 7,4 kB · Alarmlar 13,1 kB (9,1 kB'ı `sonner`) · Sinyal Takip 4,2 kB. API istekleri: Takip 3 → 2
  (`/api/smart-signal` kalktı; toplu kapanış artık listenin tamamı için ⌈N/25⌉ istek, eskiden ilk 15 sembol), Alarmlar 1,
  Sinyal Takip 3 (değişmedi).
- **K1_GORSEL:** 104/104 (eşik 0). `portfolyo-takip` 4 referansı bilinçli yenilendi; yeni 16 referans: `portfolyo-alarmlar`,
  `portfolyo-alarmlar-bos`, `portfolyo-sinyal`, `portfolyo-sinyal-bos` (390/1440 × açık/koyu). Diğer 84 referans aynı.
  Örnek tarama yanıtı `e2e/yardimci/portfoy-ornek.ts`'te test verisi olarak etiketli.
- **Bilinçli sapmalar:** Takip satırında fiyatın günü satırda değil notta; Sinyal Takip başlığı "Hisselerindeki gözlemler"
  (sekme adı "Sinyal Takip" `lib/portfolyo-sekmeleri.ts`'te değişmedi); `bilinen-ihlaller.json` değişmedi (eski sekmelerin
  hüküm etiketleri ilke testinin yakaladığı kalıplarda değildi, listede girdileri yoktu).


### Faz C DÜZELT turu (2026-12-30, geliştirici)

🔵 Dürüstlük/veri/mimari bulguları uygulandı; denetçi ve müdür kararı bekleniyor. Test: `lib/__tests__/portfoy-k3c-duzelt.test.ts`.

- **D1 (İ1/İ7):** "Teknik puan 6/7" ve hap adı "Teknik puan" kalktı → "Teknik kalıp". `technical_score` yalnız yükseliş yönlü
  koşulları sayıyor ve sicili yok; bileşenler `/api/smart-signal` yanıtında olmadığından (motor/API değişmedi) hangi koşulun
  sağlandığı yazılamıyor: satırda "yükseliş yönlü koşulların birkaçı aynı anda sağlandı (RSI düşük bölgede, MACD yükseliş yönünde,
  MA50 yukarı kesişim, hacim artışı)" — rakam/tavan yok. Sapma: "biri ya da birkaçı" yerine "birkaçı": eşik (≥ 6) en çok 2 puanlık
  koşullarla en az üç koşul ister, "biri" yanlış olurdu.
- **D2:** "Bugünkü gözlemler" / "bugün kural eşiğini geçen gözlem yok" → "<gün> taraması" / "<gün> taramasında …". Gün
  `scoredAt`'in TR günü (yanıtta son mum günü yok); beklenen son taramadan (işlem gününde 19:00'dan sonra bugün, öncesinde önceki
  işlem günü; cron 18:10 TSİ) eskiyse başlık notu "son tarama X (eski)" (`sinyalTaramaGunu`). `sinyalAciklamasi`/`sinyalOzetMetni`
  gün parametresi alır.
- **D3:** birikim "OBV yükselirken fiyat 60 günde ±%15 içinde"; dağıtım "OBV düşerken RSI 55 ve üstünde" + yalnız `pos52` biliniyor
  ve > 0,7 ise "fiyat incelenen mum aralığının üst bölümünde (%70 üstü)". Sapma: `pos52` yanıtta yok, ifade şu an hiç yazılmıyor;
  motor yorumu `pos52`'yi "52H aralığı (60-mum yaklaşığı)" diye tanımlıyor ve aralık eldeki mumların tepe/dibinden → "52 haftalık"
  yazmak yanlış olurdu.
- **D4/V4:** alarm koşulu cron'la aynı (`>=`/`<=`): "310,00 ₺ ve üzerinde" / "ve altında"; düğmeler "↑ ve üzeri" / "↓ ve altı".
  Form notu `ALARM_KONTROL_NOTU`: "Fiyat hafta içi her işlem günü 13:00'te bir kez, gecikmeli Yahoo fiyatıyla kontrol edilir; gün içi
  dokunup dönen fiyat yakalanmaz." (vercel.json `0 10 * * 1-5` = 13:00 TSİ, `bistGuard` tatilde atlar → "her gün" yerine "her işlem
  günü"; test cron satırını da doğrular). E-posta: "alarm tetiklenince e-posta göndermeye çalışırız" (teslim canlıda doğrulanmadı).
  Tetiklenme saati "kontrol saati 22 Ara 13:00"; not "fiyatın eşiğe ilk ulaştığı an değildir". e2e örnek alarm saati 14:20 → 13:00.
- **V1 (D39):** `takipOzeti` satırda görünen 2 haneye yuvarlanmış değerden sayar: ortak `yonIsareti` (`lib/hisse/bicim.ts`;
  `yonSinifi`/`yonOku` da onu kullanır).
- **V2 (D8/D37):** `TakipSatiri.bayat` (`bayatEtiketi(son.tarih, alindi)`); bayat satırın açıklaması satır başında
  "bayat · son fiyat 10 Ara". Özet yön sayımına yalnız taze satırlar; bayat + fiyatsız "Bayat / veri yok". Ortak not yalnız herkes için
  aynı bilgi (`takipNotlari`: taze satırlar aynı şeyi anlatıyorsa; farklıysa her satır kendi gününü yazar). Radarım aynı türetimi
  kullanıyor: bayat açıklaması orada da satırda (çip varsa "bayat · … · çip"). `bugun*` görüntüleri değişmedi (örnek veride bayat yok).
- **V3 (D37/D38):** Sinyal Takip değişim sütunu **kaldırıldı** (önerilen seçenek): `scan_cache.change_percent` tarama anındaki seans içi
  kısmi gün; Takip Listem'in kapanış değişimiyle çelişiyordu.
- **V5:** toplu kapanışta istenen sembollerin hiçbiri gelmediyse (`hicAlinamadi`) Takip Listem hata + "Tekrar dene" ("…fiyatları şu an
  alınamadı").
- **V6:** `takipSatirlari` kanonik sembolle tekilleştirir (adet tekilleştirmeden sonra). **V7:** `tsiZaman` null/geçersiz/gün sınırı
  testleri.
- **A1 (M1):** `lib/kisisel-oku.ts` (`kisiselOku`, `kisiselGetir<T>`, `kisiselSemboller`, `kayitci`); Bugün, sekmeOrtak, Takip,
  Sinyal Takip, Alarmlar yerel kopya taşımaz. **A2:** `ilkSonYuzde` tanımı `lib/bicim-cekirdek.ts`'e taşındı (buyuk-resim yeniden
  dışa açar); Takip `degisimYonu(ilkSonYuzde(spark))`, Radarım aynı çekirdekten.
- **Ölçüm (CI sahte env, aynı makinede taban HEAD 4bf5db6 ile):** `/portfolyo` 116 → 116 kB (sayfa 11,8 → 11,9 kB); `/bugun`
  123 → 124 kB (gzip toplam +1,1 kB: Bugün ile Takip sekmesinin ortak modülleri — `gorunum`, `kisisel-oku`, `k2/Liste` — webpack'te
  ayrı paylaşılan parçaya düştü, sayfa parçası 13,2 → 10,7 kB); `/hisse/[sembol]` 157 → 157 kB.
- **K1_GORSEL:** 104/104 (eşik 0). Bilinçli yenilenen 16: `portfolyo-takip`, `portfolyo-alarmlar`, `portfolyo-alarmlar-bos`,
  `portfolyo-sinyal` (390/1440 × açık/koyu). `portfolyo-sinyal-bos` ve `bugun*` dahil diğer 88 aynı. Spec bekleme metni
  "Bugünkü gözlemler" → "22 Ara taraması".
- **Test güncellemeleri (gerekçeli):** `portfoy-k3c.test.ts` — "6/7" beklentisi (D1), alarm koşulu metni (V4), değişim sütunu (V3),
  `takipOzeti` alanı (V2), imza (gün parametresi); `bugun-k3.test.ts` Radarım örnek satırına `bayat: null`;
  `portfoy-hizi-duzelt.test.ts` kanonik kaynak metni (V6: tekilleştirmede).

#### Son tur (2026-12-30, borsa müdürü merge öncesi; geliştirici)

✅ Metinler motor koşullarıyla birebir (test: `portfoy-k3c-duzelt.test.ts` "K3-C son tur").
- **Teknik kalıp:** "birkaçı aynı anda sağlandı" yanlıştı — `technical-score.ts` ile ≥ 6 için MACD (+2), MA50 kesişimi (+2) ve
  RSI ≤ 40 her zaman gerekli (RSI < 30: 2+2+2 = 6; RSI 30–40: 1+2+2 = 5, hacim +1 şart). Yeni metin: "RSI düşük bölgede (40 ve
  altı), MACD yükseliş yönünde ve MA50 yukarı kesişim birlikte sağlandı; kimi zaman hacim artışı da."
- **Birikim:** "RSI 55'in altında, OBV yükselirken fiyat 60 günde ±%15 içinde" (`phase.ts`: faz 1–2 = RSI < 55, `obvTrend > 0,05`,
  `|priceSlope60| < 15`).
- **Not:** "Teknik kalıp yalnız yükseliş tarafındaki koşulları tarar; düşüş tarafında karşılığı yok." (dağıtım bayrağı düşüş
  tarafını kapsadığı için yalnız teknik kalıp için).
- `sinyalTaramaGunu` birim testleri: hafta sonu (Cmt + Cuma taraması taze, Perşembe eski), tatil (2 Oca 2027 Cmt, 31 Ara taraması
  taze), 19:00 TSİ sınırı (18:59 / 19:00).
- Test güncellemesi (gerekçeli): D1 testlerindeki "yükseliş yönlü" / "rakam yok" beklentisi eski metne bağlıydı; "yükseliş
  yönünde" ve tek izinli rakam "40 ve altı" (koşul eşiği, puan değil) olarak güncellendi.
- **K1_GORSEL:** 104/104 (eşik 0). Bilinçli yenilenen 4: `portfolyo-sinyal` (390/1440 × açık/koyu). `portfolyo-sinyal-bos`
  (boş durumda not yok) dahil diğer 100 aynı.

#### Envanter notları (sonraki işler)

- `TEKNIK_ESIK`, `FiyatAlarmi`, `SinyalFiltresi` gereksiz dışa açık.
- "Tekrar dene" çağrıları (`yukle({ v: false })`) unmount korumasız.
- `PortfoyumScreen.tsx:147` `encodeURIComponent` eksik.
- `/api/ohlcv/toplu` `alindi` yanıt anı; önbellekten gelen verinin çekim zamanı taşınmalı (~18:45 penceresinde "kesinleşmedi"
  etiketi yanlış olabilir).
- `components/AkilliPara.tsx:88` `technical_score` "/7" çubuğu — ayrı yüzey, D1 ile aynı sorun.
- Akıllı para motorunun `status`/`action` alanları ve Haiku talimatı — AI talimatı spec'inin PR-2'sinde.
- TSİ dakika hesabı (`+3 saat` → `getUTCHours()*60 + getUTCMinutes()`) 3 yerde tekrarlı; "beklenen son işlem günü" için tek
  `beklenenSonGun(an, esikDk)` yardımcısı (`lib/time-align.ts`) çıkarılmalı (`sinyalTaramaGunu` bunu kullanır).
- `PiyasaScreen` yerel `kayit` kopyası → `kayitci('piyasa')` (`lib/kisisel-oku.ts`).
- `yonIsareti` `lib/hisse/bicim.ts`'te; çekirdek biçimleyici olduğu için `lib/bicim-cekirdek.ts`'e taşınmalı.
- `SinyalSonucu` tipi gereksiz dışa açık.
- `BugunScreen` fiyat isteği: tekilleştirmeden önce ilk 3 sembol alınıyor; tekrarlı sembolde 3'ten az farklı sembol istenebilir.
- Bayat satırda değişim yine renkli (yeşil/kırmızı) — bilinçli: satırda "bayat" yazıyor, renk o günün değişimini gösterir.
- `smart-signal` seans içinde son (kapanmamış) mumu da kullanıyor — bu işten önce de böyleydi, Faz C değiştirmedi.
- `SinyalTakipSekmesi` açıklama `<span>`'ında `line-clamp-2 block` etkisiz (metin 3–4 satıra uzayabiliyor); ya kaldırılmalı ya
  `-webkit-box` ile çalışır hale getirilmeli (metin kesilmemeli, kural tanımı tam okunmalı).

#### DERSLER adayları (DERSLER.md'ye eklenmedi)

- Özet sayımı satırın **yuvarlanmış** (görünen) değerinden yapılır; ham değerle sayım "%0,00" satırı yükselen sayar.
- `alindi` = verinin kaynaktan çekildiği an olmalı; yanıt anı önbellekli veriyi taze gösterir.
- Satıra özgü sapma (bayat gün, farklı seans durumu) ortak nota tekrarsız birleştirilince hangi satıra ait olduğu kaybolur.

## A0-b uygulama notları (2026-12-30, geliştirici)

🔵 Logolar kodlandı (dal `claude/k3-logolar`); denetçi ve müdür kararı bekleniyor. **Vitrin fotoğrafı (`HERO_FOTO`) bu PR'ın
kapsamı dışında, bekliyor:** `lib/gorseller.ts` `HERO_FOTO = null`, Bugün hero kartı fotoğrafsız çizilir; A0-5 açık.

- **Aday:** `logolar/aday` dalı `f65aaee` (iş akışı koşusu 52845771099): 619 rapor satırı, 238 logo adayı, 381 "yok".
  Aday dalından yalnız `scripts/logolar/rapor.json` ve `public/logolar/*.webp` veri olarak okundu; `lib/logolar.ts` ve
  `kontrol/` alınmadı (güvenlik DÜZELT madde 2); `lib/logolar.ts` yerelde `logolarTsUret` ile üretildi.
- **Onay betiği (yeniden çalıştırılabilir):** `npx tsx scripts/logolar/onayla.ts <aday-kökü> [--olcum <json>]`.
  Saf kurallar `scripts/logolar/onay-kurallari.ts`, ölçüm `scripts/logolar/kontrast-saf.ts`, gözle red listesi
  `scripts/logolar/elle-red.json`. Çıktı: `onay.json` (619 sembolün her biri), `rapor.json`, `public/logolar/` (yalnız onaylılar),
  `lib/logolar.ts`. Yeni bağımlılık yok (mevcut `sharp`).
- **`onay.json` biçimi:** `sembol → { durum: onay | red | yok, kural, neden?, kaynakUrl?, alanAdi?, tarih (YYYY-MM-DD) }`.
  `kural` ∈ logo-yok, kaldirildi, elle-red, alan-adi-uyumsuz, kurum-rozet, unvan-farkli, ayni-gorsel, kare-degil, kontrast, onay; isteğe bağlı `gozKontrolu: yeni | dosya-degisti` (depoda kalamaz — test kapısı).
  `kaldir.ts` artık `kural: kaldirildi` + `tarih` yazar; `onayla.ts` önceki kaldırma kayıtlarını korur (kaldırılan logo yeniden koşuda geri gelmez).
- **Kurallar (sırayla, ilk uyan) ve sonuç (238 aday → 116 onay; kapsama 116 / 619 → ana oturum MRGYO'yu elle reddetti (işaretsiz disk): 115 / 619 → A0-b DÜZELT turunda 9 elle red daha: **106 / 619**; ayrıntı aşağıda "A0-b DÜZELT turu"):**
  - elle-red (6): DESPC, INDES (HP), DGATE (Samsung), KENT (Mondelez), SNPAM, SONME (Sönmez Holding). Ana oturumun gözle kontrolü.
  - alan-adi-uyumsuz (5): KMPUR, MCARD, TNZTP, TTKOM, VAKBN. unvan-farkli (1): GOODY.
  - ayni-gorsel (7): EUKYO+EUYO, YESIL+YYAPI (birebir aynı dosya, farklı şirket); IHLAS+IHGZT+IHYAY (neredeyse aynı görsel,
    İhlas Holding logosu iştiraklerde). Aynı şirketin pay sınıfları (Yahoo şirket adı aynı) kalır; aday setinde böyle grup yok
    (ISCTR/ISATR/ISBTR/ISKUR ve KRDMA/KRDMB/KRDMD'nin adayı yoktu).
  - kare-degil (98; ilk kurala daha önce takılan 3'le birlikte 101 satır): yazı logosu küçük dairede okunmuyor.
  - kontrast (5): GRTHO %0,0 · MARBL %0,0 · MERKO %0,0 · ARMGD %3,4 · AGYO %3,6.
- **Kontrast eşiği:** logo `SembolLogosu`'nun çizildiği zemine (`logoSinifi="bg-k2-ink"`, #EEF1F8) karıştırılır; zeminden ΔE76 > 20
  ayrılan piksel "ayırt edilir"; ölçü = ayırt edilen piksel / 128×128 tuval. Eşik **%4,5**: kalan 121 kare ikonda dağılım
  0; 0; 0; 3,4; 3,6 | 5,3 (CGCAM); 6,6; 8,5 … (onaylıların medyanı %34). Eşik, ana oturumun soluk bulduğu dört logonun
  (AGYO, GRTHO, MERKO, ARMGD) bulunduğu küme ile sonraki görünür logo arasındaki boşluğun ortasında. Duyarlılık: ΔE 10'da
  AGYO %5,3 çıkıp geçerdi, ΔE 30'da aynı 5 logo elenir; ΔE 20 bu yüzden sınırda bir seçim değil ama AGYO'ya duyarlı.
- **Neredeyse aynı görsel eşiği:** 16×16, zemine karıştırılmış RGB'de ortalama mutlak fark < 2 (0–255). İhlas üçlüsü 0,54–0,71;
  en yakın farklı logo çifti 13,7. Yalnız kontrast eşiğini geçen logolar karşılaştırılır (soluk logolar zemine benzediği için
  birbirine "benzer" çıkıp yanlış gruplanıyordu).
- **Hisse Detay başlığına `logoSinifi="bg-k2-ink"` eklendi (sapma):** başlıktaki logo önceden şeffaf zeminle K2 koyu sayfanın
  üstüne çiziliyordu; koyu logolar orada görünmezdi. Artık liste kutusuyla aynı açık zemin; kontrast ölçümü tek zemine göre (test).
- **Marka notu (A0-7):** `MARKA_NOTU` "…şirketlerin kendi internet sitelerinden alınmıştır ve yalnız tanımlama amaçlıdır; …"
  olarak genişledi; `YasalFeragat`'in üç görünümünde ve Yardım'ın altında çizilir (test).
- **Boyut:** (DÜZELT turu sonrası 106 dosya, 339 330 bayt) 116 dosya, toplam 370 904 bayt (~362 KB; sınır 6 MB, test sınırı 1 MB); tek dosya en çok 13 444 bayt (ENTRA; sınır 20 KB).
- **First Load (CI sahte env build, önce `origin/main` → sonra):** `/bugun` 124 → 125 kB (sayfa 14,6 → 15,2 kB) · `/portfolyo`
  116 → 116 kB (11,9 → 12,5) · `/hisse/[sembol]` 157 → 157 kB (32,8 → 33,1) · `/yardim` 112 → 112 kB. Artış `lib/logolar.ts`
  listesinden (116 sembol, istemci paketinde) ve marka notu metninden. A0-6 "logolar yüzünden değişmez" `/bugun`'da 1 kB
  yuvarlamasıyla karşılanmadı; liste A0-a tasarımının parçası (sembol başına ağ isteği yerine paket içi küme).
- **K1_GORSEL:** 72 referans yenilendi (fark yalnız logo kutuları ve marka notu satırları; ayrıntı `e2e/README.md`).
- **Gözle bakılması önerilenler (kurallardan geçti ama şüpheli):** MRGYO (işaretsiz düz disk), MOBTL ve MARTI (düz turuncu şekil),
  TKFEN (açık gri, soluk), BESLR/UMPAS/DUNYH/VSNMD (kare dosya içinde küçük yazı logosu). Gerekirse `elle-red.json`'a eklenip betik yeniden koşar.

### A0-b DÜZELT turu (2026-12-30, geliştirici)

- **Elle red (9; gözle kontrol, müdür DÜZELT madde 1):** IDGYO (yanlış kurum: SPK mührü) · ORGE (yanlış marka: site
  eklentisinin, Visual Portfolio'nun logosu) · ISGYO (25. yıl rozeti) · LMKDC (Limak grup logosu iştirakte) · VKGYO (Vakıf
  grup logosu iştirakte) · TDGYO (kırpık) · UMPAS (yazı kesik) · INGRM (logonun bir parçası) · AKSGY (yazı açık zeminde
  görünmüyor, yalnız simge parçası). `elle-red.json` 16 kayıt. `onayla.ts` yeniden koştu: **115 → 106 / 619**
  (düşüş %7,8, kötü koşu sınırının içinde). Kural dağılımı: onay 106 · logo-yok 381 · kare-degil 97 · elle-red 16 ·
  ayni-gorsel 7 · alan-adi-uyumsuz 5 · kontrast 5 · unvan-farkli 1 · kurum-rozet 1. 106 dosya, 339 330 bayt.
- **Yeni otomatik şüphe `kurum-rozet`** (`onay-kurallari.ts` `kurumRozetMi`, alan-adi-uyumsuz'dan hemen sonra): kaynak URL
  yolunda (alan adı hariç; yol + sorgu, çözülmüş, küçük harf) SPK, BIST, Borsa İstanbul, TSPB, KAP, sertifika, ISO, ödül,
  award, yıl/yıldönümü, anniversary ya da `/plugins/` → red. Önceki 115'te yakaladıkları: **IDGYO, ISGYO, ORGE** (üçü de
  elle redle çakışıyor; elle-red önce geldiği için `onay.json`'da `elle-red` görünür). Bütün aday setinde ek olarak **UNLU**
  (`..._logo_30yil_...`; önceden kare-degil, artık kurum-rozet). Kalıp verilen hâlinden iki yerde daraltıldı (yanlış pozitif,
  gerçek logo): (1) `odul`, `yil`, `kap` sözcük başında aranır — BEGYO `/assets/modules/...` "m**odul**es" içinde yakalanıyordu
  (gerçek Batı Ege logosu; `yildiz…`, `kapak…` de yakalanmaz, test); (2) `/plugins/` PWA eklentileri hariç — SUWEN
  `/wp-content/plugins/pwa-for-wp/images/logo-512x512.png` sitenin ayarladığı uygulama ikonu, gözle gerçek Suwen logosu.
  `toLocaleLowerCase('tr')` değil `toLowerCase()`: Türkçe küçültme "ISO"yu "ıso" yapıp kaçırıyordu.
- **Kötü koşu koruması (`onayla.ts`):** onay sayısı önceki `onay.json`'a göre %10'dan fazla düşerse hiçbir dosya silinmeden/
  yazılmadan çıkış 1 ve açık mesaj; `--dusus-kabul` ile geçilir. Önceden onaylı olmayan (`yeni`) ve önceki onaylı dosyadan
  (`public/logolar/<S>.webp`) farklı sha256 taşıyan (`dosya-degisti`) onaylılar stdout'ta "GÖZLE KONTROL GEREKİR" altında
  listelenir ve `onay.json`'da `gozKontrolu` alanıyla işaretlenir. Geçici bir kopyada denendi: 12 sahte elle red → 106 → 94
  durdu (çıkış 1, dosya yazılmadı); `--dusus-kabul` ile geçti; bir dosyası değiştirilmiş sembol ve yeni onaylı listelendi.
  Bu koşuda (106) yeni ya da dosyası değişen onaylı yok.
- **Kaldırma kalıcılığı:** kaldırılan sembol elle-red/onay koşullarını sağlasa da `red: kaldirildi` (test); aday raporunda
  olmayan kaldırılmış sembolün önceki kaydı aynen korunur (`eksikleriDoldur`); `rapor.json` yazımı `kaldir.ts`'nin
  `yontem: yok / neden: kaldirildi` satırını korur (`raporaKaldirmalariUygula`) ve yazmadan önce `raporDogrula`'dan geçer.
- **Önceki `onay.json` denetimi:** `oncekiOnayDogrula` (yapı, `durum`, `kural ∈ ONAY_KURALLARI`, `tarih`); uymazsa fırlatır.
  `onayla.ts` ve `kaldir.ts` ikisi de kullanır; `kaldir.ts` yerel `Onay` tipi yerine `OnayKaydi`/`OnayKurali`.
- **`SembolLogosu` `logoSinifi` varsayılanı `bg-k2-ink`** (ölçülen zemin); test `app/` ve `components/` altında `<SembolLogosu`
  geçen tüm dosyaları tarar (verilen `logoSinifi` yalnız `bg-k2-ink` olabilir). ListeLogosu/HisseDetay'daki açık değer kaldı.
- **Marka notu:** sonuna "Logonun olup olmaması hisse hakkında bir değerlendirme değildir." (changelog 0.7.2'de de);
  changelog "harf kutusu" → "harf dairesi", sayı 106. K1_GORSEL: 64 referans yenilendi (yalnız metin bandı; `e2e/README.md`).
- **Kontak sayfası:** onaylı 106 logo, koyu ve açık, gerçek bileşen zeminiyle yeniden üretildi (scratchpad, depoya girmez).
- **Testler:** `lib/__tests__/logolar-onay-koruma.test.ts` (yeni: kurumRozetMi, kurum-rozet/kaldirildi önceliği,
  eksikleriDoldur, raporaKaldirmalariUygula, kotuKosuDenetle, gozKontroluListesi, oncekiOnayDogrula, onayla/kaldir bağlantıları);
  `logolar-onay.test.ts` (16 elle red, 106 logo, SembolLogosu taraması + varsayılan, marka notu son cümlesi, changelog);
  `logolar-dogrula.test.ts` kaldırma testi girdisi geçerli `OnayKaydi` oldu (tip değişikliği; beklentiler aynı).

#### Açık işler (A0-b; ayrı iş)

- **Tek dosya denetimi:** `onayla.ts`'nin aday dosya denetimi `dogrula.mjs` `adayDizinDenetle`'nin alt kümesi (toplam bayt /
  dosya sayısı sınırı yok) → düzen parametresiyle tek denetime indirilmeli.
- **Tekrar eden mantık:** `onay-kurallari.ts` `hashGruplari` ≈ `saf.ts` `hashCakismalari`.
- **Kullanılmayan export'lar:** `onayla.ts` `dosyaKontrasti`, `kucukVektor`; `kontrast-saf.ts` `deltaE`, `PIKSEL_DELTA_E`
  (dışarıdan içe alan yok; export kaldırılabilir).
- **Güvenlik NOT:** aday `rapor.json` okunurken `lstat` (sembolik bağ) ve boyut sınırı yok.
- **Portföy yüzeyleri:** `PortfoyKartlari` (`PortfoyumScreen.tsx` içinde), `AlarmlarSekmesi` logo gösteriyor ama sayfada `YasalFeragat` / marka notu yok
  (karar müdürde).
- **Kabul gerekçesi yazılı olmalı:** grup/ana şirket markasıyla işlem gören şirketler (MNDTR Mondi, ULUSE Ulusoy/Eaton) —
  şirketin kendi sitesinde kendi markası olarak kullandığı için kabul; BIGEN/BRLSM aynı grup işaretinin iki renk sürümü
  (kabul; ayni-gorsel eşiğine takılmıyor); PKENT bulanık (gözle yeniden bakılacak).

#### DERSLER adayı (`docs/DERSLER.md`'ye sıradaki numarayla)

"Siteden otomatik alınan 'logo' şirketin logosu olmayabilir (SPK mührü, bayi markası, ana şirket, yıldönümü rozeti);
otomatik kurallardan geçen her logo etiketli kontak sayfasında gözle onaylanmadan yayına girmez; dosyası değişen sembol
yeniden gözle kontrole düşer."

### A0-b tur 2 (ana oturum, 2026-12-30)

- Denetim tur 2: dürüstlük TEMİZ, mimari TEMİZ (NOT: gözle kontrol işareti yayını engellemiyordu), veri DÜZELT (KARTN/PKENT kırpık; BESLR/SAMAT/VSNMD/DUNYH kare tuvale boşlukla yerleşmiş yazı logosu; NUGYO grup amblemi — LMKDC/VKGYO ile tutarlılık).
- Yapılan: 7 elle red (toplam 23) → **99 / 619**. `kurumRozetMi`: `kap` sınırı `_` ve rakamı da kapsıyor, "kapı" yakalanmıyor; büyük Türkçe İ küçültmeden önce `i`. Test kapısı: depodaki `onay.json`'da `gozKontrolu` işaretli kayıt kalamaz (işaretli logo gözle bakılıp alan silinmeden CI geçmez).
- Kabul edilenler (gerekçe): MNDTR (Mondi Türkiye, şirket Mondi markasıyla işlem görüyor), ULUSE ("An Eaton Brand", satın alma), ATATP (ATP logosunun eğik çizgi simgesi), AZTEK (düşük çözünürlüklü ama şirketin "a" simgesi).
- Açık işler (ek): `kare-degil` en-boy oranına bakıyor, boşluk kırpıldıktan sonraki içerik kutusuna bakmalı (DERSLER adayı); `onay.json` yoksa kötü koşu denetimi ve kaldırma kayıtları atlanıyor → `--ilk-kosu` bayrağı; `oncekiOnayDogrula` anahtarın BIST sembolü olduğunu ve `gozKontrolu` değerini denetlemiyor; ek mühür sözcükleri (ETBİS, KVKK, TSE, MKK, Takasbank, GPTW, EFQM).

### A0-b müdür kararları (2026-12-30)

- **Borsa müdürü ONAY**, **Yazılım müdürü ONAY** (HEAD 35cf8e5; 99 / 619 logo).
- Grup markası kuralı (sabit): şirketin kendi sitesinde kendi markası olarak kullandığı işaret kabul edilir; grup amblemi kabul edilmez.
- Açık işler (ek): Portföy yüzeylerinde (PortfoyKartlari, AlarmlarSekmesi) marka notu yok → sonraki işte YasalFeragat/marka notu; TKFEN/OTTO/CGCAM okunurluk; DERSLER adayları DERSLER.md'ye işlenecek; vitrin fotoğrafı (HERO_FOTO) ayrı teslim.
- Doğrulanamadı: oturumlu /hisse ve listelerde logo görünümü (canlıda gözle bakılacak).
