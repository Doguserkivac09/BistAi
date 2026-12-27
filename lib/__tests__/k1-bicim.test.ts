/**
 * K1 bileşenlerinin metin biçimi (docs/specs/2026-12-27-tasarim-k1.md kabul 3:
 * renk tek başına anlam taşımaz). Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { cubukErisilebilirMetin, degisimMetni, degisimYonu } from '../k1-bicim'

describe('degisimMetni (Degisim bileşeni)', () => {
  it('kabul 3 örnekleri', () => {
    assert.equal(degisimMetni(0.8), '+0,8%')
    assert.equal(degisimMetni(-0.42), '-0,4%')
    assert.equal(degisimMetni(0), '0,0%')
    assert.equal(degisimMetni(null), '—')
  })
  it('sonlu olmayan → "—"', () => {
    assert.equal(degisimMetni(Number.NaN), '—')
    assert.equal(degisimMetni(undefined), '—')
  })
  it('bp birimi', () => {
    assert.equal(degisimMetni(4.5, 'bp'), '+5 bp')
    assert.equal(degisimMetni(-12, 'bp'), '-12 bp')
  })
})

describe('degisimYonu', () => {
  it('yuvarlanmış değere göre yön; sıfır ve eksik nötr', () => {
    assert.equal(degisimYonu(0.8), 'artis')
    assert.equal(degisimYonu(-0.42), 'dusus')
    assert.equal(degisimYonu(0.04), 'notr')
    assert.equal(degisimYonu(null), 'notr')
  })
})

describe('cubukErisilebilirMetin (CubukSatir)', () => {
  it('değeri işaretiyle okur', () => {
    assert.equal(cubukErisilebilirMetin('Bankacılık', 4.8), 'Bankacılık: +4,8%')
    assert.equal(cubukErisilebilirMetin('Perakende', -0.4), 'Perakende: -0,4%')
    assert.equal(cubukErisilebilirMetin('Enerji', null), 'Enerji: veri yok')
  })
})
