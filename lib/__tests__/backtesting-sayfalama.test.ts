/**
 * /api/backtesting sayfalama — statik kaynak testi.
 *
 * Sayfalar paralel `.range()` ile çekiliyor. Deterministik `.order()` olmadan
 * Postgres sıra garantisi vermez → sayfalar çakışır / satır atlanır.
 * Sayım sorgusu ile sayfa sorgusu aynı filtre setini taşımazsa sayfa sayısı
 * yanlış hesaplanır (fazla boş sayfa ya da eksik).
 *
 * Sorgu kurulumu route içinde inline olduğundan kaynak metin üzerinde doğrulanır.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const src = readFileSync(join(process.cwd(), 'app/api/backtesting/route.ts'), 'utf8')

function bolge(baslangic: string, bitis: string): string {
  const i = src.indexOf(baslangic)
  assert.ok(i >= 0, `başlangıç işareti bulunamadı: ${baslangic}`)
  const j = src.indexOf(bitis, i)
  assert.ok(j > i, `bitiş işareti bulunamadı: ${bitis}`)
  return src.slice(i, j)
}

/** Bölgedeki filtre çağrıları: "eq:evaluated", "gte:entry_time", ... */
function filtreler(metin: string): string[] {
  const re = /\.(eq|neq|gte|gt|lte|lt|in|is|or|filter|like|ilike)\(\s*'([^']+)'/g
  const set = new Set<string>()
  for (const m of metin.matchAll(re)) set.add(`${m[1]}:${m[2]}`)
  return [...set].sort()
}

const sayim = bolge("count: 'exact'", 'if (countError)')
const sayfa = bolge('const pagePromises', 'Promise.all(pagePromises)')

describe('backtesting sayfalama', () => {
  it('sayfa sorgusu deterministik sıralı (benzersiz id — uuid PK)', () => {
    assert.match(sayfa, /\.order\(\s*'id'\s*,\s*\{\s*ascending:\s*true\s*\}\s*\)/)
  })

  it('sayım ve sayfa sorgusu aynı filtre setini kullanır', () => {
    const a = filtreler(sayim)
    const b = filtreler(sayfa)
    assert.ok(a.length > 0, 'sayım bölgesinde filtre bulunamadı')
    assert.deepEqual(a, b)
  })

  it('direction filtresi sayımda da var', () => {
    assert.ok(filtreler(sayim).includes('eq:direction'))
  })
})
