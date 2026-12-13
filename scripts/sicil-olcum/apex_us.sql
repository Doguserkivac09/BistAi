-- Kıyas DB'de yok (SPY serisi saklanmıyor) → yalnız durum + mutlak getiri; sicil SAYILMAZ.
-- Not: cron/apex-us vercel.json'da yok; kayıtlar elle tetiklemeyle oluşmuş olabilir.
SELECT count(*)                                         AS toplam_pozisyon,
       count(*) FILTER (WHERE NOT is_open)              AS kapali,
       min(entry_date) AS ilk_giris, max(entry_date) AS son_giris,
       round(avg((close_price / entry_price - 1) * 100 - 0.4) FILTER (WHERE NOT is_open AND close_price > 0), 3) AS ort_net_mutlak,
       min((close_price / entry_price - 1) * 100 - 0.4) FILTER (WHERE NOT is_open AND close_price > 0) AS en_kotu,
       (SELECT count(DISTINCT snapshot_date) FROM public.apex_us_history) AS kosu_gunu
FROM public.apex_us_positions;
