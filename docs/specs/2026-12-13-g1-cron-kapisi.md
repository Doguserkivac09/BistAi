# G-1 — Cron kapısı (`requireCron`): yalnız Bearer, sabit zamanlı, sır yoksa kapalı
> 2026-12-13 · Durum: MÜDÜR GÖRÜŞÜ ALINDI (iki DÜZELT, düzeltmeler aşağıda) — kullanıcı onayı + M-1/M-2 bekliyor · İsteyen: yol haritası G-1 (`docs/denetim/2026-12-ozet.md` Faz 1), güvenlik envanteri bulgu 1 (KRİTİK, G1)

## Amaç
Bugün herkes tek bir `curl -H "x-vercel-cron: 1"` isteğiyle 39 cron ucunu tetikleyebiliyor: e-posta
gönderimi (`alerts`, `price-alerts`, `bulten`), AI portföy kararı, bütçesiz Claude çağrısı
(`gunun-secimi`, `haftanin-secimi-uzun`, `bulten`), 300 sn'lik tarama (`scan-cache`). İş: tüm cron ve
dev uçlarını **tek bir yetki fonksiyonundan** geçirmek. Bu fonksiyon yalnız `Authorization: Bearer <CRON_SECRET>`
kabul eder, karşılaştırmayı sabit zamanlı yapar, sır tanımlı değilse kapalı kalır. Kimin için:
yatırımcının e-posta kutusu, AI bütçesi ve sicil verisinin (veri arşivi, fırsat ve swing sicili)
dışarıdan kirletilmemesi için. Neden şimdi: yazılım müdürünün kararına göre bu iş Next yükseltmesinden
(G-5) önce geliyor. Açık tek başlıkla sömürülebiliyor; düzeltmesi S boyutlu ve geri alınabilir.

## Bugün nasıl çalışıyor (dosya:satır)
- 40 cron dizininin (`app/api/cron/*`) 39'u şu deseni kopyalıyor: `isVercelCron = headers.get('x-vercel-cron') === '1'`,
  `token = authorization.replace('Bearer ', '')`, `token === CRON_SECRET` (`===`, sabit zamanlı değil). Başlık tek
  başına yetkiye yetiyor. Örnekler: `app/api/cron/scan-cache/route.ts:73-77`, `cron/bulten/route.ts:179-183`,
  `cron/price-alerts/route.ts:15-21` (yardımcı fonksiyon `isAuthorized`), `cron/gunun-secimi/route.ts:30-32`.
- 26 cron ve 3 dev ucunda kontrol ayrıca `process.env.NODE_ENV === 'production'` koşuluna bağlı. Yerel
  `next dev`'de bu uçlar kimliksiz açık (ör. `cron/veri-arsivi/route.ts:37`, `cron/fund-scan/route.ts:42`,
  `dev/swing-sicil/route.ts:18`, `dev/repair-evaluations/route.ts:44`).
- `.replace('Bearer ', '')` öneki zorunlu tutmuyor: sırrın kendisi `Authorization: <sır>` biçiminde, önek
  olmadan gönderilse de kabul ediliyor.
- Tek doğru örnek `cron/macro-refresh/route.ts:20-26`: yalnız Bearer, sır yoksa 401. Yine de `!==` kullanıyor.
- `cron/viop-scan/route.ts:44-46` bakım kontrolünü yetkiden **önce** yapıyor (kimliksiz istek 200 `skipped` alıyor; zararsız ama tutarsız).
- `/api/firsatlar` bakımdayken yalnız `lib/maintenance.ts:49-53` `isInternalCronRequest` (`===`) ile CRON_SECRET'lı
  isteğe açılıyor (`app/api/firsatlar/route.ts:247-251`). Bu isteği `cron/firsat-picks-snapshot/route.ts:57-61`
  sırrı Bearer başlığına koyarak yapıyor.
- Dev uçları: `dev/scoring-ab:33-34` yalnız Bearer ✓; `dev/repair-evaluations:41-44` ve `dev/swing-sicil:16-18` Bearer
  istiyor ama prod dışında açık; `dev/eval-status:20` prod'da 403 dönüyor ve sır hiç sormuyor.

