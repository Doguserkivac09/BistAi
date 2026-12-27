/**
 * K1 kontrast (docs/specs/2026-12-27-tasarim-k1.md kabul 4). Değerler `app/globals.css`'teki
 * `--k1-*` bloklarından AYRIŞTIRILIR; kopya tablo yok. Eşik WCAG AA metin: 4,5:1.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { degiskenBlogu, globalsCss, kanal, kontrast } from './yardimci/k1-css'

const CSS = globalsCss()
const TEMALAR = { acik: degiskenBlogu(CSS, ':root'), koyu: degiskenBlogu(CSS, '.dark') }

const CIFTLER: [on: string, arka: string][] = [
  ['ink', 'zemin'],
  ['govde', 'zemin'],
  ['t2', 'zemin'],
  ['up-metin', 'zemin'],
  ['down-metin', 'zemin'],
  ['t2', 'fill'],
  ['bilgi', 'bilgi-zemin'],
]

describe('K1 kontrast ≥ 4,5:1', () => {
  it('kontrast hesabı bilinen değerleri verir', () => {
    assert.equal(Math.round(kontrast([0, 0, 0], [255, 255, 255]) * 10) / 10, 21)
    assert.equal(kontrast([255, 255, 255], [255, 255, 255]), 1)
  })
  for (const [tema, blok] of Object.entries(TEMALAR)) {
    for (const [on, arka] of CIFTLER) {
      it(`${tema}: ${on} / ${arka}`, () => {
        const a = kanal(blok[`--k1-${on}`] ?? '')
        const b = kanal(blok[`--k1-${arka}`] ?? '')
        assert.ok(a && b, `${tema} ${on}/${arka} tanımlı değil`)
        const oran = kontrast(a, b)
        assert.ok(oran >= 4.5, `${tema} ${on}/${arka} = ${oran.toFixed(2)}`)
      })
    }
  }
})
