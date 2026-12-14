/**
 * Hisse detay kapsam kararı — spec docs/specs/2026-12-14-abd-portfoy-temizligi.md Kabul 16
 * (borsa müdürü DÜZELT A2). BIST listesinde olmayan VE verisi boş sembolde "— ₺" yerine
 * kapsam mesajı gösterilir. Yalnız liste üyeliğiyle karar verilmez (yeni halka arzlar).
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { bistDisiVeriYok, KAPSAM_DISI_METNI } from '../hisse-kapsam'

const BOS = { yukleniyor: false, mumSayisi: 0, fiyat: null }

describe('bistDisiVeriYok', () => {
  it('BIST dışı + veri yok + yükleme bitti → true', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'AAPL', ...BOS }), true)
  })
  it('küçük harf / boşluklu BIST dışı sembol de yakalanır', () => {
    assert.equal(bistDisiVeriYok({ sembol: ' aapl ', ...BOS }), true)
  })
  it('BIST listesindeki sembol veri boş olsa da → false (bugünkü ekran)', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'THYAO', ...BOS }), false)
  })
  it('BIST dışı ama mum verisi var (yeni halka arz) → false', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'YENIHA', yukleniyor: false, mumSayisi: 12, fiyat: null }), false)
  })
  it('BIST dışı ama fiyat var → false', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'YENIHA', yukleniyor: false, mumSayisi: 0, fiyat: 10.5 }), false)
  })
  it('yükleme sürerken → false (mesaj erken görünmez)', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'AAPL', yukleniyor: true, mumSayisi: 0, fiyat: null }), false)
  })
  it('metin birebir', () => {
    assert.equal(
      KAPSAM_DISI_METNI,
      'Bu sembol için Borsa İstanbul verisi bulunamadı. Uygulama şimdilik yalnız Borsa İstanbul hisselerini kapsıyor.',
    )
  })
})
