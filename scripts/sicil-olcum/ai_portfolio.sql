-- (1) İşlem bazında: close/entry − 1 (realized_pnl_pct kısmi satışta yeniden tabanlandığı için kullanılmaz),
--     endeks = macro_snapshots.bist100 (09:00 TRT snapshot ≈ önceki kapanış). Bayat giriş → yalnız betimleyici.
WITH gun AS (
  SELECT d::date AS gun,
         (SELECT m.bist100 FROM public.macro_snapshots m
           WHERE m.snapshot_date >= d::date AND m.bist100 IS NOT NULL
           ORDER BY m.snapshot_date LIMIT 1) AS bist
  FROM generate_series(DATE '2026-01-01', CURRENT_DATE, INTERVAL '1 day') AS d
),
k AS (
  SELECT p.sembol, p.entry_time, p.closed_at,
         (p.close_price / p.entry_price - 1) * 100 - 0.4 AS net,
         ((p.close_price / p.entry_price - 1) * 100 - 0.4) - (g1.bist / g0.bist - 1) * 100 AS fark
  FROM public.ai_portfolio_positions p
  JOIN gun g0 ON g0.gun = p.entry_time::date
  JOIN gun g1 ON g1.gun = p.closed_at::date + 1
  WHERE p.is_open = false AND p.close_price > 0 AND p.entry_price > 0
    AND g0.bist > 0 AND g1.bist > 0
),
o AS (
  SELECT count(*) AS n, avg(fark) AS ort, coalesce(stddev_samp(fark), 0) AS s,
         avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END) AS kazanma, min(net) AS en_kotu,
         min(entry_time) AS baslangic
  FROM k
)
SELECT n, round(ort, 3) AS ort,
       round(ort - 1.96 * s / sqrt(nullif(n, 0)), 3) AS alt,
       round(ort + 1.96 * s / sqrt(nullif(n, 0)), 3) AS ust,
       round(ort - 3.21 * s / sqrt(nullif(n, 0)), 3) AS alt_bonferroni,
       round(kazanma, 3) AS kazanma, en_kotu, baslangic,
       CASE WHEN n < 30 THEN 'yetersiz-orneklem'
            WHEN ort - 1.96 * s / sqrt(n) <= 0 THEN 'anlamsiz' ELSE 'gecerli' END AS sicil_durumu
FROM o;

-- (2) Portföy değeri vs BIST (betimleyici; karar sicili DEĞİL)
WITH h AS (
  SELECT snapshot_date::date AS gun, total_value,
         row_number() OVER (ORDER BY snapshot_date)      AS ilk,
         row_number() OVER (ORDER BY snapshot_date DESC) AS son
  FROM public.ai_portfolio_history
)
SELECT a.gun AS baslangic, b.gun AS bitis, a.total_value AS deger0, b.total_value AS deger1,
       round(((b.total_value / a.total_value - 1) * 100)::numeric, 2) AS portfoy_getiri,
       (SELECT m.bist100 FROM public.macro_snapshots m WHERE m.snapshot_date >= a.gun AND m.bist100 IS NOT NULL ORDER BY m.snapshot_date LIMIT 1) AS bist0,
       (SELECT m.bist100 FROM public.macro_snapshots m WHERE m.snapshot_date <= b.gun AND m.bist100 IS NOT NULL ORDER BY m.snapshot_date DESC LIMIT 1) AS bist1,
       (SELECT count(*) FROM public.ai_portfolio_history) AS snapshot_sayisi
FROM h a, h b WHERE a.ilk = 1 AND b.son = 1;
