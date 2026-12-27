/**
 * Sparkline / alan grafiği SVG yolu (docs/specs/2026-12-27-tasarim-k1.md "Sparkline").
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { alanYolu, sparkYolu } from '../grafik/yol'

const B = { genislik: 100, yukseklik: 20, pay: 0 }

describe('sparkYolu', () => {
  it('2 noktadan az → boş', () => {
    assert.equal(sparkYolu([], B), '')
    assert.equal(sparkYolu([5], B), '')
  })
  it('en düşük değer altta, en yüksek üstte; x eşit aralıklı', () => {
    assert.equal(sparkYolu([1, 3, 2], B), 'M0 20 L50 0 L100 10')
  })
  it('pay kenarlardan içeri çeker', () => {
    assert.equal(sparkYolu([1, 2], { genislik: 100, yukseklik: 20, pay: 2 }), 'M2 18 L98 2')
  })
  it('düz seri orta çizgide', () => {
    assert.equal(sparkYolu([4, 4, 4], B), 'M0 10 L50 10 L100 10')
  })
  it('sonlu olmayan değerler atlanır', () => {
    assert.equal(sparkYolu([1, Number.NaN, 3, null as unknown as number], B), 'M0 20 L100 0')
  })
  it('koordinatlar en çok bir ondalık', () => {
    const y = sparkYolu([1, 2, 1.5, 3], { genislik: 10, yukseklik: 7, pay: 0 })
    assert.ok(!/\d\.\d\d/.test(y), y)
  })
})

describe('alanYolu', () => {
  it('çizgiyi tabana kapatır', () => {
    assert.equal(alanYolu([1, 3, 2], B), 'M0 20 L50 0 L100 10 L100 20 L0 20 Z')
  })
  it('2 noktadan az → boş', () => assert.equal(alanYolu([1], B), ''))
})
