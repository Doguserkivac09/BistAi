/**
 * K1 bileşenlerinin metin biçimi (docs/specs/2026-12-27-tasarim-k1.md kabul 3:
 * renk tek başına anlam taşımaz). Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { cubukErisilebilirMetin, cubukMetni, degisimMetni, degisimYonu, payMetni, sayiMetni } from '../k1-bicim'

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

describe('CubukSatir metinleri', () => {
  it('fiyat ve nötr: değer işaretiyle', () => {
    for (const tur of ['fiyat', 'notr'] as const) {
      assert.equal(cubukMetni(4.8, tur), '+4,8%')
      assert.equal(cubukMetni(-0.4, tur), '-0,4%')
    }
  })
  it('pay: "%34", negatifte işaret önde ("-%3", "%-3" değil)', () => {
    assert.equal(cubukMetni(34.4, 'pay'), '%34')
    assert.equal(cubukMetni(-3, 'pay'), '-%3')
    assert.equal(payMetni(0), '%0')
    assert.equal(payMetni(null), '—')
  })
  it('eksik → "veri yok"', () => {
    assert.equal(cubukMetni(null, 'fiyat'), 'veri yok')
    assert.equal(cubukMetni(Number.NaN, 'pay'), 'veri yok')
  })
  it('erişilebilir metin değeri işaretiyle okur', () => {
    assert.equal(cubukErisilebilirMetin('Bankacılık', 4.8, 'fiyat'), 'Bankacılık: +4,8%')
    assert.equal(cubukErisilebilirMetin('Perakende', -0.4, 'notr'), 'Perakende: -0,4%')
    assert.equal(cubukErisilebilirMetin('Hisse', -3, 'pay'), 'Hisse: -%3')
    assert.equal(cubukErisilebilirMetin('Enerji', null, 'fiyat'), 'Enerji: veri yok')
  })
})

describe('sayiMetni', () => {
  it('Türkçe biçim; sonlu olmayan → "—"', () => {
    assert.equal(sayiMetni(11098), '11.098')
    assert.equal(sayiMetni(51.44, 2), '51,44')
    assert.equal(sayiMetni(Number.NaN), '—')
    assert.equal(sayiMetni(Number.POSITIVE_INFINITY, 2), '—')
  })
})
