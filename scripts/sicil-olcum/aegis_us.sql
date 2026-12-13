-- (1) Haftalık alfa serisi (sp500_return = 0 satırları Yahoo hatası dolgusu olabilir → ayrı sayılır, dışlanır)
WITH k AS (
  SELECT year, week_number, weekly_return, sp500_return,
         weekly_return - sp500_return AS fark
  FROM public.aegis_us_history
  WHERE weekly_return IS NOT NULL AND sp500_return IS NOT NULL AND sp500_return <> 0
)
SELECT count(*) AS n_hafta,
       (SELECT count(*) FROM public.aegis_us_history WHERE sp500_return = 0) AS sifir_dolgulu_hafta,
       round(avg(fark)::numeric, 3) AS ort,
       round((avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(nullif(count(*), 0)))::numeric, 3) AS alt,
       round((avg(fark) + 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(nullif(count(*), 0)))::numeric, 3) AS ust,
       min(fark) AS en_kotu_hafta,
       CASE WHEN count(*) < 30 THEN 'yetersiz-orneklem'
            WHEN avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)) <= 0 THEN 'anlamsiz'
            ELSE 'gecerli' END AS sicil_durumu
FROM k;

-- (2) Kapanmış işlem sayısı (işlem bazlı kıyas yok)
SELECT count(*) FILTER (WHERE NOT is_open) AS kapali, min(entry_date) AS ilk, max(entry_date) AS son
FROM public.aegis_us_positions;