## Kapsam / Kapsam dışı
**Kapsam**
1. Yeni `lib/auth/guards.ts`:
   - `cronYetkiDurumu(authHeader: string | null, secret: string | undefined): 'ok' | 'sir-yok' | 'yetkisiz'`.
     Saf fonksiyon (birim testi `next/server` gerektirmez).
     - `secret` tanımsız, boş ya da yalnız boşluksa → `'sir-yok'`.
     - Beklenen değer `Bearer ${secret}`, başlıkla birebir (önek büyük/küçük harf duyarlı, trim yok).
     - Karşılaştırma: iki değerin SHA-256 özeti `crypto.timingSafeEqual` ile karşılaştırılır. Böylece uzunluk
       farkında istisna fırlamaz ve uzunluk zamanlamayla sızmaz. **Önerim** bu yöntem; alternatifi önce uzunluk
       kontrolü yapıp sonra `timingSafeEqual` çağırmak, ama o yol uzunluğu sızdırır.
   - `requireCron(req: Request): NextResponse | null`. `bistGuard()` deseniyle aynı: `null` dönerse devam,
     yanıt dönerse erken `return`. Sonuçlar:
     - `'sir-yok'` → **503** `{ error: 'Cron yapılandırılmamış.' }` + `console.error('[cron-guard] CRON_SECRET tanımlı değil')`
     - `'yetkisiz'` → **401** `{ error: 'Yetkisiz.' }`
     - Log ve yanıt gövdesine başlık ya da sır değeri **yazılmaz**.
   - `isCronAuthorized(req: Request): boolean`. Yalnız bakım istisnası için (`/api/firsatlar`).
   - `cronAuthHeader(): Record<string, string>`. İç çağrının Bearer başlığını üretir (`firsat-picks-snapshot`).
     Böylece `process.env.CRON_SECRET`'ı yalnız bu dosya okur (M1).
   - Node runtime'a özgü (`node:crypto`). `middleware.ts` (edge) bu modülü import etmez. Bugün hiçbir cron ya da dev
     route'u `runtime = 'edge'` değil (grep: edge yalnız `app/api/chart-image/[symbol]/route.tsx`).
2. 40 cron route'u `requireCron`'a taşınır. Her handler'ın **ilk** satırı
   `const red = requireCron(req); if (red) return red;` olur ve `bistGuard()`, `isUnderMaintenance()` ile ilk `await`'ten
   önce gelir. `x-vercel-cron` dalları, yerel `CRON_SECRET` sabitleri, `NODE_ENV` atlamaları ve `price-alerts`
   `isAuthorized` yardımcısı silinir. `viop-scan`'de yetki bakım kontrolünün önüne alınır.
3. 4 dev ucu:
   - `scoring-ab`, `repair-evaluations`, `swing-sicil` → `requireCron` (NODE_ENV atlaması kalkar).
   - `eval-status` → **Önerim:** `requireCron` + mevcut prod 403'ü korunur. Prod'da kapalı kalır, yerelde Bearer ister.
     Alternatif: 403'ü kaldırıp yalnız `requireCron` (G9 ikisine de izin veriyor).
4. `/api/firsatlar` istisnası `isCronAuthorized`'a taşınır. `lib/maintenance.ts` `isInternalCronRequest` silinir;
   tek kullanıcısı firsatlar (grep: 1 tanım + 1 import + 1 çağrı). `firsat-picks-snapshot` iç fetch'i `cronAuthHeader()` kullanır.
5. İlke testine **G1 cron başlığı tavanı = 0** eklenir. `app/`, `lib/`, `components/`, `types/` ve `middleware.ts` içinde
   `/x-vercel-cron(?!-schedule)/i` eşleşmesi 0 olmalı (`__tests__` hariç). `bilinen-ihlaller.json`'a girmez, sabit tavandır.
   `x-vercel-cron-schedule` belgeli bir yönlendirme başlığı; kullanılmıyor ama yasaklanmaz.
6. Statik kapı testi (yeni `lib/__tests__/cron-guard.test.ts`, ayrıntı "Kabul ölçütleri"nde).
7. **Ayrı commit, aynı PR:** `next.config.mjs` `images.unoptimized: true`. Repoda `next/image` / `next/legacy/image`
   import'u 0 (grep doğrulandı, 2026-12-13). `remotePatterns` dokunulmadan kalabilir (etkisiz olur).
8. Belgeler: `docs/GUVENLIK.md` dış tüketici tablosuna "x-vercel-cron yetki değildir" notu. Güvenlik envanteri
   bulgu 1, 9 (dev kısmı) ve CR satırları ✅. **Önerim:** `docs/DERSLER.md` → yeni madde D30 "Vercel cron başlığı
   kimlik değildir; tek kapı `requireCron`". `CLAUDE.md` "Güncel durum" güncellenir.

**Kapsam dışı**
- Eksik `maxDuration` (16 cron: `aegis-us`, `ai-portfolio`, `alerts`, `apex-portfolio`, `apex-us`, `baby-picks-evaluate`,
  `baby-picks-snapshot`, `bulten`, `gunun-secimi`, `haftanin-secimi-uzun`, `macro`, `macro-refresh`, `portfolio-alerts`,
  `price-alerts`, `weekly-picks`, `weekly-picks-close`; ayrıca dev `eval-status`, `swing-sicil`).
  **Önerim: ayrı küçük iş, G-1 merge'ünden hemen sonra.** Gerekçeler:
  - Bu bir güvenilirlik konusu (D20), güvenlik değil. Değerler M-2'deki Vercel loglarından ölçülen sürelerle seçilmeli.
    Projenin Fluid Compute kullanıp kullanmadığını (varsayılan süreyi) koddan göremiyoruz.
  - Aynı PR'da olursa, merge sonrası bir cron düşerse nedenin yetki mi zaman aşımı mı olduğu ayrışmaz ve geri alma
    ikisini birden geri alır.
