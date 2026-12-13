# Ajanlı Geliştirme Sistemi — Uygulama Planı

> **Ajan yürütücüler için:** ZORUNLU ALT-SKILL: Bu planı görev görev uygulamak için
> superpowers:subagent-driven-development veya superpowers:executing-plans kullan.
> Adımlar onay kutusu (`- [ ]`) sözdizimiyle takip edilir.

**Hedef:** BistAi'yi yazılı ilkelere bağlı, 10 projeye özel ajanla (8 uzman + 2 müdür),
`main`'i koruyan otomatik kontrolle geliştirilen bir sisteme kavuşturmak ve sistemin ilk
çıktısı olarak üç denetim envanterini (güvenlik, mimari, dürüstlük) üretmek.

**Mimari:** İlkeler `docs/` altında insan-okunur belgeler; bunların makine-kontrol edilebilir
kısmı (yasak kelimeler, karar etiketleri, sicil eşiği, ajan dosyası biçimi) `node:test`
testleriyle CI'da zorlanır. Ajanlar `.claude/agents/bistai-*.md`; hiyerarşi raporlama
zinciridir (alt ajan başka alt ajanı başlatamaz — ana oturum uzmanları çalıştırır,
raporları müdüre verir).

**Teknoloji:** Next.js 14 · TypeScript · `node --import tsx --test` · GitHub Actions ·
Claude Code alt-ajan formatı (YAML frontmatter) · Supabase (yalnız okuma).

**Spec:** `docs/specs/2026-12-13-ajanli-gelistirme-design.md` — her görevden önce oku.

## Genel Kısıtlar

- Tüm yeni ajan dosyaları `bistai-` önekli; GSD dosyalarına (`.claude/agents/gsd-*`,
  `.claude/get-shit-done/`, `.claude/hooks/`, `.claude/settings.json`) dokunulmaz.
- Belgeler ve ajan talimatları Türkçe.
- İ1 sicil eşiği: ileriye dönük kayıt · **n ≥ 30 kapanmış** · kıyasa göre fark, **komisyon
  dahil** · **%95 güven aralığı alt ucu > 0** · kural sürümü sabit.
- Denetçi ve müdür ajanlarında Edit/Write aracı **yok**.
- Canlı Supabase'e yalnız **SELECT**; yazma/migration/şema değişikliği yok (kullanıcı izni
  bu kadar).
- Canlı siteye yük/fuzz testi yok.
- Push yalnız `claude/gracious-hopper-ngqu8s` dalına; `main`'e push/merge yok.
- Her görev sonunda: `npx tsc --noEmit` + `npm test` temiz.

## İnceleme Odağı (testlerin kaçırabileceği, kullanıcıyı en çok ısıracak durumlar)

1. **Yasak kelime testi meşru metne takılır** — "Garanti BBVA", sembol `GARAN`,
   `YasalFeragat`'teki "garanti edilmez / kesin değildir". Beklenen: geçer. → Görev 2 testleri.
2. **Yorum satırı / test dosyası / değişken adındaki kelime** ihlal sayılır. Beklenen:
   yalnız kullanıcıya görünen metin taranır. → Görev 2 testleri.
3. **Sicil ölçümünde tüm farklar aynı (sapma 0)** veya n tam 30. Beklenen: aralık
   ortalamaya çöker, sınır değer doğru sınıflanır, NaN yok. → Görev 3 testleri.
4. **Plan dosyaları taşınınca koddaki/CLAUDE.md'deki referanslar kırılır.** Beklenen: eski
   yol hiçbir yerde kalmaz. → Görev 1 doğrulama adımı.
5. **CI'da build sır olmadan patlar** (modül seviyesinde env okuyan kod). Beklenen: sahte
   env setiyle build yeşil. → Görev 6 doğrulama adımı.

---

## Dosya haritası

| Dosya | Sorumluluk | Görev |
|---|---|---|
| `docs/ILKELER.md` · `docs/MIMARI.md` · `docs/GUVENLIK.md` | İ1–İ9 · M1–M8 · G1–G10 (spec §5, §5b, §5c) | 1 |
| `docs/DERSLER.md` · `docs/arsiv/CLAUDE-tarihce-2026.md` · `docs/planlar/*` | Dersler kontrol listesi · eski CLAUDE.md · kökteki planlar | 1 |
| `lib/ilkeler/yasak-kelimeler.ts` · `lib/ilkeler/tarama.ts` | İ5 listesi + istisnalar · dosya tarayıcı (saf) | 2 |
| `lib/__tests__/ilkeler.test.ts` · `lib/__tests__/fixtures/bilinen-ihlaller.json` | Tarayıcı birim testleri + repo geneli "yeni ihlal yok" | 2 |
| `lib/sicil.ts` · `lib/__tests__/sicil.test.ts` | İ1 eşiği (saf) + sicil defteri | 3 |
| `.claude/agents/bistai-*.md` (10) · `lib/__tests__/ajanlar.test.ts` | Ajanlar + biçim testi | 4, 5 |
| `.github/workflows/ci.yml` · `docs/MAIN-KORUMASI.md` · `package.json` | CI + koruma talimatı + bağımlılık düzeltmeleri | 6 |
| `CLAUDE.md` | ≤ ~200 satır: kimlik, ilkeler, iş akışı, komutlar, bayraklar, bekleyenler | 7 |
| `docs/specs/2026-12-13-hisse-detay-gozlem-karti.md` | Deneme işi (yalnız spec) | 8 |
| `docs/denetim/2026-12-*.md` · `scripts/sicil-olcum/*.sql` | Üç envanter + birleşik özet + ölçüm sorguları | 9, 10 |

