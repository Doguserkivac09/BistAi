-- (0) İleriye dönük / sonradan yazılmış ayrımı + US kirliliği teşhisi
SELECT date_trunc('month', entry_time)::date AS ay,
       count(*)                                                        AS toplam,
       count(*) FILTER (WHERE created_at::date <= entry_time::date + 1) AS ileriye_donuk,
       count(*) FILTER (WHERE created_at::date >  entry_time::date + 1) AS sonradan_yazilmis,
       count(*) FILTER (WHERE evaluated)                               AS degerlendirilmis,
       count(*) FILTER (WHERE sembol IN (SELECT sembol FROM public.scan_cache WHERE market = 'US'
                                         EXCEPT SELECT sembol FROM public.scan_cache WHERE market = 'BIST')) AS yalniz_us_sembolu
FROM public.signal_performance
WHERE user_id IS NULL AND (market = 'BIST' OR market IS NULL)
GROUP BY 1 ORDER BY 1;

-- (1) Sinyal tipi bazında, kanonik ufuk (lib/signal-horizons.ts); return_* ZATEN yön düzeltmeli (D1: çevrilmez)
WITH gun AS (
  SELECT d::date AS gun,
         (SELECT m.bist100 FROM public.macro_snapshots m
           WHERE m.snapshot_date >= d::date AND m.bist100 IS NOT NULL
           ORDER BY m.snapshot_date LIMIT 1) AS bist
  FROM generate_series(DATE '2026-02-01', CURRENT_DATE, INTERVAL '1 day') AS d
),
us_only AS (
  SELECT sembol FROM public.scan_cache WHERE market = 'US'
  EXCEPT SELECT sembol FROM public.scan_cache WHERE market = 'BIST'
),
sp AS (
  SELECT s.signal_type, s.direction, s.entry_time,
         CASE
           WHEN s.signal_type IN ('Altın Çapraz','Ölüm Çaprazı','Altın Çapraz Yaklaşıyor','Cup & Handle','Ters Omuz-Baş-Omuz') THEN 30
           WHEN s.signal_type IN ('Trend Başlangıcı','Destek/Direnç Kırılımı','Higher Lows','Trend Olgunlaşıyor','Direnç Testi',
                                  'Çift Dip','Çift Tepe','Bull Flag','Bear Flag','Yükselen Üçgen') THEN 14
           WHEN s.signal_type IN ('RSI Seviyesi','Hacim Anomalisi') THEN 3
           ELSE 7
         END AS ufuk,
         s.return_3d, s.return_7d, s.return_14d, s.return_30d
  FROM public.signal_performance s
  WHERE s.user_id IS NULL
    AND (s.market = 'BIST' OR s.market IS NULL)
    AND s.evaluated = true
    AND s.created_at::date <= s.entry_time::date + 1          -- yalnız karar günü yazılmış satırlar
    AND s.sembol NOT IN (SELECT sembol FROM us_only)          -- 2026-06-03 backfill'inin US'yi BIST etiketleme riski
),
r AS (
  SELECT signal_type, direction, entry_time, ufuk,
         (CASE ufuk WHEN 3 THEN return_3d WHEN 7 THEN return_7d WHEN 14 THEN return_14d ELSE return_30d END)::numeric AS ret
  FROM sp
),
k AS (
  SELECT r.signal_type, r.entry_time::date AS gun,
         r.ret - 0.004 AS net,
         (r.ret - 0.004)
           - CASE WHEN r.direction = 'asagi' THEN -(g1.bist / g0.bist - 1) ELSE (g1.bist / g0.bist - 1) END AS fark
  FROM r
  JOIN gun g0 ON g0.gun = r.entry_time::date
  JOIN gun g1 ON g1.gun = r.entry_time::date + r.ufuk + 1
  WHERE r.ret IS NOT NULL AND g0.bist > 0 AND g1.bist > 0
)
SELECT coalesce(signal_type, '— TÜMÜ (karışık ufuk, betimleyici) —') AS signal_type,
       count(*) AS n, count(DISTINCT gun) AS gun_sayisi,
       round(avg(fark), 5) AS ort,
       round(avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 5) AS alt,
       round(avg(fark) + 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 5) AS ust,
       round(avg(fark) - 3.21 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 5) AS alt_bonferroni,
       round(avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END), 3) AS kazanma,
       min(net) AS en_kotu, min(gun) AS baslangic,
       CASE WHEN count(*) < 30 THEN 'yetersiz-orneklem'
            WHEN avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)) <= 0 THEN 'anlamsiz'
            ELSE 'gecerli' END AS sicil_durumu
FROM k
GROUP BY GROUPING SETS ((signal_type), ())
ORDER BY n DESC;

-- (2) Gün kümesi varyantı (aynı gün aynı tipte onlarca sinyal endeksi paylaşır → per-sinyal GA fazla dar).
--     (1)'deki CTE'ler (gun, us_only, sp, r, k) aynen tekrarlanır, son SELECT yerine:
-- , g AS (SELECT signal_type, gun, avg(fark) AS fark FROM k GROUP BY signal_type, gun)
-- SELECT signal_type, count(*) AS n_gun, round(avg(fark),5) AS ort,
--        round(avg(fark) - 1.96*coalesce(stddev_samp(fark),0)/sqrt(count(*)),5) AS alt,
--        round(avg(fark) + 1.96*coalesce(stddev_samp(fark),0)/sqrt(count(*)),5) AS ust
-- FROM g GROUP BY signal_type ORDER BY n_gun DESC;
