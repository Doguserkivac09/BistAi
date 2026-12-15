# SQL'ler: üç blok, her biri tek çalıştırma (15 Aralık 2026)

**Neden yeniden?** Supabase SQL Editor birden çok sorguyu çalıştırınca **yalnız sonuncunun** sonucunu gösterir.
Önceki listede sonuçların çoğu bu yüzden görünmedi. Ayrıca arşivdeki bir sorguda benim hatam vardı
(`round(double precision, integer)`). Aşağıdaki bloklar yerel bir Postgres'te repo şemasına karşı denendi.
Her blok **tek sorgu** ve **tek tablo** döndürür: `sorgu | deger`.

**Nasıl:**
1. SQL Editor'da yeni sorgu açın, bir bloğu olduğu gibi yapıştırın ve **Run**'a basın.
2. Sonuç tablosunun sağ üstündeki **Export → Copy as markdown** (ya da **Copy as JSON**) ile kopyalayıp bana yapıştırın.
   Hücreler uzun olduğu için ekran görüntüsü kesilir.
   Kopyalama seçeneği yoksa **Download CSV** ile indirip dosyayı gönderin.
3. Üç blok, üç kopyala-yapıştır.

Hepsi yalnız okur (SELECT). Sorguları kaydetmeniz gerekmez; işiniz bitince silebilirsiniz.

Zaten alınan sonuçlar (tekrar gerekmez):
- ABD hissesi tutan kullanıcı: 5 tablonun hepsinde 0.
- `signal_performance` benzersizlik: `UNIQUE (sembol, signal_type, entry_time, market)`.
- S10: 0.
- APEX R2: 42 kapalı (son kapanış 2026-12-08), 3 açık.

Bunlar bloklarda yine de var; maliyeti yok, tutarlılık için.

