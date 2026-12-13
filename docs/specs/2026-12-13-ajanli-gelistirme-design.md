# Ajanlı Geliştirme Sistemi — Tasarım

> Tarih: 2026-12-13 · Durum: TASLAK (onay bekliyor)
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
- H2. `.claude/agents/` altında **projeye özel 6 ajan** (bölüm 6).
- H3. Her push'ta tip kontrolü + birim test + build çalıştıran **GitHub Actions**.
- H4. CLAUDE.md'nin **güncel durum + kurallar + iş akışı**na indirgenmesi; tarihçe ve
  öğrenilen dersler ayrı dosyalara.
- H5. **Pilot:** dürüstlük + veri denetçilerinin tüm uygulamada bir kez koşması ve
  sorunlu yüzeylerin **envanterinin** çıkması.

**Hedef olmayanlar (bu projede yapılmayacak)**
- Envanterde çıkan ekranların düzeltilmesi. Her düzeltme kendi küçük spec'iyle, bu
  sistemin akışından geçerek **sonraki işler** olarak yapılır.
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
| `bistai-dogrulayici` | `npx tsc --noEmit`, `npm test`, `npm run build`; UI değiştiyse sayfayı Playwright ile açıp ekran görüntüsü + konsol hatası kontrolü (açık + koyu tema, mobil + masaüstü) | — | Bash, Read | Geçti/kaldı + gerçek komut çıktısı; kanıtsız "geçti" yok |

### 6.1 Denetçi çıktı biçimi (üç denetçide ortak)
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

### 6.2 Model seçimi
Builder'a kalmış; öneri: denetçiler ve spec için güçlü model (kalite kritik), doğrulayıcı
için hızlı/ucuz model yeterli.

## 7. İş akışı (CLAUDE.md'ye yazılacak)

**Büyük iş** (yeni ekran/özellik, skor/sinyal mantığı, veri kaynağı, AI talimatı):
1. `bistai-spec` → spec → **kullanıcı onayı**
2. `bistai-gelistirici` → kod + test
3. Paralel: `bistai-durustluk-denetcisi` + `bistai-veri-denetcisi`
   (+ performans iddiası varsa `bistai-istatistik-denetcisi`)
4. Bulgular düzeltilir → gerekirse ilgili denetçi tekrar
5. `bistai-dogrulayici`
6. Kullanıcıya özet (ne değişti, denetçi sonuçları, doğrulama çıktısı) → **push onayı**
7. `changelog.json` girişi + CLAUDE.md "güncel durum" güncellemesi

**Küçük iş** (tek dosyalık düzeltme, stil, metin): spec yok; geliştir → doğrulayıcı.
Kullanıcıya görünen **metin** değiştiyse dürüstlük denetçisi de çalışır;
**hesap/veri** değiştiyse veri denetçisi de çalışır.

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

## 9. Bilgi tabanının yeniden düzenlenmesi

| Hedef | İçerik |
|---|---|
| `CLAUDE.md` (≤ ~200 satır) | Proje kimliği, stack, **ilkelere bağlantı**, **iş akışı** (bölüm 7), komutlar, aktif bayraklar (PREMIUM_PREVIEW, MAINTENANCE), bekleyen manuel adımlar, güncel durum özeti |
| `docs/ILKELER.md` | Bölüm 5 |
| `docs/DERSLER.md` | CLAUDE.md'deki tüm "öğrenilen dersler" ve tuzaklar, kontrol listesi biçiminde (veri denetçisinin ana girdisi): çift çevirme, market sızıntısı, akımı büyüklükten hesaplama, sessiz boş yanıt, WAF≠429, kötü koşu store'u ezer, tr-locale lowercase, Yahoo bayat fiyat, fiyat türevi alan arşivlenmez, risk ölçülemiyorsa skor üretme, tablo adı ≠ migration adı… |
| `docs/arsiv/CLAUDE-tarihce-2026.md` | CLAUDE.md'nin bugünkü tam hâli (silinmez, taşınır) |
| `docs/planlar/` | Kökteki plan/prompt `.md` dosyaları (`git mv`; CLAUDE.md ve kod içi referanslar güncellenir). `README*.md`, `CLAUDE.md`, `DENEY-DEFTERI.md` kökte kalır |

## 10. Pilot — dürüstlük envanteri

Sistem kurulduktan sonra `bistai-durustluk-denetcisi` ve `bistai-veri-denetcisi` tüm
kullanıcıya açık yüzeylerde (sayfalar + AI talimatları + Telegram/changelog mesajları)
bir kez koşar. Çıktı: `docs/denetim/2026-12-durustluk-envanteri.md`:

| Yüzey | Ne gösteriyor | İhlal edilen ilke | Sicil var mı / eşiği geçiyor mu | Önerilen değişiklik | Öncelik |
|---|---|---|---|---|---|

Özellikle sicil sorusu cevaplanmalı: `weekly_picks` (Haftanın Seçimleri), AI
portföyleri (`ai_portfolio_*`, apex, aegis), `firsat_picks`, `baby_picks`,
`signal_performance` gerçek ileriye dönük kayıt taşıyor — eşiği geçip geçmedikleri
**ölçülerek** (tahminle değil) yazılır. Bu ölçüm `bistai-istatistik-denetcisi`
tarafından yapılır.

Envanter kullanıcıya sunulur; düzeltmeler öncelik sırasıyla ayrı işler olarak bu
sistemin akışından geçer.

## 11. Başarı ölçütleri

- 6 ajan dosyası repoda; her biri bir deneme işinde çağrılıp beklenen biçimde çıktı verdi.
- CI yeşil; kasıtlı bir ihlal (yasak kelime / yeni AL literal'i) eklenince kırmızı oluyor.
- CLAUDE.md ≤ ~200 satır; hiçbir bilgi kaybolmadı (arşivde).
- Envanter belgesi var, her satırda sicil durumu ölçülmüş.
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
