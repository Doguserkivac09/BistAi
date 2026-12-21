# Sayfa hızı Faz 4 — sunucu tarafı paylaşımlı önbellek (soğuk istekler)

Tarih: 2026-12-22 · Durum: rev.2 (müdür DÜZELT'leri işlendi) · Kullanıcı: "İlk ikisi ile başla" (öneri 1: sık kullanılan sayfaların
verisini önceden hazırlamak, kullanıcı soğuk hesabı beklemesin). Önceki: `2026-12-21-sayfa-hizi.md`.

## Ölçüm (Sayfa açılış ölçümü, run 50711…, ABD koşucusu, PR #38 dökümü)

CDN'de HIT olan API istekleri 25–60 ms. Yavaşlık yalnız CDN MISS'te (önbellek boş/süresi geçmiş):

| Uç | MISS süresi | Ne yapıyor |
|---|---|---|
| `/api/sectors` | 4 362 ms | 61 Yahoo isteği (8'li havuz) + makro skoru |
| `/api/macro` | 2 818 ms | `getMacroBundle`: Yahoo + FRED + TradingEconomics |
| `/api/fonlar` | 2 290 ms | Singapur'daki DB'den 1,2 MB tek satır |
| `/api/haber` / `/api/kap` | 1 268 / 895 ms | dış kaynak (zaten `fetch` revalidate'li) |

Vercel CDN önbelleği bölgeseldir ve site az ziyaret edilir: Türkiye'deki kullanıcı çoğunlukla MISS'e düşer.
Mevcut bellek önbellekleri (`lib/yahoo.ts`, `macro-service` 30 sn) fonksiyon örneği başınadır, soğuk örnekte boştur.

## Çözüm (rev.2 — iki müdürün DÜZELT'i işlendi)

Ağır **okuma** hesaplarının sonucu Next.js Data Cache'te (`unstable_cache`) tutulur. Vercel'de kalıcı ve fonksiyon
örnekleri arasında paylaşılır; süresi geçince eski sonucu hemen döner, arkada yeniler. DB'ye yazma, migration,
yeni bağımlılık, cron yok.

- **Sarmalayıcı** `lib/sunucu-onbellek.ts`: `paylasimliOnbellek(fn, anahtar, { saniye })`. Next çalışma ortamı
  yoksa (`process.env.NEXT_RUNTIME` boş → birim testler) `fn`'i doğrudan çağırır; "incrementalCache missing" hatası yakalanıp `fn`
  ikinci kez çağrılmaz. Süre sabit 300 sn (alt katman Yahoo fetch süresiyle uyumlu; Next geri çağrı içinde fetch önbelleğini atlar — mimari denetimi). Bayatlığı yaş sınırı (10 dk / 2 sa) sınırlar. Değerler JSON'dan geçer (Date → string; test).
- **Yalnız okuma uçları sarmalanır; cron ve sicil yolları değişmez** (point-in-time): `getMacroFull` ve
  `getFundStore` olduğu gibi kalır. Yeni `getMacroFullOkuma()` (macro-service) yalnız `/api/macro` güncel yanıtında
  ve `/api/sectors` okuma yolunda kullanılır; viop-scan, apex, ai-portfolio, firsatlar, alerts, simulasyon eski
  önbelleksiz yolu kullanmaya devam eder (test: bu dosyalar `getMacroFullOkuma` import etmez).
- **`/api/sectors` tüm sektörler:** yanıt gövdesi (sectors + semboller + eksik + asOf) sarmalanır; `asOf` hesap anı.
  Hiç veri yoksa ya da `eksik` sembol oranı > %10 ise sarmalanan fonksiyon hata fırlatır → önbelleğe yazılmaz,
  route önbelleksiz hesaplar ve mevcut başlık kurallarını uygular. Makro kısmi/yedek değerli ise (bundle'da yedek
  işareti varsa) `getMacroFullOkuma` aynı şekilde yazmaz.
- **Yaş sınırı:** önbellekten gelen sonucun yaşı (şimdi − asOf/fetchedAt) seans içinde ve 18:45'e kadar 10 dk'yı,
  dışında 2 saati aşarsa route önbelleği atlayıp taze hesaplar (kullanıcı o seferlik bekler; bayat veri sunulmaz).
  CDN başlığı mevcut seans kuralı.
- **Fonlar kapsam dışı:** yanıt ~1,2 MB; Data Cache 2 MB sınırına kaçışlı JSON ile yakın, sessiz yazılmama riski.
  Fon yanıtını küçültmek ayrı iş.
- **Zaman gösterimi (borsa müdürü ENGELLEYİCİ):** Piyasa ekranı (`components/new/PiyasaScreen.tsx`) makro
  kartlarında `fetchedAt`'ten, sektör bölümünde `/api/sectors` `asOf`'tan "Veri X önce" gösterir. Fonlar ve Fon detay
  (`FonlarScreen.tsx`, `FonDetayScreen.tsx`) `scannedAt`'i "Tarama: GG.AA.YYYY SS:DD" olarak gösterir. Metinler kısa,
  hüküm yok; dürüstlük denetçisi görür.
- `/api/haber`, `/api/kap`: dokunulmaz.

## Bayatlık ve dürüstlük

- Data Cache süresi geçince ilk istek eski sonucu alır, arkada yenilenir. En kötü durum: seans içinde fiyat
  verisi en çok ≈ 10 dk (yaş sınırı) + CDN 60+300 sn + Yahoo gecikmesi; seans dışında ≈ 2 saat + CDN.
  **`asOf` / `fetchedAt` her zaman hesap anını taşır** ve ekranlarda gösterilir (Sektörler, Piyasa). `/api/macro` ve
  `/api/sectors`'un diğer tüketicileri (ViopScreen, simulasyon, ters-portfolyo) geliştirici tarafından listelenir;
  zaman göstermeyenler envantere yazılır (bu işte ekran değişikliği yalnız Piyasa/Fonlar/Fon detay).
- changelog metni bayatlık üst sınırını rakamla yazmaz, "zaman bilgisi hesap anını gösterir" der.

## Test / doğrulama

Önce kırmızı: sarmalayıcı (Next yoksa doğrudan çağırır; anahtar/süre iletimi), sectors route boş sonucu
önbelleğe yazmaz ve `asOf` önbellekteki değerdir, macro-service okuma yolu sarmalayıcıyı kullanır (fonlar kapsam dışı).
tsc, npm test, build. Canlı: merge sonrası "Sayfa açılış ölçümü" (soğuk ilk açılış önce/sonra).
Risk: `unstable_cache` Next 14'te kararlı değil (ad); Next 15'e geçişte `use cache`a taşınabilir — tek sarmalayıcı bunu kolaylaştırır.

## Envanter (denetim notları, bu işte yapılmadı)

- Veri: yaş sınırı aşıldığında aynı istekte iki hesap (Next arka plan yenilemesi + doğrudan hesap); bayat makro
  yolu JSON'dan geçmiyor; yaş sınırı aşılınca sektör hesabı makroyu önbellekten (≤ 10 dk eski) okur; Yahoo tek
  gösterge boşsa bundle yazılır; testlerdeki sahte önbellek bayatlamıyor (SWR dalı birim testte yok).
- Mimari: bayatlık/JSON deseni iki yerde kopya; FRED anahtar okuması `getFredApiKey` kopyası; `cache-headers`
  artık yaş politikasını da taşıyor; SektorlerClient ~1600 satır; FonDetay `taramaZamaniMetni` iki kez.
- Dürüstlük: "hesaplandı" ≠ fiyat zamanı (Yahoo gecikmesi); PiyasaScreen'de periyodik yaş tiki yok; Fonlar'da eski
  tarama vurgulanmıyor; CDS proxy etiketi ve yedek değerler Piyasa'da işaretsiz (öncesinden).
- Zaman göstermeyen tüketiciler: ViopScreen (bakımda), `app/simulasyon/page.tsx`, `app/ters-portfolyo/page.tsx`;
  `lib/api-client.ts` `fetchMacroSnapshot`/`fetchSectorMomentums` kullanılmıyor.
- Fon yanıtını küçültme (2 MB sınırı; ayrı iş).
- **Kullanıcı bildirimi (2026-12-21):** Portföyüm sayfası (canlıda, Faz 4 sonrası) yavaş açılıyor. Henüz ölçülmedi;
  sonraki hız işinde önce "Sayfa açılış ölçümü" ile (oturumlu sayfa: E2E hesabı veya preview) nereye zaman gittiği bulunacak.
