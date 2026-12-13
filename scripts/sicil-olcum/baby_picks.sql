-- (1) Ana seri (hepsi long; yüzde birimi; komisyon 0,4 puan). Giriş Cuma kapanışı, endeks Pzt öğle (~yarım gün kayma).
WITH u AS (
  SELECT p.week_start, h.ufuk, h.ret::numeric AS ret, h.bist::numeric AS bist
  FROM public.baby_picks p
  CROSS JOIN LATERAL (VALUES ('4w', p.ret_4w, p.bist_ret_4w),
                             ('12w', p.ret_12w, p.bist_ret_12w),
                             ('26w', p.ret_26w, p.bist_ret_26w)) AS h(ufuk, ret, bist)
  WHERE h.ret IS NOT NULL AND h.bist IS NOT NULL
),
k AS (SELECT week_start, ufuk, ret - 0.4 AS net, (ret - 0.4) - bist AS fark FROM u)
SELECT ufuk, count(*) AS n, count(DISTINCT week_start) AS hafta, round(avg(fark), 3) AS ort,
       round(avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 3) AS alt,
       round(avg(fark) + 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 3) AS ust,
       round(avg(fark) - 3.21 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 3) AS alt_bonferroni,
       round(avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END), 3) AS kazanma, min(net) AS en_kotu,
       min(week_start) AS baslangic,
       CASE WHEN count(*) < 30 THEN 'yetersiz-orneklem'
            WHEN avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)) <= 0 THEN 'anlamsiz'
            ELSE 'gecerli' END AS sicil_durumu
FROM k GROUP BY ufuk ORDER BY ufuk;

-- (2) Temiz ayaklar (4w→12w, 12w→26w) + kapsam
WITH u AS (
  SELECT p.week_start, l.ayak, (l.p1 / l.p0 - 1) * 100 AS ret,
         ((1 + l.b1 / 100) / (1 + l.b0 / 100) - 1) * 100 AS bist
  FROM public.baby_picks p
  CROSS JOIN LATERAL (VALUES ('4w→12w', p.price_4w::numeric, p.price_12w::numeric, p.bist_ret_4w::numeric, p.bist_ret_12w::numeric),
                             ('12w→26w', p.price_12w::numeric, p.price_26w::numeric, p.bist_ret_12w::numeric, p.bist_ret_26w::numeric))
       AS l(ayak, p0, p1, b0, b1)
  WHERE l.p0 > 0 AND l.p1 > 0 AND l.b0 IS NOT NULL AND l.b1 IS NOT NULL
)
SELECT ayak, count(*) AS n, round(avg((ret - 0.4) - bist), 3) AS ort,
       round(avg((ret - 0.4) - bist) - 1.96 * coalesce(stddev_samp((ret - 0.4) - bist), 0) / sqrt(count(*)), 3) AS alt,
       round(avg((ret - 0.4) - bist) + 1.96 * coalesce(stddev_samp((ret - 0.4) - bist), 0) / sqrt(count(*)), 3) AS ust,
       (SELECT count(*) FROM public.baby_picks) AS toplam_pick,
       (SELECT min(week_start) FROM public.baby_picks) AS ilk_hafta
FROM u GROUP BY ayak;
