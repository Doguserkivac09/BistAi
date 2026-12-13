/**
 * Sicil eşiği — İ1 (docs/ILKELER.md)
 * Bir karar etiketi ancak sicilDurumu === 'gecerli' ise gösterilebilir.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { farkGuvenAraligi, sicilDurumu, SICIL_DEFTERI, SICIL_MIN_N } from '../sicil'

const yakin = (a: number, b: number, tol = 1e-4) =>
  assert.ok(Math.abs(a - b) < tol, `${a} ≉ ${b}`)

describe('farkGuvenAraligi', () => {
  it('%95 normal yaklaşımla aralık hesaplar', () => {
    const ga = farkGuvenAraligi([...Array(15).fill(0.01), ...Array(15).fill(0.03)])
    assert.equal(ga.n, 30)
    yakin(ga.ort, 0.02)
    yakin(ga.alt, 0.01636)
    yakin(ga.ust, 0.02364)
  })

  it('sapma sıfırsa aralık ortalamaya çöker, NaN üretmez', () => {
    const ga = farkGuvenAraligi(Array(40).fill(0.005))
    assert.equal(ga.alt, 0.005)
    assert.equal(ga.ust, 0.005)
    assert.equal(ga.ort, 0.005)
  })

  it('boş girdide sıfır döner ve yetersiz örneklem sayılır', () => {
    const ga = farkGuvenAraligi([])
    assert.deepEqual(ga, { ort: 0, alt: 0, ust: 0, n: 0 })
    assert.equal(sicilDurumu({ ga }), 'yetersiz-orneklem')
  })

  it('tek gözlemde NaN üretmez', () => {
    const ga = farkGuvenAraligi([0.01])
    assert.ok(!Number.isNaN(ga.alt) && !Number.isNaN(ga.ust))
  })
})

describe('sicilDurumu', () => {
  it('eşik 30', () => assert.equal(SICIL_MIN_N, 30))

  it('n=29 → yetersiz örneklem', () => {
    assert.equal(sicilDurumu({ ga: { ort: 0.02, alt: 0.01, ust: 0.03, n: 29 } }), 'yetersiz-orneklem')
  })

  it('n=30 ve alt uç > 0 → geçerli', () => {
    assert.equal(sicilDurumu({ ga: { ort: 0.01, alt: 0.0001, ust: 0.02, n: 30 } }), 'gecerli')
  })

  it('alt uç tam 0 → anlamsız', () => {
    assert.equal(sicilDurumu({ ga: { ort: 0.01, alt: 0, ust: 0.02, n: 30 } }), 'anlamsiz')
  })

  it('NaN içeren farklar geçerli sayılmaz (eksik fiyattan türeyen NaN etiketi yetkilendirmemeli)', () => {
    const farklar = [...Array(39).fill(0.01).map((x: number, i: number) => x + i * 1e-4), Number.NaN]
    assert.equal(sicilDurumu({ ga: farkGuvenAraligi(farklar) }), 'anlamsiz')
  })

  it('sonsuz değerli farklar geçerli sayılmaz', () => {
    assert.equal(sicilDurumu({ ga: farkGuvenAraligi(Array(40).fill(Number.POSITIVE_INFINITY)) }), 'anlamsiz')
    assert.equal(sicilDurumu({ ga: { ort: 1, alt: Number.NaN, ust: 2, n: 40 } }), 'anlamsiz')
  })

  it('büyük örneklem ama alt uç negatif → anlamsız', () => {
    assert.equal(sicilDurumu({ ga: { ort: 0.001, alt: -0.002, ust: 0.004, n: 500 } }), 'anlamsiz')
  })
})

describe('SICIL_DEFTERI', () => {
  it('henüz eşiği geçmiş karar kuralı kayıtlı değil', () => {
    assert.equal(SICIL_DEFTERI.filter((k) => k.tur === 'karar').length, 0)
  })

  it('F3 fon sert düşüş uyarısı risk-uyarısı istisnası olarak kayıtlı', () => {
    const f3 = SICIL_DEFTERI.find((k) => k.id === 'fon-sert-dusus')
    assert.equal(f3?.tur, 'risk-uyarisi')
  })
})
