/**
 * Bugün Faz A1 — örnek verinin iç tutarlılığı (K1 görsel kıyas, e2e/yardimci/bugun-ornek.ts).
 * Özet cümlesindeki "hisselerin %X'i artıda" oranı, aynı örnekteki breadth kutusunun up/total oranının yuvarlanmışı olmalı
 * (kutu ile cümle aynı ekranda yan yana görünür; çelişirse görüntü yanlış bir örnek kilitler).
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { ORNEK_BUGUN } from '../../e2e/yardimci/bugun-ornek'
import { yuzdeIyelik } from '../ozet-cumlesi/bugun'

const oranCumlesi = /hisselerin %(\d+)'([a-zıüş]+) artıda/

describe('bugun-ornek: özet cümlesi = breadth kutusu', () => {
  const { breadth, summary, summaryParts } = ORNEK_BUGUN
  const beklenen = Math.round((breadth.up / breadth.total) * 100)

  it('summary içindeki oran breadth.up/total yuvarlanmışına eşit', () => {
    const m = summary.match(oranCumlesi)
    assert.ok(m, 'summary oran cümlesi taşımalı')
    assert.equal(Number(m[1]), beklenen)
    assert.equal(m[2], yuzdeIyelik(beklenen))
  })

  it('summaryParts içindeki oran breadth.up/total yuvarlanmışına eşit', () => {
    const parca = summaryParts.find((p) => oranCumlesi.test(p))
    assert.ok(parca, 'summaryParts oran cümlesi taşımalı')
    assert.equal(Number(parca.match(oranCumlesi)![1]), beklenen)
  })

  it('summary, summaryParts birleşimiyle aynı metin', () => {
    assert.equal(summary, summaryParts.join(' '))
  })
})
