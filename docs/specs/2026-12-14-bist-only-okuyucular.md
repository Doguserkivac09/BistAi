# BIST-only okuyucular: `signal_performance` / `scan_cache` / `future_scores` market filtresi tek yardımcıda
> 2026-12-14 · Durum: TASLAK · İsteyen: mimari envanter PR-B tablosu "Öncelik yüksek" + M1 notu
> (`docs/denetim/2026-12-mimari-envanteri.md:184,188`) · Bağımlılık: PR-B (#21) merge'ünden sonra
> (dal `claude/bist-only-okuyucular`, `claude/abd-temizligi` üstünde)

## Amaç
PR-B ABD kodunu sildi. `signal_performance` içindeki eski `market='US'` satırları tarihçe olarak kalıyor
(`docs/specs/2026-12-14-abd-portfoy-temizligi.md:269`). `scan_cache` ve `future_scores` ABD satırlarının
silinmesi ise yalnız öneri, kullanıcı kararı bekliyor (`:265-268`). Market filtresi olmayan okuyucular
bu satırları BIST istatistiğine ve BIST seçimlerine katıyor. İş iki parça:
1. Her BIST okuyucusu market filtresini **tek bir yardımcıdan** (`bistOnly`) alır. Bugün metin 12 yerde
   kopya, ayrıca 16 yerde `.eq('market','BIST')` ve `firsatlar:53`'te yerel sabit var (M1).
2. Statik test, bu üç tabloyu okuyan her `.from(...)` ifadesinde filtre ya da gerekçeli izin ister (D2 Ek).
Kimin için: Hisse Detay'daki "En güvenilir sinyal" kartını, `/backtesting`'i ve "Günün seçimi"ni gören
yatırımcı. Bu yüzeylerde BIST başlığı altında ABD verisi görünmemeli (İ2). Bu iş bir **doğruluk
düzeltmesi**, yeni iddia içermiyor.

## Bugün nasıl çalışıyor (dosya:satır)
- Yardımcı yok: `lib/db/` dizini yok. `docs/MIMARI.md:46` deseni metin olarak tarif ediyor.
- `app/api/signal-stats/route.ts:33-36`: `evaluated=true`, market filtresi yok, `limit` yok. `cutoff` (`:30-31`)
  hesaplanıyor ama sorguda kullanılmıyor. Tüketiciler: `components/new/HisseDetayScreen.tsx:262` →
  "En güvenilir sinyal" kartı (`:433-445`, `:644-658`) ve eski `app/hisse/[sembol]/HisseDetailClient.tsx:370`.
- `app/api/backtesting/route.ts:124-128` (sayım) ve `:137-143` (sayfalar): market filtresi yok.
  Tüketici: `app/backtesting/page.tsx:1207`.
- `app/api/cron/ai-portfolio/route.ts:79-92`: `dynamicWinRate` son 90 günün filtresiz satırlarından
  hesaplanıyor. Değer `:333` → `calcPositionSize` (`lib/ai-portfolio-engine.ts:110-133`, Kelly) yolundan
  pozisyon boyunu belirliyor. `app/api/cron/apex-portfolio/route.ts:93-106` aynı hesabı yapıyor ama
  değişken **hiç okunmuyor** (grep: yalnız `:93` ve `:104`).
- `scan_cache` filtresiz okuyucular: `cron/gunun-secimi:52-57` (eski `/dashboard` "Günün seçimi",
  `components/DashboardClient.tsx:213`), `cron/weekly-picks:81-86`, `app/api/scan-cache/route.ts:34-37`.
- `lib/evaluate-engine.ts:212-216` ölü işaretlemeyi bilerek filtresiz yapıyor (yorum `:209`). `:231` ve `:318`
  filtreli (PR-B).

## Kapsam / Kapsam dışı
**Kapsam: tam okuyucu listesi.** Kaynak: `grep -rn "from(['\"]\(signal_performance\|scan_cache\|future_scores\)" app lib`.
Testler hariç 65 eşleşme var, dolaylı tablo adı kullanan sorgu yok. Listede DB fonksiyonu/view bulunmadı;
`supabase/migrations` tarandı.

| Sınıf | Yerler | İşlem |
|---|---|---|
| A — filtresiz okuma, **yeni filtre** | `signal_performance`: `signal-stats:34` · `backtesting:125,139` · `cron/ai-portfolio:83` · `cron/apex-portfolio:97` · `cron/weekly-picks:122,139` · `dev/eval-status:33,38,44,50,58,66` · `dev/repair-evaluations:55` — `scan_cache`: `cron/gunun-secimi:53` · `cron/weekly-picks:82` · `scan-cache:35` · `cron/ai-portfolio:149` · `cron/portfolio-alerts:73` · `apex-portfolio:43` · `ai-portfolio:43` · `weekly-picks:70` | `bistOnly(...)` eklenir |
| B — filtreli, **biçim taşıma** (davranış aynı*) | `.or(...)` metni 12 yer/11 dosya: `signal-stats-summary:59`, `combo-stats:49`, `firsatlar-fundamentals:55`, `hisse-analiz:124`, `dev/scoring-ab:50`, `symbol-search:41`, `bugun:43`, `gecmis-firsatlar:91`, `movers:40`, `evaluate-engine:231,318` + `firsatlar:53` sabiti (5 kullanım). `.eq('market','BIST')` 16 yer/14 dosya: `firsatlar:305,542`, `earnings-quality:41`, `long-term:78`, `cron/scan-cache:304`, `firsat-picks-evaluate:71`, `baby-picks-evaluate:61`, `news-catalyst:58`, `cron/apex-portfolio:135,146`, `smart-signal:44`, `baby-candidates:77`, `uzun-vade-firsatlar:186`, `yukselis-adaylari:66`, `screener:59`, `future-scores:17` | `bistOnly(...)`'ye çevrilir |
| C — yazma (filtre gerekmez) | `cron/scan:126` (upsert+`select('id')`), `cron/scan-cache:269,340,354`, `evaluate-engine:212,295`, `dev/repair-evaluations:106` (`in('id')`), `signal-performance:72`, `future-score-runner:91` | dokunulmaz, test yazma metodunu tanır |
| D — gerekçeli izin | `sinyal-gecmisi:74,96`: kullanıcının kendi satırları, tek sembol. Bu satırları yazan `signal-performance` POST'u market yazmıyor, varsayılan `'BIST'` alıyor (`:73-83`), yani filtre ayırt edici değil. `signal-tracker:39`: kullanıcının izlediği sembol, BIST dışı sembol doğrulaması ayrı iş (envanter `:194`) | `// market-izin: <gerekçe>` yorumu |

\* B sınıfı yalnız `market` kolonu NOT NULL ise davranış değiştirmez. `20260602_signal_performance_market.sql:7`,
`20260522_scan_cache_market.sql:6` ve `20260523_future_scores.sql:6` kolonu NOT NULL tanımlıyor. Ancak
`20260603_signal_performance_market.sql:8-9` NOT NULL'suz ikinci bir `ADD COLUMN IF NOT EXISTS` içeriyor.
Canlıdaki durum S2 ile doğrulanır.

**Kapsam dışı (ayrı iş, envanter maddesi olarak kalır):**
- `signal-stats` ölü `cutoff`, 1000 satır tavanı, `lib/edge-engine.ts` D1 çift çevirme (envanter `:34`, yol haritası madde 5).
  Kartın kendisi zaten `docs/specs/2026-12-13-hisse-detay-gozlem-karti.md:175-178` ile kaldırılıyor.
- `dynamicWinRate` **birim hatası** (aşağıdaki İ-riskleri). Bu bir motor değişikliği, ayrı karar gerekir.
- Sınırsız `select`'ler / Supabase `max_rows` (envanter `:36`). `signal-tracker` sessiz fiyat yedeği
  (`:45` `?? last_price ?? entry_price`, İ3). `gunun-secimi`'nin giriş/stop/hedef sunumu (İ1).
- DB'deki ABD satırlarının silinmesi (kullanıcı kararı, PR-B spec `:265-269`).

## Tek yardımcı tasarımı
Yeni dosya `lib/db/market-filter.ts` (~15 satır, saf):
```ts
export const BIST_MARKET_OR = 'market.eq.BIST,market.is.null' as const
/** BIST okuyucuları için tek market filtresi (D2). `.from(...)` ifadesinin içinde uygulanır. */
export function bistOnly<Q extends { or(filters: string): Q }>(q: Q): Q { return q.or(BIST_MARKET_OR) }
```
- Biçim `.or(...)` olarak seçildi, çünkü `docs/MIMARI.md:46` bunu tarif ediyor ve S2 NULL gösterirse
  güvenli kalıyor. Aynı sorguda ikinci bir `.or(` yok. Repo genelinde başka `.or(` yalnız
  `community/posts:44`'te, o da farklı tablo. Test bu çakışmayı yasaklar.
- `let query = ...; query = query.eq('market', ...)` biçimindeki yerler (`screener:59`, `gecmis-firsatlar:91`) kurulumda
  sarılır: `let query = bistOnly(sb.from('scan_cache').select(...))`.
- `firsatlar:53` yerel sabiti silinir, import edilir. `docs/MIMARI.md:46` satırına "`lib/db/market-filter.ts` `bistOnly()`" eklenir.

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| `signal_performance.market` | tablo kolonu | Var | `20260602_signal_performance_market.sql:7`, `20260603_…:8` |
| `scan_cache.market` | tablo kolonu (PK parçası) | Var | `20260522_scan_cache_market.sql:6,26` |
| `future_scores.market` | tablo kolonu (varsayılan `'US'`) | Var | `20260523_future_scores.sql:6` |
| Canlıda ABD satır sayıları / son tarihler | — | **Bilinmiyor** (sorgu koşulmadı) | S1 |
| `market` NOT NULL mı (canlı) | `information_schema` | **Bilinmiyor** | S2 |
| BIST etiketli ABD satırları (`0603` backfill riski) | — | **Bilinmiyor** | S7; `scripts/sicil-olcum/signal_performance.sql` aynı riski `us_only` ile dışlıyor |
| PostgREST `max_rows` | Supabase API ayarı | **Bilinmiyor** | SQL ile görülmez, kullanıcı panelden bakar |

**Kullanıcının SQL Editor'da çalıştıracağı SELECT'ler** (ajan çalıştırmadı; sonuçlar PR açıklamasına yazılır, D32):
```sql
-- S1 market dağılımı
SELECT 'sp' t, market, count(*), count(*) FILTER (WHERE evaluated) ev, min(entry_time), max(entry_time) FROM signal_performance GROUP BY market
UNION ALL SELECT 'sc', market, count(*), NULL, min(scanned_at), max(scanned_at) FROM scan_cache GROUP BY market
UNION ALL SELECT 'fs', market, count(*), NULL, min(scored_at), max(scored_at) FROM future_scores GROUP BY market;
-- S2 nullability
SELECT table_name, is_nullable, column_default FROM information_schema.columns
WHERE table_schema='public' AND column_name='market' AND table_name IN ('signal_performance','scan_cache','future_scores');
-- S3 signal-stats etkisi (pencere yok, evaluated): tip başına ABD payı
SELECT signal_type, count(*) FILTER (WHERE market='US') us, count(*) toplam FROM signal_performance
WHERE evaluated GROUP BY 1 HAVING count(*) FILTER (WHERE market='US') > 0 ORDER BY 2 DESC;
-- S4 dynamicWinRate penceresi (90 gün): ABD satırı var mı + iki eşikle oran
SELECT market, count(*) FILTER (WHERE return_7d IS NOT NULL) n,
       count(*) FILTER (WHERE return_7d > 0.4) kazanc_04, count(*) FILTER (WHERE return_7d > 0.004) kazanc_0004
FROM signal_performance WHERE evaluated AND entry_time >= now() - interval '90 days' GROUP BY market;
-- S5 scan_cache sembol çakışması (.in('sembol') okuyucularında yanlış fiyat riski)
SELECT sembol, array_agg(market) FROM scan_cache GROUP BY sembol HAVING count(*) > 1;
-- S6 Günün seçimi havuzu + geçmişte ABD seçilmiş mi
SELECT market, count(*) FROM scan_cache WHERE confluence_score >= 65 GROUP BY market;
SELECT cache_key, explanation::jsonb->>'sembol' s FROM ai_cache WHERE cache_key LIKE 'gunun-secimi:%'
  AND explanation::jsonb->>'sembol' IN (SELECT sembol FROM scan_cache WHERE market='US' EXCEPT SELECT sembol FROM scan_cache WHERE market='BIST');
-- S7 BIST etiketli ABD sembolleri (scan_cache ABD satırları SİLİNMEDEN önce çalıştırılmalı)
SELECT count(*), count(*) FILTER (WHERE evaluated) FROM signal_performance WHERE market='BIST'
  AND sembol IN (SELECT sembol FROM scan_cache WHERE market='US' EXCEPT SELECT sembol FROM scan_cache WHERE market='BIST');
-- S8 AI portföy giriş geçmişi (birim hatası çıkarımını doğrulamak için)
SELECT entry_year, entry_week, count(*) FROM ai_portfolio_positions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
```

## İlke riskleri
- **İ2 / D2:** "En güvenilir sinyal" (yeni + eski Hisse Detay), `/backtesting` ve "Günün seçimi" BIST başlığı altında
  ABD verisi kullanıyor. Önlem: A sınıfı filtre. **Kullanıcıya görünen etki:** S3 > 0 ise karttaki oran ve
  "N geçmiş sinyale göre" sayısı değişir. `/backtesting` toplamları da değişir. S6 havuzunda ABD satırı varsa
  Günün seçimi adayları değişir. Kart 1000 satır tavanında rastgele kesildiği için önce/sonra kıyası gürültülü olur.
  Bu iş kartı **doğru** yapmaz, yalnız ABD karışımını kaldırır. Kartın kendisi gözlem kartı spec'iyle kalkıyor.
- **İ1:** Yeni karar etiketi, hedef ya da skor yok. `SICIL_DEFTERI`'nde (`lib/sicil.ts:77`) yalnız `fon-sert-dusus`
  var. Etkilenen hiçbir kural sicilli değil, bu iş sicil iddiası üretmez.
- **İ9 / motor:** AI portföy cron'ları PR-A ile gizli ama çalışmaya devam ediyor. Biriken veri
  "betimleyicidir, sicil değildir" (`lib/maintenance.ts` `aiPortfoyler` bloğu). `DENEY-DEFTERI.md`'de AI portföy ya da
  Kelly hipotezi yok, yani defter etkisi yok. **Kod okumasından çıkan ama S4/S8 olmadan iddia edilmeyen bulgu:**
  `return_7d` kesir olarak yazılıyor (`evaluate-engine.ts:96-98`). `weekly-picks:148` eşiği doğru (`> 0.004`), ama
  `ai-portfolio:89` ve `apex-portfolio:103` eşiği `> 0.4` (yani %40). Bu durumda ≥30 satır olduğunda `dynamicWinRate ≈ 0`
  çıkar, Kelly negatife düşer (`ai-portfolio-engine.ts:119`), `cappedSize < 1000` olur ve yeni pozisyon atlanır
  (`ai-portfolio:335`). Çıkarım doğruysa market filtresi `dynamicWinRate`'i pratikte değiştirmez (≈0 → ≈0).
  APEX'te değişken zaten okunmuyor. Filtre eklenir, eşik **bu işte düzeltilmez** (aşağıda müdür sorusu).
- **İ3:** D sınıfı izinler mevcut sessiz yedekleri değiştirmez, yeni yedek eklenmez.
- **D32:** Changelog ve PR metnindeki "ABD verisi karışıyordu" iddiası yalnız S1/S3/S6 çıktısı > 0 ise yazılır.
  Sonuç 0 ise metin "önleyici" olur ve kullanıcıya görünen düzeltme iddia edilmez.

## Müdür görüşü istenen noktalar
1. (borsa + istatistik) `dynamicWinRate` eşik hatası bu işte mi düzeltilsin, ayrı işte mi? **Önerim:** ayrı iş.
   Düzeltme pozisyon boyutunu ve AI portföyün giriş davranışını değiştirir (motor değişikliği). Portföy bakımda,
   biriken seri betimleyici. Ayrı spec'te önce/sonra ve S8 ile karara bağlansın.
2. (borsa) `signal-stats` market filtresi gözlem kartı spec'inden önce mi yayınlansın? **Önerim:** evet.
   Eski `HisseDetailClient:370` kart kalksa da aynı ucu tüketiyor ve iş S boyutlu.
3. (yazılım) `dev/eval-status` sayımları BIST'e mi daraltılsın? **Önerim:** evet, D2 Ek gereği aynı market kararı.

## Güvenlik yüzeyi (route → yetki sınıfı)
Yeni route yok, yetki değişmiyor. Değişen route'ların mevcut sınıfları: `signal-stats` herkese açık;
`backtesting` oturumlu + RL (`:97-110`); `scan-cache` herkese açık (anon istemci, envanter `:40`); `cron/*`,
`dev/*` `requireCron`. Bağımlılık, env ve DB şeması değişmiyor. Güvenlik denetçisi atlanabilir (gerekçe özete yazılır).

## Test planı (TDD: önce kırmızı)
- `lib/__tests__/market-filter.test.ts` (birim): sahte builder ile `bistOnly(q)` `.or` metodunu tam bir kez
  `'market.eq.BIST,market.is.null'` ile çağırır ve aynı builder'ı döner.
- `lib/__tests__/market-filter-kapsam.test.ts` (statik; tarama deseni `abd-izi.test.ts:28-52`, `app` + `lib`, `__tests__` hariç).
  Her `.from('signal_performance'|'scan_cache'|'future_scores')` eşleşmesi için pencere, `.from` satırından
  önceki 3 satırdan başlar, sonraki ilk `;` karakterine kadar sürer. Pencerede şunlardan biri bulunmalı:
  (a) `bistOnly(`, (b) yazma metodu (`.insert(` `.upsert(` `.update(` `.delete(`),
  (c) `// market-izin: ` + ≥10 karakter gerekçe. Mesaj dosya:satır listeler.
  Ek kurallar:
  - `market.eq.BIST,market.is.null` metni yalnız `lib/db/market-filter.ts`'te geçer.
  - `eq('market'` / `eq("market"` hiçbir yerde geçmez.
  - `bistOnly(` içeren pencerede ikinci bir `.or(` olmaz.
  - Boş geçmeyi önlemek için: taranan eşleşme ≥ 60 olmalı, `signal-stats`, `backtesting`, `cron/ai-portfolio`,
    `cron/apex-portfolio`, `cron/gunun-secimi` ve `scan-cache` dosyaları (a) kümesinde olmalı, izin sayısı tam 3 olmalı.
- Mevcut `evaluate-engine-market.test.ts` yeşil kalmalı (`.or` çağrısı aynı metinle sürer).

## Kabul ölçütleri
1. `lib/db/market-filter.ts` var ve `bistOnly` + `BIST_MARKET_OR` dışa açıyor. `grep -rn "market.eq.BIST,market.is.null" app lib --exclude-dir=__tests__`
   yalnız bu dosyayı döndürür. `grep -rn "eq('market'" app lib --exclude-dir=__tests__` boş döner.
2. A sınıfındaki 22 sorgunun (14 `signal_performance` + 8 `scan_cache`) her biri `bistOnly(` ile sarılı. `backtesting` sayım ve sayfa sorguları aynı filtreyi taşır (D2 Ek).
3. D sınıfı tam 3 yer `// market-izin:` gerekçesi taşır. C sınıfına dokunulmaz.
4. `npx tsc --noEmit`, `npm test` (iki yeni test dahil) ve `npm run build` yeşil.
5. Birim testi `bistOnly` çağrısının filtre metnini doğrular (ABD satırları sorgu düzeyinde elenir).
   Elle doğrulama: preview'da `/api/signal-stats` yanıtındaki `total_signals` toplamı ≤ S1'deki BIST evaluated sayısı.
6. `docs/MIMARI.md:46` yardımcıyı adıyla anar. Envanter `:184,188` satırları ✅ / 🔵 ile işaretlenir.
7. PR açıklamasında S1–S7 çıktıları ya da "kullanıcı henüz çalıştırmadı" yazar. Etki cümlesi bu çıktılara dayanır.

## Etkilenen dosyalar
Yeni: `lib/db/market-filter.ts`, `lib/__tests__/market-filter.test.ts`, `lib/__tests__/market-filter-kapsam.test.ts`.
Değişen (A+B+D, ~33 dosya): Kapsam tablosundaki route'lar + `lib/evaluate-engine.ts`. Belgeler: `docs/MIMARI.md`,
`docs/denetim/2026-12-mimari-envanteri.md`, `CLAUDE.md` "Güncel durum". Gerekirse `changelog.json` (aşağıda).

## Changelog
Koşullu `patch`, kategori `duzeltme`. Yalnız S3 ya da S6 > 0 ise yazılır, örnek metin: "Hisse detayındaki
sinyal kazanma oranlarına ve Backtesting sayfasına eski ABD kayıtları da karışıyordu; artık yalnız Borsa
İstanbul kayıtları sayılıyor." Sonuçlar 0 ise ya da S'ler çalıştırılmadıysa changelog yazılmaz (iç düzeltme, D32).

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. S1–S8 SELECT'lerini SQL Editor'da çalıştırıp sonuçları paylaşabilir misin? Changelog ve etki cümlesi bunlara
   bağlı. S7, `scan_cache` ABD satırları silinmeden **önce** çalışmalı.
2. S7 > 0 çıkarsa (BIST etiketli ABD satırları), bu satırlar için ne yapılsın: (a) kodda ek sembol dışlaması,
   (b) DB'de `market` düzeltmesi (migration'ı sen çalıştırırsın), (c) şimdilik kayda geçip bırakmak?
   **Önerim:** (b), ayrı küçük iş.
