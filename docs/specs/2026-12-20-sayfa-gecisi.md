# Sayfa geçişi: donmayı azaltma + Investable Edge geçiş animasyonu
> 2026-12-20 (rev. 2: yazılım müdürü DÜZELT 1–6 + güvenlik ŞARTLI işlendi) · Durum: ✅ ONAYLANDI (yazılım müdürü + güvenlik şartlı + kullanıcı 2026-12-20) · Faz 1 geliştiriliyor · İsteyen: kullanıcı ("Sayfalar arası geçerken donma, bekleme süresi
> var bunu minimuma indirelim ve ekran değişirken bir animasyon koyalım investableEdge ı temsil etsin.")

## Amaç
Menüden bir sayfaya tıklayınca ekran **anında** tepki versin (donmuş gibi durmasın). Gerçek bekleme süresi kısalsın.
Bekleme anında ve ekran değişirken markayı temsil eden kısa bir animasyon görünsün. Animasyon **beklemeyi uzatmaz**:
veri hazırsa beklemeden geçilir; yapay gecikme eklenmez.

## Bugün nasıl çalışıyor (ölçüm + kod)
**Ölçüm (GitHub Actions, ABD'den, 2026-12-20; `scripts/hiz-olcum.sh`, ham çıktı iş loglarında):**
- `x-vercel-id` her istekte `…::iad1::…` → sunucu fonksiyonları **Washington (iad1)**'da. `vercel.json`'da bölge ayarı
  yok (varsayılan). Supabase projesi **Singapur (ap-southeast-1)** (Supabase MCP `list_projects`).
- Sayfa iskeleti (RSC gezinme isteği) 115–205 ms; sayfaların sunucu tarafı hafif.
- Ekranların çağırdığı API'ler, önbellek ıska (MISS): `/api/fonlar` **1.433 ms**, `/api/haber` 603 ms,
  `/api/symbol-search` 426 ms, `/api/sectors` 284 ms, `/api/macro` 224 ms. Önbellek isabetinde (HIT) 80–120 ms.
  Vercel önbelleği bölge bazlıdır: Türkiye'den gelen kullanıcı İstanbul/Frankfurt kenarının ayrı önbelleğini kullanır,
  ABD ölçümündeki HIT oranı Türkiye için geçerli değildir.
- Türkiye'den her istekte ek olarak ~120 ms (TR↔Washington gidiş-dönüş) ve her veritabanı sorgusunda ~200 ms
  (Washington↔Singapur) eklenir (tahmin; Faz 2'de ölçülür).

**Kod:**
- `app/dashboard/loading.tsx` dışında hiçbir sayfada `loading.tsx` yok → tıklamadan sonra sunucu yanıtı gelene kadar eski
  ekran donmuş gibi kalır (Next 14 App Router davranışı).
- Yeni tasarımın 17 sayfası `<AppShell>`'i **sayfanın içinde** sarıyor (`app/bugun/page.tsx` vb.). Her geçişte menü, üst
  bar ve arama dahil tüm kabuk sökülüp yeniden kurulur; menü bir an kaybolup gelir.
- `middleware.ts` her korumalı sayfa geçişinde `supabase.auth.getUser()` çağırıyor → Supabase Auth'a (Singapur) ağ isteği;
  oturumlu kullanıcıda her geçişe +~200–300 ms (tahmin).
- Ekranlar client component; veriyi bağlandıktan sonra `/api/*`'den çekiyor (`components/new/*Screen.tsx`).

## Yaklaşım (fazlar; her biri tek başına yayınlanabilir)
### Faz 1 — Anında tepki + kalıcı kabuk + animasyon (kod, düşük risk)
1. **Kalıcı kabuk:** yeni tasarımdaki sayfalar `app/(uygulama)/` route grubuna taşınır (URL'ler değişmez);
   `app/(uygulama)/layout.tsx` `<AppShell>`'i bir kez sarar; sayfalardan `<AppShell>` kaldırılır. Menü/üst bar geçişte
   yerinde kalır, yalnız içerik değişir.
   **Kapsam (`lib/new-design-routes.ts` ile aynı):** yalnız `/yardim` tam yolu (`yardim/page.tsx`) taşınır;
   `app/yardim/{sinyaller,formasyonlar,nasil-kullanilir,risk-yonetimi}` eski Navbar'lı kalır, `app/` altında yerinde.
   Sektörlerde yalnız `sektorler/[id]/` taşınır; `app/sektorler/page.tsx` eski, yerinde kalır (Next'te aynı URL ağacının
   grup içi/dışı bölünmesi geçerli). Diğerleri klasörüyle taşınır: ai-portfoyler, bilanco-tarama, bugun, firsatlar, fonlar
   (`[kod]`, `karsilastir` dahil), gecmis-firsatlar, hisse/[sembol], makro, portfolyo, profil, sohbet, tarama, viop.
   **Katman dosyaları da taşınır:** `tarama`, `makro`, `gecmis-firsatlar` layout'larındaki metadata; `firsatlar`, `tarama`,
   `hisse/[sembol]`, `portfolyo` `error.tsx`'leri. Yeni `app/(uygulama)/error.tsx`: hata anında kabuk ekranda kalır.
   **Belge:** `docs/MIMARI.md:37` deseni ("page.tsx = metadata + `<AppShell>`") → "yeni ekran `app/(uygulama)/` altına,
   page.tsx yalnız metadata + Screen". `ChromeGate`/`new-design-routes` listesiyle grubun eşleştiği bir test eklenir
   (listedeki her yol grupta, gruptaki her sayfa listede).
2. **`app/(uygulama)/loading.tsx`:** içerik alanında marka yükleme ekranı (aşağıda). Next, görünür linklerin yükleme
   sınırını önceden çeker (prefetch) → tıklama anında bu ekran görünür.
3. **Geçiş animasyonu — "Edge çizgisi"** (`components/new/SayfaGecisi.tsx`, CSS keyframe, yeni bağımlılık yok):
   - **Tetikleme (Next 14'te router olayı yok):** kabukta yakalama aşamasında tıklama dinleyicisi; yalnız aynı kökenli
     `<a>` tıklaması, sol tık, meta/ctrl/shift/alt yok, `target` yok, farklı yol (hash/aynı yol değil). `router.push`
     geçişleri (arama, form) için kabuk bağlamından `gecisBaslat()` çağrılır. `usePathname` değişince çizgi tamamlanıp
     söner; 8 sn'de yanıt yoksa kendiliğinden söner.
   - Tıklama anında üst kenarda ince bir **yükselen çizgi** soldan sağa ilerler (markanın yeşili: açık temada `#16a35b`,
     koyuda `#9fe8c6`); çizginin ucunda logodaki **küçük yeşil kare** taşınır. Sayfa hazır olunca çizgi tamamlanıp söner.
   - Bekleme 400 ms'yi geçerse içerik alanında `loading.tsx`: logo işareti (koyu yuvarlak kare + yeşil kare) ortada,
     yeşil kare hafifçe "nefes alır" (scale 0.9↔1), altında soluk iskelet kartlar. Yazı yok (ya da yalnız "Yükleniyor").
   - Yeni içerik ~180 ms'lik yumuşak belirme + 6 px yukarı kayma ile gelir. Toplam animasyon ≤ 250 ms; veri beklemesi
     yoksa kullanıcı neredeyse hiç beklemez.
   - `prefers-reduced-motion: reduce` → hareket yok, yalnız anında geçiş ve sabit çizgi.
   - Erişilebilirlik: animasyon `aria-hidden`; yükleme bölgesi `aria-busy="true"`.
4. **Middleware hafifletme:** `getUser()` (ağ isteği) yerine **`getClaims()`**. Doğrulandı (2026-12-20, iş akışı
   `hiz-olcum.yml`): projenin JWKS'inde 1 anahtar, `ES256` → asimetrik; `getClaims` imzayı **yerelde** doğrular, ağa
   gitmez (`@supabase/auth-js` 2.97, `GoTrueClient.d.ts:590`). `getSession()` kullanılmaz. Middleware yalnız
   yönlendirme yapar; veri koruması API'lerde/RLS'de kalır (her API kendi `getUser`/RLS kontrolünü yapıyor — güvenlik
   denetçisi doğrular). Süresi dolmuş/sahte çerez en kötü ihtimalle korumalı **sayfa iskeletini** gösterir; veri API'den
   gelmez. **Güvenlik denetçisi: ŞARTLI** — sunucuda kullanıcı verisi çizen sayfalar (`hisse/[sembol]/page.tsx:35`,
   `dashboard/page.tsx:19`), server action'lar ve kullanıcı API'leri (`portfolyo`, `watchlist`, `profile`, `profile/avatar`,
   `price-alerts`) kendi `getUser` kontrolünü yapıyor. Şartlar: (i) `response` + `setAll` yapısı aynen kalır (token
   yenileme çereze yazılır) ve **yönlendirme yanıtlarına da yenilenen çerezler kopyalanır** (bugünkü eksik de kapanır);
   (ii) iptal edilmiş ama süresi dolmamış token en fazla token ömrü (~1 saat) yönlendirmede "oturumlu" sayılır — veri yine
   gelmez; istemcide 401 → `/giris` döngüsü olmadığı korunur; (iii) sayfa/API'lerdeki `getUser` çağrıları değişmez —
   bir test bunu sabitler (`app/api/**` ve server action'larda `getSession(` geçmez).

### Faz 2 — Gerçek bekleme süresini kısaltma (altyapı, ölçümle)
5. **Fonksiyon bölgesi:** `vercel.json` → `"regions": ["sin1"]` (Singapur, veritabanının yanı). Beklenen: veritabanı
   sorgusu başına ~200 ms → ~2 ms; buna karşılık Türkiye↔sunucu gidiş-dönüşü ~120 → ~180 ms. Önce **preview'da** ölçülür
   (`hiz-olcum.sh`), ayrıca dış kaynakların Singapur IP'sinden çalıştığı **kaynak başına sağlık tablosuyla** doğrulanır:
   Yahoo, TEFAS, İş Yatırım, TradingEconomics, FRED, Anthropic, Resend (preview'da her kaynağı çağıran uç/cron bir kez;
   HTTP kodu + boş/dolu veri). Bölge değişince sunucu tarafı önbellek sıfırlanır (ilk saatler MISS ağırlıklı — ölçüm buna
   göre en az 24 saat sonra tekrarlanır). **Geri alma:** `vercel.json`'dan `regions` satırı silinip deploy (tek commit).
   Kötüleşme ya da herhangi bir kaynakta engel olursa geri alınır. KVKK notu: veri zaten yurt dışında; aydınlatma metni
   yazılırken işleme bölgesi belirtilir.
   *Daha kalıcı seçenek (kullanıcı kararı, kapsam dışı):* Supabase projesini Frankfurt'a taşıyıp Vercel'i `fra1`'e almak —
   Türkiye için en hızlısı, ama veritabanı taşıma işi (kesinti, kullanıcı tarafı).
6. **En yavaş API'ler:** `/api/fonlar` (1,4 sn) ve `/api/haber` (0,6 sn) için sorgu/önbellek incelemesi; ayrı küçük işler
   olarak açılır (bu spec'te ölçüm ve liste, düzeltme ayrı).

## Hedefler / hedef olmayanlar
- Hedef: tıklamadan sonra, ilk sunucu yanıtı gelmeden görsel tepki (çizgi başlar; kabul 3); kabuk geçişte kaybolmaz; Faz 2 sonrası
  ölçülen API MISS süreleri belirgin düşer (hedef: medyan %40+ düşüş, ölçümle raporlanır).
- Hedef olmayan: eski tasarımdaki (eski Navbar'lı) sayfaların geçişi — onlar zaten kaldırma sırasında; ekran içi veri
  mantığı; yeni bağımlılık.
- Anti-hedef: animasyon için yapay bekleme; "daha hızlı veri" izlenimi verip bayat veri göstermek (önbellek süreleri
  değişmez).

## Kabul ölçütleri
1. 17 sayfa route grubunda, URL'ler aynı; `npm run build` rota listesi önce/sonra aynı (fark yalnız grup yolu).
2. Sayfa geçişinde `AppShell` yeniden bağlanmaz: kabukta `data-testid="app-shell"` ve `data-baglanma` sayacı; iki
   geçiş sonrası sayaç 1 (Playwright).
3. Tıklamadan sonra, **ilk sunucu yanıtı gelmeden** çizgi görünür (Playwright `page.route` ile RSC yanıtı 1,5 sn
   geciktirilir; çizgi yanıt gelmeden DOM'da görünür) ve 8 sn zaman aşımı birim testli.
4. `prefers-reduced-motion` altında animasyon yok (Playwright `reducedMotion: 'reduce'`).
5. Middleware değişikliği: oturumsuz kullanıcı korumalı sayfadan `/giris?redirect=` yönlenir; oturumlu `/giris` → `/bugun`
   (mevcut davranış testleri korunur); güvenlik denetçisi ONAY.
6. Faz 2: preview'da `hiz-olcum.sh` önce/sonra tablosu + cron uçlarının dış kaynak sağlığı; kötüleşme yok.
7. `npx tsc --noEmit`, `npm test`, `npm run build`, `npm run e2e:smoke` yeşil. Oturumlu sayfa e2e'si `E2E_EMAIL`/
   `E2E_PASSWORD` yoksa "doğrulanamadı" yazılır (geçti denmez); herkese açık `/makro`, `/fonlar`, `/yardim`, `/sohbet`
   yerelde doğrulanır.
8. `new-design-routes` ↔ `(uygulama)` grubu eşleşme testi; `yardim` alt sayfaları ve `/sektorler` eski kabukla kalır
   (iki kabuk aynı anda görünmez).

## İlke/risk notları
- İlke riski yok (metin değişmiyor; yalnız "Yükleniyor"). Dürüstlük denetçisi atlanabilir.
- Güvenlik: middleware (madde 4) ve `vercel.json` bölgesi (madde 5) → güvenlik denetçisi zorunlu (spec ön-denetimi: ŞARTLI,
  şartlar madde 4'te). Kapsam dışı bulgu (envantere): `app/api/portfolyo/sinyaller/route.ts:11` oturum ve hız sınırı yok,
  istek başına 20 sembolü Yahoo'ya soruyor.
- Mimari: route grubu taşıması çok dosyalı ama mekanik; `git mv` ile geçmiş korunur.

## Etkilenen dosyalar
`app/(uygulama)/layout.tsx`, `app/(uygulama)/loading.tsx` (yeni) · 17 sayfa klasörü `app/(uygulama)/` altına taşınır ·
`components/new/SayfaGecisi.tsx` (yeni) · `components/new/AppShell.tsx` (çizgi bileşeni eklenir) · `app/globals.css`
(keyframe) · `middleware.ts` · Faz 2: `vercel.json` · ölçüm: `scripts/hiz-olcum.sh`, `.github/workflows/hiz-olcum.yml`.

**Ölçüm notu (müdür):** süresi dolmuş token'da `getClaims` önce yeniler (ağ isteği) → ölçümde ara sıra yavaş istek beklenir, hata sayılmaz. Faz 2 ayrı PR.
