-- (0) Kapsam
SELECT tier, count(*) AS toplam, min(week_start) AS ilk_hafta, max(week_start) AS son_hafta,
       count(*) FILTER (WHERE ret_1w IS NOT NULL) AS d1w, count(*) FILTER (WHERE ret_2w IS NOT NULL) AS d2w,
       count(*) FILTER (WHERE ret_4w IS NOT NULL) AS d4w,
       count(*) FILTER (WHERE bist_entry IS NULL) AS endekssiz,
       avg(EXTRACT(EPOCH FROM (entry_time - created_at))) AS kontrol_sifir_olmali
FROM public.firsat_picks GROUP BY tier;

-- (1) Ana seri — computeTrackRecord mantığı (ret_* HAM → asagi'de çevrilir; komisyon 0,4 puan).
--     Giriş uyumsuz (≤5 günlük sinyal fiyatı vs snapshot anı endeks) → yalnız betimleyici.
WITH u AS (
  SELECT p.tier, h.ufuk, p.week_start, p.direction, h.ret::numeric AS ret, h.bist::numeric AS bist
  FROM public.firsat_picks p
  CROSS JOIN LATERAL (VALUES ('1w', p.ret_1w, p.bist_ret_1w),
                             ('2w', p.ret_2w, p.bist_ret_2w),
                             ('4w', p.ret_4w, p.bist_ret_4w)) AS h(ufuk, ret, bist)
  WHERE h.ret IS NOT NULL AND h.bist IS NOT NULL
),
k AS (
  SELECT tier, ufuk, week_start,
         (CASE WHEN direction = 'asagi' THEN -ret ELSE ret END) - 0.4 AS net,
         ((CASE WHEN direction = 'asagi' THEN -ret ELSE ret END) - 0.4)
           - (CASE WHEN direction = 'asagi' THEN -bist ELSE bist END) AS fark
  FROM u
)
SELECT coalesce(tier, '— tümü —') AS tier, ufuk, count(*) AS n, count(DISTINCT week_start) AS hafta,
       round(avg(fark), 3) AS ort,
       round(avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 3) AS alt,
       round(avg(fark) + 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 3) AS ust,
       round(avg(fark) - 3.21 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 3) AS alt_bonferroni,
       round(avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END), 3) AS kazanma,
       round(avg(CASE WHEN fark > 0 THEN 1.0 ELSE 0 END), 3) AS endeksi_gecme,
       min(net) AS en_kotu, min(week_start) AS baslangic,
       CASE WHEN count(*) < 30 THEN 'yetersiz-orneklem'
            WHEN avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)) <= 0 THEN 'anlamsiz'
            ELSE 'gecerli' END AS sicil_durumu
FROM k
GROUP BY GROUPING SETS ((tier, ufuk), (ufuk))
ORDER BY tier, ufuk;

-- (2) TEMİZ ayaklar — iki uç da karar SONRASI aynı anda kaydedildi (price_* + bist_ret_*)
WITH u AS (
  SELECT p.tier, p.week_start, p.direction, l.ayak,
         (l.p1 / l.p0 - 1) * 100                       AS ret,
         ((1 + l.b1 / 100) / (1 + l.b0 / 100) - 1) * 100 AS bist
  FROM public.firsat_picks p
  CROSS JOIN LATERAL (VALUES ('1w→2w', p.price_1w::numeric, p.price_2w::numeric, p.bist_ret_1w::numeric, p.bist_ret_2w::numeric),
                             ('2w→4w', p.price_2w::numeric, p.price_4w::numeric, p.bist_ret_2w::numeric, p.bist_ret_4w::numeric))
       AS l(ayak, p0, p1, b0, b1)
  WHERE l.p0 > 0 AND l.p1 > 0 AND l.b0 IS NOT NULL AND l.b1 IS NOT NULL
),
k AS (
  SELECT tier, ayak, week_start,
         (CASE WHEN direction = 'asagi' THEN -ret ELSE ret END) - 0.4 AS net,
         ((CASE WHEN direction = 'asagi' THEN -ret ELSE ret END) - 0.4)
           - (CASE WHEN direction = 'asagi' THEN -bist ELSE bist END) AS fark
  FROM u
)
SELECT tier, ayak, count(*) AS n, round(avg(fark), 3) AS ort,
       round(avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 3) AS alt,
       round(avg(fark) + 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)), 3) AS ust,
       round(avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END), 3) AS kazanma, min(net) AS en_kotu,
       min(week_start) AS baslangic,
       CASE WHEN count(*) < 30 THEN 'yetersiz-orneklem'
            WHEN avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)) <= 0 THEN 'anlamsiz'
            ELSE 'gecerli' END AS sicil_durumu
FROM k GROUP BY tier, ayak ORDER BY tier, ayak;