## Blok 1: ABD sicil arşivi
```sql
-- BLOK 1 — ABD sicil arşivi (yalnız okur). Tümünü seçip bir kez Run.
WITH
sw AS (SELECT * FROM public.swing_sicil WHERE market = 'US'),
k AS (
  SELECT kind, signal_date,
         return_pct::numeric - 0.4                                  AS net,
         (return_pct::numeric - 0.4) - bench_return_pct::numeric    AS fazla
  FROM sw
  WHERE status = 'kapali' AND rule_version = 'durum-v1-1d-di'
    AND return_pct IS NOT NULL AND bench_return_pct IS NOT NULL
),
o AS (
  SELECT kind, count(*) AS n, avg(fazla) AS ort, coalesce(stddev_samp(fazla), 0) AS s,
         avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END) AS kazanma, min(net) AS en_kotu, min(signal_date) AS baslangic
  FROM k GROUP BY kind
),
ag AS (
  SELECT weekly_return::numeric - sp500_return::numeric AS fark
  FROM public.aegis_us_history
  WHERE weekly_return IS NOT NULL AND sp500_return IS NOT NULL AND sp500_return <> 0
),
sonuc AS (
  SELECT '1a swing durum' AS sorgu, (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT kind, status, rule_version, count(*) AS n, min(signal_date) AS ilk, max(signal_date) AS son
    FROM sw GROUP BY kind, status, rule_version ORDER BY kind, status) x) AS deger
  UNION ALL
  SELECT '1b swing kapanmış (kind başına)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT kind, n, round(ort, 3) AS ort_fazla, round(s, 3) AS sapma, round(kazanma, 3) AS kazanma,
           round(en_kotu, 3) AS en_kotu_net, baslangic,
           round(ort - 1.96 * s / sqrt(nullif(n, 0)::numeric), 3) AS alt,
           round(ort + 1.96 * s / sqrt(nullif(n, 0)::numeric), 3) AS ust
    FROM o ORDER BY kind) x)
  UNION ALL
  SELECT '1c sinyal − kontrol (Welch)', (SELECT to_jsonb(x) FROM (
    SELECT si.n AS n_sinyal, ko.n AS n_kontrol,
           round(si.ort - ko.ort, 3) AS fark,
           round(si.ort - ko.ort - 1.96 * sqrt(si.s^2 / si.n + ko.s^2 / ko.n), 3) AS fark_alt,
           CASE WHEN si.n < 30 THEN 'yetersiz-orneklem'
                WHEN si.ort - ko.ort - 1.96 * sqrt(si.s^2 / si.n + ko.s^2 / ko.n) <= 0 THEN 'anlamsiz'
                ELSE 'gecerli' END AS sicil_durumu
    FROM o si, o ko WHERE si.kind = 'sinyal' AND ko.kind = 'kontrol') x)
  UNION ALL
  SELECT '2 APEX ABD (kıyas yok, sicil sayılmaz)', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS toplam_pozisyon,
           count(*) FILTER (WHERE NOT is_open) AS kapali,
           min(entry_date) AS ilk_giris, max(entry_date) AS son_giris,
           round(avg(((close_price / entry_price - 1) * 100 - 0.4)::numeric)
                 FILTER (WHERE NOT is_open AND close_price > 0 AND entry_price > 0), 3) AS ort_net_mutlak,
           round(min(((close_price / entry_price - 1) * 100 - 0.4)::numeric)
                 FILTER (WHERE NOT is_open AND close_price > 0 AND entry_price > 0), 3) AS en_kotu,
           (SELECT count(DISTINCT snapshot_date) FROM public.apex_us_history) AS kosu_gunu
    FROM public.apex_us_positions) x)
  UNION ALL
  SELECT '3a Aegis ABD haftalık alfa', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS n_hafta,
           (SELECT count(*) FROM public.aegis_us_history WHERE sp500_return = 0) AS sifir_dolgulu_hafta,
           round(avg(fark), 3) AS ort,
           round(avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(nullif(count(*), 0)::numeric), 3) AS alt,
           round(avg(fark) + 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(nullif(count(*), 0)::numeric), 3) AS ust,
           round(min(fark), 3) AS en_kotu_hafta,
           CASE WHEN count(*) < 30 THEN 'yetersiz-orneklem'
                WHEN avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)::numeric) <= 0 THEN 'anlamsiz'
                ELSE 'gecerli' END AS sicil_durumu
    FROM ag) x)
  UNION ALL
  SELECT '3b Aegis ABD işlemler', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS toplam, count(*) FILTER (WHERE NOT is_open) AS kapali,
           min(entry_date) AS ilk, max(entry_date) AS son
    FROM public.aegis_us_positions) x)
  UNION ALL
  SELECT '4 açık durumdakiler (H10)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT rule_version, kind, status, count(*) AS n, min(signal_date) AS ilk_sinyal, max(signal_date) AS son_sinyal
    FROM sw WHERE status IN ('bekliyor', 'acik', 'cikiyor')
    GROUP BY rule_version, kind, status ORDER BY rule_version, kind, status) x)
  UNION ALL
  SELECT '5 çıkış nedenleri (H10)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT kind, exit_reason, count(*) AS n, min(bars_held) AS en_az_bar, max(bars_held) AS en_cok_bar
    FROM sw WHERE rule_version = 'durum-v1-1d-di' AND status = 'kapali'
    GROUP BY kind, exit_reason ORDER BY kind, exit_reason) x)
  UNION ALL
  SELECT '6 kesim', (SELECT to_jsonb(x) FROM (
    SELECT max(updated_at) AS son_guncelleme, max(signal_date) AS son_sinyal,
           count(*) FILTER (WHERE signal_date > '2026-12-13') AS karar_sonrasi_sinyal,
           count(*) FILTER (WHERE signal_date > '2026-12-13' AND status = 'kapali') AS karar_sonrasi_kapali,
           count(*) FILTER (WHERE status = 'kapali' AND exit_date > '2026-12-13') AS karar_sonrasi_kapanan,
           count(*) FILTER (WHERE status = 'kapali') AS kapali_toplam
    FROM sw) x)
  UNION ALL
  SELECT '7 ABD tarama son tarih', (SELECT to_jsonb(x) FROM (
    SELECT max(scanned_at) AS son_tarama, count(*) AS satir FROM public.scan_cache WHERE market = 'US') x)
)
SELECT sorgu, coalesce(deger::text, '(boş)') AS deger FROM sonuc ORDER BY sorgu;
```

## Blok 2: G-2
```sql
-- BLOK 2 — G-2 (yalnız okur). Tümünü seçip bir kez Run.
WITH sonuc AS (
  SELECT 'a eski Telegram sinyal ucu izi' AS sorgu, (SELECT to_jsonb(x) FROM (
    SELECT max(logged_at) AS son, count(*) FILTER (WHERE logged_at > now() - interval '90 days') AS son90, count(*) AS toplam
    FROM public.signal_direction_log) x) AS deger
  UNION ALL
  SELECT 'b yama notu yayınları', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT version, published_at FROM public.changelog_publish_log ORDER BY published_at) x)
  UNION ALL
  SELECT 'c kullanıcı satırları', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS n, min(created_at) AS ilk, max(created_at) AS son,
           count(*) FILTER (WHERE evaluated) AS degerlendirilmis,
           count(DISTINCT user_id) AS kullanici,
           count(*) FILTER (WHERE created_at::date > entry_time::date + 1) AS geriye_tarihli
    FROM public.signal_performance WHERE user_id IS NOT NULL) x)
  UNION ALL
  SELECT 'd cron eşi olmayan kullanıcı satırı', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS n FROM public.signal_performance u
    WHERE u.user_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.signal_performance g
      WHERE g.user_id IS NULL AND g.sembol = u.sembol AND g.signal_type = u.signal_type
        AND g.entry_time = u.entry_time)) x)
  UNION ALL
  SELECT 'e1 RLS politikaları', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT policyname, cmd, roles::text AS roller, qual, with_check
    FROM pg_policies WHERE schemaname = 'public' AND tablename = 'signal_performance' ORDER BY policyname) x)
  UNION ALL
  SELECT 'e2 benzersizlik kısıtları', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT conname, pg_get_constraintdef(oid) AS tanim FROM pg_constraint
    WHERE conrelid = 'public.signal_performance'::regclass AND contype IN ('u', 'p') ORDER BY conname) x)
  UNION ALL
  SELECT 'e3 benzersiz indeksler', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT indexname, indexdef FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'signal_performance' AND indexdef ILIKE '%unique%' ORDER BY indexname) x)
)
SELECT sorgu, coalesce(deger::text, '(boş)') AS deger FROM sonuc ORDER BY sorgu;
```

