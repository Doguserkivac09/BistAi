# BIST-only okuyucular: `signal_performance` / `scan_cache` / `future_scores` market filtresi tek yardımcıda
> 2026-12-14 · Durum: TASLAK rev 2 (müdür DÜZELT uygulandı) · İsteyen: mimari envanter PR-B tablosu "Öncelik yüksek" + M1 notu
> (`docs/denetim/2026-12-mimari-envanteri.md:184,188`) · Bağımlılık: PR-B (#21) merge'ünden sonra
> (dal `claude/bist-only-okuyucular`, `claude/abd-temizligi` üstünde; G-1 `requireCron` de bu dalın tabanında)
> Rev 2: borsa + yazılım müdürü DÜZELT (2026-12-14). Değişen bölümler: kapsam sınıfları (D artık filtreli),
> statik test tanımı, güvenlik, sıralama, SQL ekleri, changelog, kapsam dışı, açık sorular.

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
> Satır numaraları HEAD `9662e28`'e göre; PR-B merge + rebase sonrası geliştirici yeniden doğrular (Sıralama).
- Yardımcı yok: `lib/db/` dizini yok. `docs/MIMARI.md:46` deseni metin olarak tarif ediyor.
- `app/api/signal-stats/route.ts:33-36`: `evaluated=true`, market filtresi yok, `order` ve `limit` yok (PostgREST tavanında
  sırasız ilk ≤1000 satır). `cutoff` (`:30-31`) hesaplanıyor ama sorguda kullanılmıyor. Tüketiciler:
  `components/new/HisseDetayScreen.tsx:262` → sinyal oranları kartı (hesap `:428-445`, görünüm `:644-658`) ve eski
  `app/hisse/[sembol]/HisseDetailClient.tsx:370`.
- `app/api/backtesting/route.ts:124-128` (sayım) ve `:137-143` (sayfalar): market filtresi yok; sayım + `PAGE_SIZE=1000`
  ile pencerenin **tamamı** sayfalanıyor (`:121-143`). Pencere `days` (varsayılan 90, tavan 730 — `:30-36`; arayüzde
  1Y/2Y seçenekleri `app/backtesting/page.tsx:516-517`). Tüketici: `app/backtesting/page.tsx:1207`.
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
gelecekteki istisnalar için testte kalır. **Yan etki:** BIST dışı sembol izleyen kullanıcıda `signal-tracker` güncel fiyatı
donmuş `scan_cache` değeri yerine mevcut yedeğe düşer (`:45` `?? last_price ?? entry_price`). İkisi de bayat; yedeğin
görünür kılınması kapsam dışı İ3 maddesi (aşağıda).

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
  Mevcut envanter: mimari `:17,:33`, yol haritası G-2.
- `community/posts:44` kaçışsız `q` → `.or(...)` (PostgREST filtre enjeksiyonu; önceden var, farklı tablo). Güvenlik envanteri.
- Sınırsız `select`'ler / Supabase `max_rows` (envanter `:36`). `signal-tracker` sessiz fiyat yedeği
  (`:45` `?? last_price ?? entry_price`, İ3). `gunun-secimi`'nin giriş/stop/hedef sunumu (İ1).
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
-- S3b backtesting etkisi (tam sayfalı; varsayılan 90 gün, 1Y, 2Y pencereleri) → Backtesting changelog koşulu
SELECT count(*) FILTER (WHERE entry_time >= now() - interval '90 days')  d90,
       count(*) FILTER (WHERE entry_time >= now() - interval '365 days') d365,
       count(*) FILTER (WHERE entry_time >= now() - interval '730 days') d730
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
```

## İlke riskleri
- **İ2 / D2:** Hisse detayındaki sinyal oranları (yeni + eski Hisse Detay), `/backtesting` ve eski `/dashboard` "Günün seçimi"
  BIST başlığı altında ABD verisi kullanıyor. Önlem: A + D sınıfı filtre. **Kullanıcıya görünen etki yüzey yüzey ayrı:**
  - Hisse detay: `signal-stats` sırasız 1000 satır tavanında okuyor; ABD satırları örnekleme girip girmediği belirsiz →
    S3 > 0 ise etki "karışabiliyordu". Önce/sonra kıyası gürültülü olur.
  - Backtesting: pencere tam sayfalanıyor (`backtesting:121-143`) → S3b ilgili pencerede > 0 ise etki "karışıyordu".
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
  Eşik **bu işte düzeltilmez** (kapsam dışı; R/R + Kelly ile ayrı spec). Hata döneminin portföy serisi performans olarak
  gösterilmez (`lib/maintenance.ts` yorumu, Etkilenen dosyalar).
- **İ3:** Yeni yedek eklenmez. `signal-tracker`'da BIST dışı izlenen sembol mevcut sessiz yedeğe düşer (D sınıfı yan etkisi);
  yedeğin görünürlüğü kapsam dışı İ3 maddesi.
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
  - **Pencere:** başlangıç = max(`.from` satırından 2 satır öncesinin başı, önceki `;`'den ya da önceki `.from(`'un (herhangi
    bir tablo) sonundan sonraki konum); bitiş = min(`.from(...)`'tan sonraki ilk `;`, sonraki `.from(`'un (herhangi bir tablo)
    başı, `.from` satırından 15 satır sonrasının sonu).
  - **Geçme koşulu** (biri yeterli):
    (a) pencerede `.from(`'dan önce bir `bistOnly(` var ve onun parantezi `.from(` konumunda hâlâ açık (parantez derinliği ile;
    Promise.all/sıkışık kodda komşu ifadenin kapanmış `bistOnly(...)`'ı sayılmaz);
    (b) yazma: `.from(...)`'un kapanış parantezinden sonra boşluk/satır sonu atlanınca gelen ilk zincir halkası `.insert(`,
    `.upsert(`, `.update(` ya da `.delete(` (başka nesnedeki `.delete(`/`.update(` sayılmaz);
    (c) pencerede `// market-izin: ` + ≥10 karakter gerekçe.
    Mesaj dosya:satır listeler.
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
- Mevcut `evaluate-engine-market.test.ts` yeşil kalmalı (`.or` çağrısı aynı metinle sürer).

## Kabul ölçütleri
1. `lib/db/market-filter.ts` var ve `bistOnly` + `BIST_MARKET_OR` dışa açıyor. `grep -rn "market.eq.BIST,market.is.null" app lib components --exclude-dir=__tests__`
   yalnız bu dosyayı döndürür. `grep -rnE "\.eq\(\s*['\"]market" app lib components --exclude-dir=__tests__` boş döner.
2. A sınıfındaki 22 sorgu (14 `signal_performance` + 8 `scan_cache`) ve D sınıfındaki 3 sorgu (`signal-tracker:39`,
   `sinyal-gecmisi:74,96`) — toplam 25 — `bistOnly(` ile sarılı. `backtesting` sayım ve sayfa sorguları aynı filtreyi taşır (D2 Ek).
3. Kodda `// market-izin:` yorumu **0**; statik test `IZIN_SAYISI = 0`'ı doğrular, mekanizma testte durur. C sınıfına dokunulmaz.
4. `npx tsc --noEmit`, `npm test` (iki yeni test + öz-test fixture'ları dahil) ve `npm run build` yeşil.
5. ABD satırlarının elendiğinin kanıtı: birim testi (`bistOnly` filtre metni) + statik test (her okuyucu sarılı) + S3 çıktısı.
   İsteğe bağlı elle kontrol: preview'da `/api/signal-stats` yanıtında S5/S7'de görülen yalnız-ABD sembolleri yok.
6. `docs/MIMARI.md:46` yardımcıyı adıyla anar. Envanter `:184,188` satırları ✅ / 🔵 ile işaretlenir.
7. PR açıklamasında S1–S9 (S3b, S6a/b, S7b dahil) çıktıları ya da "kullanıcı henüz çalıştırmadı" yazar. Etki cümleleri bu
   çıktılara yüzey yüzey dayanır (Changelog).
8. `lib/maintenance.ts` `aiPortfoyler` yorum bloğunda (`:24-36`, "Geri açma şartı" satırı `:35`'in altına) şu anlamda tek satır var:
   "Geri açma şartı ayrıca: D14 eşik + R/R/Kelly ayrı spec'i; hata dönemi serisi performans olarak gösterilmez." Yalnız yorum,
   davranış değişmez.

## Sıralama
1. PR-B (#21) merge → bu dal `main`'e rebase → bu spec'teki **tüm satır numaraları yeniden doğrulanır** (Kapsam tablosu, A/B/C/D).
2. S5, S6b, S7, S7b kullanıcı tarafından `scan_cache` ABD satırları silinmeden **önce** çalıştırılır.
3. Faz 1 güvenlik işi koordinasyonu: G-1 (`requireCron`) bu dalın tabanında (`claude/g1-cron-kapisi` HEAD'in atası). G-1 ayrı PR
   olarak farklı biçimde (ör. squash) merge edilirse rebase'te `cron/*`/`dev/*` route'larının import bloğunda çakışma beklenir;
   bu iş guard satırlarına dokunmaz, çözümde guard `main`'deki haliyle kalır. Faz 1'in sonraki adımları (`requireApiKey`, RLS)
   aynı dosyalara dokunursa önce merge olan diğerini rebase eder.
4. Commit'ler ayrı: (i) yardımcı + birim testi, (ii) A sınıfı, (iii) D sınıfı, (iv) B sınıfı (biçim, davranış aynı),
   (v) statik test + öz-test, (vi) belgeler + `lib/maintenance.ts` yorumu.

## Etkilenen dosyalar
Yeni: `lib/db/market-filter.ts`, `lib/__tests__/market-filter.test.ts`, `lib/__tests__/market-filter-kapsam.test.ts`.
Değişen (A+B+D, ~35 dosya): Kapsam tablosundaki route'lar + `lib/evaluate-engine.ts`; `lib/maintenance.ts` (yalnız yorum).
Belgeler: `docs/MIMARI.md`, `docs/denetim/2026-12-mimari-envanteri.md`, `CLAUDE.md` "Güncel durum". Gerekirse `changelog.json`.

## Changelog
Koşullu `patch`, kategori `duzeltme`. Her yüzey **kendi koşuluyla** yazılır; koşulu sağlanmayan yüzey metne girmez. Hiçbiri
sağlanmazsa ya da S'ler çalıştırılmadıysa changelog yazılmaz (iç düzeltme, D32).
| Yüzey | Koşul | Örnek cümle |
|---|---|---|
| Hisse detay | S3 > 0 | "Hisse detayındaki sinyal oranlarına eski ABD kayıtları karışabiliyordu; artık yalnız Borsa İstanbul kayıtları sayılıyor." |
| Backtesting | S3b `d365` > 0 (borsa müdürü) | "Backtesting sayfasındaki sonuçlara eski ABD kayıtları karışıyordu; artık yalnız Borsa İstanbul kayıtları sayılıyor." `d365 = 0` ama `d730 > 0` ise cümle "2 yıllık görünümde" diye daraltılır (arayüz 2Y sunuyor, `page.tsx:517`). |
| Günün seçimi (eski panel) | S6a'da `US` > 0 | "Eski paneldeki Günün seçimi aday havuzuna eski ABD taramaları karışabiliyordu; artık yalnız Borsa İstanbul taranıyor." S6b > 0 ise "karışıyordu". |
Kurallar: kart adı ("En güvenilir sinyal") kullanılmaz; oranların artık güvenilir ya da doğru olduğu ima edilmez (hesap
yöntemi değişmedi; D1/1000 tavanı ayrı iş). İsteğe bağlı ek: "Oranların hesaplanma biçimi değişmedi."

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. S1–S9 (S3b, S6a/S6b, S7b, S8 ekleri dahil) SELECT'lerini SQL Editor'da çalıştırıp sonuçları paylaşabilir misin? Changelog
   ve etki cümleleri bunlara bağlı. **S5, S6b, S7, S7b `scan_cache` ABD satırları silinmeden önce** çalışmalı.
   PostgREST `max_rows` değerine panelden bakabilirsen o da PR'a yazılır.
2. S7 > 0 çıkarsa (BIST etiketli ABD satırları), bu satırlar için ne yapılsın: (a) kodda ek sembol dışlaması,
   (b) DB'de `market` düzeltmesi (migration'ı sen çalıştırırsın), (c) şimdilik kayda geçip bırakmak?
   **Önerim:** (b), ayrı küçük iş.
3. Güvenlik denetimi kısa biçimde yapılsın mı, yoksa atlanmasına açık izin veriyor musun? **Önerim:** kısa denetim yapılsın
   (değişen route sayısı ~30; kontrol yalnız diff'te import + `bistOnly(` dışında satır olmaması).