- `requireApiKey` (changelog/latest, scanner-stats), `signals/latest` 410, `evaluate-signals` → G-2.
- AI bütçesi (bulten, gunun-secimi bütçesiz Claude) → G-4. Next yükseltmesi → G-5.
- Zamanlanmamış 4 US cron'unun (`aegis-us`, `apex-us`, `future-scores`, `scan-us`) kalıp kalmayacağı (M-6). Bu işte
  yalnız kapıya alınırlar.
- `CRON_SECRET` için `lib/env.ts`'e uzunluk şartı. Mevcut değerin uzunluğu bilinmiyor; şart konursa cronlar durabilir.
  Uzunluğu M-1 sırasında kullanıcı kontrol eder.
- Kapsam dışı gözlemler (güvenlik denetçisine not):
  - `app/api/chart-image/[symbol]/route.tsx` `.tsx` uzantılı olduğu için 133'lük route tablosunda yok, G1 sınıfı atanmamış.
  - `docs/planlar/FON-ANALIZ-PLAN.md:27` üçüncü taraf bir Bearer değeri içeriyor (değer burada yazılmadı). Gizli olup
    olmadığını denetçi değerlendirir.

## Veri kaynakları
| Alan | Kaynak (route/fonksiyon/tablo) | Var mı? | Kanıt |
|---|---|---|---|
| Cron sırrı | env `CRON_SECRET` | Var (opsiyonel şema) | `lib/env.ts:21` `CRON_SECRET: z.string().optional()`; 40 cron + 3 dev + `lib/maintenance.ts:50` okuyor |
| Vercel'in gönderdiği başlık | `Authorization: Bearer <CRON_SECRET>` | Var (resmi belge) | Vercel "Managing Cron Jobs → Securing cron jobs": `CRON_SECRET` tanımlıysa değer `Authorization` başlığında `Bearer` önekiyle gönderilir. Kaynaklar aşağıda |
| `x-vercel-cron` başlığı | — | Yetki kaynağı olarak **YOK** | Vercel belgelerinde kimlik doğrulama sinyali olarak geçmiyor. Belgede yalnız `x-vercel-cron-schedule` var (yönlendirme amaçlı). Her istemci keyfi başlık gönderebilir |
| Zamanlanmış cron listesi | `vercel.json` `crons[]` | Var | 54 giriş, 36 farklı cron yolu (sorgu parametreleri hariç). `vercel.json`'da olmayanlar: `aegis-us`, `apex-us`, `future-scores`, `scan-us` |
| Bakım bayrağı | `lib/maintenance.ts` `MAINTENANCE.firsatlar` | Var | `lib/maintenance.ts:33`, `app/api/firsatlar/route.ts:249` |
| `next/image` kullanımı | repo grep | **0** | `grep -rln "from 'next/(legacy/)?image'"` (node_modules/.next hariç) = 0 |
| Image Optimizer danışma bildirimleri | `npm audit --omit=dev` (next 14.2.35) | Var | Kritik: GHSA-2xp9-vwfh-vxw4 (AVIF, RCE), GHSA-2464-fhr4-w9xw (SVG, RCE), GHSA-p293-qw3h-jr36 (Windows, RCE); orta: GHSA-9g9p-9gw9-jx7f, GHSA-3x4c-7xq6-9pq8, GHSA-h64f-5h5j-jqjh. Bildirim metinleri bu oturumda okunamadı (GitHub advisory API kapsam dışı) |

**Resmi kaynak (WebSearch, 2026-12-13):**
- https://vercel.com/docs/cron-jobs/manage-cron-jobs ("Securing cron jobs"; Next.js örneği `authorization` başlığını
  `Bearer ${process.env.CRON_SECRET}` ile karşılaştırıp uyuşmazlıkta 401 döner)
- https://vercel.com/kb/guide/troubleshooting-vercel-cron-jobs (cron istekleri production dağıtımına gider)
- https://vercel.com/docs/schedules/migrate-from-cron-jobs (Schedules'a geçişte de `Authorization: Bearer <CRON_SECRET>` kontrolü çalışmaya devam eder)

vercel.com bu oturumun ağ ayarlarında doğrudan erişime kapalı; içerik arama sonuçlarından alındı. Pratik kanıt M-2'de:
`macro-refresh` zaten yalnız Bearer ile, birebir karşılaştırarak (trim yok) çalışıyor. Son koşuları 200 ise Vercel
sırrı Bearer önekiyle gönderiyor ve yeni kapının mantığı canlıda doğrulanmış olur.

