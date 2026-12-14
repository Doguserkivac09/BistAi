/**
 * /api/backtesting sayfalama.
 *
 * Sayfalar paralel `.range()` ile çekiliyor. Deterministik `.order()` olmadan
 * Postgres sıra garantisi vermez → sayfalar çakışır / satır atlanır.
 * Sayım sorgusu ile sayfa sorgusu aynı filtre setini taşımazsa sayfa sayısı
 * yanlış hesaplanır. Filtre seti tek yardımcıda (`backtestingFiltrele`) kurulur;
 * davranışı sahte sorgu nesnesiyle sınanır, route'un yalnız bu yardımcıyı iki
 * sorguda da kullandığı ve sayfayı `id` ile sıraladığı kaynakta doğrulanır.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { backtestingFiltrele } from '../backtesting-sorgu'

type Cagri = [string, string, unknown]

class SahteSorgu {
  cagrilar: Cagri[] = []
  eq(k: string, v: unknown) { this.cagrilar.push(['eq', k, v]); return this }
  gte(k: string, v: unknown) { this.cagrilar.push(['gte', k, v]); return this }
}

describe('backtestingFiltrele', () => {
  it('direction yokken evaluated + entry_time filtresi', () => {
    const q = backtestingFiltrele(new SahteSorgu(), { cutoffIso: '2026-01-01T00:00:00.000Z', direction: null })
    assert.deepEqual(q.cagrilar, [
      ['eq', 'evaluated', true],
      ['gte', 'entry_time', '2026-01-01T00:00:00.000Z'],
    ])
  })

  it('direction verilince ona da filtre', () => {
    const q = backtestingFiltrele(new SahteSorgu(), { cutoffIso: 'X', direction: 'asagi' })
    assert.deepEqual(q.cagrilar, [
      ['eq', 'evaluated', true],
      ['gte', 'entry_time', 'X'],
      ['eq', 'direction', 'asagi'],
    ])
  })

  it('aynı builder nesnesini döner (zincir korunur)', () => {
    const s = new SahteSorgu()
    assert.equal(backtestingFiltrele(s, { cutoffIso: 'X', direction: null }), s)
  })
})

describe('backtesting route bağlantısı', () => {
  const src = readFileSync(join(process.cwd(), 'app/api/backtesting/route.ts'), 'utf8')

  it('sayım ve sayfa sorgusu filtreyi yardımcıdan alır (iki kullanım)', () => {
    const n = src.match(/backtestingFiltrele\(/g)?.length ?? 0
    assert.equal(n, 2)
  })

  it('route içinde elle yazılmış PostgREST filtresi yok (hepsi yardımcıdan)', () => {
    assert.doesNotMatch(src, /\.(eq|neq|gt|gte|lt|lte|in|is|or|not|match|like|ilike|contains|filter)\(\s*['"`{]/)
  })

  it('iki çağrı da aynı filtre nesnesini alır', () => {
    const n = src.match(/backtestingFiltrele\([^;]*?,\s*filtre\s*,?\s*\)/g)?.length ?? 0
    assert.equal(n, 2)
  })

  it('sayfa sorgusu benzersiz id ile sıralı', () => {
    assert.match(src, /\.order\(\s*['"`]id['"`]/)
  })
})
