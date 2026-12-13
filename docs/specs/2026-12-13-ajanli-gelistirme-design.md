# Ajanlı Geliştirme Sistemi — Tasarım

> Tarih: 2026-12-13 · Durum: ONAYLANDI (2026-12-13) — v3: müdür katmanı eklendi
> Kapsam: BistAi'nin bundan sonra projeye özel Claude Code ajanlarıyla, yazılı ürün
> ilkelerine bağlı ve otomatik kontrollü biçimde geliştirilmesi.

---

## 1. Amaç ve neden

BistAi'ye aradan sonra dönülüyor. Önceki dönemde iş "gelişigüzel" ilerledi: her oturum
CLAUDE.md'den ne hatırlıyorsa ona göre çalıştı. Dürüstlük kültürü güçlü ama **kişiye
bağlı** — deney defteri, bakım modu, "uydurma veri yasak" kuralı ancak o oturum
hatırlarsa uygulanıyor.

Ürün ilkesi (kullanıcı, 2026-12-13): **uygulama yatırımcının işini kolaylaştırmalı ama
hayal satmamalı, yatırımcıyı manipüle etmemeli, gereken bilgiyi sağlamalı.**

Bu tasarımın amacı: kalite ve dürüstlüğü, oturumu kim açarsa açsın **kendiliğinden
korunan** bir sisteme bağlamak — yazılı ilkeler + o ilkeleri bilen ajanlar + atlanamayan
otomatik kontrol.

**Somut tetikleyici:** Deney defterinde 16 kısa vade hipotezinden 0'ı doğrulandı; buna
rağmen kodda ~70 yerde AL/SAT/TUT etiketi var (hisse detay karar kartı, Akıllı Para,
MTF sinyal tablosu, emtia analizi, AI yorumları, eski hisse detay vb.). Bugün v3 doğru
dili buldu ("hüküm değil, gözlem") ama bu bir ekranın kararı, sistemin değil.

## 2. Hedefler / hedef olmayanlar / anti-hedefler

**Hedefler**
- H1. Kısa, kontrol edilebilir bir **ürün ilkeleri** belgesi (`docs/ILKELER.md`).
- H2. `.claude/agents/` altında **projeye özel 10 ajan** (bölüm 6): 8 uzman + 2 müdür
  (borsa müdürü, yazılım müdürü — kullanıcı talebi, 2026-12-13; bölüm 6.3).
- H2b. Kısa, kontrol edilebilir **mimari ilkeleri** (`docs/MIMARI.md`, bölüm 5b) ve
  **güvenlik ilkeleri** (`docs/GUVENLIK.md`, bölüm 5c).
- H3. Tip kontrolü + birim test + ilke testi + build + bağımlılık açığı taraması
  çalıştıran **GitHub Actions**, ve `main` dalında **zorunlu kontrol** (kullanıcı kararı,
  2026-12-13: "durdursun") — kontroller yeşil olmadan `main`'e kod girmez.
- H4. CLAUDE.md'nin **güncel durum + kurallar + iş akışı**na indirgenmesi; tarihçe ve
  öğrenilen dersler ayrı dosyalara.
- H5. **Pilot — üç envanter:** dürüstlük, mimari ve güvenlik denetçilerinin tüm
  uygulamada bir kez koşması; her biri için önceliklendirilmiş **bulgu envanteri**
  (bölüm 10).

**Hedef olmayanlar (bu projede yapılmayacak)**
- Envanterlerde çıkan sorunların düzeltilmesi. Her düzeltme kendi spec'iyle, bu
  sistemin akışından geçerek **sonraki işler** olarak yapılır (sıra: bölüm 10.1).
- Mimarinin tek seferde baştan yazılması. Kullanıcı "tüm mimariyi incele ve düzelt"
  dedi; inceleme bu projede, düzeltme **adım adım** ve her adım çalışır durumda
  bırakılarak sonraki işlerde (büyük yeniden yazım = en yüksek bozulma riski).
- Tam otomatik çok-ajanlı workflow betiği (yaklaşım 3). İleride büyük işler için eklenebilir.
- GSD paketinin kaldırılması ya da değiştirilmesi — dosyalarına dokunulmaz.
- E2E (Playwright) testlerinin CI'a alınması — oturum ve sır gerektiriyor; sonraki iş.

**Anti-hedefler (teknik olarak çalışsa bile başarısızlık sayılır)**
- Ajanlar o kadar ağır ki küçük bir düzeltme için bile 6 ajan çalışıyor → kimse
  kullanmıyor. Küçük iş için hafif yol şart (bölüm 7).
- Denetçi ajan "her şey yolunda" diye geçiyor — kanıtsız onay. Denetçi her bulguyu
  dosya:satır ile, temiz çıktıyı da neye baktığını listeleyerek raporlamalı.
- İlkeler belgesi uzun, soyut bir manifestoya dönüşüyor. Her ilke **bir denetçinin
  evet/hayır diye kontrol edebileceği** biçimde yazılmalı.