## Kırılabilecek tüketiciler (grep sonucu)
| Tüketici | Uç | Bugün | G-1 sonrası | Risk |
|---|---|---|---|---|
| Vercel cron | `vercel.json`'daki 36 cron yolu | Başlık **veya** Bearer | Yalnız Bearer | Prod'da `CRON_SECRET` yoksa **tüm cronlar durur** (503) → M-1/M-2 merge ön koşulu |
| `firsat-picks-snapshot` → `/api/firsatlar` (iç fetch) | `cron/firsat-picks-snapshot/route.ts:57-61` | Sır varsa Bearer | `cronAuthHeader()` (kapı sırrın varlığını zaten garanti eder) | Yok (sır varsa) |
| Elle tetikleme (belgelerdeki curl örnekleri) | `docs/planlar/VIOP-TRADINGVIEW-PLAN.md:244`, `SKOR-MIMARISI-PLAN.md:213,215`, arşiv `:265,648,712` | `-H "Authorization: Bearer $CRON_SECRET"` | Aynı biçim çalışır | Yalnız önekiz (`Authorization: <sır>`) gönderen elle çağrılar kırılır. Kodda böyle bir çağrı yok |
| `?secret=` / sorgu parametresiyle cron çağrısı | — | **Yok**: cron/dev uçlarında sorgu parametresinden sır okuyan kod yok | Değişmez | Yok. Sorgu parametreli sırlar yalnız `changelog/latest:32`, `signals/latest:30`, `scanner-stats:39` (`?apiKey`, G-2) ve `tradingview-alert:40` (`?key`, belgeli istisna); hepsi kapsam dışı |
| Make.com | yalnız `/api/changelog/latest` (`docs/GUVENLIK.md` dış tüketici tablosu) | — | Etkilenmez | Make.com'un `/api/cron/*` çağırmadığı M-3'te teyit edilir |
| Yerel geliştirme | `next dev` + 26 cron / 3 dev ucu | NODE_ENV atlamasıyla kimliksiz | `.env.local`'da `CRON_SECRET` + Bearer gerekir | Geliştirici alışkanlığı değişir (kasıtlı) |
| Vercel Preview | — | Cron koşmaz; elle çağrıda NODE_ENV=production | Preview env'de `CRON_SECRET` yoksa 503 | Doğrulayıcının preview'da pozitif yolu test etmesi Preview env'e sır gerektirir (açık soru 3) |

## İlke riskleri
- **İ1/İ9 (sicil bütünlüğü):** `veri-arsivi` (point-in-time günlük), `swing-sicil`, `firsat-picks-*`, `evaluate` cronları
  ileriye dönük kaydı biriktiriyor. Kapı yanlış kurulursa (sır yok, önek uyuşmazlığı) kaçırılan gün **geri getirilemez
  boşluk** bırakır (veri arşivi o günün kaynağını sonradan bilemez, D15). Önlemler:
  - M-1 + M-2 merge ön koşulu.
  - Hafta içi, gündüz deploy.
  - İlk 24 saat log kontrolü.
  - Boşluk olursa ilgili belgeye tarih aralığıyla not (İ2: kaydın neyi kapsadığı açık olsun).
- **İ2/İ3 (bayat veri gerçek gibi):** cronlar sessizce 401/503 alırsa Tarama/Bugün/Fonlar eski veriyi bugünkü gibi
  gösterebilir. Önlem: aynı ön koşullar + kabul ölçütü 9 (logda 401/503 = 0). Ekran tarafı tazelik etiketleri bu işin kapsamı değil.
- **İ1/İ4/İ5:** kullanıcıya görünen metin, skor ya da karar etiketi değişmiyor. Dürüstlük denetçisi atlanabilir
  (atlandığı özette yazılır). İstatistik denetçisi gerekmiyor (performans iddiası yok).
- **G6:** sır loga, yanıta ya da hata metnine girmez. Testler sabit sahte değer kullanır; gerçek sır hiçbir test, fixture ya da belgeye yazılmaz.

