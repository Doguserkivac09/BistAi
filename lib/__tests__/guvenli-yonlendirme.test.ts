/**
 * Açık yönlendirme koruması (spec docs/specs/2026-12-22-hiz-siniri-g5.md kabul 6, G10).
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { guvenliIcYol } from '../auth/yonlendirme'

const oku = (yol: string) => readFileSync(join(process.cwd(), yol), 'utf8')

describe('guvenliIcYol', () => {
  const kotu = [
    '/\\evil.com',
    '//evil.com',
    '/%5cevil.com',
    '/%5Cevil.com',
    '/%2f%2fevil.com',
    'https://evil.com',
    '\t//evil.com',
    '/\t/evil.com',
    'javascript:x',
    'evil.com',
    '',
  ]
  for (const k of kotu) {
    it(`reddedilir: ${JSON.stringify(k)}`, () => {
      assert.equal(guvenliIcYol(k, '/bugun'), '/bugun')
    })
  }
  it('null / undefined → varsayılan', () => {
    assert.equal(guvenliIcYol(null, '/bugun'), '/bugun')
    assert.equal(guvenliIcYol(undefined, null), null)
  })
  it('site içi yol + sorgu + hash olduğu gibi', () => {
    assert.equal(guvenliIcYol('/hisse/THYAO?sekme=temel', '/bugun'), '/hisse/THYAO?sekme=temel')
    assert.equal(guvenliIcYol('/portfolyo#ozet', '/bugun'), '/portfolyo#ozet')
  })
  it('dönen değer URL\'den yeniden kurulur (ham girdi değil)', () => {
    assert.equal(guvenliIcYol('/a/../hisse/THYAO', '/bugun'), '/hisse/THYAO')
  })
})

describe('çağrı noktaları (kaynak taraması)', () => {
  for (const yol of ['components/new/GirisScreen.tsx', 'app/auth/callback/route.ts']) {
    it(`${yol}: startsWith('//') kalmadı, guvenliIcYol kullanılıyor`, () => {
      const src = oku(yol)
      assert.doesNotMatch(src, /startsWith\(\s*['"]\/\/['"]\s*\)/)
      assert.match(src, /guvenliIcYol\(/)
    })
  }
})
