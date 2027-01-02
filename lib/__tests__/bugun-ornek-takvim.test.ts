/**
 * Bugün Faz A2 (DÜZELT) — örnek verinin takvim kapsamı (K1 görsel kıyas, e2e/yardimci/bugun-ornek.ts).
 * Örnekteki her günlük tarih, `lib/time-align.ts` `TR_TATILLERI`'nde listesi olan bir yıla düşmeli; aksi hâlde
 * `islemMumlari` → `trTatilMi` "[takvim] <yıl> tatil listesi yok" konsol hatası basar (1920/1024 /bugun'da görüldü).
 * Eksik yıl için tatil listesi uydurulmaz (kaynak yoksa tahmini tarih yazılmaz); örnek veri kapsanan yıllarla sınırlı kalır.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { ORNEK_GUNLUK_SERILER } from '../../e2e/yardimci/bugun-ornek'
import { TR_TATILLERI } from '../time-align'

describe('bugun-ornek: günlük tarihler tanımlı takvim yıllarında', () => {
  const yillar = new Set(Object.keys(TR_TATILLERI).map(Number))

  for (const [ad, tarihler] of Object.entries(ORNEK_GUNLUK_SERILER)) {
    it(`${ad}: tüm tarihler TR_TATILLERI yıllarında`, () => {
      assert.ok(tarihler.length > 0, 'seri boş olmamalı')
      const disarida = tarihler.filter((t) => !yillar.has(Number(t.slice(0, 4))))
      assert.deepEqual(disarida, [], `takvimi olmayan yıl: ${[...new Set(disarida.map((t) => t.slice(0, 4)))].join(', ')}`)
    })
  }

  it('uzun XU100 serisi 1Y görünümü için anlamlı uzunlukta (≥ 240 işlem günü)', () => {
    assert.ok(ORNEK_GUNLUK_SERILER.XU100_UZUN!.length >= 240)
  })
})
