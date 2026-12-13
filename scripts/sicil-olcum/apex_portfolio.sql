-- Giriş 17:55 TRT ≈ D kapanışı → endeks girişi D+1 snapshot'ı (= D kapanışı); çıkış aynı mantık.
-- İşlem bazlı close/entry (realized_pnl_pct kısmi satışta aşağı taraflı).
WITH gun AS (
  SELECT d::date AS gun,
         (SELECT m.bist100 FROM public.macro_snapshots m
           WHERE m.snapshot_date >= d::date AND m.bist100 IS NOT NULL
           ORDER BY m.snapshot_date LIMIT 1) AS bist
  FROM generate_series(DATE '2026-01-01', CURRENT_DATE, INTERVAL '1 day') AS d
),
k AS (
  SELECT p.sembol, p.entry_date, p.closed_at, p.tp1_hit,
         (p.close_price / p.entry_price - 1) * 100 - 0.4 AS net,
         ((p.close_price / p.entry_price - 1) * 100 - 0.4) - (g1.bist / g0.bist - 1) * 100 AS fark
  FROM public.apex_portfolio_positions p
  JOIN gun g0 ON g0.gun = p.entry_date + 1
  JOIN gun g1 ON g1.gun = p.closed_at::date + 1
  WHERE p.is_open = false AND p.close_price > 0 AND p.entry_price > 0
    AND g0.bist > 0 AND g1.bist > 0
),
o AS (
  SELECT count(*) AS n, count(*) FILTER (WHERE tp1_hit) AS kismi_satisli,
         avg(fark) AS ort, coalesce(stddev_samp(fark), 0) AS s,
         avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END) AS kazanma, min(net) AS en_kotu,
         min(entry_date) AS baslangic
  FROM k
)
SELECT n, kismi_satisli, round(ort, 3) AS ort,
       round(ort - 1.96 * s / sqrt(nullif(n, 0)), 3) AS alt,
       round(ort + 1.96 * s / sqrt(nullif(n, 0)), 3) AS ust,
       round(ort - 3.21 * s / sqrt(nullif(n, 0)), 3) AS alt_bonferroni,
       round(kazanma, 3) AS kazanma, en_kotu, baslangic,
       CASE WHEN n < 30 THEN 'yetersiz-orneklem'
            WHEN ort - 1.96 * s / sqrt(n) <= 0 THEN 'anlamsiz' ELSE 'gecerli' END AS sicil_durumu
FROM o;
