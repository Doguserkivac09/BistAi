-- ════════════════════════════════════════════════════════════════════════════
-- 2026-12-16 · Veritabanı temizliği: açık yazma izinleri, kullanılmayan tablo, kopyalar, gereksiz indeksler
-- ✅ CANLIDA ÇALIŞTIRILDI (2026-12-16, kullanıcı, SQL Editor). Kontrol satırı beklenenle aynı: sp_indeks 12, politikalar 1/1/1, watchlist_unique 1, risk_snapshots yok, ai_budget anon/authenticated false · service true, korunan_unique 3, sp_boyut 238 MB, DB 378 MB (önce 435 MB).
-- ════════════════════════════════════════════════════════════════════════════
-- Kanıt: canlı Supabase (proje atdhhojyrsrtptwyhhkl), yalnız SELECT, 2026-12-15 ~02:00 UTC.
-- İstatistik penceresi: pg_stat_database.stats_reset = 2025-12-08 (bir yıllık idx_scan sayıları).
-- Koruma testi: lib/__tests__/veritabani-temizligi.test.ts (izin listesi; listede olmayan ifade yazılamaz).
--
-- ── A · GÜVENLİK ──────────────────────────────────────────────────────────────
-- A1 macro_data: "Macro data insert via service role" (WITH CHECK true) ve "… update via service role"
--    (USING true) politikaları ROL KISITI OLMADAN (public) tanımlı; anon rolünün tabloda INSERT/UPDATE
--    yetkisi de var (has_table_privilege = true). Yani tarayıcıdaki anon anahtarla herkes makro verisi
--    yazabilir/değiştirebilir. Bugün kodda bu tabloyu OKUYAN yer yok (Piyasa ekranı ve AI sohbetindeki <macro_data>
--    etiketi macro_snapshots'tan, /api/macro üzerinden geliyor); ileride okunursa zehirli veri olur. Tablo yalnız
--    yazıldığı için kaldırılmaya aday (ayrı iş).
--    Tek yazan: app/api/cron/macro-refresh/route.ts — SUPABASE_SERVICE_ROLE_KEY ile; service_role RLS'yi
--    zaten atlar, bu iki politikaya ihtiyacı yok. Okuma politikası ("Macro data read for all") kalır.
-- A2 reports: "Reports read via service role" adına rağmen USING true / public → herkes tüm şikâyetleri
--    (reporter_id, reason, detail) okuyabilir. Kodda okuyan yok (yalnız insert:
--    app/api/community/posts/[id]/report/route.ts:50). Ekleme politikası kalır. Tablo şu an boş.
-- A3 increment_ai_budget(text,int,timestamptz): SECURITY DEFINER, anon ve authenticated çağırabiliyor.
--    Tek çağıran lib/ai-budget.ts:64 — service-role istemcisiyle. Anon çağrısıyla (a) günlük AI bütçe
--    sayacı doldurulup AI özellikleri kapatılabilir, (b) ai_cache'e istenen anahtarla
--    explanation='budget_counter' satırı yazılabilir (önbellek zehirleme). service_role'ün açık yetkisi
--    (proacl: service_role=X) kalır. search_path sabitlenir (gövde tam nitelikli: public.ai_cache).
-- A4 protect_stripe_fields(), update_updated_at(): search_path sabit değil (Supabase lint 0011). Gövdeler
--    yalnız NEW/OLD alanları ve now() kullanıyor; search_path = public davranışı değiştirmez.
-- A5 risk_snapshots: 0 satır, hiç yazılmamış/okunmamış (idx_scan 0), kodda hiçbir referans yok
--    (git grep app lib scripts components). Ayrıca "Risk snapshots insert via service role" politikası
--    WITH CHECK true / public → anon yazabilir. Tablonun kendisi kaldırılır. Bağımlı görünüm/yabancı anahtar
--    yok (pg_depend, pg_constraint). CASCADE kullanılmaz: bağımlı bir şey çıkarsa işlem hata verip geri alınır.
--
-- ── B · KOPYALAR ──────────────────────────────────────────────────────────────
-- B1 watchlist: aynı (user_id, sembol) için iki UNIQUE kısıt var: watchlist_user_id_sembol_key (22 tarama,
--    kalır) ve watchlist_user_symbol_unique (0 tarama, düşer). Kodda ON CONFLICT ON CONSTRAINT kullanımı yok.
--    Çift satır yok (GROUP BY … HAVING count(*)>1 → 0).
-- B2 watchlist: iki politika aynı işi yapıyor: "Users can manage own watchlist" (ALL, USING+CHECK
--    auth.uid()=user_id, kalır) ve "users_own_watchlist" (ALL, yalnız USING; CHECK verilmediğinde
--    Postgres USING'i kullanır → eşdeğer, düşer). Kaynak: supabase/migrations/20260321_watchlist.sql:15.
-- B3 profiles: idx_profiles_stripe_customer (stripe_customer_id, kısmi) = profiles_stripe_customer_id_key
--    UNIQUE indeksinin kopyası; 0 tarama.
--
-- ── C · signal_performance İNDEKSLERİ (~59 MB) ────────────────────────────────
--    ad                                     boyut   idx_scan  neden
--    idx_signal_performance_unique_global   26 MB    189     kısmi UNIQUE (sembol,signal_type,entry_time)
--                                                            WHERE user_id IS NULL; aynı kolonlarda KISMİ
--                                                            OLMAYAN signal_performance_unique_signal zaten
--                                                            var → kısıt mantıken onun içinde. Upsert hakemi
--                                                            değil: PostgREST ON CONFLICT'e WHERE yazmaz,
--                                                            kısmi indeks yalnız WHERE verilince seçilir.
--                                                            Kısıt değil (pg_constraint'te yok).
--                                                            NOT: 20261215_indeks_temizligi.sql bu indeksi "upsert
--                                                            hakemi olabilir" diye korumuştu; inceleme sonucu hakem
--                                                            olamayacağı (kısmi + WHERE'siz ON CONFLICT) görüldü.
--    idx_signal_perf_regime                 8.6 MB     2     (regime) → idx_signal_performance_regime_type'ın ön eki
--    idx_signal_performance_last_refreshed  7.9 MB     1     bir yılda 1 tarama; sıralama JS'te yapılıyor
--                                                            (app/api/firsatlar/route.ts:804); evaluated=false
--                                                            için idx_signal_performance_active_refresh kalır
--    idx_signal_perf_evaluated              6.1 MB  5300     (evaluated) → idx_signal_perf_evaluated_entry'nin ön eki
--    idx_signal_perf_user_id                5.3 MB   225     (user_id) → idx_signal_perf_user_sembol'ün ön eki
--                                                            (auth.users yabancı anahtar kontrolü de onu kullanır)
--    signal_performance_market_idx          5.1 MB   184     (market) → idx_signal_performance_market_evaluated'ın ön eki
--    Beklenen: signal_performance 18 → 12 indeks; ~295 MB → ~236 MB.
--    Kalan tarafların CANLI tanımı (pg_get_indexdef, 2026-12-15; ajan SELECT ile okudu):
--      signal_performance_unique_signal        UNIQUE (sembol, signal_type, entry_time)   [WHERE yok]
--      idx_signal_performance_regime_type      (regime, signal_type, evaluated)
--      idx_signal_performance_market_evaluated (market, evaluated)
--      idx_signal_perf_evaluated_entry         (evaluated, entry_time)
--      idx_signal_perf_user_sembol             (user_id, sembol)
--      idx_signal_performance_active_refresh   (entry_time DESC, last_refreshed_at DESC) WHERE evaluated = false
--    Çalıştırmadan önce isteğe bağlı kontrol (salt okur):
--      SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'signal_performance' ORDER BY 1;
--
-- DOKUNULMAYANLAR (bilerek; ayrı iş):
--   ABD tabloları (aegis_us_*, apex_us_*) ve swing_sicil → PR-B (#21) birleşip CSV yedeği alındıktan sonra.
--   signal_direction_log → G-2 (/api/signals/latest hâlâ okuyor/yazıyor).
--   scanner_signals → TradingView köprüsü (app/api/tradingview-alert) yazıyor.
--   push_subscriptions (0 satır), signal_tracker (1 satır) → kodda yaşayan özellik var.
--   signal_performance "Users can manage own performance" (kullanıcı INSERT), profiles herkese açık okuma
--   (stripe_customer_id dahil), protect_stripe_fields tetikleyicisi → G-3 (rapor: docs/notlar/2026-12-16-veritabani-incelemesi.md).
--   Tetikleyici fonksiyonlarının anon EXECUTE yetkisi: tetikleyici fonksiyonu doğrudan çağrılamaz; zararsız.
--
-- Nasıl: SQL Editor'da dosyanın tamamını çalıştırın; ekranda yalnız son sorgunun (kontrol) sonucu görünür.
-- Cron saatleri dışında çalıştırın. Kilit 5 sn içinde alınamazsa işlem hata verip TAMAMEN geri alınır;
-- birkaç dakika sonra yeniden çalıştırın. BEGIN/COMMIT yalnız SQL Editor içindir.
--
-- Geri alma (gerekirse, tek tek):
--   CREATE POLICY "Macro data insert via service role" ON public.macro_data FOR INSERT WITH CHECK (true);
--   CREATE POLICY "Macro data update via service role" ON public.macro_data FOR UPDATE USING (true);
--   CREATE POLICY "Reports read via service role" ON public.reports FOR SELECT USING (true);
--   GRANT EXECUTE ON FUNCTION public.increment_ai_budget(text, integer, timestamptz) TO PUBLIC, anon, authenticated;
--   (Not: increment_ai_budget ileride DROP + CREATE ile yeniden oluşturulursa Supabase varsayılan yetkileri anon'a
--    EXECUTE'u geri verir; REVOKE satırı yeniden çalıştırılmalı.)
--   ALTER FUNCTION public.increment_ai_budget(text, integer, timestamptz) RESET search_path;
--   ALTER FUNCTION public.protect_stripe_fields() RESET search_path;
--   ALTER FUNCTION public.update_updated_at() RESET search_path;
--   CREATE TABLE public.risk_snapshots (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), score integer NOT NULL,
--     status text NOT NULL CHECK (status IN ('risk-off','neutral','risk-on')), components jsonb NOT NULL DEFAULT '{}',
--     inputs jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());   (supabase/schema.sql:145)
--   ALTER TABLE public.risk_snapshots ENABLE ROW LEVEL SECURITY;
--   CREATE POLICY "Risk snapshots read for all" ON public.risk_snapshots FOR SELECT USING (true);
--   CREATE INDEX idx_risk_snapshots_date ON public.risk_snapshots USING btree (created_at DESC);
--   (Açık yazma politikası "Risk snapshots insert via service role" bilerek GERİ GETİRİLMEZ.)
--   CREATE POLICY "users_own_watchlist" ON public.watchlist FOR ALL USING (auth.uid() = user_id);
--   ALTER TABLE public.watchlist ADD CONSTRAINT watchlist_user_symbol_unique UNIQUE (user_id, sembol);
--   CREATE INDEX idx_profiles_stripe_customer ON public.profiles USING btree (stripe_customer_id) WHERE (stripe_customer_id IS NOT NULL);
--   CREATE UNIQUE INDEX idx_signal_performance_unique_global ON public.signal_performance USING btree (sembol, signal_type, entry_time) WHERE (user_id IS NULL);
--   CREATE INDEX idx_signal_perf_regime ON public.signal_performance USING btree (regime);
--   CREATE INDEX signal_performance_market_idx ON public.signal_performance USING btree (market);
--   CREATE INDEX idx_signal_perf_evaluated ON public.signal_performance USING btree (evaluated);
--   CREATE INDEX idx_signal_perf_user_id ON public.signal_performance USING btree (user_id);
--   CREATE INDEX idx_signal_performance_last_refreshed ON public.signal_performance USING btree (last_refreshed_at DESC NULLS LAST);
-- ════════════════════════════════════════════════════════════════════════════

BEGIN;
SET LOCAL lock_timeout = '5s';

-- A · güvenlik
DROP POLICY IF EXISTS "Macro data insert via service role" ON public.macro_data;
DROP POLICY IF EXISTS "Macro data update via service role" ON public.macro_data;
DROP POLICY IF EXISTS "Reports read via service role" ON public.reports;
REVOKE EXECUTE ON FUNCTION public.increment_ai_budget(text, integer, timestamptz) FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.increment_ai_budget(text, integer, timestamptz) SET search_path = public;
ALTER FUNCTION public.protect_stripe_fields() SET search_path = public;
ALTER FUNCTION public.update_updated_at() SET search_path = public;
DROP TABLE IF EXISTS public.risk_snapshots;

-- B · kopyalar
DROP POLICY IF EXISTS "users_own_watchlist" ON public.watchlist;
ALTER TABLE public.watchlist DROP CONSTRAINT IF EXISTS watchlist_user_symbol_unique;
DROP INDEX IF EXISTS public.idx_profiles_stripe_customer;

-- C · signal_performance
DROP INDEX IF EXISTS public.idx_signal_performance_unique_global;
DROP INDEX IF EXISTS public.idx_signal_perf_regime;
DROP INDEX IF EXISTS public.signal_performance_market_idx;
DROP INDEX IF EXISTS public.idx_signal_perf_evaluated;
DROP INDEX IF EXISTS public.idx_signal_perf_user_id;
DROP INDEX IF EXISTS public.idx_signal_performance_last_refreshed;

COMMIT;

-- Kontrol. Beklenen: sp_indeks 12 · macro_data_politika 1 · reports_politika 1 · watchlist_politika 1 ·
-- watchlist_unique 1 · risk_snapshots_var false · ai_budget_anon false · ai_budget_authenticated false ·
-- ai_budget_service true · korunan_unique 3 · sp_boyut ~236 MB
SELECT
  (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'signal_performance') AS sp_indeks,
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'macro_data')        AS macro_data_politika,
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'reports')           AS reports_politika,
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'watchlist')         AS watchlist_politika,
  (SELECT count(*) FROM pg_constraint WHERE conrelid = 'public.watchlist'::regclass AND contype = 'u') AS watchlist_unique,
  (to_regclass('public.risk_snapshots') IS NOT NULL)                                                 AS risk_snapshots_var,
  has_function_privilege('anon', 'public.increment_ai_budget(text, integer, timestamptz)', 'EXECUTE')          AS ai_budget_anon,
  has_function_privilege('authenticated', 'public.increment_ai_budget(text, integer, timestamptz)', 'EXECUTE') AS ai_budget_authenticated,
  has_function_privilege('service_role', 'public.increment_ai_budget(text, integer, timestamptz)', 'EXECUTE')  AS ai_budget_service,
  (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname IN
     ('signal_performance_pkey', 'signal_performance_unique_signal', 'signal_performance_daily_unique'))       AS korunan_unique,
  pg_size_pretty(pg_total_relation_size('public.signal_performance'))                               AS sp_boyut,
  pg_size_pretty(pg_database_size(current_database()))                                              AS db_toplam;
