/**
 * 2026-12-16 veritabanı temizliği migration'ı için koruma testi.
 *
 * Test bir İZİN listesidir: dosyadaki her çalışan ifade aşağıda adı geçen nesnelerden birine,
 * izin verilen biçimde dokunabilir. Listede olmayan bir tablo/indeks/politika düşürülemez;
 * DELETE/UPDATE/INSERT/TRUNCATE/GRANT/CASCADE gibi ifadeler yazılamaz.
 *
 * Kanıtlar migration dosyasının başlığındadır (canlı Supabase, salt okuma, 2026-12-15).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { sqlIfadeleri, cagrilanAdlar } from './yardimci/sql-ifadeler';

const DOSYA = join(process.cwd(), 'supabase/migrations/20261216_veritabani_temizligi.sql');

/** Değiştiren ifadelerin tam listesi (sıra önemli değil, küme birebir eşleşmeli). */
const BEKLENEN = [
  // A · güvenlik
  'DROP POLICY IF EXISTS "Macro data insert via service role" ON public.macro_data',
  'DROP POLICY IF EXISTS "Macro data update via service role" ON public.macro_data',
  'DROP POLICY IF EXISTS "Reports read via service role" ON public.reports',
  'REVOKE EXECUTE ON FUNCTION public.increment_ai_budget(text, integer, timestamptz) FROM PUBLIC, anon, authenticated',
  'ALTER FUNCTION public.increment_ai_budget(text, integer, timestamptz) SET search_path = public',
  'ALTER FUNCTION public.protect_stripe_fields() SET search_path = public',
  'ALTER FUNCTION public.update_updated_at() SET search_path = public',
  'DROP TABLE IF EXISTS public.risk_snapshots',
  // B · kopyalar
  'DROP POLICY IF EXISTS "users_own_watchlist" ON public.watchlist',
  'ALTER TABLE public.watchlist DROP CONSTRAINT IF EXISTS watchlist_user_symbol_unique',
  'DROP INDEX IF EXISTS public.idx_profiles_stripe_customer',
  // C · signal_performance'ta başka indeksin ön eki olan / kullanılmayan indeksler
  'DROP INDEX IF EXISTS public.idx_signal_performance_unique_global',
  'DROP INDEX IF EXISTS public.idx_signal_perf_regime',
  'DROP INDEX IF EXISTS public.signal_performance_market_idx',
  'DROP INDEX IF EXISTS public.idx_signal_perf_evaluated',
  'DROP INDEX IF EXISTS public.idx_signal_perf_user_id',
  'DROP INDEX IF EXISTS public.idx_signal_performance_last_refreshed',
].sort();

/** Upsert hakemi ya da kopyanın "kalan" tarafı olan nesneler: değiştiren ifadede adı geçmez. */
const KORUNANLAR = [
  'signal_performance_pkey',
  'signal_performance_unique_signal',
  'signal_performance_daily_unique',
  'idx_signal_performance_regime_type',
  'idx_signal_performance_market_evaluated',
  'idx_signal_perf_evaluated_entry',
  'idx_signal_perf_user_sembol',
  'idx_signal_performance_active_refresh',
  'watchlist_user_id_sembol_key',
  '"Users can manage own watchlist"',
  'profiles_stripe_customer_id_key',
  '"Macro data read for all"',
  '"Users can create reports"',
];

const LOCK_BICIMI = /^SET LOCAL lock_timeout = '\d+s'$/;

function ifadeler(): string[] {
  return sqlIfadeleri(readFileSync(DOSYA, 'utf8'));
}

/** Kontrol SELECT'inde çağrılabilecek adlar (salt okuyan fonksiyonlar + SQL sözcükleri). */
const SELECT_IZINLI = new Set([
  'select', 'in', 'and', 'or', 'not',
  'count', 'has_function_privilege', 'to_regclass', 'pg_size_pretty', 'pg_total_relation_size',
  'pg_database_size', 'current_database',
]);

test('migration dosyası var', () => {
  assert.ok(existsSync(DOSYA), `${DOSYA} yok`);
});

test('sıra: BEGIN → lock_timeout → değiştiren ifadeler → COMMIT → tek kontrol SELECT', () => {
  const s = ifadeler();
  assert.equal(s[0], 'BEGIN');
  assert.match(s[1], LOCK_BICIMI);
  const commit = s.indexOf('COMMIT');
  assert.equal(commit, s.length - 2, 'COMMIT sondan ikinci ifade olmalı');
  assert.match(s[s.length - 1], /^SELECT\b/);
});

test('değiştiren ifadeler izin listesiyle birebir aynı (eksik ya da fazla yok)', () => {
  const s = ifadeler();
  const govde = s.slice(2, s.indexOf('COMMIT'));
  assert.deepEqual([...govde].sort(), BEKLENEN);
});

test('korunan nesnelerin adı değiştiren ifadelerde geçmez', () => {
  const s = ifadeler();
  const govde = s.slice(0, s.indexOf('COMMIT'));
  for (const ifade of govde) {
    for (const ad of KORUNANLAR) assert.ok(!ifade.includes(ad), `${ad} değiştiren ifadede geçmemeli: ${ifade}`);
  }
});

test('veri silen/izin veren ifade, CASCADE ve CONCURRENTLY yok', () => {
  const govde = ifadeler().join(';\n');
  assert.ok(!/\b(DELETE|UPDATE|INSERT|TRUNCATE|GRANT|CASCADE|CONCURRENTLY)\b/i.test(govde.replace(/"[^"]*"/g, '""')));
});

test('kontrol SELECT yalnız salt okuyan fonksiyonları çağırır', () => {
  const s = ifadeler();
  const yasak = cagrilanAdlar(s[s.length - 1]).filter((ad) => !SELECT_IZINLI.has(ad));
  assert.deepEqual(yasak, []);
});

test('ayrıştırıcı: blok yorumu reddedilir, tırnak içindeki -- ve ; metin sayılır', () => {
  // Postgres'te satır yorumu içindeki /* etkisizdir: aradaki ifade görünür kalmalı (izin listesi yakalar).
  assert.deepEqual(sqlIfadeleri('-- /* gizli\nDROP TABLE public.profiles;\n-- */'), ['DROP TABLE public.profiles']);
  assert.throws(() => sqlIfadeleri('/* x */ SELECT 1'), /blok yorumu/);
  assert.throws(() => sqlIfadeleri("SELECT E'\\' -- '; DROP TABLE public.profiles; --"), /ters bölü/);
  assert.throws(() => sqlIfadeleri('SELECT $a$ -- $a$; DROP TABLE public.profiles; --'), /dolar/);
  assert.deepEqual(sqlIfadeleri(`DROP POLICY IF EXISTS "a -- b; c" ON t; -- yorum\nSELECT 1`), [
    'DROP POLICY IF EXISTS "a -- b; c" ON t',
    'SELECT 1',
  ]);
  assert.deepEqual(cagrilanAdlar("SELECT count(*), pg_terminate_backend (1), 'x(y)'"), ['count', 'pg_terminate_backend']);
});