- Güvenlik/mimari "düzeltmesi" çalışan bir özelliği sessizce bozuyor (ör. bir
  endpoint'e auth eklenince Make.com/TradingView entegrasyonu kırılıyor). Her
  güvenlik değişikliğinde dış tüketiciler listelenir.
- Uyarı metni (disclaimer) eklemek dürüstlüğün yerine geçiyor. Feragat metni gerekli
  ama yeterli değil; ölçülmemiş etiketi feragatla kurtarmak yasak.

## 3. Kısıtlar

- Stack değişmez: Next.js 14 App Router, TypeScript, Supabase, Vercel.
- Ajanlar Claude Code alt-ajan formatında (`.claude/agents/<ad>.md`, YAML frontmatter:
  `name`, `description`, `tools`, opsiyonel `model`) ve repoya commit edilir — Berk,
  Doğuş ve her Claude oturumu aynı ajanları kullanır.
- Mevcut GSD ajanlarıyla **isim çakışması olmamalı** → tüm yeni ajanlar `bistai-`
  önekiyle.
- Dil: belgeler ve ajan talimatları **Türkçe** (ekip dili); kod tanımlayıcıları mevcut
  konvansiyonu izler.
- CI ücretsiz GitHub Actions dakikalarıyla sınırlı; build sır gerektirmeden geçmeli
  (gerekirse sahte env değerleriyle).
- Push öncesi kullanıcıya sorma kuralı (CLAUDE.md) korunur.

## 4. Yaklaşımlar

| # | Yaklaşım | Artı | Eksi |
|---|---|---|---|
| **1** | **Projeye özel ajanlar + ilkeler + CI** | Hafif, Türkçe, projenin derslerini taşır, herkes aynı ajanları kullanır; CI disiplinin bel kemiğini oturumdan bağımsız tutar | Ajan sırasını oturum yürütür — akış CLAUDE.md'de tarif edilir |
| 2 | Kurulu GSD paketi üzerine inşa | Faz/plan/doğrulama iskeleti hazır | Ağır (`.planning/` belgeleri, faz numaraları, İngilizce şablon); son aylarda kullanılmamış; BistAi ilkelerini bilmiyor, yine yazmak gerekir |
| 3 | Tam otomatik workflow betiği | Hiçbir adım atlanmaz | Her işte çok ajan → token maliyeti belirgin artar; küçük işte orantısız |

**Seçilen: 1** (kullanıcı, 2026-12-13). Gerekçe: değerin çoğu projeye özel bilgiden
geliyor (çift çevirme dersi, market filtresi, "sicil yoksa etiket yok"); atlanamaz
kısım CI ile sağlanıyor. 3 ileride büyük işler için üstüne eklenebilir.

## 5. Ürün ilkeleri (`docs/ILKELER.md` içeriği)

Belge ≤ ~120 satır olmalı. Her ilke: kural + "denetçi neye bakar" + bir doğru/yanlış
örneği. Aşağıdakiler içeriğin kendisidir; builder yalnız biçimlendirir.

### İ1 — Sicili olmayan karar etiketi yok (kullanıcı kararı, 2026-12-13)

**Kural:** Bir yüzey ancak o kararı üreten kuralın **sicili** varsa alım/satım yönlü bir
hüküm gösterebilir (AL, SAT, TUT, GÜÇLÜ AL, LONG/SHORT, "giriş fiyatı", "hedef",
"fırsat skoru"nu hüküm gibi sunmak vb.). Sicil yoksa yüzey **gözlem** gösterir: ne
oluyor, hangi veri, neye dikkat etmeli — hüküm yok.

**Sicil tanımı** (hepsi birden):
1. **İleriye dönük kayıt:** kural canlıda çalışırken verdiği her karar o an kayda
   geçmiş (ör. `swing_sicil`, `weekly_picks`, `firsat_picks`, `signal_performance`).
   Geriye dönük backtest tek başına sicil değildir.
2. **En az 30 kapanmış** karar.
3. **Kıyas:** sonuç bir kontrol grubuna (rastgele giriş) veya endekse göre ölçülmüş,
   **komisyon dahil**.
4. **Anlamlılık:** farkın %95 güven aralığının **alt ucu > 0**.
5. Kural tanımı ölçüm sırasında değişmemiş (değiştiyse sürüm artar, sayaç sıfırlanır —
   `SWING_RULE_VERSION` deseni).

**İstisna — risk uyarıları:** Hüküm değil yalnız "dikkat" diyen uyarılar (ör. fon
"emsale göre sert düşüş"), **önceden kayıtlı ve deney defterine işlenmiş tek seferlik**
bir ölçümle doğrulanmışsa kalabilir; ölçüm sonucu uyarının yanında gösterilir ve
ileriye dönük kaydı başlatılır. *(Builder notu — benim kararım: F3 bu istisnayla
kalır. Kullanıcı aksini söylerse F3 de gözleme döner.)*

**Sicil gösterimi:** etiket gösterilen her yerde yanında: başlangıç tarihi, kapanmış
karar sayısı, kıyasa göre fark + güven aralığı, kazanma oranı, en kötü sonuç.

**Mekanizma (önerim, builder netleştirir):** mevcut `firsat_picks` sicili deseni
(`lib/firsat-picks.ts` `computeTrackRecord` + `/api/firsat-sicil` + `components/new/SicilSeridi.tsx`,
"örneklem yetersizken rakam gösterme") genelleştirilir; İ1 eşiği (güven aralığı alt ucu > 0)
ona eklenir. Tek bir kayıt defteri `lib/sicil.ts` —
etiket üretmeye yetkili her kural burada `{ id, kaynakTablo, kuralSurumu, olcum }`
olarak kayıtlı; UI etiketi yalnız bu defterden gelen `sicilGecerli === true` ile
gösterir. Denetçi "etiket var ama defterde yok" durumunu arar.

### İ2 — Her sayı kaynağını ve tarihini taşır
Fiyat/oran/skor gösteren her yüzeyde veri kaynağı ve "son güncelleme" görünür (en az
bir tooltip/alt not düzeyinde). Bayat veri (beklenen tazelikten eski) bayat olarak
işaretlenir.

### İ3 — Yedek/tahmin veri gerçek gibi sunulmaz
Fallback, proxy, hardcoded veya yaklaşık değerler (ör. CDS proxy, VIOP teminat oranları)
açıkça etiketlenir (mevcut 🟢/🟡/🔴 kaynak rozeti deseni). Veri yoksa "veri yok" denir;
sıfır, ortalama ya da sabit bir değerle boşluk doldurulmaz.

### İ4 — Risk, getiriyle aynı görünürlükte
Getiri, kazanç ya da potansiyel gösteren her yerde ilgili risk (en kötü sonuç, düşüş,
volatilite, bilanço yakınlığı, kaldıraç/teminat riski) **aynı kartta, aynı görsel
ağırlıkta** yer alır. Kazanç büyük yeşil, risk küçük gri olamaz.

### İ5 — Manipülatif dil yok
Yasak: aciliyet ("son fırsat", "kaçırma", "hemen"), kesinlik ("kesin", "garanti",
"%100", "kaçınılmaz"), sürü baskısı ("herkes alıyor"), abartılı hedef ("roket", "x10"),
korku pazarlaması. Kelime listesi `docs/ILKELER.md`'de tutulur ve **otomatik testle**
kullanıcıya görünen metinlerde aranır (bölüm 8). Bilinen yanlış pozitifler: "Garanti"
banka adı (GARAN) ve `YasalFeragat` içindeki olumsuz kalıplar ("garanti edilmez",
"kesin değildir") — test bunları istisna listesiyle geçer.

### İ6 — Yapay zekâ metni de aynı kurallara tabidir
LLM'e giden tüm sistem talimatları (`lib/claude.ts`, `lib/hisse-ai-analiz.ts`,
`lib/smart-signal/ai-summary.ts`, `lib/news-impact-ai.ts`, `lib/community-ai.ts`,
`app/api/chat/route.ts`, `cron/gunun-secimi`, `cron/haftanin-secimi-uzun`) İ1–İ5'i
içerir: sicilsiz kural için AL/SAT hükmü üretmez, belirsizliği söyler, kesinlik dili
kullanmaz. AI metni "✦ AI" olarak etiketlenir; kural tabanlı metin AI diye sunulmaz
(Bugün v3 deseni).