## Güvenlik yüzeyi (route → yetki sınıfı)
| Route | Önce | Sonra |
|---|---|---|
| `app/api/cron/*` (40) | CR, fiilen başlıkla açık (39) | **CR: yalnız Bearer CRON_SECRET, sır yoksa 503** |
| `app/api/dev/scoring-ab`, `repair-evaluations`, `swing-sicil` | DH (2'si prod dışı açık) | **DH: `requireCron`** |
| `app/api/dev/eval-status` | DH (prod 403, yerel açık) | **DH: prod 403 + `requireCron`** (Önerim) |
| `app/api/firsatlar` | HA, bakımda CRON_SECRET istisnası (`===`) | HA, bakımda istisna `isCronAuthorized` (sabit zamanlı, sır yoksa istisna yok → 503 bakım gövdesi) |
| `/_next/image` | Açık (Next optimizer, `remotePatterns`) | Optimizer devre dışı (`images.unoptimized: true`) |

Güvenlik denetçisi **zorunlu** (route/auth/env). Mimari denetçi zorunlu: `lib/auth/` modülü yeni, M1 tek kaynak.
Veri denetçisi: hesap değişmiyor, yalnız D20/D21 statik kontrolü açısından bakabilir.

## Canlıya alma sırası ve geri alma
**Merge ön koşulları (kullanıcı, PR açıklamasında işaretlenir):**
1. **M-1:** Vercel → Settings → Environment Variables'da `CRON_SECRET` **Production** için tanımlı. Değer paylaşılmaz.
   Kullanıcı yalnız tanımlı olduğunu ve uzunluğunu (Önerim ≥ 32 rastgele karakter) teyit eder.
2. **M-2:** Vercel → Logs/Cron'da `/api/cron/macro-refresh`'in son koşuları **200**. Bu, Vercel'in sırrı `Bearer` önekiyle
   gönderdiğinin canlı kanıtı. 401 ise G-1 merge **edilmez**: önce sır tanımlanır, yeniden deploy edilir (env değişikliği
   yeni dağıtımla etkinleşir), M-2 tekrarlanır.
3. CI `kontrol` işi yeşil (tsc → test → build → bağımlılık kapısı → gitleaks).

**Açıkça:** `CRON_SECRET` Production'da tanımlı değilken bu değişiklik canlıya çıkarsa **40 cronun tamamı 503 döner ve durur**.
Etkilenenler:
- tarama önbelleği (Tarama/Bugün)
- makro
- fon taraması
- veri arşivi, swing sicili, fırsat sicili (geri getirilemez boşluk)
- fiyat ve portföy alarmı e-postaları, bülten
- haftalık seçimler, AI portföyleri
- `/api/firsatlar` iç ölçüm istisnası

Bu kasıtlı (sır yoksa kapalı) ama sessiz kalmamalı. 503 + `console.error` Vercel loglarında görünür.

**Deploy zamanı (Önerim):** hafta içi 07:00–13:00 UTC (10:00–16:00 TRT). Böylece aynı gün birkaç planlı cron koşar:
- 09:00 `scan-cache`
- 09:15 `gunun-secimi`
- 09:30 `news-catalyst`
- 10:00 `price-alerts`
- 14:50 `scan-cache`

Haftalık cronların çoğu (`weekly-picks`, `long-term`, `baby-*`, `firsat-picks-*` vb.) Pazartesi koşar; ilk Pazartesi ayrıca kontrol edilir.
Deploy sonrası kullanıcı (ajan değil) isterse `/api/cron/macro-refresh`'i Bearer ile elle tetikleyip 200 görebilir
(o günün makro satırını yeniden yazar).

**Geri alma:**
- (a) En hızlı yol: Vercel → Deployments → önceki production dağıtımına **Instant Rollback**. Açık geri gelir; geçici
  çözüm olarak kullanılır.
- (b) Kalıcı yol: `git revert <merge-commit>` → PR → CI → merge.
- DB, migration ya da veri değişikliği yok; geri alma durum bırakmaz.
- `images.unoptimized` ayrı commit olduğu için tek başına revert edilebilir.

## Kabul ölçütleri
1. **Birim (saf fonksiyon)**, sabit sahte sır `s3cr3t-test-degeri-0123456789abcd` ile `cronYetkiDurumu`:
   - a. `Bearer s3cr3t-test-degeri-0123456789abcd` → `'ok'`
   - b. `Bearer yanlis` → `'yetkisiz'`
   - c. `null` → `'yetkisiz'`
   - d. `''` → `'yetkisiz'`
   - e. Aynı sırrın bir karakter eksik ve bir karakter fazla hâli → `'yetkisiz'` (istisna fırlamaz)
   - f. `s3cr3t-...` (öneksiz) → `'yetkisiz'`
   - g. `bearer s3cr3t-...` (küçük harf önek) → `'yetkisiz'`
   - h. `Bearer  s3cr3t-...` (çift boşluk) → `'yetkisiz'`
   - i. `secret` `undefined` / `''` / `'   '` iken herhangi bir başlık (doğru biçimli olanlar dahil) → `'sir-yok'`
   - j. Uzun (10 KB) başlık → `'yetkisiz'` (istisna yok)
2. **Birim (`requireCron`)**:
   - Doğru Bearer → `null`.
   - Yalnız `x-vercel-cron: 1` başlığı (Authorization yok) → **401**.
   - `x-vercel-cron: 1` + yanlış Bearer → 401.
   - Sır yok → **503**.
   - Yanıt gövdesi sır değerini ya da gelen başlığı içermez (gövde JSON'unda sahte sır geçmez).
3. **Statik kapı testi** (`lib/__tests__/cron-guard.test.ts`):
   - a. `app/api/cron/*/route.ts` sayısı ≥ 40 ve `app/api/dev/*/route.ts` = 4 (sıfır dosyayla sessizce geçmesin).
   - b. Her dosya `@/lib/auth/guards`'tan `requireCron` import eder. Dışa aktarılan her HTTP handler'ında `requireCron(`
     metni, ilk `await`, `bistGuard(` ve `isUnderMaintenance(` geçişinden önce gelir.
   - c. `vercel.json`'daki her `crons[].path` (sorgu kısmı atılmış) için `app<path>/route.ts` var, `GET` export ediyor (D21)
     ve (b)'yi sağlıyor.
   - d. `process.env.CRON_SECRET` yalnız `lib/auth/guards.ts`'te geçer (app/, lib/, components/ taraması).
   - e. `app/api/firsatlar/route.ts` `isCronAuthorized` kullanır; `isInternalCronRequest` repoda 0.
4. **İlke testi:** `x-vercel-cron` (`-schedule` hariç) eşleşmesi app/lib/components/types/middleware.ts içinde **0**.
   Bir cron dosyasına `headers.get('x-vercel-cron')` eklemek `npm test`'i kırmızıya çevirir. Bu, PR'da geçici bir
   commit'le gösterilir ya da test, fixture metniyle negatif örneği ayrıca doğrular.
5. **Grep ölçümleri (PR açıklamasına çıktı):**
   - `grep -rn "x-vercel-cron" app lib components middleware.ts` → 0 satır.
   - `grep -rln "process.env.CRON_SECRET" app lib components` → yalnız `lib/auth/guards.ts`.
   - `grep -rn "NODE_ENV === 'production'" app/api/cron` → 0.
   - `grep -rln "requireCron(" app/api/cron app/api/dev | wc -l` → 44.
6. **Yerel negatif matris** (`next dev`, `.env.local`'da test değeri). Yalnız 401/503 durumları denenir; kapı ilk satırda
   olduğu için bu istekler hiçbir iş yapmaz, Supabase'e yazmaz. Uç `/api/cron/scan-cache`:
   - Başlıksız → 401
   - `x-vercel-cron: 1` → 401
   - `Authorization: <sır>` (öneksiz) → 401
   - `Bearer yanlış` → 401
   - `CRON_SECRET` kaldırılıp sunucu yeniden başlatılınca → 503

   Pozitif yol yerelde **tetiklenmez**, çünkü gerçek cron canlı veritabanına yazar. Pozitif yol birim testi (1a, 2) +
   ölçüt 7 + ölçüt 9 ile doğrulanır.
7. **`/api/firsatlar` (salt okuma, yerel):** bakım açık. Başlıksız → 503 `MAINTENANCE_BODY`; `x-vercel-cron: 1` → 503;
   doğru Bearer → 200; `CRON_SECRET` yokken doğru biçimli başlık → 503.
8. **Derleme:** `npx tsc --noEmit`, `npm test`, `npm run build` yeşil.
9. **Canlı (kullanıcı/doğrulayıcı, Vercel logları):**
   - Deploy sonrası ilk 24 saatte planlı cron yollarında **401/503 sayısı = 0**. En az `scan-cache`, `news-catalyst`,
     `evaluate`, `veri-arsivi`, `swing-sicil` birer kez 200.
   - İlk Pazartesi haftalık cronlar 200.
   - Okunamazsa sonuç "doğrulanamadı" yazılır, "geçti" denmez.
10. **images commit'i:**
    - `next.config.mjs`'te `images.unoptimized: true`.
    - `next/image` import sayısı 0 (grep çıktısı).
    - `npm run build` sonrası `.next/images-manifest.json` `"unoptimized": true` içerir.
    - Preview dağıtımında `/_next/image?url=<izinli supabase yolu>&w=64&q=75` 200 **dönmez**.
    - Geliştirici, yukarıdaki GHSA bildirimlerinin metninden `unoptimized`'ın bu açıkları kapatıp kapatmadığını ve
      Vercel'de barındırılan siteyi etkileyip etkilemediğini PR'a yazar (yazılım müdürünün şartı). "Önlem sayılmaz"
      çıkarsa G-5 (Next yükseltmesi) 2. sıraya çıkar.

## Etkilenen dosyalar
- **Yeni:**
  - `lib/auth/guards.ts`
  - `lib/__tests__/cron-guard.test.ts`
- **Değişen:**
  - 40 × `app/api/cron/*/route.ts`
  - 4 × `app/api/dev/*/route.ts`
  - `app/api/firsatlar/route.ts`
  - `lib/maintenance.ts` (`isInternalCronRequest` silinir)
  - `lib/__tests__/ilkeler.test.ts` (ve gerekirse `lib/ilkeler/tarama.ts`)
- **Ayrı commit:** `next.config.mjs`
- **Belgeler:**
  - `docs/GUVENLIK.md`
  - `docs/denetim/2026-12-guvenlik-envanteri.md` (durum)
  - `docs/denetim/2026-12-ozet.md` (G-1 durumu)
  - `docs/DERSLER.md` (D30, Önerim)
  - `CLAUDE.md`
- `changelog.json`: kullanıcıya görünen değişiklik yok. **Önerim:** giriş yazılmaz.
- Commit sırası (Önerim):
  1. `test(auth):` kapı + statik test (kırmızı)
  2. `fix(security): cron kapısı requireCron`
  3. `test(ilke): x-vercel-cron tavanı`
  4. `fix(security): images.unoptimized`
  5. `docs:`

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **M-1 / M-2 sonuçları:** `CRON_SECRET` Production'da tanımlı mı, `macro-refresh` son koşuları 200 mü? İkisi de "evet"
   olmadan merge yok.
2. Kod ve belgeler dışında cron/dev uçlarını elle ya da otomatik çağıran başka bir şey var mı (yerel script, harici
   zamanlayıcı, Make.com'da ikinci senaryo)? Özellikle `Authorization` başlığını öneksiz ya da hiç göndermeyen bir çağrı.
   Kodda bulunamadı. Make.com'un yalnız `changelog/latest`'i çağırdığı M-3'te teyit edilir.
3. Doğrulayıcının pozitif yolu Vercel Preview'da test edebilmesi için Preview ortamına **ayrı** bir `CRON_SECRET`
   tanımlansın mı? Hayırsa pozitif yol yalnız prod logundan (ölçüt 9) doğrulanır.
4. Yerel geliştirmede NODE_ENV atlamasının kalkmasını (cronu elle çalıştırmak için `.env.local`'a `CRON_SECRET` gerekir)
   Berk ve Doğuş kabul ediyor mu?
5. Eksik `maxDuration`'ın ayrı iş olarak G-1'in hemen ardından ele alınmasını onaylıyor musunuz?

Müdür görüşü bekleniyor: borsa + yazılım

## Müdür görüşleri ve kesinleşen düzeltmeler (2026-12-13)

| Müdür | Karar | Özet |
|---|---|---|
| bistai-yazilim-muduru | DÜZELT | Tasarım doğru; statik test bypass'ı yakalamıyor, iki ölçüt ölçülemez, macro-refresh iddiası yanlış |
| bistai-borsa-muduru | DÜZELT | Güvenlik gerekçesi doğru; deploy günü, "200 ≠ kayıt yazıldı", Cuma cronları ve telafi planı eksik |

Ana oturum doğruladı: `macro-refresh/route.ts:22` `.replace('Bearer ', '')` (önek zorunlu değil); `lib/time-align.ts:27` yalnız 2026 tatilleri.
Bu bölüm yukarıdaki metinle çelişen yerlerde geçerlidir.

**Yazılım (Y):**
- Y1 **Statik kapı testi yapısal:** `app/api/{cron,dev}/**/route.{ts,tsx}` özyinelemeli; yorumlar soyulur; tüm HTTP metot export biçimleri
  (`export (async )?function`, `export const X =`, `export { h as X }`) — tanınmayan biçim kırmızı; her handler'ın ilk deyimi
  `const <v> = requireCron(<handler-parametresi>); if (<v>) return <v>;`. **Negatif fixture'lar zorunlu** (geçici commit seçeneği kalkar):
  guard yok · sonuç yok sayılmış · guard yorumda · guard ilk `await`'ten / `bistGuard()` / `isUnderMaintenance()`'tan sonra ·
  korumasız `export const POST` · `x-vercel-cron` okunuyor → her biri kırmızı.
- Y2 **Ölçüt 3d:** `CRON_SECRET` tanımlayıcısı her erişim biçimiyle (`process.env['…']`, destructuring, `env.CRON_SECRET`) yalnız
  `lib/auth/guards.ts` ve `lib/env.ts`'te; `guards.ts`'te `NODE_ENV` yok; `NODE_ENV=development` iken yetkisiz istek 401 (birim test).
- Y3 **macro-refresh düzeltmesi:** o da öneki zorunlu tutmuyor; M-2'de 200 yalnız sırrın tanımlı ve boşluksuz olduğunu kanıtlar.
  Önek kanıtı: Vercel belgesi + deploy sonrası zorunlu smoke (B2) + izleme + Instant Rollback.
- Y4 **Ölçüt 9 kaynağa göre:** yalnız Vercel Cron Jobs paneli / `user-agent: vercel-cron/*` istekleri sayılır (401/503 = 0);
  tarayıcı botlarının 401'i beklenen davranış, ayrı raporlanır.
- Y5 **`x-vercel-cron` kodda yorum dahil hiç geçmez** (ilke kuralı yorum atlamasız); "başlık yetki değildir" notu yalnız `docs/GUVENLIK.md`/DERSLER'de.
- Y6 **Merge stratejisi:** PR merge commit ile birleşir (squash değil) — ya da `images.unoptimized` ayrı küçük PR.
- Y7 `app/api/dev/eval-status` imzası `GET(req: Request)`; `requireCron` önce, prod 403 sonra.
- Y8 `next/server` node:test'te yüklenemezse saf `cronYaniti(durum): { status, body }` sınanır; `requireCron` ince sarmalayıcı.
- Y9 Sır baş/son boşluk içeriyorsa (`secret !== secret.trim()`) 503 + `console.error('[cron-guard] CRON_SECRET baş/son boşluk içeriyor')`; değer loglanmaz; birim test vakası.
- Y10 GHSA metinleri okunamazsa PR'a "doğrulanamadı"; G-5'in 2. sıraya çıkması kararı kullanıcıya; Vercel'de `/_next/image`'in Vercel altyapısında işlenip işlenmediği ayrıca yazılır.
- Y11 `maxDuration` ayrı küçük iş **G-1b** (G-1 merge'ünden hemen sonra, G-2'den önce; değerler M-2 loglarından); özet güncellenir.
- Y12 `cronAuthHeader()` sır yokken `{}` döner; birim testle sabitlenir.

**Borsa (B):**
- B1 **Deploy günü:** Salı veya Çarşamba (işlem günü, ertesi gün de işlem günü); Pazartesi, Cuma, tatil arifesi ve 31 Ara 2026 – 1 Oca 2027 yasak; **07:00–08:30 UTC**.
- B2 **Deploy sonrası 15 dk içinde zorunlu smoke (kullanıcı):** `/api/cron/macro-refresh` Bearer ile → 200; başlıksız ve yalnız `x-vercel-cron: 1` → 401. Biri tutmazsa Instant Rollback.
- B3 **"200 ≠ kayıt yazıldı":** `skipped:true` başarı sayılmaz; SELECT tazelik kontrolü — `veri_arsivi` max(`son_gorulme`), `swing_sicil` max(`signal_date`)/son güncelleme, `fund_scan_days` max(`date`) where complete, `scan_cache` max(`scanned_at`), `macro_data` `observation_date`; listeye `fund-scan` (TEFAS+BES) ve `scanner-evaluate`.
- B4 **İlk Cuma kontrolü** (`weekly-picks-close` 18:30, `ai-portfolio` 14:50 UTC) + **ilk Pazartesi 10:00 UTC** kontrolü tüm haftalık cronları sayar (combo-stats, earnings-quality, weekly-picks, bulten, ai-portfolio, growth-momentum, sector-medians, bank-health, long-term, future-scores-bist, haftanin-secimi-uzun, firsat-picks-snapshot/evaluate, baby-candidates/snapshot/evaluate).
- B5 **Telafi tablosu:** seri bazında geri getirilebilirlik (veri_arsivi aynı gün koşarsa boşluk yok, sonra damga kayar; swing 1–2 gün kendiliğinden, ≥3 gün kalıcı; fon tam telafi; haftalık snapshot'lar telafi edilemez — en yüksek risk). Elle yeniden tetiklenebilir (idempotent, geliştirici doğrular): veri-arsivi, swing-sicil, fund-scan, firsat/baby-picks-snapshot, macro-refresh. Doğrulanmadan tetiklenmez: alerts, price-alerts, portfolio-alerts, earnings-notify, bulten, gunun-secimi, haftanin-secimi-uzun, ai-portfolio, apex-portfolio. Değerlendirme cronlarının geçmiş fiyattan mı anlık fiyattan mı hesapladığı doğrulanır.
- B6 **Boşluk günlüğü:** `scripts/sicil-olcum/BOSLUK-GUNLUGU.md` — seri, UTC aralık, telafi edildi mi, sicil ölçümünde dışlanacak mı.
- B7 M-2'deki 200'ler son `CRON_SECRET` değişikliğinden ve son production deploy'undan sonra olmalı; M-2 ile merge arasında sır değişmez.

**Kapsam dışı, ayrı iş (acil):** `lib/time-align.ts` tatil listesi yalnız 2026 (ve 2026 bayram tarihleri şüpheli — "tahmini") →
1 Oca 2027'den itibaren `bistGuard` tatil tanımaz. Ayrı küçük iş, G-1'den önce ya da paralel; deploy yılbaşına yaklaşmaz.
Ayrıca: Tarama/Fonlar ekranında veri tarihi gösterimi (İ2) — envantere.

**Kullanıcıya sorular (öneriyle):**
1. M-1/M-2 sonuçları (merge ön koşulu). 2. Cron uçlarını kod dışından çağıran bir şey var mı? 3. Preview'a ayrı `CRON_SECRET` — öneri: evet.
4. Yerelde `.env.local`'da `CRON_SECRET` gerekmesi — öneri: kabul. 5. `maxDuration` ayrı iş (G-1b) — öneri: evet.
6. Merge commit mi, ayrı PR mı — öneri: `images.unoptimized` ayrı küçük PR. 7. Deploy sonrası smoke + ilk 24 saat panel kontrolünü kim yapacak?

## Uygulama durumu (2026-12-13)

🔵 **KISMİ — kod ve testler hazır, merge/deploy bekliyor** (dal `claude/g1-cron-kapisi`; M-1/M-2 kullanıcı doğrulaması).
- Kod: `lib/auth/guards.ts` + 40 cron + 4 dev route + `/api/firsatlar` istisnası; `isInternalCronRequest` silindi.
- Testler: `lib/__tests__/cron-guard.test.ts` (birim + yapısal AST kapısı + negatif fixture'lar),
  denetleyici `lib/__tests__/yardimci/cron-kapisi.ts`; ilke testinde başlık tavanı 0.
- Deploy runbook'u (B1–B5, B7, Y4, Y6): `docs/denetim/2026-12-g1-deploy-runbook.md`; boşluk günlüğü (B6):
  `scripts/sicil-olcum/BOSLUK-GUNLUGU.md`. Ders maddesi **D31** (D30 başka işe ayrıldı; yukarıdaki "D30" önerisinin yerine).
- Sapma: `cronYetkiDurumu` dördüncü durum `'sir-bosluklu'` döndürür (Y9 yapılandırma hatası; 503 + ayrı log).
