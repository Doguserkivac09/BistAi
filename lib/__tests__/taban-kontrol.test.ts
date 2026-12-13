/**
 * "Bilinen ihlaller listesi yalnız küçülür" — CI kapısı (docs/ILKELER.md, docs/MAIN-KORUMASI.md)
 * Aynı PR'da taban dosyasındaki bir sayıyı artırıp CI'ı yeşil tutmayı engeller.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { tabanBuyumeleri } from '../ci/taban-kontrol'

describe('tabanBuyumeleri', () => {
  it('sayı artışını bildirir', () => {
    assert.deepEqual(tabanBuyumeleri({ I1: { 'a.ts': 2 } }, { I1: { 'a.ts': 3 } }), ['I1 a.ts: 2 → 3'])
  })

  it('yeni dosya eklenmesini bildirir', () => {
    assert.deepEqual(tabanBuyumeleri({ I1: {} }, { I1: { 'b.ts': 1 }, I5: { 'c.tsx': 1 } }), [
      'I1 b.ts: 0 → 1',
      'I5 c.tsx: 0 → 1',
    ])
  })

  it('azalma ve silinmeyi kabul eder', () => {
    assert.deepEqual(tabanBuyumeleri({ I1: { 'a.ts': 3, 'b.ts': 1 } }, { I1: { 'a.ts': 1 } }), [])
  })

  it('değişmeyen tabanı kabul eder', () => {
    const t = { I1: { 'a.ts': 2 }, I5: {} }
    assert.deepEqual(tabanBuyumeleri(t, t), [])
  })
})