### İ7 — "Ne yapmalısın" değil "neye bakmalısın"
Basitleştirme hedefi korunur ama yönlendirme yerine **bağlam** verilir: bu verinin ne
anlama geldiği, tipik olarak neyle birlikte okunduğu, neyin bilinmediği.

### İ8 — Yasal feragat gerekli ama yeterli değil
Analiz/sinyal içeren her ekranda `YasalFeragat` bulunur. Feragat, İ1–İ7 ihlalini
meşrulaştırmaz.

### İ9 — İddia ölçülmeden yayınlanmaz
Yeni bir "avantaj"/edge iddiası ancak deney defterine **önceden kaydedilip** ileriye
dönük veya ayrılmış veride sınanarak ürüne girer (mevcut DENEY-DEFTERI kuralları;
ayrılmış dönem 2021-09→2025-12 **tüketildi**).

## 5b. Mimari ilkeler (`docs/MIMARI.md` içeriği)

Keşif sırasında görülen durum (2026-12-13, kaba ölçüm): 133 API route, `lib/` 137 dosya /
~31,7 bin satır; 2.000 satıra yaklaşan dosyalar (`lib/signals.ts` 2.095,
`HisseDetailClient.tsx` 1.781, `SektorlerClient.tsx` 1.661); Supabase admin istemcisi
69 dosyada ayrı ayrı kopyalanmış (`function createAdmin`); ~102 dosya service-role
anahtarını doğrudan okuyor; eski ve yeni tasarım iki kabuk olarak yan yana; in-memory
rate limiter (serverless'ta örnekler arası paylaşılmaz). Bunlar envanterde **ölçülerek**
doğrulanır; aşağıdaki ilkeler denetçinin ölçütleridir:

- **M1 Tek kaynak:** Aynı iş tek yerde yapılır (Supabase istemcileri, auth/cron kontrolü,
  OHLCV erişimi, market filtresi, sinyal ufukları). Kopya → paylaşılan modül.
- **M2 Katmanlar:** route = girdi doğrulama + yetki + servis çağrısı; iş mantığı `lib/`
  içinde saf fonksiyon; veri erişimi ayrı. UI bileşeni veri hesaplamaz, sunar.
- **M3 Dosya boyutu:** yeni dosya ~400 satırı geçmez; 800+ satırlık mevcut dosyalar
  envantere "bölünmeli" olarak girer (dokunulduğunda bölünür, kendiliğinden değil).
- **M4 Sessiz hata yok:** boş `catch {}` yok; veri kaynağı hatası tipli sonuç olarak
  yukarı taşınır ve İ3 gereği kullanıcıya "veri yok" olarak görünür.
- **M5 Doğrulanmış girdi:** her route dış girdisini şemayla doğrular (sembol, market,
  tarih, sayısal aralık).
- **M6 Ortam değişkenleri tek noktada** doğrulanır (`lib/env.ts`); eksik kritik anahtar
  sessizce `undefined` ile devam etmez.
- **M7 Ölü kod ve eski kabuk:** kullanılmayan route/bileşen envantere girer; eski
  tasarım ekranları yeni kabuğa geçince eski kabuk kaldırılır.
- **M8 Test:** saf hesap fonksiyonlarının birim testi olmadan yeni skor/sinyal mantığı
  girmez.

## 5c. Güvenlik ilkeleri (`docs/GUVENLIK.md` içeriği)

Keşifte görülen durum (2026-12-13, kaba ölçüm): üretim bağımlılıklarında **14 açık
(1 kritik, 8 yüksek)** (`npm audit --omit=dev`); `@anthropic-ai/claude-code` üretim
bağımlılığı olarak listelenmiş; CSP / X-Frame-Options gibi güvenlik başlıkları yok;
133 route'un ~52'sinde görünür bir yetki kontrolü yok (bir kısmı bilerek herkese açık
okuma olabilir — envanter ayırır); rate limit yalnız 33 route'ta ve bellek içi;
`app/api/dev/*` uçları üretimde; bazı uçlarda sır sorgu parametresinde (`?apiKey`,
`?key` — TradingView zorunluluğu belgeli); Next.js 14 hattı. Denetçi ölçütleri:

- **G1 Yetki her route'ta açık:** her route şu sınıflardan birine **açıkça** girer:
  herkese açık okuma / oturum gerekli / sahibine özel / cron (CRON_SECRET) / webhook
  (imzalı) / dahili. Sınıfsız route yok.
- **G2 Service-role en az yetki:** service-role istemcisi yalnız sunucuda, yalnız
  RLS'in yetmediği işlerde (cron, sistem tabloları) ve tek paylaşılan modül üzerinden.
  Kullanıcı verisi kullanıcının oturumuyla + RLS ile okunur.
- **G3 RLS:** kullanıcı verisi taşıyan her tabloda RLS açık ve politikası test edilmiş
  (Supabase advisor + elle sorgu).
- **G4 Girdi ve çıktı:** M5 doğrulaması; LLM'e giden kullanıcı metni prompt
  enjeksiyonuna karşı sınırlandırılmış; hata mesajları iç ayrıntı sızdırmaz.
- **G5 Kötüye kullanım koruması:** maliyetli uçlar (AI, Yahoo fan-out, tarama) için
  örnekler arası paylaşılan rate limit + AI bütçe koruması.
- **G6 Sırlar:** sır koda/repoya/loga girmez; sorgu parametresinde sır yalnız belgeli
  zorunlulukta (TradingView) ve uzun/rastgele; `NEXT_PUBLIC_` önekiyle sır yok.
- **G7 Başlıklar:** CSP, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`,
  `Permissions-Policy`, HSTS.
- **G8 Bağımlılıklar:** üretimde kritik/yüksek açık yok (CI'da kontrol); geliştirme
  araçları `devDependencies`'te; framework destek hattı içinde.
- **G9 Dev/debug uçları** üretimde kapalı veya CRON_SECRET arkasında.
- **G10 Kimlik akışları:** open-redirect, oturum çerezi ayarları, OAuth callback
  doğrulaması.

**Güvenlik testi sınırı:** denetim kod okuma + yerel/preview ortamda doğrulama ile yapılır.
Canlı siteye saldırı benzeri test (yük, fuzz) yapılmaz.

## 6. Ajanlar

Hepsi `.claude/agents/bistai-<ad>.md`. Her ajanın talimatı şunları içerir: rolü, ne
zaman çağrıldığı, **okuması zorunlu dosyalar**, adım adım ne yaptığı, çıktı biçimi,
yapmayacakları. Denetçiler **salt okur** (Edit/Write yok).

| Ajan | Rol | Zorunlu okuma | Araçlar | Çıktı |
|---|---|---|---|---|
| `bistai-spec` | İsteği kısa bir spec'e çevirir; İ1–İ9'a göre riskleri önceden işaretler; veri kaynağının gerçekte var olup olmadığını kontrol eder | ILKELER, DERSLER, ilgili kod | Read, Grep, Glob, Bash (salt okuma) | `docs/specs/<tarih>-<konu>.md`: amaç, kapsam, veri kaynakları (gerçek mi?), ilke riskleri, kabul ölçütleri |
| `bistai-gelistirici` | Onaylı spec'i uygular; önce test; mevcut desenleri izler (AppShell, token'lar, ai_cache) | spec, ILKELER, DERSLER, CONVENTIONS | Tümü | Kod + test + değişiklik özeti |
| `bistai-durustluk-denetcisi` | Diff'i ve kullanıcıya görünen metni İ1–İ8'e göre okur | ILKELER, `lib/sicil.ts` | Read, Grep, Glob, Bash (salt okuma) | Bulgu listesi (bölüm 6.1) |
| `bistai-veri-denetcisi` | Hesap ve veri hatalarını arar: market filtresi sızıntısı, `return_*` çift çevirme, birim/çarpan, ileriye bakma (look-ahead), bayat veri, sessiz boş yanıt, fallback'in gerçek sanılması, kötü koşunun iyi store'u ezmesi | DERSLER, ilgili lib + API | Read, Grep, Glob, Bash (salt okuma, testleri çalıştırabilir) | Bulgu listesi |
| `bistai-istatistik-denetcisi` | Yalnız performans/edge/sicil iddiası içeren değişikliklerde çağrılır: önceden kayıt, ayrılmış veri, çoklu test düzeltmesi, komisyon, kontrol grubu, örneklem yeterliliği, sicil tanımına (İ1) uygunluk | ILKELER, DENEY-DEFTERI | Read, Grep, Glob, Bash (salt okuma) | Bulgu listesi + "deney defterine satır açıldı mı?" |
| `bistai-mimari-denetcisi` | Diff'i (veya pilotta tüm kodu) M1–M8'e göre okur: kopya mantık, katman ihlali, dev dosya, sessiz catch, doğrulanmamış girdi, ölü kod | MIMARI, CONVENTIONS, ilgili kod | Read, Grep, Glob, Bash (salt okuma, testleri çalıştırabilir) | Bulgu listesi |
| `bistai-guvenlik-denetcisi` | G1–G10'a göre okur; her yeni/değişen route'un yetki sınıfını çıkarır; Supabase advisor ve RLS politikalarını salt okuma sorgularıyla kontrol eder; `npm audit` çalıştırır; güvenlik değişikliğinin kıracağı dış tüketicileri (Make.com, TradingView, cron) listeler | GUVENLIK, middleware, ilgili route'lar | Read, Grep, Glob, Bash (salt okuma), Supabase salt okuma | Bulgu listesi + route yetki tablosu |
| `bistai-dogrulayici` | `npx tsc --noEmit`, `npm test`, `npm run build`; UI değiştiyse sayfayı Playwright ile açıp ekran görüntüsü + konsol hatası kontrolü (açık + koyu tema, mobil + masaüstü) | — | Bash, Read | Geçti/kaldı + gerçek komut çıktısı; kanıtsız "geçti" yok |

### 6.1 Denetçi çıktı biçimi (beş denetçide ortak)
```
SONUÇ: TEMİZ | DÜZELTME GEREKLİ | ENGELLEYİCİ
BAKILAN: <hangi dosyalar/ilkeler kontrol edildi — temiz sonuçta da zorunlu>
BULGULAR:
- [ENGELLEYİCİ|ÖNEMLİ|NOT] <ilke/ders kodu> <dosya:satır> — <sorun> → <öneri>
```
ENGELLEYİCİ bulgu varsa iş kullanıcıya "bitti" diye sunulmaz.

**Salt okuma nasıl sağlanır (benim kararım):** denetçilerin `tools` listesinde Edit/Write
yok; Bash yalnız okuma/test komutları için — bu talimatla sağlanır, izin kancasıyla
değil (`.claude/settings.json` GSD kancalarını taşıyor, dokunulmaz). Denetçi bir dosyayı
değiştirmişse (`git status` ile görülür) çıktısı geçersiz sayılır.

### 6.3 Müdür katmanı (kullanıcı talebi, 2026-12-13)

Uzman ajanlar raporlarını alanlarının müdürüne verir; müdür raporları birleştirir,
çelişkileri çözer, önceliklendirir ve **tek bir karar** üretir.

```
                    Ana oturum (koordinatör — kullanıcıyla konuşan)
                     │                                   │
          bistai-borsa-muduru                  bistai-yazilim-muduru
   (yatırımcı için doğru, dürüst,           (sağlam, güvenli, bakımı
    finansal olarak anlamlı mı?)             kolay, doğrulanmış mı?)
          │                                            │
   ├ bistai-durustluk-denetcisi              ├ bistai-gelistirici
   ├ bistai-veri-denetcisi                   ├ bistai-mimari-denetcisi
   └ bistai-istatistik-denetcisi             ├ bistai-guvenlik-denetcisi
                                             └ bistai-dogrulayici
          bistai-spec → iki müdürün de onayından geçer
```

**Teknik kısıt ve çözüm:** Claude Code'da bir alt ajan başka bir alt ajanı **başlatamaz**.
Bu yüzden müdürler astlarını kendileri çağırmaz: ana oturum uzmanları (paralel) çalıştırır,
çıktılarını ilgili müdüre verir; müdür "rapor alan ve karar veren" rolündedir. Hiyerarşi
raporlama zincirinde gerçektir, başlatma zincirinde değil.

**`bistai-borsa-muduru`** — borsa/yatırım uzmanı. Bakar: bu özellik yatırımcının işini
gerçekten kolaylaştırıyor mu, İ1–İ9 ihlali var mı, finansal mantık doğru mu (BIST
özellikleri: seans saatleri, tavan/taban, T+2 takas, komisyon/BSMV, temettü/bölünme
düzeltmesi, enflasyon/reel getiri, VIOP teminat/fiziki teslimat), kullanıcı bunu
yanlış anlayıp zarar görebilir mi. Spec aşamasında da görüş verir (ürün sahibi gözü).
Araçlar: salt okuma. Çıktı: `KARAR: ONAY | DÜZELT | RED` + gerekçe + astlardan gelen
bulguların birleştirilmiş, önceliklendirilmiş listesi.

**`bistai-yazilim-muduru`** — yazılım uzmanı. Bakar: mimari/güvenlik/doğrulama raporlarını
birleştirir, ENGELLEYİCİ'leri ayırır, geliştirilene gerçekten spec'teki şeyin yapılıp
yapılmadığını kontrol eder, teknik borç kararını verir (şimdi düzelt / envantere yaz).
Araçlar: salt okuma. Çıktı: borsa müdürüyle aynı biçim.

**Karar kuralı:** iki müdürden biri RED veya DÜZELT diyorsa iş kullanıcıya "bitti" diye
sunulmaz; ana oturum düzeltmeyi geliştiriciye geri yollar. Müdürler arasında çelişki
varsa (ör. borsa müdürü "bu bilgi gerekli", yazılım müdürü "bu veri kaynağı güvenilmez")
ana oturum ikisini de kullanıcıya özetler, **kararı kullanıcı verir**.

**Küçük işte** müdür katmanı atlanır (uzman → doğrulayıcı yeterli); pilot envanterlerde
müdürler kendi alanlarının envanterini birleştirip önceliklendirir.

### 6.2 Model seçimi
Builder'a kalmış; öneri: denetçiler ve spec için güçlü model (kalite kritik), doğrulayıcı
için hızlı/ucuz model yeterli.

## 7. İş akışı (CLAUDE.md'ye yazılacak)

**Büyük iş** (yeni ekran/özellik, skor/sinyal mantığı, veri kaynağı, AI talimatı):
1. `bistai-spec` → spec → iki müdürün görüşü → **kullanıcı onayı**
2. `bistai-gelistirici` → kod + test
3. Paralel: `bistai-durustluk-denetcisi` + `bistai-veri-denetcisi` +
   `bistai-mimari-denetcisi` + `bistai-guvenlik-denetcisi` + `bistai-dogrulayici`
   (+ performans iddiası varsa `bistai-istatistik-denetcisi`).
   Hafifletme: değişiklik kullanıcı metnine dokunmuyorsa dürüstlük, route/auth/
   bağımlılık/env/DB'ye dokunmuyorsa güvenlik denetçisi atlanabilir — atlandığı
   özette yazılır.
4. Uzman raporları müdürlere: borsa müdürü (dürüstlük + veri + istatistik),
   yazılım müdürü (mimari + güvenlik + doğrulayıcı) → ONAY / DÜZELT / RED
5. DÜZELT/RED → geliştiriciye geri → ilgili uzman + müdür tekrar
6. Kullanıcıya özet (ne değişti, denetçi sonuçları, doğrulama çıktısı) → **push onayı**
   → özellik dalına push → PR → CI yeşil → `main`'e merge (bölüm 8.1)
7. `changelog.json` girişi + CLAUDE.md "güncel durum" güncellemesi

**Küçük iş** (tek dosyalık düzeltme, stil, metin): spec yok; geliştir → doğrulayıcı.
Kullanıcıya görünen **metin** değiştiyse dürüstlük denetçisi de çalışır;
**hesap/veri** değiştiyse veri denetçisi de çalışır; **route, auth, bağımlılık, env
veya veritabanı** değiştiyse güvenlik denetçisi de çalışır.

**Sınıflandırma kuralı:** emin değilsen büyük iş say.

**Superpowers / GSD ile ilişki (benim kararım):** Bu akış repoya ait ve herkes için
geçerli; superpowers bir oturumda yüklüyse onun "beyin fırtınası → plan" adımı
`bistai-spec` adımının yerini tutar, ikisi birden yapılmaz. **Tüm spec'ler tek klasörde:
`docs/specs/`** — bu tasarım belgesi de oraya taşınır. GSD komutları isteğe bağlı kalır,
akışın parçası değildir.

**UI doğrulaması nerede (benim kararım):** herkese açık sayfalar yerel dev sunucuda
Playwright ile; oturum gerektiren sayfalar `E2E_EMAIL`/`E2E_PASSWORD` test hesabı
tanımlıysa (`e2e/auth.setup.ts`) yerelde, değilse Vercel preview'da. İkisi de mümkün
değilse doğrulayıcı o sayfa için **"doğrulanamadı — sebep"** yazar; "geçti" demez.

## 8. Otomatik kontrol (CI)

`.github/workflows/ci.yml` — `push` ve `pull_request` tetikler:
1. `npm ci`
2. `npx tsc --noEmit`
3. `npm test`
4. **İlke testi** (yeni, `lib/__tests__/ilkeler.test.ts`):
   - İ5 yasak kelime listesini `components/` ve `app/` altındaki kullanıcıya görünen
     string'lerde arar (builder kapsamı netleştirir; yorum satırları ve test dosyaları hariç).
   - İ1: `'AL'|'SAT'|'TUT'|'GÜÇLÜ AL'|'GÜÇLÜ SAT'` literal'leri yalnız izinli dosyalarda
     (`lib/sicil.ts` ve defterden okuyan bileşenler) geçebilir. **Başlangıçta mevcut
     ~70 kullanım bir "bilinen ihlaller" listesine** alınır → test yeşil başlar; liste
     yalnız küçülebilir (yeni ihlal eklenirse test kırmızı). Envanter düzeltmeleri bu
     listeyi boşaltır.
5. `npm run build` (sahte env değerleriyle; build sır gerektiriyorsa builder minimum
   env setini belirler).
6. `npm audit --omit=dev --audit-level=high` — üretim bağımlılığında yüksek/kritik açık
   varsa kırmızı. *(Mevcut 14 açık nedeniyle bu adım ilk gün kırmızı olur; ya kurulumla
   birlikte `npm audit fix` uygulanır — kırıcı olmayan düzeltmeler — ya da bu adım
   "bilinen açıklar" listesiyle başlar. Builder önce `audit fix`'i dener.)*
7. Sır taraması (ör. gitleaks) — repoya sır girmesini engeller.

### 8.1 `main` koruması (kullanıcı kararı: "durdursun")
- GitHub'da `main` için branch protection: PR zorunlu, CI kontrolleri zorunlu, force-push
  kapalı. **Repo sahibinin (Doğuş) GitHub ayarından yapması gereken manuel adım** —
  builder adım adım talimatı `docs/` altına yazar, kendisi yapamaz.
- Git akışı değişir: doğrudan `main`'e push yerine özellik dalı → PR → yeşil CI → merge.
  CLAUDE.md Git bölümü buna göre yeniden yazılır.
- Vercel: preview deploy'lar PR'larda zaten oluşur; production yalnız `main` merge'ünde.

## 9. Bilgi tabanının yeniden düzenlenmesi

| Hedef | İçerik |
|---|---|
| `CLAUDE.md` (≤ ~200 satır) | Proje kimliği, stack, **ilkelere bağlantı**, **iş akışı** (bölüm 7), komutlar, aktif bayraklar (PREMIUM_PREVIEW, MAINTENANCE), bekleyen manuel adımlar, güncel durum özeti |
| `docs/ILKELER.md` | Bölüm 5 |
| `docs/DERSLER.md` | CLAUDE.md'deki tüm "öğrenilen dersler" ve tuzaklar, kontrol listesi biçiminde (veri denetçisinin ana girdisi): çift çevirme, market sızıntısı, akımı büyüklükten hesaplama, sessiz boş yanıt, WAF≠429, kötü koşu store'u ezer, tr-locale lowercase, Yahoo bayat fiyat, fiyat türevi alan arşivlenmez, risk ölçülemiyorsa skor üretme, tablo adı ≠ migration adı… |
| `docs/arsiv/CLAUDE-tarihce-2026.md` | CLAUDE.md'nin bugünkü tam hâli (silinmez, taşınır) |
| `docs/planlar/` | Kökteki plan/prompt `.md` dosyaları (`git mv`; CLAUDE.md ve kod içi referanslar güncellenir). `README*.md`, `CLAUDE.md`, `DENEY-DEFTERI.md` kökte kalır |

## 10. Pilot — üç envanter

Sistem kurulduktan sonra denetçiler tüm uygulamada bir kez koşar (paralel). Çıktılar
`docs/denetim/` altında:

- `2026-12-mimari-envanteri.md` — M1–M8 bulguları; her satırda dosya, ölçüm (satır
  sayısı, kopya sayısı vb.), önerilen adım, risk, tahmini boyut. Ayrıca **hedef mimari
  taslağı**: katmanlar, paylaşılan modüller, eski kabuğun kaldırılma sırası.
- `2026-12-guvenlik-envanteri.md` — G1–G10 bulguları + **133 route'un tam yetki
  tablosu** (route, sınıf, mevcut kontrol, olması gereken, dış tüketici) + RLS durumu
  tablo tablo + bağımlılık açıkları. Önem derecesi: kritik / yüksek / orta / düşük.
- `2026-12-durustluk-envanteri.md` — aşağıdaki tablo
  (`bistai-durustluk-denetcisi` + `bistai-veri-denetcisi`; kapsam: sayfalar + AI
  talimatları + Telegram/changelog mesajları):

| Yüzey | Ne gösteriyor | İhlal edilen ilke | Sicil var mı / eşiği geçiyor mu | Önerilen değişiklik | Öncelik |
|---|---|---|---|---|---|

**Veritabanı erişimi (kullanıcı izni, 2026-12-13):** canlı Supabase **yalnız okuma**
(SELECT) sorgularıyla ölçülebilir; hiçbir yazma, migration veya şema değişikliği yok.
Ölçüm sorguları tekrarlanabilsin diye `scripts/sicil-olcum/` altına commit edilir.

Özellikle sicil sorusu cevaplanmalı: `weekly_picks` (Haftanın Seçimleri), AI
portföyleri (`ai_portfolio_*`, apex, aegis), `firsat_picks`, `baby_picks`,
`signal_performance` gerçek ileriye dönük kayıt taşıyor — eşiği geçip geçmedikleri
**ölçülerek** (tahminle değil) yazılır. Bu ölçüm `bistai-istatistik-denetcisi`
tarafından yapılır.

Envanterler kullanıcıya sunulur; düzeltmeler öncelik sırasıyla ayrı işler olarak bu
sistemin akışından geçer.

### 10.1 Düzeltme sırası (önerim)
1. **Kritik/yüksek güvenlik** (açık route, RLS eksiği, dev uçları, kritik bağımlılık) —
   kullanıcı verisi ve maliyet riski en yüksek olan.
2. **Dürüstlük** — sicilsiz AL/SAT etiketlerinin gözleme dönmesi, AI talimatları.
3. **Mimari temel** — tek kaynak modülleri (Supabase istemcisi, yetki yardımcıları, env),
   çünkü sonraki her düzeltmeyi ucuzlatır.
4. **Orta/düşük güvenlik + kalan mimari** (dev dosyaların bölünmesi, eski kabuk) —
   dokunuldukça.

## 11. Başarı ölçütleri

- 10 ajan dosyası repoda; her biri bir deneme işinde çağrılıp beklenen biçimde çıktı verdi.
- CI yeşil; kasıtlı bir ihlal (yasak kelime / yeni AL literal'i) eklenince kırmızı oluyor.
- CLAUDE.md ≤ ~200 satır; hiçbir bilgi kaybolmadı (arşivde).
- Üç envanter belgesi var; dürüstlük envanterinde sicil durumu ölçülmüş, güvenlik
  envanterinde 133 route'un tamamı sınıflandırılmış.
- `main` koruması için talimat yazılmış; repo sahibi uyguladıktan sonra doğrudan `main`
  push'u reddediliyor.
- **Deneme işi:** sistem küçük bir gerçek iş üzerinde uçtan uca denenir (öneri: hisse
  detaydaki AL kartının gözleme dönüştürülmesi için spec yazımı — yalnız spec, uygulama
  envanter sonrası).

## 12. Builder'a kalanlar

- Ajan talimatlarının tam metni (bu belgedeki rol/girdi/çıktı tanımlarına sadık).
- `lib/sicil.ts` veri şekli ve UI'ın onu nasıl tükettiği.
- İlke testinin tam kapsamı (hangi string'ler "kullanıcıya görünen" sayılır).
- CI'da build için minimum env seti.
- Hangi plan dosyalarının `docs/planlar/`'a taşınacağı (kural yukarıda).
- Ajan model seçimleri.

## 13. Açık konular (kullanıcıya)

- F3 fon uyarısının İ1 istisnasıyla kalması benim kararım (bölüm 5, İ1) — itiraz
  edilirse gözleme döner.
- `main` koruması manuel adımı (bölüm 8.1) repo sahibine düşer.
