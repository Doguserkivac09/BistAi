/**
 * PostgREST `.or()` arama filtresi — enjeksiyon testleri.
 *
 * Kullanıcı girdisi `or=(title.ilike.%q%,body.ilike.%q%)` içine kaçışsız girerse
 * `,` `(` `)` `.` `:` filtre sözdizimini bozar / yeni filtre enjekte eder.
 * Kural (PostgREST url_grammar "Reserved characters" + QueryParams.hs `pQuotedValue`):
 * değer çift tırnak içine alınır, içteki `"` ve `\` ters bölüyle kaçırılır.
 * ILIKE joker karakterleri (`%` `_`, PostgREST'te `*` → `%`) girdiden çıkarılır.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { aramaMetniniTemizle, postgrestIlikeOr, ARAMA_MAKS_UZUNLUK } from '../postgrest-arama'

/**
 * PostgREST logic-tree ayrıştırmasının küçük bir taklidi: üst düzey virgüllerle böl,
 * çift tırnaklı değerleri `pQuotedValue` kuralıyla (\ sonraki karakteri literal yapar) çöz.
 */
function ayristir(or: string): { kolon: string; op: string; deger: string }[] {
  const sonuc: { kolon: string; op: string; deger: string }[] = []
  let i = 0
  while (i < or.length) {
    const m = /^([a-z_]+)\.(ilike)\./.exec(or.slice(i))
    assert.ok(m, `filtre başı beklenirdi: ${or.slice(i)}`)
    i += m[0].length
    assert.equal(or[i], '"', 'değer çift tırnakla başlamalı')
    i++
    let deger = ''
    while (i < or.length && or[i] !== '"') {
      if (or[i] === '\\') {
        i++
        assert.ok(i < or.length, 'ters bölü sonda kalmamalı')
      }
      deger += or[i]
      i++
    }
    assert.equal(or[i], '"', 'değer çift tırnakla kapanmalı')
    i++
    sonuc.push({ kolon: m[1], op: m[2], deger })
    if (i < or.length) {
      assert.equal(or[i], ',', 'filtreler arasında yalnız virgül olmalı')
      i++
    }
  }
  return sonuc
}

/** ILIKE kalıbından (%…%) kullanıcı kısmını çıkar; \x → x (LIKE kaçışı). */
function likeCoz(kalip: string): string {
  assert.ok(kalip.startsWith('%') && kalip.endsWith('%'))
  const ic = kalip.slice(1, -1)
  let out = ''
  for (let k = 0; k < ic.length; k++) {
    if (ic[k] === '\\') k++
    else assert.ok(!['%', '_', '*'].includes(ic[k]), `kaçışsız joker: ${ic}`)
    out += ic[k]
  }
  return out
}

const KOLONLAR = ['title', 'body'] as const

function dogrula(girdi: string, beklenenMetin: string) {
  const or = postgrestIlikeOr(KOLONLAR, girdi)
  assert.ok(or, 'filtre üretilmeli')
  const f = ayristir(or)
  assert.equal(f.length, 2, `tam iki filtre olmalı (enjeksiyon yok): ${or}`)
  assert.deepEqual(f.map((x) => x.kolon), ['title', 'body'])
  for (const x of f) assert.equal(likeCoz(x.deger), beklenenMetin)
}

describe('postgrestIlikeOr — ayrılmış karakterler', () => {
  it('düz metin', () => {
    assert.equal(postgrestIlikeOr(KOLONLAR, 'thyao'), 'title.ilike."%thyao%",body.ilike."%thyao%"')
  })

  it('virgül yeni filtre enjekte edemez', () => {
    dogrula('a,sembol.eq.x', 'a,sembol.eq.x')
  })

  it('parantez ağacı bozamaz', () => {
    dogrula('x),or(category.eq.haber', 'x),or(category.eq.haber')
  })

  it('nokta ve iki nokta literal kalır', () => {
    dogrula('fiyat: 12.5', 'fiyat: 12.5')
  })

  it('çift tırnak kaçırılır', () => {
    dogrula('a"b', 'a"b')
    dogrula('"', '"')
  })

  it('ters bölü kaçırılır (hem PostgREST hem LIKE katmanı)', () => {
    dogrula('a\\b', 'a\\b')
    dogrula('\\', '\\')
    dogrula('a\\"', 'a\\"')
  })
})

describe('aramaMetniniTemizle — joker, boş, uzun', () => {
  it('ILIKE jokerleri (% _ *) çıkarılır', () => {
    assert.equal(aramaMetniniTemizle('%50_art*'), '50art')
    dogrula('%50_art*', '50art')
  })

  it('yalnız joker / boş / boşluk → filtre yok', () => {
    assert.equal(postgrestIlikeOr(KOLONLAR, ''), null)
    assert.equal(postgrestIlikeOr(KOLONLAR, '   '), null)
    assert.equal(postgrestIlikeOr(KOLONLAR, '%%__**'), null)
    assert.equal(postgrestIlikeOr(KOLONLAR, null), null)
    assert.equal(postgrestIlikeOr(KOLONLAR, undefined), null)
  })

  it('kontrol karakterleri çıkarılır, boşluk sadeleşir', () => {
    assert.equal(aramaMetniniTemizle('  a\u0000b \n\t c  '), 'ab c')
  })

  it(`uzun girdi ${ARAMA_MAKS_UZUNLUK} karaktere kırpılır`, () => {
    const uzun = 'ş'.repeat(500)
    const t = aramaMetniniTemizle(uzun)
    assert.equal(Array.from(t).length, ARAMA_MAKS_UZUNLUK)
    dogrula(uzun, t)
  })

  it('geçersiz kolon adı programcı hatasıdır', () => {
    assert.throws(() => postgrestIlikeOr(['title,x'], 'a'))
  })
})
