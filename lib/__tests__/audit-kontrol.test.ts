/**
 * CI bağımlılık açığı kapısı (docs/GUVENLIK.md G8, docs/MAIN-KORUMASI.md "Bilinen açıklar")
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { kabulEdilmeyenAciklar } from '../ci/audit-kontrol'

const rapor = (v: Record<string, string>) => ({
  vulnerabilities: Object.fromEntries(Object.entries(v).map(([ad, severity]) => [ad, { severity }])),
})

describe('kabulEdilmeyenAciklar', () => {
  it('yüksek/kritik ve bilinen listede olmayan paketi döndürür', () => {
    assert.deepEqual(kabulEdilmeyenAciklar(rapor({ lodash: 'high' }), []), ['lodash (high)'])
  })

  it('bilinen listedeki paketi kabul eder', () => {
    assert.deepEqual(kabulEdilmeyenAciklar(rapor({ next: 'critical', postcss: 'high' }), ['next', 'postcss']), [])
  })

  it('orta ve düşük açıkları kapıya takmaz', () => {
    assert.deepEqual(kabulEdilmeyenAciklar(rapor({ esbuild: 'low', foo: 'moderate' }), []), [])
  })

  it('boş raporda boş döner', () => {
    assert.deepEqual(kabulEdilmeyenAciklar({}, []), [])
  })
})