---

### Task 1 (Görev 1): İlke belgeleri + bilgi tabanının yeniden düzenlenmesi

**Dosyalar:**
- Oluştur: `docs/ILKELER.md`, `docs/MIMARI.md`, `docs/GUVENLIK.md`, `docs/DERSLER.md`,
  `docs/arsiv/CLAUDE-tarihce-2026.md`
- Taşı (`git mv`): kökteki `BANKA-MOTORU-PLAN.md BEBEK-HISSELER-PROMPTU.md BILANCO-ONGORU-PLAN.md
  BISTAI_DEV_OZET.md DATA-AUDIT.md DENEY-001-CONFLUENCE-IC.md DENEY-002-GERI-DONUS.md
  DENEY-003-RISK-OZELLIKLERI.md FIRSATLAR-SUNUM-PLAN.md FON-ANALIZ-PLAN.md FON-BACKFILL-PLAN.md
  FON-FAZ6-PLAN.md GUCLENDIRME-PROMPTU.md HUB-EKRANLARI-PLAN.md SKOR-MIMARISI-PLAN.md
  VIOP-TRADINGVIEW-PLAN.md` → `docs/planlar/`. Kökte kalır: `README.md`, `README.tr.md`,
  `CLAUDE.md`, `DENEY-DEFTERI.md`.
- Değiştir: eski yollara referans veren dosyalar (bilinenler: `components/new/FonlarScreen.tsx`,
  `components/new/FonKarsilastirScreen.tsx`, `app/api/cron/fund-scan/route.ts`,
  `app/api/dev/scoring-ab/route.ts`, `app/api/fonlar/route.ts`,
  `app/api/fonlar/karsilastir/route.ts`, `DENEY-DEFTERI.md`, taşınan planların kendi
  aralarındaki bağlantılar).

**Arayüzler:** Üretir — sonraki görevlerin ve ajanların okuyacağı yollar:
`docs/ILKELER.md`, `docs/MIMARI.md`, `docs/GUVENLIK.md`, `docs/DERSLER.md`.

