/**
 * 2026-12-15 indeks temizliği migration'ı için koruma testi.
 *
 * Canlı ölçüm (Supabase, pg_stat_user_indexes, istatistik 2026-02-24'ten beri):
 *   - idx_scan = 0: idx_signal_perf_rr, idx_signal_perf_return30d, idx_signal_perf_adv, idx_signal_perf_weekly
 *   - kopya: idx_signal_perf_sembol_type_entry (= signal_performance_unique_signal kolonları),
 *            idx_fund_prices_code_date (= fund_prices_pkey (universe, code, date))
 * Benzersiz indeksler ve birincil anahtarlar upsert'lerin hakemi olduğu için düşürülmez.
 *
 * Test bir İZİN listesidir: çalışan her ifade yalnız aşağıdaki biçimlerden biri olabilir.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DOSYA = join(process.cwd(), 'supabase/migrations/20261215_indeks_temizligi.sql');

const DUSECEKLER = [
  'idx_signal_perf_rr',
  'idx_signal_perf_return30d',
  'idx_signal_perf_adv',
  'idx_signal_perf_weekly',
  'idx_signal_perf_sembol_type_entry',
  'idx_fund_prices_code_date',
].sort();

const KORUNANLAR = [
  'signal_performance_pkey',
  'signal_performance_unique_signal',
  'signal_performance_daily_unique',
  'idx_signal_performance_unique_global',
  'fund_prices_pkey',
];

const DROP_BICIMI = /^DROP INDEX IF EXISTS public\.([a-z0-9_]+)$/;
const LOCK_BICIMI = /^SET LOCAL lock_timeout = '\d+s'$/;

/** Yorumları (satır içi `--` ve blok yorumu dahil) atıp ifadelere böler. */
function ifadeler(): string[] {
  const ham = readFileSync(DOSYA, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--.*$/gm, '');
  return ham
    .split(';')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 0);
}

test('migration dosyası var', () => {
  assert.ok(existsSync(DOSYA), `${DOSYA} yok`);
});

test('her ifade izin listesinde: BEGIN, lock_timeout, DROP INDEX IF EXISTS public.x, COMMIT, salt okuyan SELECT', () => {
  for (const s of ifadeler()) {
    const izinli =
      s === 'BEGIN' || s === 'COMMIT' || LOCK_BICIMI.test(s) || DROP_BICIMI.test(s) || /^SELECT\b/.test(s);
    assert.ok(izinli, `izin verilmeyen ifade: ${s}`);
  }
});

test('sıra: BEGIN → lock_timeout → altı DROP → COMMIT → kontrol SELECT', () => {
  const s = ifadeler();
  assert.equal(s[0], 'BEGIN');
  assert.match(s[1], LOCK_BICIMI);
  const dusen = s.slice(2, 8).map((x) => DROP_BICIMI.exec(x)?.[1]);
  assert.deepEqual([...dusen].sort(), DUSECEKLER);
  assert.equal(s[8], 'COMMIT');
  assert.match(s[9], /^SELECT\b/);
  assert.equal(s.length, 10);
});

test('benzersiz indekslere ve birincil anahtarlara dokunulmaz', () => {
  for (const s of ifadeler().filter((x) => !/^SELECT\b/.test(x))) {
    for (const ad of KORUNANLAR) assert.ok(!s.includes(ad), `${ad} değiştiren ifadede geçmemeli`);
  }
});

test('kontrol SELECT gerçekten salt okur; CASCADE ve CONCURRENTLY yok', () => {
  const govde = ifadeler().join(';\n');
  assert.ok(!/\b(DELETE|UPDATE|INSERT|TRUNCATE|GRANT|REVOKE|ALTER|CREATE|CASCADE|CONCURRENTLY)\b/i.test(govde));
});
