-- (1) Kapsam + bayat giriş teşhisi
SELECT count(*)                                                    AS toplam,
       count(*) FILTER (WHERE is_closed)                           AS kapali,
       count(*) FILTER (WHERE is_closed AND return_pct IS NULL)    AS kapali_getirisiz,
       count(*) FILTER (WHERE is_closed AND bist_return_pct IS NULL) AS kapali_endekssiz,
       min(created_at)                                             AS ilk_kayit,
       max(created_at)                                             AS son_kayit,
       avg(EXTRACT(EPOCH FROM (created_at - entry_time)) / 3600)   AS ort_giris_bayatligi_saat,
       max(EXTRACT(EPOCH FROM (created_at - entry_time)) / 3600)   AS max_giris_bayatligi_saat
FROM public.weekly_picks;

-- (2) Seçim bazında net fark (yüzde birimi; komisyon 0,4 puan) — giriş uyumsuz olduğu için yalnız betimleyici
WITH k AS (
  SELECT year, week_number, sembol, created_at,
         return_pct::numeric - 0.4                               AS net,
         (return_pct::numeric - 0.4) - bist_return_pct::numeric  AS fark
  FROM public.weekly_picks
  WHERE is_closed = true AND return_pct IS NOT NULL AND bist_return_pct IS NOT NULL
),
o AS (
  SELECT count(*) AS n, count(DISTINCT (year, week_number)) AS hafta,
         avg(fark) AS ort, coalesce(stddev_samp(fark), 0) AS s,
         avg(CASE WHEN net  > 0 THEN 1.0 ELSE 0 END) AS kazanma_mutlak,
         avg(CASE WHEN fark > 0 THEN 1.0 ELSE 0 END) AS endeksi_gecme,
         min(net) AS en_kotu_net, min(fark) AS en_kotu_fark, min(created_at) AS baslangic
  FROM k
)
SELECT n, hafta, round(ort, 3) AS ort,
       round(ort - 1.96 * s / sqrt(nullif(n, 0)), 3) AS alt,
       round(ort + 1.96 * s / sqrt(nullif(n, 0)), 3) AS ust,
       round(ort - 3.21 * s / sqrt(nullif(n, 0)), 3) AS alt_bonferroni,
       round(kazanma_mutlak, 3) AS kazanma_mutlak, round(endeksi_gecme, 3) AS endeksi_gecme,
       en_kotu_net, en_kotu_fark, baslangic,
       CASE WHEN n < 30 THEN 'yetersiz-orneklem'
            WHEN ort - 1.96 * s / sqrt(n) <= 0 THEN 'anlamsiz'
            ELSE 'gecerli' END AS sicil_durumu
FROM o;

-- (3) Hafta kümesi varyantı (aynı haftanın seçimleri aynı endeks getirisini paylaşır → bağımsız değil)
WITH k AS (
  SELECT year, week_number,
         avg((return_pct::numeric - 0.4) - bist_return_pct::numeric) AS fark
  FROM public.weekly_picks
  WHERE is_closed = true AND return_pct IS NOT NULL AND bist_return_pct IS NOT NULL
  GROUP BY year, week_number
)
SELECT count(*) AS n_hafta, round(avg(fark), 3) AS ort,
       round(avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(nullif(count(*), 0)), 3) AS alt,
       round(avg(fark) + 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(nullif(count(*), 0)), 3) AS ust,
       min(fark) AS en_kotu_hafta
FROM k;