- [ ] **Adım 1:** `cp CLAUDE.md docs/arsiv/CLAUDE-tarihce-2026.md` (CLAUDE.md'nin kendisi Görev 7'de yeniden yazılır; arşiv bugünkü tam hâldir).
- [ ] **Adım 2:** `docs/ILKELER.md` yaz — spec §5 içeriği (İ1–İ9) aynen; her ilke için "Kural / Denetçi neye bakar / ✅ doğru örnek / ❌ yanlış örnek". İ5 bölümünde kelime listesinin **tek kaynağının `lib/ilkeler/yasak-kelimeler.ts`** olduğunu yaz ve listeyi orada göster (benim kararım: test markdown ayrıştırmasın diye liste TS'te). ≤ ~120 satır.
- [ ] **Adım 3:** `docs/MIMARI.md` (M1–M8, spec §5b) ve `docs/GUVENLIK.md` (G1–G10 + test sınırı, spec §5c) yaz; keşif ölçümlerini "2026-12-13 kaba ölçüm, envanterde doğrulanacak" diye ekle.
- [ ] **Adım 4:** `docs/DERSLER.md` yaz — arşivdeki CLAUDE.md'den tüm "ders/tuzak/bug kök nedeni" maddelerini kontrol listesi olarak topla. Her madde: `D<n> — <başlık>` · belirti · kural · kaynak (arşiv bölümü). En az şunlar: `return_*` çift çevirme; market filtresi/US sızıntısı (1000-satır tavanı); akımı fon büyüklüğünden hesaplama; risk ölçülemiyorsa skor üretme; kötü koşu iyi store'u ezmesin; sessiz boş yanıt (TEFAS >31 gün, `fonKod`); WAF ≠ 429; tr-locale `toLowerCase`; Yahoo bayat fiyat (`asOfDate` kapısı); veri hatası uç değer (GMSTR +%1.090 → medyan + `MAX_GUNLUK_DEGISIM`); fiyat türevi alan arşivlenmez; bayatlık sırası; tablo adı ≠ migration adı; VIOP çarpan/birim (ons↔gram ~40x, endeks çarpanı 100x); cron timeout (part bölme, maxDuration); yahoo-finance2 `validateResult`; çoklu test / ayrılmış dönem tüketildi.
- [ ] **Adım 5:** Planları `git mv` ile taşı; sonra eski yolları ara:
  Çalıştır: `grep -rnE "(BANKA-MOTORU|BEBEK-HISSELER|BILANCO-ONGORU|BISTAI_DEV_OZET|DATA-AUDIT|DENEY-00[123]|FIRSATLAR-SUNUM|FON-ANALIZ|FON-BACKFILL|FON-FAZ6|GUCLENDIRME-PROMPTU|HUB-EKRANLARI|SKOR-MIMARISI|VIOP-TRADINGVIEW)" --include=*.ts --include=*.tsx --include=*.md . | grep -v node_modules | grep -v "docs/planlar/\|docs/arsiv/" | grep -v "docs/planlar"`
  Bulunan her referansı `docs/planlar/<ad>` olarak güncelle (arşiv dosyası hariç — tarihçe olduğu gibi kalır).
- [ ] **Adım 6:** Aynı grep'i tekrar çalıştır. Beklenen: çıktıda yalnız `docs/planlar/` önekli yollar.
- [ ] **Adım 7:** `npx tsc --noEmit && npm test` → temiz.
- [ ] **Adım 8:** Commit: `docs: ilke belgeleri, dersler listesi, CLAUDE arsivi; planlar docs/planlar'a tasindi`

---

### Task 2 (Görev 2): İlke testi (İ1 karar etiketi + İ5 yasak kelime)

**Dosyalar:**
- Oluştur: `lib/ilkeler/yasak-kelimeler.ts`, `lib/ilkeler/tarama.ts`,
  `lib/__tests__/ilkeler.test.ts`, `lib/__tests__/fixtures/bilinen-ihlaller.json`

**Arayüzler — Üretir:**
```ts
// lib/ilkeler/yasak-kelimeler.ts
export const YASAK_KALIPLAR: { kalip: RegExp; neden: string }[]
export const ISTISNA_KALIPLAR: RegExp[]          // satır bu kalıplardan birini içeriyorsa İ5 o eşleşme için atlanır
// lib/ilkeler/tarama.ts
export type IlkeKodu = 'I1' | 'I5'
export interface Ihlal { kural: IlkeKodu; dosya: string; satir: number; eslesme: string }
export function kullaniciMetinSatirlari(icerik: string): { satir: number; metin: string }[]
export function taraYasakKelime(icerik: string, dosya: string): Ihlal[]
export function taraKararEtiketi(icerik: string, dosya: string): Ihlal[]
export function repoTara(kok: string): Ihlal[]   // app/ + components/ (.tsx/.ts) İ5+İ1; lib/ (.ts, __tests__ hariç) yalnız İ1
export function ozetle(ihlaller: Ihlal[]): Record<IlkeKodu, Record<string, number>>  // dosya → adet
```

Kararlar (spec §8.4'ü netleştirir):
- `kullaniciMetinSatirlari`: `//` ve `/* */` / `{/* */}` yorumlarını, `import` satırlarını atar;
  geri kalan satırları döndürür. (Tam AST yok — bilinçli basitlik; yanlış pozitif
  istisna listesiyle çözülür.)
- İ5 kalıpları (büyük/küçük harf duyarsız, `tr` yerel ayarıyla küçült): `son fırsat`, `kaçırma`
  (kaçırmayın dahil), `hemen al`, `kesin kazanç`, `kesin getiri`, `garanti`, `%100 kazanç`,
  `kaçınılmaz`, `herkes alıyor`, `roket`, `\bx10\b`, `uçuşa geç`.
- İstisnalar: `/Garanti\s*(BBVA|Bankası)/i`, `/\bGARAN\b/`,
  `/garanti\s+(edilmez|değildir|vermez|etmez)/i`, `/kesin\s+(değildir|değil)/i`.
- İ1 kalıbı: `/['"\`](GÜÇLÜ AL|GÜÇLÜ SAT|AL|SAT|TUT)['"\`]/` — İ1 için yorumlar da atılır;
  `lib/sicil.ts` İ1'den muaf.
- Taranmaz: `node_modules`, `.next`, `__tests__`, `e2e`, `scripts`, `docs`.

- [ ] **Adım 1: Başarısız testleri yaz** — `lib/__tests__/ilkeler.test.ts`:
  - `taraYasakKelime('<p>Bu fırsatı kaçırmayın!</p>', 'a.tsx')` → 1 ihlal, `kural === 'I5'`, `satir === 1`.
  - `taraYasakKelime('const s = "Garanti BBVA hissesi"', 'a.tsx')` → 0.
  - `taraYasakKelime('<p>Getiri garanti edilmez, kesin değildir.</p>', 'a.tsx')` → 0.
  - `taraYasakKelime('// roket gibi yükselir\nconst x = 1', 'a.tsx')` → 0 (yorum).
  - `taraYasakKelime('<span>KESİN KAZANÇ</span>', 'a.tsx')` → 1 (tr büyük harf İ).
  - `taraKararEtiketi("const v = 'AL'", 'b.ts')` → 1, `eslesme === "'AL'"`.
  - `taraKararEtiketi("const v = 'ALTIN'", 'b.ts')` → 0.
  - `taraKararEtiketi("// 'SAT' eski", 'b.ts')` → 0.
  - `taraKararEtiketi("const v = 'AL'", 'lib/sicil.ts')` → 0 (muaf).
  - **Repo testi:** `ozetle(repoTara(process.cwd()))` ile `fixtures/bilinen-ihlaller.json` **birebir eşit** (`assert.deepStrictEqual`). Hata mesajı: fazla varsa "Yeni ilke ihlali: <dosya> (İ1/İ5) — docs/ILKELER.md"; eksikse "İhlal azaldı, bilinen-ihlaller.json'u güncelle (liste yalnız küçülür)".
- [ ] **Adım 2:** `npm test` → yeni testler FAIL (modül yok).
- [ ] **Adım 3:** `yasak-kelimeler.ts` ve `tarama.ts`'i yukarıdaki imzalarla uygula (`fs.readdirSync` özyinelemeli, yollar repo köküne göre `/` ayraçlı).
- [ ] **Adım 4:** Taban dosyayı üret: `node --import tsx -e "import('./lib/ilkeler/tarama.ts').then(m=>console.log(JSON.stringify(m.ozetle(m.repoTara(process.cwd())),null,2)))" > lib/__tests__/fixtures/bilinen-ihlaller.json`. İ1 toplamı ~70–74 civarında olmalı (spec ölçümü); İ5 bulgularını tek tek gözden geçir — yanlış pozitif varsa istisna ekle ve birim testini ekle, gerçek ihlalse tabanda kalsın.
- [ ] **Adım 5:** `npm test` → tümü PASS.
- [ ] **Adım 6:** Kasıtlı ihlal denemesi: geçici olarak bir bileşene `'GÜÇLÜ AL'` ekle → `npm test` FAIL ve mesaj dosyayı gösteriyor; geri al → PASS.
- [ ] **Adım 7:** Commit: `test(ilkeler): I1 karar etiketi ve I5 yasak kelime taramasi + bilinen ihlaller tabani`

---

### Task 3 (Görev 3): Sicil eşiği (`lib/sicil.ts`)

**Dosyalar:** Oluştur: `lib/sicil.ts`, `lib/__tests__/sicil.test.ts`

**Arayüzler — Üretir:**
```ts
export const SICIL_MIN_N = 30
export interface GuvenAraligi { ort: number; alt: number; ust: number; n: number }
export function farkGuvenAraligi(farklar: number[]): GuvenAraligi   // %95, normal yaklaşım: ort ± 1,96·s/√n (s = örneklem std, n−1)
export type SicilDurumu = 'gecerli' | 'yetersiz-orneklem' | 'anlamsiz'
export interface SicilOlcumu {
  kuralId: string; kuralSurumu: string; kiyas: 'rastgele' | 'endeks'
  baslangic: string            // ISO tarih
  ga: GuvenAraligi             // farklar komisyon DÜŞÜLMÜŞ net fark (çağıranın sorumluluğu — JSDoc'ta yaz)
  kazanmaOrani: number | null; enKotu: number | null
}
export function sicilDurumu(o: Pick<SicilOlcumu, 'ga'>): SicilDurumu  // n<30 → yetersiz; alt<=0 → anlamsiz; değilse gecerli
export interface SicilKaydi { id: string; ad: string; kaynakTablo: string; tur: 'karar' | 'risk-uyarisi'; kuralSurumu: string; not?: string }
export const SICIL_DEFTERI: SicilKaydi[]
```
`SICIL_DEFTERI` başlangıç içeriği: yalnız `{ id: 'fon-sert-dusus', tur: 'risk-uyarisi', kaynakTablo: 'fund_prices', not: 'İ1 istisnası — F3, önceden kayıtlı tek seferlik ölçüm (DENEY-DEFTERI F3); ileriye dönük kayıt başlatılmalı' }`. Karar türünde kayıt **yok** (henüz hiçbir kural eşiği geçmedi; pilot ölçecek). `firsat_picks`/`SicilSeridi` genelleştirmesi bu projede yapılmaz — dürüstlük düzeltmelerine kalır.

- [ ] **Adım 1: Başarısız testler:**
  - `farkGuvenAraligi([...Array(15).fill(0.01), ...Array(15).fill(0.03)])` → `ort ≈ 0.02`, `alt ≈ 0.01636`, `ust ≈ 0.02364` (tolerans 1e-4), `n === 30`.
  - `farkGuvenAraligi(Array(40).fill(0.005))` → `alt === ust === ort === 0.005`, NaN yok.
  - `farkGuvenAraligi([])` → `n === 0`, `ort/alt/ust` `NaN` değil `0`; `sicilDurumu` → `'yetersiz-orneklem'`.
  - `sicilDurumu({ ga: { ort: .02, alt: .01, ust: .03, n: 29 } })` → `'yetersiz-orneklem'`.
  - `n: 30, alt: 0.0001` → `'gecerli'`; `n: 30, alt: 0` → `'anlamsiz'`; `n: 500, alt: -0.002` → `'anlamsiz'`.
  - `SICIL_DEFTERI.filter(k => k.tur === 'karar').length === 0`.
- [ ] **Adım 2:** `npm test` → FAIL.
- [ ] **Adım 3:** Uygula.
- [ ] **Adım 4:** `npm test` → PASS; Görev 2'nin repo testi hâlâ PASS (`lib/sicil.ts` İ1'den muaf).
- [ ] **Adım 5:** Commit: `feat(sicil): I1 sicil esigi ve sicil defteri`

---

### Task 4 (Görev 4): Uzman ajanlar (8) + ajan biçim testi

**Dosyalar:**
- Oluştur: `lib/__tests__/ajanlar.test.ts`, `.claude/agents/bistai-spec.md`,
  `bistai-gelistirici.md`, `bistai-dogrulayici.md`, `bistai-durustluk-denetcisi.md`,
  `bistai-veri-denetcisi.md`, `bistai-istatistik-denetcisi.md`, `bistai-mimari-denetcisi.md`,
  `bistai-guvenlik-denetcisi.md`

**Arayüzler — Üretir:** ajan adları (dosya adı = `name`), denetçi çıktı biçimi (spec §6.1)
— müdürler (Görev 5) bu biçimi tüketir.

- [ ] **Adım 1: Başarısız test** — `ajanlar.test.ts`, `.claude/agents/bistai-*.md` üzerinde:
  - Dosya `---` ile başlayan YAML frontmatter taşır; `name` dosya adıyla (uzantısız) aynı; `description` ≥ 40 karakter ve "ne zaman çağrılır" içerir; `tools` dolu.
  - Adı `-denetcisi` veya `-muduru` ile biten ajanların `tools` alanında `Edit`, `Write`, `NotebookEdit` **yok**.
  - Gövde şu başlıkların hepsini içerir: `## Rol`, `## Ne zaman çağrılır`, `## Zorunlu okuma`, `## Adımlar`, `## Çıktı biçimi`, `## Yapmayacakların`.
  - Denetçi gövdeleri `SONUÇ: TEMİZ | DÜZELTME GEREKLİ | ENGELLEYİCİ` ve `BAKILAN:` satırlarını içerir.
  - Beklenen ajan kümesi tam olarak 10 ad (Görev 5 sonrası); bu görevde test 8 uzmanı bekler, Görev 5'te 10'a çıkarılır.
  (Frontmatter ayrıştırma için küçük el yazımı ayrıştırıcı — yeni bağımlılık ekleme.)
- [ ] **Adım 2:** `npm test` → FAIL.
- [ ] **Adım 3: Ajanları yaz** — her biri spec §6 tablosu + §6.1 + §7'ye sadık. Her ajanda olması gerekenler:
  - **Ortak:** `## Zorunlu okuma` → `docs/ILKELER.md` + kendi alan belgesi + `docs/DERSLER.md`; "raporunu <müdür> okuyacak" satırı (raporlama zinciri spec §6.3); bulgu kodları ilke/ders koduyla (`İ1`, `M4`, `G1`, `D3`).
  - `bistai-spec` (araçlar: Read, Grep, Glob, Bash, WebSearch): çıktı `docs/specs/<YYYY-MM-DD>-<konu>.md` — amaç, kapsam/kapsam dışı, **veri kaynakları ve gerçekten var mı (kodda/DB'de kanıt)**, ilke riskleri, kabul ölçütleri, etkilenen dosyalar. Sicili olmayan bir şey için karar etiketi isteniyorsa gözlem alternatifi önerir.
  - `bistai-gelistirici` (tümü): önce test; AppShell/token/ai_cache/`NEW_DESIGN_ROUTES` desenleri (spec §"Mimari / DESEN" — arşivden); yeni dosya ≤ ~400 satır; boş `catch` yok; bittiğinde değişen dosya listesi + "hangi denetçiler çalışmalı" önerisi (spec §7 hafifletme kuralı).
  - `bistai-dogrulayici` (Bash, Read, Glob; model önerisi: hızlı): `npx tsc --noEmit`, `npm test`, `npm run build`; UI değiştiyse Playwright ile (önyüklü Chromium, `--trace off`) açık+koyu, 390px+1440px ekran görüntüsü + konsol hataları; oturumlu sayfa için spec §7 kuralı ("doğrulanamadı — sebep"). Çıktı: her komutun gerçek son satırları.
  - `bistai-durustluk-denetcisi`: İ1–İ8; `lib/sicil.ts` `SICIL_DEFTERI` + `sicilDurumu`; LLM sistem talimatı dosyaları (spec İ6 listesi); "feragat ihlali kurtarmaz" kuralı.
  - `bistai-veri-denetcisi`: `docs/DERSLER.md`'nin her maddesini değişikliğe karşı sırayla sorar; `npm test` çalıştırabilir.
  - `bistai-istatistik-denetcisi` (+ Supabase salt-okuma araçları: `mcp__Supabase__execute_sql`, `mcp__Supabase__list_tables`): yalnız performans/edge/sicil iddiasında; DENEY-DEFTERI satırı açıldı mı; ayrılmış dönem tüketildi bilgisi; `farkGuvenAraligi`/`sicilDurumu` ile ölçer; **yalnız SELECT** (talimatta açık, `INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|TRUNCATE` yasak).
  - `bistai-mimari-denetcisi`: M1–M8; ölçüm komutları (ör. `wc -l`, kopya `grep -c`) bulguya eklenir.
  - `bistai-guvenlik-denetcisi` (+ `mcp__Supabase__get_advisors`, `mcp__Supabase__list_tables`, `mcp__Supabase__execute_sql`): G1–G10; değişen her route için yetki sınıfı satırı; `npm audit --omit=dev`; dış tüketiciler (Make.com → `/api/changelog/latest`, `/api/signals/latest`; TradingView → `/api/tradingview-alert`; Vercel cron → `vercel.json`); yalnız SELECT; canlıya saldırı testi yok.
  - **Denetçilerin hepsinde:** "Hiçbir dosyayı değiştirme; bitirmeden `git status --porcelain` çalıştır, çıktı boş değilse raporun başına `GEÇERSİZ — dosya değişti` yaz."
- [ ] **Adım 4:** `npm test` → PASS.
- [ ] **Adım 5:** Commit: `feat(ajanlar): 8 uzman ajan + ajan bicim testi`

---

### Task 5 (Görev 5): Müdür ajanlar (2)

**Dosyalar:** Oluştur: `.claude/agents/bistai-borsa-muduru.md`, `.claude/agents/bistai-yazilim-muduru.md`;
Değiştir: `lib/__tests__/ajanlar.test.ts` (beklenen küme 10).

**Arayüzler:** Tüketir — Görev 4'ün §6.1 denetçi çıktısı. Üretir — müdür çıktısı:
```
KARAR: ONAY | DÜZELT | RED
GEREKÇE: <2-5 cümle>
ALINAN RAPORLAR: <ajan adları; eksik olan varsa "EKSİK: ...">
BİRLEŞİK BULGULAR (öncelik sırasıyla):
- [ENGELLEYİCİ|ÖNEMLİ|NOT] <kod> <dosya:satır> — <sorun> → <öneri> (kaynak: <ajan>)
ÇELİŞKİLER: <yoksa "yok">
```

- [ ] **Adım 1:** Testte beklenen kümeyi 10'a çıkar; ayrıca müdür gövdelerinde `KARAR: ONAY | DÜZELT | RED` ve `ALINAN RAPORLAR:` aranır → `npm test` FAIL.
- [ ] **Adım 2:** Müdürleri yaz (araçlar: Read, Grep, Glob, Bash — salt okuma), spec §6.3'e sadık:
  - Her ikisinde: astların listesi; "astlarını sen başlatamazsın, ana oturum raporları sana verir"; beklenen rapor eksikse `KARAR: DÜZELT` + `EKSİK:`; astlardan gelen bulguyu dosyada **kendisi doğrular** (körü körüne aktarmaz); karar kuralı (ENGELLEYİCİ → RED/DÜZELT); müdürler arası çelişkiyi çözmeye çalışmaz, `ÇELİŞKİLER:`e yazar → ana oturum kullanıcıya taşır.
  - `bistai-borsa-muduru`: astlar dürüstlük/veri/istatistik; spec aşamasında "ürün sahibi gözü" görüşü; BIST kontrol listesi: seans saatleri (09:40–18:10 sürekli işlem dahil açılış/kapanış seansları), tavan/taban (±%10), T+2 takas, komisyon + BSMV, temettü/bölünme düzeltmesi, reel getiri/enflasyon, VIOP teminat-margin call-fiziki teslimat, halka açıklık/likidite; "kullanıcı bunu yanlış anlayıp zarar görebilir mi?" sorusu her kararda yazılı cevaplanır.
  - `bistai-yazilim-muduru`: astlar geliştirici/mimari/güvenlik/doğrulayıcı; "spec'teki kabul ölçütleri gerçekten karşılandı mı" maddesi maddesine; teknik borç kararı (şimdi düzelt / envantere yaz) gerekçeli; doğrulayıcı kanıtı yoksa ONAY veremez.
- [ ] **Adım 3:** `npm test` → PASS.
- [ ] **Adım 4:** Commit: `feat(ajanlar): borsa ve yazilim mudurleri`

---

### Task 6 (Görev 6): CI + `main` koruma talimatı + bağımlılık düzeltmeleri

**Dosyalar:** Oluştur: `.github/workflows/ci.yml`, `docs/MAIN-KORUMASI.md`;
Değiştir: `package.json`, `package-lock.json`.

- [ ] **Adım 1:** `@anthropic-ai/claude-code`'un kodda kullanılmadığını doğrula (`grep -rn "claude-code" --include=*.ts --include=*.tsx app lib components` → boş); `dependencies`'ten kaldırıp `devDependencies`'e taşı (`npm uninstall` + `npm i -D`).
- [ ] **Adım 2:** `npm audit fix` (**`--force` YOK**). Sonra `npm audit --omit=dev --audit-level=high; echo $?`. Kalan yüksek/kritik açık varsa: her biri için paket, neden düzeltilemediği, kullanımda mı → `docs/MAIN-KORUMASI.md` sonuna "Bilinen açıklar" tablosu; CI adımı `--audit-level=critical` ile başlar ve tabloya not düşülür (benim kararım: kırıcı yükseltme bu projede yapılmaz, güvenlik envanterine girer).
- [ ] **Adım 3:** `npx tsc --noEmit && npm test` → temiz (audit fix bir şeyi kırdıysa burada görünür).
- [ ] **Adım 4:** Build'i sahte env ile dene:
  `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=ci-anon-key-000000000000 SUPABASE_SERVICE_ROLE_KEY=ci-service-key-000000000000 NEXT_PUBLIC_SITE_URL=https://example.com npm run build`
  Beklenen: başarı. Başarısızsa hatayı okuyup eksik değişkeni sahte değerle ekle; en küçük seti not et. (Kod değişikliği gerekiyorsa — ör. build sırasında ağa çıkan sayfa — durdur ve kullanıcıya raporla, kapsam dışı.)
- [ ] **Adım 5:** `.github/workflows/ci.yml` yaz: `on: push` (tüm dallar) + `pull_request`; `ubuntu-latest`, Node `22`, `actions/setup-node` npm önbelleği; adımlar sırasıyla: `npm ci` → `npx tsc --noEmit` → `npm test` → `npm run build` (Adım 4'teki env seti `env:` altında) → `npm audit --omit=dev --audit-level=<Adım 2 sonucu>` → sır taraması (`gitleaks/gitleaks-action@v2`, `fetch-depth: 0`). İş adı `kontrol` (koruma ayarında bu ad seçilecek).
- [ ] **Adım 6:** `docs/MAIN-KORUMASI.md` yaz — Doğuş için adım adım: GitHub → Settings → Branches → `main` için kural: PR zorunlu, "Require status checks" → `kontrol`, "Require branches to be up to date", force-push ve silme kapalı; yeni Git akışı (özellik dalı → PR → yeşil → merge); Vercel'de production'ın yalnız `main`'den çıktığını kontrol etme.
- [ ] **Adım 7:** Commit + dala push (`git push -u origin claude/gracious-hopper-ngqu8s`), sonra CI sonucunu oku: `gh api "repos/Doguserkivac09/BistAi/actions/runs?branch=claude/gracious-hopper-ngqu8s&per_page=1"` → `conclusion: success`. Başarısızsa iş loglarını oku, düzelt, tekrar.
- [ ] **Adım 8:** Kasıtlı kırmızı: geçici commit'te bir bileşene `'GÜÇLÜ AL'` ekle → push → CI `failure`; geri al (revert commit) → `success`.

---

### Task 7 (Görev 7): CLAUDE.md'nin yeniden yazılması

**Dosyalar:** Değiştir: `CLAUDE.md`

- [ ] **Adım 1:** CLAUDE.md'yi ≤ ~200 satır olarak yeniden yaz, bölümler: Proje kimliği + vizyon (ürün ilkesi cümlesi kullanıcının sözleriyle) · Stack · **İlkeler** (İ1 tek satır + `docs/ILKELER.md`, `docs/MIMARI.md`, `docs/GUVENLIK.md`, `docs/DERSLER.md` bağlantıları) · **Ajan ekibi** (spec §6.3 şeması) · **İş akışı** (spec §7 aynen, büyük/küçük iş + hafifletme + superpowers ilişkisi + UI doğrulama kuralı) · **Git akışı** (özellik dalı → PR → CI → merge; `main`'e doğrudan push yok; push öncesi kullanıcıya sor) · Komutlar (`npm test`, `npx tsc --noEmit`, `npm run build`, `npm run e2e:smoke`) · Aktif bayraklar (`PREMIUM_PREVIEW = true` — geri alınacak; `MAINTENANCE = { viop, firsatlar }`) · Bekleyen manuel adımlar (arşivdeki "BEKLEYEN" maddelerinin güncel listesi: `20260910_fund_real_category.sql`, Make.com changelog geçişi, TradingView env'leri, OAuth provider'ları, `main` koruması, Stripe) · Güncel durum özeti (yeni tasarım ekranları tek tablo, fon motoru, veri arşivi, bakım modundakiler — her biri 1 satır + arşiv bölümüne atıf) · Görev tamamlama kuralı · "Tam tarihçe: `docs/arsiv/CLAUDE-tarihce-2026.md`".
- [ ] **Adım 2:** Bilgi kaybı kontrolü: arşivdeki her `## ` başlığının ya CLAUDE.md'de bir satırı ya da `DERSLER.md`'de karşılığı ya da "yalnız tarihçe" kararı olduğunu gösteren bir eşleme tablosunu commit mesajı gövdesine yaz.
- [ ] **Adım 3:** `wc -l CLAUDE.md` → ≤ ~200.
- [ ] **Adım 4:** Commit: `docs(claude): CLAUDE.md guncel durum + ilkeler + ajan is akisina indirildi`

---

### Task 8 (Görev 8): Deneme işi — sistemin uçtan uca ilk koşusu (yalnız spec)

**Dosyalar:** Oluştur: `docs/specs/2026-12-13-hisse-detay-gozlem-karti.md`

- [ ] **Adım 1:** `bistai-spec` ajanını çağır: "Hisse detay Genel sekmesindeki AI sinyal/karar kartı (`components/new/HisseDetayScreen.tsx`, `/api/hisse-analiz`) İ1 gereği gözlem kartına dönüşsün." Çıktı dosyası oluştu mu kontrol et.
- [ ] **Adım 2:** Spec'i paralel olarak iki müdüre ver (`bistai-borsa-muduru`, `bistai-yazilim-muduru`); çıktıların spec §6.3 biçimine uyduğunu kontrol et.
- [ ] **Adım 3:** Her uzman denetçiyi bu spec'e karşı **bir kez** çalıştır (dürüstlük, veri, istatistik, mimari, güvenlik) → her çıktı §6.1 biçiminde mi, `BAKILAN:` dolu mu, `git status` temiz mi. Biçim bozuksa ilgili ajan dosyasını düzelt (Görev 4/5 dosyaları) ve tekrar.
- [ ] **Adım 4:** Ajan çıktılarını spec dosyasının sonuna "Müdür görüşleri" ekine özetle. **Uygulama yapılmaz** — spec kullanıcının onayına envanterle birlikte sunulur.
- [ ] **Adım 5:** Commit: `docs(spec): deneme isi - hisse detay gozlem karti (sistem ilk kosu)`

---

### Task 9 (Görev 9): Pilot — üç envanter (uzmanlar)

**Dosyalar:** Oluştur: `docs/denetim/2026-12-guvenlik-envanteri.md`,
`docs/denetim/2026-12-mimari-envanteri.md`, `docs/denetim/2026-12-durustluk-envanteri.md`,
`scripts/sicil-olcum/*.sql`

Ajanlar dosya yazamaz → ana oturum her ajanın raporunu dosyaya yazar (içeriği değiştirmeden;
yalnız biçimlendirme).

- [ ] **Adım 1:** Paralel çalıştır:
  - `bistai-guvenlik-denetcisi` — kapsam tüm repo. İstenen: 133 route'un **tam** yetki tablosu (route, sınıf G1, mevcut kontrol, olması gereken, dış tüketici), RLS tablo tablo (Supabase salt okuma + advisor), bağımlılık açıkları (Görev 6 sonrası), başlıklar, dev uçları, sırlar, kimlik akışları; her bulgu kritik/yüksek/orta/düşük.
  - `bistai-mimari-denetcisi` — M1–M8 ölçümlü bulgular + hedef mimari taslağı (katmanlar, paylaşılan modüller, eski kabuğun kaldırılma sırası).
  - `bistai-durustluk-denetcisi` + `bistai-veri-denetcisi` — tüm kullanıcı yüzeyleri + İ6 AI talimat dosyaları + Telegram/changelog mesajları; spec §10 tablosu.
- [ ] **Adım 2:** `bistai-istatistik-denetcisi` — sicil ölçümü: `weekly_picks`, `ai_portfolio_*`, `apex_*`, `apex_us_*`, `aegis_us_*`, `firsat_picks`, `baby_picks`, `signal_performance` (+ `swing_sicil` durum notu). Her biri için: ileriye dönük mü, n (kapanmış), kıyas, net fark ve %95 GA, `sicilDurumu`. Sorgular yalnız SELECT; her sorgu `scripts/sicil-olcum/<tablo>.sql` olarak kaydedilir (başına tarih + amaç yorumu). Sonuçlar dürüstlük envanterinin "sicil" sütununa girer.
- [ ] **Adım 3:** Güvenlik envanterinde route sayısı kontrolü: `find app/api -name route.ts | wc -l` ile tablodaki satır sayısı eşit.
- [ ] **Adım 4:** `git status` → yalnız `docs/denetim/` ve `scripts/sicil-olcum/` değişmiş.
- [ ] **Adım 5:** Commit: `docs(denetim): guvenlik, mimari ve durustluk envanterleri + sicil olcum sorgulari`

---

### Task 10 (Görev 10): Müdür birleştirmesi ve kullanıcıya sunum

**Dosyalar:** Oluştur: `docs/denetim/2026-12-ozet.md`

- [ ] **Adım 1:** Paralel: `bistai-borsa-muduru` ← dürüstlük envanteri + sicil ölçümleri; `bistai-yazilim-muduru` ← güvenlik + mimari envanterleri. Her biri kendi alanını önceliklendirir.
- [ ] **Adım 2:** `docs/denetim/2026-12-ozet.md`: iki müdür kararı; spec §10.1 sırasıyla birleşik düzeltme yol haritası (kritik/yüksek güvenlik → dürüstlük → mimari temel → kalan), her madde için tahmini boyut ve "ayrı spec gerekir" notu; müdür çelişkileri (varsa) kullanıcı kararına açık soru olarak.
- [ ] **Adım 3:** CLAUDE.md "Güncel durum"a envanterlerin bağlantısını ekle; `changelog.json`'a giriş **eklenmez** (kullanıcıya görünen özellik değişikliği yok).
- [ ] **Adım 4:** Commit + push; kullanıcıya özet: kritik bulgular, sicil sonuçları, önerilen ilk 3 düzeltme işi, deneme spec'i (Görev 8) onayı, `main` koruması manuel adımı.
