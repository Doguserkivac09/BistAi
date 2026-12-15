-- ════════════════════════════════════════════════════════════════════════════
-- 2026-12-15 · Kullanılmayan ve kopya indekslerin kaldırılması
-- ✅ CANLIDA ÇALIŞTIRILDI 2026-12-15 ~01:00 UTC (kullanıcı, SQL Editor): signal_performance 23→18 indeks, fund_prices 3→2,
--    signal_performance 392→295 MB, DB 564→435 MB. Korunan 5 benzersiz indeks/PK yerinde (ajan SELECT ile doğruladı).
-- ════════════════════════════════════════════════════════════════════════════
-- Neden: veritabanı 566 MB, ücretsiz plan sınırı 500 MB ("EXCEEDING USAGE LIMITS").
-- signal_performance 392 MB'ın ~300 MB'ı indeks.
--
-- Kanıt (canlı, pg_stat_user_indexes; istatistik 2026-02-24 sunucu açılışından beri):
--   idx_signal_perf_rr                 24 MB  idx_scan 0
--   idx_signal_perf_return30d          24 MB  idx_scan 0
--   idx_signal_perf_adv                15 MB  idx_scan 0
--   idx_signal_perf_weekly              8 MB  idx_scan 0
--   idx_signal_perf_sembol_type_entry  26 MB  kopya: signal_performance_unique_signal ile aynı kolonlar
--                                             (sembol, signal_type, entry_time)
--   idx_fund_prices_code_date          32 MB  kopya: fund_prices_pkey (universe, code, date); btree ters yönde
--                                             de taranır
-- Beklenen kazanç ~129 MB.
--
-- Kopyaların canlı tanımı (pg_index, 2026-12-15; ikisi de benzersiz DEĞİL, korunanlar kısmi değil):
--   idx_signal_perf_sembol_type_entry  indisunique=false  CREATE INDEX ... (sembol, signal_type, entry_time)
--   signal_performance_unique_signal   indisunique=true   CREATE UNIQUE INDEX ... (sembol, signal_type, entry_time)  [WHERE yok]
--   idx_fund_prices_code_date          indisunique=false  CREATE INDEX ... (universe, code, date DESC)
--   fund_prices_pkey                   indisprimary=true  (universe, code, date)
-- Not: unique_signal, unique_global ve sembol_type_entry repodaki migration'larda yok (canlıya elle eklenmiş).
--
-- Bu kolonlara dokunan sorgular (planlayıcı bu indeksleri hiç seçmedi):
--   app/api/cron/weekly-picks/route.ts:131  .gte('avg_daily_volume_tl', ...)  (entry_time/evaluated filtreleriyle)
--   app/api/gecmis-firsatlar/route.ts:106   .order('return_30d', ...)          (confluence/user_id/market filtreleriyle)
--
-- DOKUNULMAYANLAR: benzersiz indeksler ve birincil anahtarlar (upsert hakemi olabilirler):
--   signal_performance_pkey, signal_performance_unique_signal, signal_performance_daily_unique,
--   idx_signal_performance_unique_global, fund_prices_pkey
--
-- Nasıl: SQL Editor'da dosyanın tamamını çalıştırın. Ekranda yalnız son sorgunun (kontrol) sonucu görünür.
-- DROP INDEX tablo üzerinde kısa bir kilit alır; işlem anlıktır. Cron saatleri dışında çalıştırın.
-- lock_timeout: kilit 5 sn içinde alınamazsa (uzun süren bir sorgu varsa) işlem hata verip geri alınır; birkaç
-- dakika sonra yeniden çalıştırın. BEGIN/COMMIT yalnız SQL Editor içindir; Supabase CLI ile çalıştırılacaksa kaldırın.
--
-- Geri alma (gerekirse, tek tek):
--   CREATE INDEX idx_signal_perf_rr ON public.signal_performance USING btree (risk_reward_ratio) WHERE (risk_reward_ratio IS NOT NULL);
--   CREATE INDEX idx_signal_perf_return30d ON public.signal_performance USING btree (return_30d);
--   CREATE INDEX idx_signal_perf_adv ON public.signal_performance USING btree (avg_daily_volume_tl) WHERE (avg_daily_volume_tl IS NOT NULL);
--   CREATE INDEX idx_signal_perf_weekly ON public.signal_performance USING btree (weekly_aligned) WHERE (weekly_aligned IS NOT NULL);
--   CREATE INDEX idx_signal_perf_sembol_type_entry ON public.signal_performance USING btree (sembol, signal_type, entry_time);
--   CREATE INDEX idx_fund_prices_code_date ON public.fund_prices USING btree (universe, code, date DESC);
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;
SET LOCAL lock_timeout = '5s';

DROP INDEX IF EXISTS public.idx_signal_perf_rr;
DROP INDEX IF EXISTS public.idx_signal_perf_return30d;
DROP INDEX IF EXISTS public.idx_signal_perf_adv;
DROP INDEX IF EXISTS public.idx_signal_perf_weekly;
DROP INDEX IF EXISTS public.idx_signal_perf_sembol_type_entry;
DROP INDEX IF EXISTS public.idx_fund_prices_code_date;

COMMIT;

-- Kontrol: kalan indeks sayısı ve veritabanı boyutu (beklenen: signal_performance 18 indeks (23 → 18), fund_prices 2 (3 → 2), toplam ~435 MB)
SELECT
  (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'signal_performance') AS signal_performance_indeks,
  (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'fund_prices')        AS fund_prices_indeks,
  pg_size_pretty(pg_total_relation_size('public.signal_performance')) AS signal_performance_boyut,
  pg_size_pretty(pg_database_size(current_database()))                AS db_toplam;
