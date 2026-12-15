/**
 * 2026-12-15 indeks temizliği migration'ı için koruma testi.
 *
 * Canlı ölçüm (Supabase, pg_stat_user_indexes, istatistik 2026-02-24'ten beri):
 *   - idx_scan = 0: idx_signal_perf_rr, idx_signal_perf_return30d, idx_signal_perf_adv, idx_signal_perf_weekly
 *   - kopya: idx_signal_perf_sembol_type_entry (= signal_performance_unique_signal kolonları),
 *            idx_fund_prices_code_date (= fund_prices_pkey (universe, code, date))
 * Benzersiz indeksler ve birincil anahtarlar upsert'lerin hakemi olabileceği için düşürülmez.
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

function sqlGovdesi(): string {
  // Yorum satırlarını at: yalnız çalışacak SQL denetlenir.
  return readFileSync(DOSYA, 'utf8')
    .split('\n')
    .filter((s) => !s.trim().startsWith('--'))
    .join('\n');
}

test('migration dosyası var', () => {
  assert.ok(existsSync(DOSYA), `${DOSYA} yok`);
});

test('tam olarak altı indeks düşürülür (fazlası da eksiği de yok)', () => {
  const govde = sqlGovdesi();
  const dusen = [...govde.matchAll(/DROP\s+INDEX\s+(?:CONCURRENTLY\s+)?IF\s+EXISTS\s+public\.(\w+)/gi)]
    .map((m) => m[1])
    .sort();
  assert.deepEqual(dusen, DUSECEKLER);
  const tumDrop = [...govde.matchAll(/DROP\s+/gi)].length;
  assert.equal(tumDrop, DUSECEKLER.length, 'beklenmeyen bir DROP ifadesi var');
});

test('benzersiz indekslere ve birincil anahtarlara dokunulmaz', () => {
  const govde = sqlGovdesi();
  for (const ad of KORUNANLAR) {
    assert.ok(!govde.includes(ad), `${ad} çalışan SQL'de geçmemeli`);
  }
  assert.ok(!/\bCONSTRAINT\b/i.test(govde), 'kısıt değişikliği olmamalı');
});

test('veri değiştiren ifade yok (DELETE/UPDATE/INSERT/TRUNCATE/ALTER TABLE)', () => {
  const govde = sqlGovdesi();
  assert.ok(!/\b(DELETE|UPDATE|INSERT|TRUNCATE)\b/i.test(govde));
  assert.ok(!/ALTER\s+TABLE/i.test(govde));
});
