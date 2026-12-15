# BIST-only okuyucular: `signal_performance` / `scan_cache` / `future_scores` market filtresi tek yardımcıda
> 2026-12-14 · Durum: ONAYLANDI rev 3.1 (iki müdür ONAY; kullanıcı onayı 2026-12-15) · İsteyen: mimari envanter PR-B tablosu "Öncelik yüksek" + M1 notu
> (`docs/denetim/2026-12-mimari-envanteri.md:184,188`) · Bağımlılık: PR-A (#20) ve PR-B (#21) merge'ünden sonra
> (dal `claude/bist-only-okuyucular`, `claude/abd-temizligi` üstünde; G-1 `requireCron` de bu dalın tabanında)
> Rev 2: borsa + yazılım müdürü DÜZELT (2026-12-14). Değişen bölümler: kapsam sınıfları (D artık filtreli),
> statik test tanımı, güvenlik, sıralama, SQL ekleri, changelog, kapsam dışı, açık sorular.
> Rev 3.1: tur 3 — borsa ONAY (Kabul 8 "öneri" eki), yazılım DÜZELT (dar): Kabul 9'a `/dashboard` ikinci tüketicisi,
> özet yardımcısı + birim testi, güvenlik istisnası (2026-12-14).
> Rev 3: tur 2 — borsa müdürü DÜZELT (dar), yazılım müdürü ONAY + notlar (2026-12-14). Değişen bölümler: backtesting
> sayfalama ("tamamı hedefleniyor"), `signal-tracker` yedeği (S10, Açık soru 4), S3b beş pencere + çalıştırma tarihi,
> statik test sınır tanımı + öz-test 7–9, Kabul 5/8/9, Sıralama 1, Changelog backtesting satırı, açık sorular.

## Amaç
PR-B ABD kodunu sildi. `signal_performance` içindeki eski `market='US'` satırları tarihçe olarak kalıyor
(`docs/specs/2026-12-14-abd-portfoy-temizligi.md:269`). `scan_cache` ve `future_scores` ABD satırlarının
silinmesi ise yalnız öneri, kullanıcı kararı bekliyor (`:265-268`). Market filtresi olmayan okuyucular
bu satırları BIST istatistiğine ve BIST seçimlerine katıyor. İş iki parça:
1. Her BIST okuyucusu market filtresini **tek bir yardımcıdan** (`bistOnly`) alır. Bugün filtre metni 12 satırda geçiyor:
   11 satır içi `.or('market.eq.BIST,market.is.null')` (10 dosya) + `firsatlar:53` yerel sabit **tanımı**; sabit 4 yerde
   kullanılıyor (`firsatlar:297,367,379,463`). Ayrıca 16 yerde (14 dosya) `.eq('market','BIST')` var (M1).
2. Statik test, bu üç tabloyu okuyan her `.from(...)` ifadesinde filtre ya da gerekçeli izin ister (D2 Ek).
Kimin için: Hisse Detay'daki sinyal oranları kartını, `/backtesting`'i ve eski `/dashboard`'daki "Günün seçimi"ni gören
yatırımcı. Bu yüzeylerde BIST başlığı altında ABD verisi görünmemeli (İ2). Bu iş bir **doğruluk düzeltmesi**, yeni iddia
içermiyor; oranları "güvenilir" yapmaz (aşağıda İ-riskleri).

## Bugün nasıl çalışıyor (dosya:satır)
> Satır numaraları HEAD `9662e28`'e göre (kod `82f5a8f`'e kadar değişmedi; aradaki commit'ler yalnız belge; rev 3'te
> eklenen alıntılar `82f5a8f`'te doğrulandı). PR-A/PR-B merge + rebase sonrası geliştirici yeniden doğrular (Sıralama).
- Yardımcı yok: `lib/db/` dizini yok. `docs/MIMARI.md:46` deseni metin olarak tarif ediyor.
- `app/api/signal-stats/route.ts:33-36`: `evaluated=true`, market filtresi yok, `order` ve `limit` yok (PostgREST tavanında
  sırasız ilk ≤1000 satır). `cutoff` (`:30-31`) hesaplanıyor ama sorguda kullanılmıyor. Tüketiciler:
  `components/new/HisseDetayScreen.tsx:262` → sinyal oranları kartı (hesap `:428-445`, görünüm `:644-658`) ve eski
  `app/hisse/[sembol]/HisseDetailClient.tsx:370`.
- `app/api/backtesting/route.ts:124-128` (sayım) ve `:137-145` (sayfalar): market filtresi yok. Sayım + `PAGE_SIZE=1000`
  ile pencerenin **tamamı hedefleniyor** (`:121-147`), ama tamamının tekrarsız geldiği garanti değil: sayfa sorgularında
  `.order()` yok ve `.range()` sayfaları ayrı istekler olarak paralel atılıyor (`:137-147`) → istekler arasında sıra sabit
  olmadığından sayfalar çakışabilir ya da satır atlanabilir. Sayım `direction` filtresi taşımıyor (`:144` yalnız sayfalara
  ekliyor → fazladan boş sayfa, kayıp değil). Kapsam dışı (aşağıda). Pencere `days` (varsayılan 90, tavan 730 — `:30-36`;
  arayüzde beş seçenek 30G/90G/180G/1Y/2Y `app/backtesting/page.tsx:513-518`). Tüketici: `app/backtesting/page.tsx:1207`.
- `app/api/cron/ai-portfolio/route.ts:79-92`: `dynamicWinRate` son 90 günün filtresiz satırlarından hesaplanıyor. Değer `:333` →
  `calcPositionSize(…, dynamicWinRate, 3.0, …)` (`lib/ai-portfolio-engine.ts:110-133`, yarım Kelly, tavan `MAX_POSITION_PCT=0.20`
  `:69`) yolundan pozisyon boyunu belirliyor. `app/api/cron/apex-portfolio/route.ts:93-106` aynı hesabı yapıyor ama değişken
  **hiç okunmuyor** (grep: yalnız `:93` ve `:104`).
- `scan_cache` filtresiz okuyucular: `cron/gunun-secimi:52-57` (eski `/dashboard` "Günün seçimi",
  `components/DashboardClient.tsx:213`; pick `ai_cache`'e `gunun-secimi:<gün>` anahtarıyla JSON yazılıyor `:36,158-164`),
  `cron/weekly-picks:81-86`, `app/api/scan-cache/route.ts:34-37`, `app/api/signal-tracker/route.ts:39` (`.in('sembol')`,
  `priceMap` aynı sembolde son gelen satırı alır `:42`).
- `app/api/sinyal-gecmisi/route.ts:74,96`: kullanıcının kendi satırları (`user_id` + `sembol`), market filtresi yok.
- `lib/evaluate-engine.ts:212-217` ölü işaretlemeyi bilerek filtresiz yapıyor (yorum `:209`). `:231` ve `:318` filtreli (PR-B).

## Kapsam / Kapsam dışı
**Kapsam: tam okuyucu listesi.** Kaynak: `grep -rnE "from\(\s*['\"\`](signal_performance|scan_cache|future_scores)" app lib components`.
Testler hariç **65** eşleşme (components'ta 0), dolaylı tablo adı kullanan sorgu yok. Listede DB fonksiyonu/view bulunmadı;
`supabase/migrations` tarandı. 65 = A 22 + B 31 + C 9 + D 3.

| Sınıf | Yerler | İşlem |
|---|---|---|
| A — filtresiz okuma, **yeni filtre** (22) | `signal_performance` (14): `signal-stats:34` · `backtesting:125,139` · `cron/ai-portfolio:83` · `cron/apex-portfolio:97` · `cron/weekly-picks:122,139` · `dev/eval-status:33,38,44,50,58,66` · `dev/repair-evaluations:55` — `scan_cache` (8): `cron/gunun-secimi:53` · `cron/weekly-picks:82` · `scan-cache:35` · `cron/ai-portfolio:149` · `cron/portfolio-alerts:73` · `apex-portfolio:43` · `ai-portfolio:43` · `weekly-picks:70` | `bistOnly(...)` eklenir |
| B — filtreli, **biçim taşıma** (31; davranış aynı*) | `.or(...)` satır içi 11 yer / 10 dosya: `signal-stats-summary:59`, `combo-stats:49`, `firsatlar-fundamentals:55`, `hisse-analiz:124`, `dev/scoring-ab:50`, `symbol-search:41`, `bugun:43`, `gecmis-firsatlar:91`, `movers:40`, `evaluate-engine:231,318`. `firsatlar:53` sabiti: 1 tanım (silinir) + 4 kullanım (`:297,367,379,463`). `.eq('market','BIST')` 16 yer / 14 dosya: `firsatlar:305,542`, `earnings-quality:41`, `long-term:78`, `cron/scan-cache:304`, `firsat-picks-evaluate:71`, `baby-picks-evaluate:61`, `news-catalyst:58`, `cron/apex-portfolio:135,146`, `smart-signal:44`, `baby-candidates:77`, `uzun-vade-firsatlar:186`, `yukselis-adaylari:66`, `screener:59`, `future-scores:17` | `bistOnly(...)`'ye çevrilir |
| C — yazma (filtre gerekmez) (9) | `cron/scan:126` (upsert+`select('id')`), `cron/scan-cache:269,340,354`, `evaluate-engine:213,295`, `dev/repair-evaluations:106` (`in('id')`), `signal-performance:72`, `future-score-runner:91`. Dokuzunda da yazma metodu `.from(...)`'un hemen arkasında (elle doğrulandı) | dokunulmaz, test yazma metodunu tanır |
| D — rev 1'deki izin adayları, **artık filtreli** (3) | `signal-tracker:39` (`scan_cache`) · `sinyal-gecmisi:74,96` (`signal_performance`) | `bistOnly(...)` eklenir; `// market-izin:` sayısı **0** |

**D sınıfı gerekçesi (yazılım müdürü, doğrulandı):** PR-B sonrası `scan_cache` ABD satırlarının `last_close`'u donmuş (tarama yok);
S5 çakışması varsa `signal-tracker` `priceMap`'i (`:42`) aynı sembolde son gelen satırı alır, yani BIST fiyatı yerine donmuş
ABD fiyatı gösterebilir. `sinyal-gecmisi`'nde filtre ayırt edici değil (kullanıcı satırlarını yazan `signal-performance` POST'u
`market` yazmıyor, varsayılan `'BIST'` alır `:71-87`), bu yüzden istisnaya gerek yok. `// market-izin: <gerekçe>` mekanizması
gelecekteki istisnalar için testte kalır.

**Yan etki (borsa müdürü tur 2, kodda doğrulandı):** filtre sonrası BIST `scan_cache`'te satırı olmayan her aktif takip kalemi
(eski ABD sembolü ya da tahtadan çıkmış BIST sembolü) `signal-tracker/route.ts:45` `?? t.last_price ?? t.entry_price` yedeğine
düşer. `signal_tracker.last_price` **hiçbir yerde yazılmıyor**: tabloya dokunan tek kod `signal-tracker/route.ts:28,69,106`;
`last_price` yalnız `:45`'te okunuyor ve `20260517_signal_tracker.sql:20`'de tanımlı. Yedek fiilen `entry_price` → `return_pct = 0`
(`:46-48`). `app/sinyal-takip/page.tsx:51-52` bu kalemi kaybedene sayar (`return_pct <= 0`), `:53-55` ortalamayı sıfıra çeker,
`:170` `entry_price`'ı "Güncel Fiyat" diye TL olarak gösterir, `:135,174-175` kırmızı "0.00%". Bugün (filtresiz) aynı kalem
donmuş ABD `last_close`'unu gösteriyor; filtre bunu sahte "değişim yok" değerine çevirir. Büyüklük S10 ile ölçülür:
**S10 = 0** → PR'a not yeterli. **S10 > 0** → (a) bu işte BIST fiyatı olmayan kalem için `current_price/return_pct = null`,
sayfada "fiyat yok", özet istatistikten (kazanan/kaybeden/ortalama) çıkarılır, dürüstlük denetçisi de çalışır; ya da (b) kullanıcı
mevcut davranışı açıkça kabul eder. Karar Açık soru 4.

\* **B sınıfı dipnotu (`.eq` → `.or`).** Fark yalnız `market IS NULL` satırlarında doğar. 16 `.eq` yerinin 13'ü `scan_cache`
(market PK parçası, `20260522_scan_cache_market.sql:26`, NULL olamaz), 1'i `future_scores` (`20260523_future_scores.sql:6` NOT NULL)
→ davranış aynı. Yalnız 2'si `signal_performance`: `cron/scan-cache:304` ve `news-catalyst:58` — bunlar S2'ye bağlı.
`20260602_signal_performance_market.sql:7` NOT NULL tanımlıyor; `20260603_signal_performance_market.sql:8-9` NOT NULL'suz ikinci
bir `ADD COLUMN IF NOT EXISTS` içeriyor ama `:12-14` NULL'ları `'BIST'` ile dolduruyor ve varsayılan `'BIST'`. Kolon NULL
olabilse bile: `news-catalyst:58` NULL satırı (eski BIST) okumaya alır; `scan-cache:304` NULL satırı "mevcut" sayarsa insert yerine
update yapar (`:321-331`) — ikisi de zararsız. 11 `.or` yeri ve firsatlar sabiti zaten aynı metni kullanıyor. **S2 kayıt amaçlıdır,
engel değildir.**

**Kapsam dışı (ayrı iş, envanter maddesi olarak kalır):**
- `signal-stats` ölü `cutoff`, 1000 satır tavanı, `lib/edge-engine.ts` D1 çift çevirme (envanter `:34`, yol haritası madde 5).
  Kartın kendisi zaten `docs/specs/2026-12-13-hisse-detay-gozlem-karti.md:175-178` ile kaldırılıyor.
- `dynamicWinRate` eşiği — **D14'ün eksik uygulanması** (`cron/ai-portfolio:89`, `cron/apex-portfolio:103`; yeni D-dersi değil).
  Ayrı spec; kapsamı: eşik + sabit `avgRR = 3.0` (`cron/ai-portfolio:333`) + sicilsiz Kelly (İ1/İ9). Eşik tek başına `0.004`'e
  çekilirse, ölçülen ~%46 kazanan oranıyla (`lib/maintenance.ts:50-52`) yarım Kelly `(3·0,46−0,54)/3·0,5 ≈ %14` pozisyon açar
  (çarpanlarla ~%8–17, tavan %20). APEX'te değişken okunmuyor (`:93-106`) → M7 ölü kod. Bu işte yalnız
  `lib/maintenance.ts`'e yorum satırı eklenir (Etkilenen dosyalar).
- `sinyal-gecmisi` D1 çift çevirme: `:87-89` ve `:106-107` düşüş sinyalinde `return_7d < 0`'ı başarı sayıyor; `return_7d` zaten
  yön düzeltmeli (`evaluate-engine.ts:93-99`) → düşüş sinyallerinde başarı/başarısızlık ters. Komisyon da düşülmüyor. Tüketici eski
  `HisseDetailClient.tsx:1409` (`components/SinyalGecmisi.tsx`). Bu iş yalnız market filtresini ekler.
- `signal-performance` POST: `onConflict: 'sembol,signal_type,entry_time'` (`:85`) 3 kolon, oysa `20260602_…:15-16` kısıtı 4 kolona
  çevirdi → eşleşen kısıt olmadığından upsert 42P10 vermeli (muhtemelen her çağrı 500). Ayrıca oturumlu kullanıcı service-role
  ile global `signal_performance`'a kendi `entry_price/direction`'ıyla satır yazabiliyor; bu satırlar `user_id` taşısa da global
  okuyucular `user_id` filtrelemiyor (`signal-performance/route.ts:71-87`, ölü istemci `lib/performance.ts:24-34`). S9 doğrular.
  Mevcut envanter: mimari `:17,:33`, güvenlik G2/G4 maddesi (`docs/denetim/2026-12-guvenlik-envanteri.md:53`), yol haritası G-2.
- `backtesting` sayfalama doğruluğu: `.order()`suz paralel `.range()` sayfaları çakışabilir/atlayabilir (`:137-147`); sayım
  (`:124-128`) `direction` filtresiz; PostgREST `max_rows` < 1000 ise her sayfa kesilir. Bu iş yalnız sayım + sayfalara aynı
  `bistOnly(...)`'yi ekler. Mimari envanter (bist-only notları tablosu).
- `community/posts:44` kaçışsız `q` → `.or(...)` (PostgREST filtre enjeksiyonu; önceden var, farklı tablo). Güvenlik envanteri.
- Sınırsız `select`'ler / Supabase `max_rows` (envanter `:36`). `gunun-secimi`'nin giriş/stop/hedef sunumu (İ1).
- `signal-tracker` fiyat yedeği (`:45`, İ3): **S10 > 0 ve kullanıcı (a)'yı seçerse bu işe girer** (yukarıdaki yan etki
  paragrafı, Kabul 9); aksi halde kapsam dışı, PR'a not.
- DB'deki ABD satırlarının silinmesi (kullanıcı kararı, PR-B spec `:265-269`).

## Tek yardımcı tasarımı
Yeni dosya `lib/db/market-filter.ts` (~15 satır, saf):
```ts
export const BIST_MARKET_OR = 'market.eq.BIST,market.is.null' as const
/** BIST okuyucuları için tek market filtresi (D2). `.from(...)` ifadesini sarar. */
export function bistOnly<Q extends { or(filters: string): Q }>(q: Q): Q { return q.or(BIST_MARKET_OR) }
```
- Biçim `.or(...)` olarak seçildi, çünkü `docs/MIMARI.md:46` bunu tarif ediyor ve S2 NULL gösterirse güvenli kalıyor. Aynı
  sorguda ikinci bir `.or(` yok. Repo genelinde başka `.or(` yalnız `community/posts:44`'te, o da farklı tablo. Test bu çakışmayı yasaklar.
- `bistOnly` her zaman `.from(...)` zincirini **sarar** (statik test bunu arar): `bistOnly(sb.from('scan_cache').select(...))`.
  `let query = ...; query = query.eq('market', ...)` biçimindeki yerler (`screener:59`, `gecmis-firsatlar:91`, `future-scores:17`)
  kurulumda sarılır: `let query = bistOnly(sb.from('scan_cache').select(...))`.
- `firsatlar:53` yerel sabiti silinir, import edilir. `docs/MIMARI.md:46` satırına "`lib/db/market-filter.ts` `bistOnly()`" eklenir.

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| `signal_performance.market` | tablo kolonu | Var | `20260602_signal_performance_market.sql:7`, `20260603_…:8` |
| `signal_performance.user_id`, `created_at` | tablo kolonu | Var | `20260224_signal_performance.sql:5,17` (S9) |
| `scan_cache.market` | tablo kolonu (PK parçası) | Var | `20260522_scan_cache_market.sql:6,26` |
| `future_scores.market` | tablo kolonu (varsayılan `'US'`) | Var | `20260523_future_scores.sql:6` |
| `ai_cache.cache_key`, `explanation` (text, JSON) | tablo kolonu | Var | `20260315_ai_cache.sql:9-10`; yazan `cron/gunun-secimi:158-164` (`sembol` anahtarı `:137-138`) |
| `ai_portfolio_decisions.year/week_number/action` | tablo kolonu | Var | `20260507_ai_portfolio.sql:68-71`; yazan `cron/ai-portfolio:375,390` |
| `ai_portfolio_history.opened_this_week` | tablo kolonu | Var | `20260507_ai_portfolio.sql:61`; yazan `cron/ai-portfolio:418` |
| `ai_portfolio_positions.entry_year/entry_week` | tablo kolonu | Var | `20260507_ai_portfolio.sql:15-16` |
| `weekly_picks.year/week_number` | tablo kolonu | Var | `20260506_weekly_picks.sql:10-11` |
| `signal_tracker.user_id/sembol/entry_price/is_active` | tablo kolonu | Var | `20260517_signal_tracker.sql:7-8,12,17` (`is_active` `DEFAULT true`, NOT NULL değil; route `.eq('is_active', true)` `signal-tracker/route.ts:31`) |
| `signal_tracker.last_price` | tablo kolonu | Var, **yazanı yok** | tanım `20260517_signal_tracker.sql:20`; tek kullanım okuma `signal-tracker/route.ts:45` |
| Canlıda BIST fiyatı olmayan aktif takip kalemi | — | **Bilinmiyor** | S10 |
| Canlıda ABD satır sayıları / son tarihler | — | **Bilinmiyor** (sorgu koşulmadı) | S1, S3, S3b |
| `market` NOT NULL mı (canlı) | `information_schema` | **Bilinmiyor** | S2 (kayıt amaçlı) |
| BIST etiketli ABD satırları (`0603` backfill riski) | — | **Bilinmiyor** | S7/S7b; `scripts/sicil-olcum/signal_performance.sql` aynı riski `us_only` ile dışlıyor |
| Eski `gunun-secimi` satırları duruyor mu | `ai_cache` | **Bilinmiyor** | kodda silen yok (grep `from('ai_cache')` + `.delete(` = 0); DB tarafı S6b ile görülür |
| PostgREST `max_rows` | Supabase API ayarı | **Bilinmiyor** | SQL ile görülmez, kullanıcı panelden bakar |

**Kullanıcının SQL Editor'da çalıştıracağı SELECT'ler** (ajan çalıştırmadı; sonuçlar PR açıklamasına yazılır, D32).
**S5, S6b, S7 ve S7b `scan_cache` ABD satırları silinmeden ÖNCE çalışmalı** (ABD sembol kümesi oradan çıkarılıyor).
```sql
-- S1 market dağılımı
SELECT 'sp' t, market, count(*), count(*) FILTER (WHERE evaluated) ev, min(entry_time), max(entry_time) FROM signal_performance GROUP BY market
UNION ALL SELECT 'sc', market, count(*), NULL, min(scanned_at), max(scanned_at) FROM scan_cache GROUP BY market
UNION ALL SELECT 'fs', market, count(*), NULL, min(scored_at), max(scored_at) FROM future_scores GROUP BY market;
-- S2 nullability (kayıt amaçlı)
SELECT table_name, is_nullable, column_default FROM information_schema.columns
WHERE table_schema='public' AND column_name='market' AND table_name IN ('signal_performance','scan_cache','future_scores');
-- S3 signal-stats etkisi (pencere yok, evaluated): tip başına ABD payı → Hisse detay changelog koşulu
SELECT signal_type, count(*) FILTER (WHERE market='US') us, count(*) toplam FROM signal_performance
WHERE evaluated GROUP BY 1 HAVING count(*) FILTER (WHERE market='US') > 0 ORDER BY 2 DESC;
-- S3b backtesting etkisi: arayüzdeki beş pencerenin hepsi (page.tsx:513-518) → Backtesting changelog koşulu.
--     ÇALIŞTIRMA TARİHİ PR'a yazılır: pencereler kayar. ABD taraması ~2026-05-21 (87bc1bd, scan_cache) / ~2026-06-02
--     (fddbf62, signal_performance yazımı) – 2026-06-26 (e5bcfb2, scan-us vercel.json'dan çıktı) arasında çalıştı
--     (bu commit'ler eski tarih zincirinde; HEAD'in kökü 2a256af 2026-09-09, onun vercel.json'unda scan-us yok)
--     → d180 ~2026-12-23'ten sonra 0 olur.
SELECT now()::date calisma_tarihi,
       count(*) FILTER (WHERE entry_time >= now() - interval '30 days')  d30,
       count(*) FILTER (WHERE entry_time >= now() - interval '90 days')  d90,
       count(*) FILTER (WHERE entry_time >= now() - interval '180 days') d180,
       count(*) FILTER (WHERE entry_time >= now() - interval '365 days') d365,
       count(*) FILTER (WHERE entry_time >= now() - interval '730 days') d730,
       min(entry_time), max(entry_time)
FROM signal_performance WHERE market='US' AND evaluated;
-- S4 dynamicWinRate penceresi (90 gün): ABD satırı var mı + iki eşikle oran
SELECT market, count(*) FILTER (WHERE return_7d IS NOT NULL) n,
       count(*) FILTER (WHERE return_7d > 0.4) kazanc_04, count(*) FILTER (WHERE return_7d > 0.004) kazanc_0004
FROM signal_performance WHERE evaluated AND entry_time >= now() - interval '90 days' GROUP BY market;
-- S5 scan_cache sembol çakışması (.in('sembol') okuyucularında yanlış fiyat riski, signal-tracker)
SELECT sembol, array_agg(market) FROM scan_cache GROUP BY sembol HAVING count(*) > 1;
-- S6a Günün seçimi aday havuzu (gunun-secimi:55 eşiği; zaman filtresi yok → donmuş ABD satırları havuzda kalır)
SELECT market, count(*) FROM scan_cache WHERE confluence_score >= 65 GROUP BY market;
-- S6b geçmişte ABD sembolü seçilmiş mi (MATERIALIZED: ::jsonb dönüşümü LIKE süzmesinden önce başka satırlarda değerlenmesin)
WITH g AS MATERIALIZED (SELECT cache_key, explanation FROM ai_cache WHERE cache_key LIKE 'gunun-secimi:%')
SELECT cache_key, explanation::jsonb->>'sembol' s FROM g
WHERE explanation::jsonb->>'sembol' IN (SELECT sembol FROM scan_cache WHERE market='US' EXCEPT SELECT sembol FROM scan_cache WHERE market='BIST');
-- S7 BIST etiketli ABD sembolleri
SELECT count(*), count(*) FILTER (WHERE evaluated) FROM signal_performance WHERE market='BIST'
  AND sembol IN (SELECT sembol FROM scan_cache WHERE market='US' EXCEPT SELECT sembol FROM scan_cache WHERE market='BIST');
-- S7b bugünkü BIST taramasında olmayan BIST etiketli semboller
-- (NOT: borsadan çıkmış/adı değişmiş gerçek BIST sembollerini de sayar; S7 ile birlikte okunur)
SELECT count(*) FROM signal_performance WHERE market='BIST' AND sembol NOT IN (SELECT sembol FROM scan_cache WHERE market='BIST');
-- S8 AI portföy giriş geçmişi (birim hatası çıkarımı için; S8 TEK BAŞINA birim hatasını kanıtlamaz:
--    pozisyon MIN_ENTRY_SCORE (ai-portfolio:331), nakit/health tavanı (:334-335) ve fiyat kapısıyla da atlanır; S4 ile okunur)
SELECT entry_year, entry_week, count(*) FROM ai_portfolio_positions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
SELECT year, week_number, count(*) FILTER (WHERE action='BUY') buy FROM ai_portfolio_decisions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
SELECT year, week_number, opened_this_week, position_count FROM ai_portfolio_history ORDER BY year DESC, week_number DESC LIMIT 12;
SELECT year, week_number, count(*) picks FROM weekly_picks GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
-- S9 kullanıcı POST'uyla yazılmış satırlar (signal-performance POST çalışıyor mu / global istatistiğe karışıyor mu)
SELECT count(*), max(created_at) FROM signal_performance WHERE user_id IS NOT NULL;
-- S10 signal-tracker: BIST fiyatı olmayan aktif takip kalemleri (filtre sonrası entry_price yedeğine → %0 düşecekler;
--     tahtadan çıkmış BIST sembollerini de sayar). scan_cache ABD satırlarının silinmesinden bağımsız.
SELECT count(*), count(DISTINCT user_id) FROM signal_tracker
WHERE is_active AND sembol NOT IN (SELECT sembol FROM scan_cache WHERE market='BIST');
```

## İlke riskleri
- **İ2 / D2:** Hisse detayındaki sinyal oranları (yeni + eski Hisse Detay), `/backtesting` ve eski `/dashboard` "Günün seçimi"
  BIST başlığı altında ABD verisi kullanıyor. Önlem: A + D sınıfı filtre. **Kullanıcıya görünen etki yüzey yüzey ayrı:**
  - Hisse detay: `signal-stats` sırasız 1000 satır tavanında okuyor; ABD satırları örnekleme girip girmediği belirsiz →
    S3 > 0 ise etki "karışabiliyordu". Önce/sonra kıyası gürültülü olur.
  - Backtesting: pencerenin tamamı hedefleniyor (`backtesting:121-147`; sırasız paralel sayfalar yüzünden tamamı garanti
    değil, kapsam dışı madde) → S3b ilgili pencerede > 0 ise etki "karışıyordu".
  - Günün seçimi: S6a'da ABD satırı varsa aday havuzuna giriyordu ("karışabiliyordu"); S6b > 0 ise ABD sembolü seçilmiş ("karışıyordu").
  Bu iş oranları **doğru** ya da **güvenilir** yapmaz, yalnız ABD karışımını kaldırır; kart gözlem kartı spec'iyle kalkıyor.
  Hiçbir metin "artık güvenilir" ima etmez.
- **İ1:** Yeni karar etiketi, hedef ya da skor yok. `SICIL_DEFTERI`'nde (`lib/sicil.ts:77`) yalnız `fon-sert-dusus` var.
  Etkilenen hiçbir kural sicilli değil, bu iş sicil iddiası üretmez. Changelog'da karar adı taşıyan kart adı ("En güvenilir
  sinyal") öne çıkarılmaz; nötr "hisse detayındaki sinyal oranları" yazılır.
- **İ9 / motor:** AI portföy cron'ları PR-A ile gizli ama çalışmaya devam ediyor. Biriken veri "betimleyicidir, sicil değildir"
  (`lib/maintenance.ts:31-32`). `DENEY-DEFTERI.md`'de AI portföy ya da Kelly hipotezi yok. **Kod okumasından çıkan ama S4/S8
  olmadan iddia edilmeyen bulgu (D14'ün eksik uygulanması):** `return_7d` kesir olarak yazılıyor (`evaluate-engine.ts:93-99`).
  `weekly-picks:148` eşiği doğru (`> 0.004`), ama `ai-portfolio:89` ve `apex-portfolio:103` eşiği `> 0.4` (yani %40). Bu durumda
  ≥30 satır olduğunda `dynamicWinRate ≈ 0` çıkar, Kelly negatife düşer (`ai-portfolio-engine.ts:119`), `cappedSize < 1000` olur ve
  yeni pozisyon atlanır (`ai-portfolio:335`). Çıkarım doğruysa market filtresi `dynamicWinRate`'i pratikte değiştirmez (≈0 → ≈0).
  Eşik **bu işte düzeltilmez** (kapsam dışı; R/R + Kelly ile ayrı spec). Hata döneminin portföy serisinin performans olarak
  gösterilmemesi **borsa müdürü önerisidir**; karar D14 spec'inde kullanıcı onayına gider. Bu işte yalnız `lib/maintenance.ts`
  yorumunda ön koşul olarak not edilir (Kabul 8).
- **İ3:** Yeni yedek eklenmez. Ama filtre, `signal-tracker`'da BIST fiyatı olmayan kalemi mevcut sessiz yedeğe düşürür ve
  `last_price` hiç yazılmadığından yedek fiilen `entry_price` olur → sahte "%0 değişim", kaybeden sayımı, ortalamayı sıfıra çekme
  (D sınıfı yan etki paragrafı). Önlem S10'a bağlı: 0 → not; > 0 → (a) `null` + "fiyat yok" + özetten çıkar (bu işte, dürüstlük
  denetçisi çalışır) ya da (b) kullanıcının açık kabulü (Açık soru 4).
- **D32:** Changelog ve PR metnindeki her etki cümlesi ilgili S çıktısına bağlıdır (Changelog bölümü). Çıktı 0 ise ya da S'ler
  çalıştırılmadıysa o yüzey için kullanıcıya görünen düzeltme iddia edilmez.

## Müdür kararları (rev 1 soruları, 2026-12-14)
1. `dynamicWinRate` eşiği: **ayrı iş** (iki müdür). Kapsamı eşik + `avgRR` + sicilsiz Kelly; bu işte yalnız yorum satırı.
2. `signal-stats` filtresi gözlem kartı spec'inden önce yayınlanır (eski `HisseDetailClient:370` aynı ucu tüketiyor).
3. `dev/eval-status` BIST'e daraltılır (yazılım müdürü onayladı): değerlendirme motoru yalnız BIST'i işliyor
   (`evaluate-engine:231,318`), `dev/repair-evaluations` filtresi de D2 Ek ile tutarlı.

## Güvenlik yüzeyi (route → yetki sınıfı)
Yeni route yok, yetki değişmiyor. Değişen route'ların mevcut sınıfları (güvenlik envanteri route tablosu): `signal-stats` HA;
`backtesting` OG + RL (`:97-110`); `scan-cache` HA (anon istemci, mimari envanter `:40`); `signal-tracker`, `sinyal-gecmisi` SÖ;
`cron/*`, `dev/*` CR/DH (`requireCron`, ilk deyim). Bağımlılık, env ve DB şeması değişmiyor.
**Kısa güvenlik denetimi yapılır** (rev 1'deki "atlanabilir" kaldırıldı): diff'te route dosyalarında yalnız import satırı ve
`bistOnly(` sarmalaması değişmiş olmalı; `requireCron`/`getUser`/RL satırları ve hata metinleri değişmemiş olmalı.
Kullanıcı açık izin verirse atlanır ve bu, kullanıcı özetinde yazılır (Açık soru 3).
**İstisna (Kabul 9 uygulanırsa):** `signal-tracker/route.ts` GET diff'i bilinçli olarak "yalnız import + `bistOnly(`" kuralının
dışındadır; tam incelenir (`getUser`/`user_id`/401 satırları değişmemeli) ve bu durumda güvenlik denetimi atlanamaz.
Changelog'a hangi yüzeyden satır girerse girsin dürüstlük denetçisi metni görür (CLAUDE.md: metin değiştiyse dürüstlük).

## Test planı (TDD: önce kırmızı)
- `lib/__tests__/market-filter.test.ts` (birim): sahte builder ile `bistOnly(q)` `.or` metodunu tam bir kez
  `'market.eq.BIST,market.is.null'` ile çağırır ve aynı builder'ı döner.
- `lib/__tests__/market-filter-kapsam.test.ts` (statik). Denetim saf bir fonksiyondur (`denetle(kaynak: string): Bulgu[]`), dosya
  metninin **tamamı** üzerinde çalışır (satır satır değil):
  - **Kapsam:** `lib/__tests__/abd-izi.test.ts:17` `KAPSAM` ile aynı değerler (`app`, `components`, `lib`, `middleware.ts`,
    `next.config.mjs`, `vercel.json`; `__tests__`, `node_modules`, `.next`, `.d.ts` hariç; uzantı `:18`). Gezici kopyası mimari
    envanter `:41` "tek gezici" maddesine eklenir.
  - **Eşleşme:** `/\.from\(\s*(['"`])(signal_performance|scan_cache|future_scores)\1\s*\)/g` — tek/çift tırnak, backtick ve
    `.from(` sonrası satır kırma tanınır.
  - **Sınır `.from`:** yalnız string literal argümanlı `.from('<herhangi tablo>')` çağrısı sınır sayılır
    (`/\.from\(\s*(['"`])[^'"`\n]*\1\s*\)/`). `Array.from(` ve literal olmayan argümanlı `.from(` sınır **sayılmaz**
    (ör. `backtesting/route.ts:137`, `firsatlar/route.ts:468,543` — üçü de pencere içinde kalır). Bir sınır `.from(...)`'un
    **sonu** o çağrının kendi kapanış parantezidir (zincirin sonu değil).
  - **Pencere:** başlangıç = max(`.from` satırından 2 satır öncesinin başı, önceki `;`'den ya da önceki sınır `.from(...)`'un
    sonundan sonraki konum); bitiş = min(`.from(...)`'tan sonraki ilk `;`, sonraki sınır `.from(`'un başı, `.from` satırından
    15 satır sonrasının sonu).
  - **Geçme koşulu** (biri yeterli):
    (a) pencerede `.from(`'dan önce bir `bistOnly(` var ve onun parantezi `.from(` konumunda hâlâ açık (parantez derinliği ile;
    Promise.all/sıkışık kodda komşu ifadenin kapanmış `bistOnly(...)`'ı sayılmaz);
    (b) yazma: `.from(...)`'un kapanış parantezinden sonra boşluk/satır sonu atlanınca gelen ilk zincir halkası `.insert(`,
    `.upsert(`, `.update(` ya da `.delete(` (başka nesnedeki `.delete(`/`.update(` sayılmaz);
    (c) pencerede `// market-izin: ` + ≥10 karakter gerekçe.
    Mesaj dosya:satır listeler ve "`.from(...)` zincirini `bistOnly(` ile sar" der.
  - **Ek kurallar (repo geneli, kapsam dosyalarında):**
    - `market.eq.BIST,market.is.null` metni yalnız `lib/db/market-filter.ts`'te geçer.
    - Yasak: `/\.eq\(\s*['"`]market['"`]/`, `/\.filter\(\s*['"`]market['"`]/`, `/\.match\(\s*\{[^}]*\bmarket\b/`.
    - `bistOnly(` geçen pencerede ikinci bir `.or(` olmaz.
  - **Boş geçmeyi önleme:** taranan eşleşme ≥ **40** (bugün 65); `signal-stats`, `backtesting`, `cron/ai-portfolio`,
    `cron/apex-portfolio`, `cron/gunun-secimi`, `scan-cache`, `signal-tracker`, `sinyal-gecmisi` dosyaları (a) kümesinde;
    izin sayısı sabit `IZIN_SAYISI = 0`'a eşit (yeni izin bu sabitin bilinçli değişimini gerektirir).
  - **Öz-test (fixture'lı, satır içi dizgeler):** `denetle()` şu girdilerde beklenen sonucu verir —
    1. Promise.all kardeşi: ilk eleman `bistOnly(supabase.from('signal_performance')…)`, ikinci `supabase.from('scan_cache')…`
       (araya `;` yok) → yalnız ikinci bulgu.
    2. Noktalı virgülsüz dosya: `let query = sb.from('future_scores').select('*')` ve 20 satır sonra başka bir sorguda
       `bistOnly(` → bulgu (15 satır sınırı).
    3. Ardışık iki ifade: `const a = await bistOnly(sb.from('scan_cache').select('x'))` + sonraki satırda
       `const b = await sb.from('scan_cache').select('y')` (noktalı virgüllü ve virgülsüz iki varyant) → yalnız `b` bulgu.
    4. Yazma: `.from('scan_cache')\n  .upsert(rows)` → geçer; `sb.from('scan_cache').select('*'); map.delete(k)` → bulgu.
    5. Çok satırlı sarma: `bistOnly(\n  supabase\n    .from("scan_cache")` ve `.from(\n  \`signal_performance\`\n)` → eşleşir ve geçer.
    6. Yasak kalıplar: `.eq("market", 'BIST')`, `.filter('market','eq','BIST')`, `.match({ market: 'BIST' })` → bulgu.
    7. Parantez kuralı, aynı ifade: `Promise.all([bistOnly(qA), sb.from('scan_cache').select('y')])` → bulgu (`bistOnly(`
       pencerede ama `.from(` konumunda kapanmış).
    8. Parantez kuralı, noktalı virgülsüz ardışık satırlar: `const q1 = bistOnly(base)\nconst q2 = sb.from('scan_cache').select('y')`
       → bulgu.
    9. Sınır tanımı: `Array.from({ length: n }, (_, i) => {\n  let q = bistOnly(supabase\n    .from('signal_performance')` → geçer
       (`Array.from(` sınır sayılmaz, pencereyi kesmez).
- Mevcut `evaluate-engine-market.test.ts` yeşil kalmalı (`.or` çağrısı aynı metinle sürer).

## Kabul ölçütleri
1. `lib/db/market-filter.ts` var ve `bistOnly` + `BIST_MARKET_OR` dışa açıyor. `grep -rn "market.eq.BIST,market.is.null" app lib components --exclude-dir=__tests__`
   yalnız bu dosyayı döndürür. `grep -rnE "\.eq\(\s*['\"]market" app lib components --exclude-dir=__tests__` boş döner.
2. A sınıfındaki 22 sorgu (14 `signal_performance` + 8 `scan_cache`) ve D sınıfındaki 3 sorgu (`signal-tracker:39`,
   `sinyal-gecmisi:74,96`) — toplam 25 — `bistOnly(` ile sarılı. `backtesting` sayım ve sayfa sorguları aynı filtreyi taşır (D2 Ek).
3. Kodda `// market-izin:` yorumu **0**; statik test `IZIN_SAYISI = 0`'ı doğrular, mekanizma testte durur. C sınıfına dokunulmaz.
4. `npx tsc --noEmit`, `npm test` (iki yeni test + öz-test fixture'ları dahil) ve `npm run build` yeşil.
5. Kanıt: birim testi (`bistOnly` filtre metni) + statik test (her okuyucu sarılı). S3 çıktısı ya da "kullanıcı henüz
   çalıştırmadı" bağlam olarak PR'a yazılır. İsteğe bağlı elle kontrol: preview'da `/api/signal-stats` yanıtında S5/S7'de görülen yalnız-ABD sembolleri yok.
6. `docs/MIMARI.md:46` yardımcıyı adıyla anar. Envanter `:184,188` satırları ✅ / 🔵 ile işaretlenir.
7. PR açıklamasında S1–S10 (S3b beş pencere + çalıştırma tarihi, S6a/b, S7b dahil) çıktıları ya da "kullanıcı henüz
   çalıştırmadı" yazar. Etki cümleleri bu çıktılara yüzey yüzey dayanır (Changelog).
8. `lib/maintenance.ts` `aiPortfoyler` yorum bloğunda `:36` ("Teknik ön koşul: …") satırının altına tek satır eklenir:
   `Ek ön koşul (D14): eşik + R/R/Kelly ayrı spec'i; hata dönemi serisi performans olarak gösterilmez (öneri; D14 spec'inde onaylanır).` PR-A'nın yazdığı
   satırlara (`:24-36`) dokunulmaz. Yalnız yorum, davranış değişmez.
9. **Yalnız S10 > 0 ve kullanıcı (a)'yı seçerse:** `/api/signal-tracker` GET, BIST `scan_cache`'te fiyatı olmayan aktif kalem için
   `current_price: null, return_pct: null` döner; fiyatı olan kalem için bugünkü hesap aynı (test: sahte veriyle biri BIST fiyatlı,
   biri fiyatsız iki kalem → `[sayı, null]`). `last_price` hiç yazılmadığından `?? t.last_price ?? t.entry_price` yedek zinciri
   kalkar. `/sinyal-takip` fiyatsız kalemde "Güncel Fiyat" yerine "fiyat yok", "Değişim" yerine "—" gösterir, kırmızı/yeşil renk
   almaz; kazanan/kaybeden/ortalama (`page.tsx:51-55`) yalnız fiyatı olan kalemlerden hesaplanır. **İkinci tüketici:**
   oturumlu `/dashboard` da aynı route'u okur (`components/DashboardClient.tsx:221`; tip `:155-156` `number`, kullanım `:548`
   `return_pct >= 0`, `:572` `return_pct.toFixed(1)`) — tip nullable olur, fiyatsız kalemde "—" gösterilir, renk verilmez
   (aksi halde `null.toFixed` kartı çökertir). Özet hesabı saf bir yardımcıya taşınır ve birim testi yazılır (fiyatsız kalem
   kazanan/kaybeden/ortalamaya girmez); iki sayfa da bu yardımcıyı kullanır. Görünüm oturumlu UI doğrulaması ister
   (`E2E_EMAIL/E2E_PASSWORD` ya da Vercel preview; ikisi de yoksa "DOĞRULANAMADI" yazılır). Dürüstlük denetçisi çalışır;
   güvenlik denetimi bu durumda atlanamaz (Güvenlik yüzeyi).
   S10 = 0 ise ya da (b) seçilirse bu madde uygulanmaz; S10 sonucu (ve (b)'de kullanıcının kabulü) PR'a yazılır.

## Sıralama
1. PR-A (#20) ve PR-B (#21) merge → bu dal `git rebase --onto main <eski PR-B ucu>` ile taşınır (bugün PR-B ucu `397e072`;
   squash merge sonrası PR-A/PR-B/G-1 yığını yeniden oynatılmaz, yalnız bu dalın kendi commit'leri taşınır) → bu spec'teki
   **tüm satır numaraları yeniden doğrulanır** (Kapsam tablosu, A/B/C/D).
2. S5, S6b, S7, S7b kullanıcı tarafından `scan_cache` ABD satırları silinmeden **önce** çalıştırılır. S10 geliştirme başlamadan
   önce gerekir (Kabul 9 kapsama girip girmediğini belirler).
3. Faz 1 güvenlik işi koordinasyonu: G-1 (`requireCron`) bu dalın tabanında (`claude/g1-cron-kapisi` HEAD'in atası). G-1 ayrı PR
   olarak farklı biçimde (ör. squash) merge edilirse rebase'te `cron/*`/`dev/*` route'larının import bloğunda çakışma beklenir;
   bu iş guard satırlarına dokunmaz, çözümde guard `main`'deki haliyle kalır. Faz 1'in sonraki adımları (`requireApiKey`, RLS)
   aynı dosyalara dokunursa önce merge olan diğerini rebase eder.
4. Commit'ler ayrı: (i) yardımcı + birim testi, (ii) A sınıfı, (iii) D sınıfı (+ Kabul 9 uygulanacaksa ayrı commit: test önce,
   sonra `signal-tracker` + özet yardımcısı + `sinyal-takip` + `DashboardClient`), (iv) B sınıfı (biçim, davranış aynı), (v) statik test + öz-test, (vi) belgeler +
   `lib/maintenance.ts` yorumu.

## Etkilenen dosyalar
Yeni: `lib/db/market-filter.ts`, `lib/__tests__/market-filter.test.ts`, `lib/__tests__/market-filter-kapsam.test.ts`.
Değişen (A+B+D, ~35 dosya): Kapsam tablosundaki route'lar + `lib/evaluate-engine.ts`; `lib/maintenance.ts` (yalnız yorum).
Koşullu (Kabul 9, S10 > 0 ve (a)): `app/api/signal-tracker/route.ts` GET hesabı, `app/sinyal-takip/page.tsx` (tip `:16-17`
nullable, özet `:51-55`, kart `:135-175`), `components/DashboardClient.tsx` (tip `:155-156` nullable, `:548`, `:572`),
özet yardımcısı (yeni, `lib/`) + testleri.
Belgeler: `docs/MIMARI.md`, `docs/denetim/2026-12-mimari-envanteri.md`, `CLAUDE.md` "Güncel durum". Gerekirse `changelog.json`.

## Changelog
Koşullu `patch`, kategori `duzeltme`. Her yüzey **kendi koşuluyla** yazılır; koşulu sağlanmayan yüzey metne girmez. Hiçbiri
sağlanmazsa ya da S'ler çalıştırılmadıysa changelog yazılmaz (iç düzeltme, D32).
| Yüzey | Koşul | Örnek cümle |
|---|---|---|
| Hisse detay | S3 > 0 | "Hisse detayındaki sinyal oranlarına eski ABD kayıtları karışabiliyordu; artık yalnız Borsa İstanbul kayıtları sayılıyor." |
| Backtesting | S3b'de beş pencereden (d30/d90/d180/d365/d730) en az biri > 0 | `d90 > 0` (varsayılan görünüm) ise genel cümle: "Backtesting sonuçlarına eski ABD kayıtları karışıyordu; artık yalnız Borsa İstanbul kayıtları sayılıyor." `d90 = 0` ise yalnız > 0 olan pencereler arayüzdeki adlarıyla (30 gün / 90 gün / 180 gün / 1 yıl / 2 yıl, `page.tsx:513-518`) yazılır; ör. "Backtesting'in uzun dönem görünümlerine (180 gün / 1 yıl / 2 yıl) eski ABD kayıtları karışıyordu; artık yalnız Borsa İstanbul kayıtları sayılıyor." Pencere listesi S3b'nin çalıştırıldığı güne göredir (tarih PR'a yazılır; 180 gün ~2026-12-23'ten sonra 0). |
| Sinyal takip + panel (eski sayfalar) | Kabul 9 uygulandıysa | "Sinyal takip sayfasında ve paneldeki takip kartında güncel fiyatı bulunamayan kalemler artık %0 değişim yerine 'fiyat yok' / '—' olarak gösteriliyor ve özet sayılara katılmıyor." (dürüstlük denetçisi metni görür) |
| Günün seçimi (eski panel) | S6a'da `US` > 0 | "Eski paneldeki Günün seçimi aday havuzuna eski ABD taramaları karışabiliyordu; artık yalnız Borsa İstanbul taranıyor." S6b > 0 ise "karışıyordu". |
Kurallar: kart adı ("En güvenilir sinyal") kullanılmaz; oranların artık güvenilir ya da doğru olduğu ima edilmez (hesap
yöntemi değişmedi; D1/1000 tavanı ayrı iş). İsteğe bağlı ek: "Oranların hesaplanma biçimi değişmedi."

## Kullanıcı kararları (2026-12-15)
Kullanıcı: "senin önerine göre devam edelim". Spec onaylandı.
- Soru 2 (S7 > 0 çıkarsa): **(b)** DB'de `market` düzeltmesi. Ayrı küçük iş; migration'ı kullanıcı çalıştırır.
- Soru 3: **kısa güvenlik denetimi** yapılır.
- Soru 4: **S10 = 0** (2026-12-15, aktif takip kalemlerinin hepsinin BIST fiyatı var). Soru düşer, Kabul 9 bu işte gerekmez.
  Geliştirme günü S10 yeniden çalıştırılır; > 0 çıkarsa (a) uygulanır.
**Canlı ölçüm (2026-12-15 ~00:50 UTC, ajan, Supabase MCP, yalnız SELECT; S3b çalıştırma tarihi 2026-12-15):**
- **S1:**
  - `signal_performance`: BIST 352 624 (332 739 değerlendirilmiş, 2026-04-10 → 2026-12-14); US 35 847 (hepsi değerlendirilmiş, 2026-06-02 → 2026-06-26).
  - `scan_cache`: BIST 614, US 518 (son 2026-06-26).
  - `future_scores`: US 130 (son 2026-06-28), BIST 50.
- **S2:** üç tabloda da `market` NOT NULL. Varsayılanlar: `signal_performance` ve `scan_cache` 'BIST', **`future_scores` 'US'** (dikkat).
- **S3:** 20 sinyal tipinde ABD payı var, çoğunda ~%10. Örnek: Higher Lows 6 984/69 412, MACD Kesişimi 5 061/51 765.
  Payın yüksek olduğu tipler: Direnç Testi 1 113/2 486, Yükselen Üçgen 1 143/3 436, Cup & Handle 9/9 (tamamı ABD).
  **Hisse detay changelog koşulu sağlanıyor.**
- **S3b (ABD, evaluated):** d30 0, d90 0, d180 11 629, d365 35 847, d730 35 847. **Backtesting changelog koşulu sağlanıyor**
  (180/365/730 günlük pencereler).
- **S4:** yalnız BIST (D14 spec'inde ayrıntı).
- **S5:** iki markette birden olan sembol yok.
- **S6a:** skoru ≥ 65 olan aday havuzu BIST 161, **US 141**.
- **S6b:** 142 "günün seçimi" kaydından **68'i ABD sembolü** (2026-05-25 → **2026-12-10**). GLW 58 gün seçilmiş; Haziran'da donmuş
  bir ABD satırı Aralık'ta hâlâ günün seçimi olarak üretiliyor. **Canlı dürüstlük sorunu.** Bu işin kapsamında, `scan_cache`
  ABD satırları silinince hemen durur.
- **S7 = 0, S7b = 0:** Soru 2 düşer; DB düzeltmesi gerekmez.
- **S9:** 63 kullanıcı satırı, son yazım 2026-04-19 (G-2 spec'inde ayrıntı).
- **S10 = 0.**

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. S1–S10 (S3b'nin beş penceresi d30/d90/d180/d365/d730 + çalıştırma tarihi, S6a/S6b, S7b, S8, S10 dahil) SELECT'lerini
   SQL Editor'da çalıştırıp sonuçları paylaşabilir misin? Changelog ve etki cümleleri bunlara bağlı. **S5, S6b, S7, S7b
   `scan_cache` ABD satırları silinmeden önce** çalışmalı; S10 geliştirmeden önce gerekir.
   PostgREST `max_rows` değerine panelden bakabilirsen o da PR'a yazılır.
2. S7 > 0 çıkarsa (BIST etiketli ABD satırları), bu satırlar için ne yapılsın: (a) kodda ek sembol dışlaması,
   (b) DB'de `market` düzeltmesi (migration'ı sen çalıştırırsın), (c) şimdilik kayda geçip bırakmak?
   **Önerim:** (b), ayrı küçük iş.
3. Güvenlik denetimi kısa biçimde yapılsın mı, yoksa atlanmasına açık izin veriyor musun? **Önerim:** kısa denetim yapılsın
   (değişen route sayısı ~30; kontrol yalnız diff'te import + `bistOnly(` dışında satır olmaması).
4. S10 > 0 çıkarsa (BIST fiyatı olmayan aktif takip kalemleri filtre sonrası "%0 değişim / kaybeden" görünecek) ne yapılsın:
   (a) bu işte bu kalemler için fiyat `null`, sayfada "fiyat yok", özet istatistikten çıkar (Kabul 9; `app/sinyal-takip/page.tsx`
   ve `/dashboard` takip kartı kapsama girer, dürüstlük + güvenlik denetçisi çalışır), (b) mevcut davranışı açıkça kabul edip ayrı işe bırakmak?
   **Önerim:** (a) — sahte "%0" İ3'e aykırı, değişiklik bir route + bir sayfa.

**Bilgi notu (soru değil):** D14 ayrı spec'i açılana kadar AI portföy cron'ları (`cron/ai-portfolio`, `cron/apex-portfolio`)
hatalı `> 0.4` eşiğiyle betimleyici veri biriktirmeye devam ediyor; PR-A bakım bayrağı nedeniyle ürün yüzeyinde yok.