## Blok 3: "Yalnız BIST okusun" S1–S10 + D14
```sql
-- BLOK 3 — "Yalnız BIST okusun" S1–S10 + D14 (yalnız okur). Tümünü seçip bir kez Run.
WITH
us_only AS (SELECT sembol FROM public.scan_cache WHERE market = 'US'
            EXCEPT SELECT sembol FROM public.scan_cache WHERE market = 'BIST'),
gs AS MATERIALIZED (
  SELECT cache_key, CASE WHEN explanation ~ '^\s*\{' THEN explanation::jsonb ->> 'sembol' END AS sembol
  FROM public.ai_cache WHERE cache_key LIKE 'gunun-secimi:%'
),
sonuc AS (
  SELECT 'S01 market dağılımı' AS sorgu, (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT 'signal_performance' AS tablo, market, count(*) AS n, count(*) FILTER (WHERE evaluated) AS degerlendirilmis,
           min(entry_time) AS ilk, max(entry_time) AS son FROM public.signal_performance GROUP BY market
    UNION ALL
    SELECT 'scan_cache', market, count(*), NULL, min(scanned_at), max(scanned_at) FROM public.scan_cache GROUP BY market
    UNION ALL
    SELECT 'future_scores', market, count(*), NULL, min(scored_at), max(scored_at) FROM public.future_scores GROUP BY market) x) AS deger
  UNION ALL
  SELECT 'S02 market kolonu boş olabilir mi', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT table_name, is_nullable, column_default FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'market'
      AND table_name IN ('signal_performance', 'scan_cache', 'future_scores') ORDER BY table_name) x)
  UNION ALL
  SELECT 'S03 tip başına ABD payı (signal-stats)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT signal_type, count(*) FILTER (WHERE market = 'US') AS us, count(*) AS toplam
    FROM public.signal_performance WHERE evaluated
    GROUP BY 1 HAVING count(*) FILTER (WHERE market = 'US') > 0 ORDER BY 2 DESC) x)
  UNION ALL
  SELECT 'S03b backtesting pencereleri (ABD)', (SELECT to_jsonb(x) FROM (
    SELECT now()::date AS calisma_tarihi,
           count(*) FILTER (WHERE entry_time >= now() - interval '30 days')  AS d30,
           count(*) FILTER (WHERE entry_time >= now() - interval '90 days')  AS d90,
           count(*) FILTER (WHERE entry_time >= now() - interval '180 days') AS d180,
           count(*) FILTER (WHERE entry_time >= now() - interval '365 days') AS d365,
           count(*) FILTER (WHERE entry_time >= now() - interval '730 days') AS d730,
           min(entry_time) AS ilk, max(entry_time) AS son
    FROM public.signal_performance WHERE market = 'US' AND evaluated) x)
  UNION ALL
  SELECT 'S04 dynamicWinRate (90 gün, iki eşik)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT market, count(*) FILTER (WHERE return_7d IS NOT NULL) AS n,
           count(*) FILTER (WHERE return_7d > 0.4)   AS kazanc_esik_04,
           count(*) FILTER (WHERE return_7d > 0.004) AS kazanc_esik_0004,
           round(count(*) FILTER (WHERE return_7d > 0.4)::numeric   / nullif(count(*) FILTER (WHERE return_7d IS NOT NULL), 0), 4) AS oran_04,
           round(count(*) FILTER (WHERE return_7d > 0.004)::numeric / nullif(count(*) FILTER (WHERE return_7d IS NOT NULL), 0), 4) AS oran_0004
    FROM public.signal_performance WHERE evaluated AND entry_time >= now() - interval '90 days' GROUP BY market) x)
  UNION ALL
  SELECT 'S05 iki markette birden olan semboller', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT sembol, array_agg(market ORDER BY market) AS marketler FROM public.scan_cache
    GROUP BY sembol HAVING count(*) > 1 ORDER BY sembol) x)
  UNION ALL
  SELECT 'S06a günün seçimi aday havuzu (skor>=65)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT market, count(*) AS n FROM public.scan_cache WHERE confluence_score >= 65 GROUP BY market) x)
  UNION ALL
  SELECT 'S06b geçmişte seçilmiş ABD sembolü', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT cache_key, sembol FROM gs WHERE sembol IN (SELECT sembol FROM us_only) ORDER BY cache_key) x)
  UNION ALL
  SELECT 'S06c günün seçimi kayıt sayısı', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS n, count(sembol) AS sembollu FROM gs) x)
  UNION ALL
  SELECT 'S07 BIST etiketli ABD sembolleri', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS n, count(*) FILTER (WHERE evaluated) AS degerlendirilmis
    FROM public.signal_performance WHERE market = 'BIST' AND sembol IN (SELECT sembol FROM us_only)) x)
  UNION ALL
  SELECT 'S07b bugünkü BIST taramasında olmayan BIST sembolleri', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS n, count(DISTINCT sp.sembol) AS sembol_sayisi FROM public.signal_performance sp
    WHERE sp.market = 'BIST'
      AND NOT EXISTS (SELECT 1 FROM public.scan_cache c WHERE c.market = 'BIST' AND c.sembol = sp.sembol)) x)
  UNION ALL
  SELECT 'S08a AI portföy girişleri (hafta)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT entry_year, entry_week, count(*) AS n FROM public.ai_portfolio_positions
    GROUP BY 1, 2 ORDER BY 1 DESC, 2 DESC LIMIT 12) x)
  UNION ALL
  SELECT 'S08b AI portföy BUY kararları (hafta)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT year, week_number, count(*) FILTER (WHERE action = 'BUY') AS buy, count(*) AS toplam_karar
    FROM public.ai_portfolio_decisions GROUP BY 1, 2 ORDER BY 1 DESC, 2 DESC LIMIT 12) x)
  UNION ALL
  SELECT 'S08c AI portföy haftalık özet', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT year, week_number, opened_this_week, position_count FROM public.ai_portfolio_history
    ORDER BY year DESC, week_number DESC LIMIT 12) x)
  UNION ALL
  SELECT 'S08d haftalık seçimler', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT year, week_number, count(*) AS picks FROM public.weekly_picks
    GROUP BY 1, 2 ORDER BY 1 DESC, 2 DESC LIMIT 12) x)
  UNION ALL
  SELECT 'S08e APEX girişleri (ay)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT to_char(date_trunc('month', entry_date), 'YYYY-MM') AS ay, count(*) AS n
    FROM public.apex_portfolio_positions GROUP BY 1 ORDER BY 1 DESC LIMIT 12) x)
  UNION ALL
  SELECT 'S08f APEX BUY kararları (ay)', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT to_char(date_trunc('month', decision_date), 'YYYY-MM') AS ay, count(*) FILTER (WHERE action = 'BUY') AS buy
    FROM public.apex_portfolio_decisions GROUP BY 1 ORDER BY 1 DESC LIMIT 12) x)
  UNION ALL
  SELECT 'S09 kullanıcı POST satırları', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS n, max(created_at) AS son FROM public.signal_performance WHERE user_id IS NOT NULL) x)
  UNION ALL
  SELECT 'S10 BIST fiyatı olmayan aktif takip', (SELECT to_jsonb(x) FROM (
    SELECT count(*) AS n, count(DISTINCT st.user_id) AS kullanici FROM public.signal_tracker st
    WHERE st.is_active
      AND NOT EXISTS (SELECT 1 FROM public.scan_cache c WHERE c.market = 'BIST' AND c.sembol = st.sembol)) x)
  UNION ALL
  SELECT 'R2a AI portföy pozisyon envanteri', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT is_open, count(*) AS n, min(entry_time) AS ilk_giris, max(entry_time) AS son_giris,
           min(closed_at) AS ilk_kapanis, max(closed_at) AS son_kapanis
    FROM public.ai_portfolio_positions GROUP BY 1 ORDER BY 1) x)
  UNION ALL
  SELECT 'R2b APEX pozisyon envanteri', (SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT is_open, count(*) AS n, min(entry_time) AS ilk_giris, max(entry_time) AS son_giris,
           min(closed_at) AS ilk_kapanis, max(closed_at) AS son_kapanis
    FROM public.apex_portfolio_positions GROUP BY 1 ORDER BY 1) x)
)
SELECT sorgu, coalesce(deger::text, '(boş)') AS deger FROM sonuc ORDER BY sorgu;
```

## 13:15 için (ayrı, G-1 merge öncesi)
```sql
SELECT max(observation_date) FROM macro_data;
```
