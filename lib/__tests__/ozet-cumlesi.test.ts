/**
 * Piyasa özet cümlesi (docs/specs/2026-12-27-tasarim-k1.md "İ5 ve İ6", kabul 6).
 * Kural tabanlı şablon; LLM yok, "AI" etiketi yok, geçmiş zaman, yön/fırsat dili yok.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { piyasaOzetCumlesi, type PiyasaOzetGirdisi } from '../ozet-cumlesi/piyasa'
import { taraKararEtiketi, taraYasakKelime } from '../ilkeler/tarama'
import { K1_METINLERI } from '../k1-metinleri'

const TEMEL: PiyasaOzetGirdisi = {
  bist100: 11098,
  chg: 0.8,
  acik: false,
  asOfDate: '2026-12-22',
  sonIslemGunu: '2026-12-22',
  usdtry: 51.44,
  brent: 88.76,
}

/** İlke tarayıcısı kaynak dosya bekler: metni JSX gibi sararak kullanıcı metni olarak tarat. */
function ilkeTemiz(metin: string): boolean {
  const kod = `<p>${metin}</p>`
  return taraYasakKelime(kod, 'ozet.tsx').length === 0 && taraKararEtiketi(`const s = '${metin}'`, 'ozet.ts').length === 0
}

describe('piyasaOzetCumlesi', () => {
  it('kabul 6 örneği birebir', () => {
    assert.equal(piyasaOzetCumlesi(TEMEL), "Endeks günü 11.098'de %0,8 artışla kapattı. Dolar 51,44 TL, Brent 88,8 dolar.")
  })
  it('son mum son işlem gününe ait değilse "son kayıt 19 Ara" der, "kapattı" demez', () => {
    const c = piyasaOzetCumlesi({ ...TEMEL, asOfDate: '2026-12-19' })
    assert.ok(c.includes('son kayıt 19 Ara'), c)
    assert.ok(!c.includes('kapattı'), c)
  })
  it('seans açıkken "kapattı" demez', () => {
    const c = piyasaOzetCumlesi({ ...TEMEL, acik: true })
    assert.ok(!c.includes('kapattı'), c)
    assert.ok(c.includes('11.098'), c)
  })
  it('bist100 null → endeks parçası yok', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: null }), 'Dolar 51,44 TL, Brent 88,8 dolar.')
  })
  it('düşüş ve değişimsiz', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, chg: -1.24, usdtry: null, brent: null }), "Endeks günü 11.098'de %1,2 düşüşle kapattı.")
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, chg: 0.04, usdtry: null, brent: null }), "Endeks günü 11.098'de değişimsiz kapattı.")
  })
  it('chg null → değişim parçası yok', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, chg: null, usdtry: null, brent: null }), "Endeks günü 11.098'de kapattı.")
  })
  it('tek döviz/emtia, hiçbiri yoksa boş', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: null, brent: null }), 'Dolar 51,44 TL.')
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: null, usdtry: null }), 'Brent 88,8 dolar.')
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: null, usdtry: null, brent: null }), '')
  })
  it('sonlu olmayan sayı eksik sayılır', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: Number.NaN, brent: Number.POSITIVE_INFINITY }), 'Dolar 51,44 TL.')
  })
  it('asOfDate yoksa "kapattı" demez (tarih doğrulanamadı)', () => {
    const c = piyasaOzetCumlesi({ ...TEMEL, asOfDate: null })
    assert.ok(!c.includes('kapattı'), c)
  })
  it('hiçbir çıktı yasak kalıba / İ1 etiketine takılmaz; "AI" yok', () => {
    const girdiler: PiyasaOzetGirdisi[] = [
      TEMEL,
      { ...TEMEL, chg: -2.5 },
      { ...TEMEL, acik: true },
      { ...TEMEL, acik: true, chg: -0.3 },
      { ...TEMEL, asOfDate: '2026-12-19' },
      { ...TEMEL, asOfDate: '2026-12-19', chg: -3 },
      { ...TEMEL, chg: 0 },
    ]
    for (const g of girdiler) {
      const c = piyasaOzetCumlesi(g)
      assert.ok(ilkeTemiz(c), c)
      assert.ok(!/\bAI\b|yapay zek/i.test(c), c)
    }
  })
})

describe('K1 sabit metinleri', () => {
  it('Asistan başlığı kaynak vaat etmez', () => {
    assert.equal(K1_METINLERI.asistan.baslik, 'Sor, verilerle anlatalım; yorum değil')
    assert.ok(!/kaynak/i.test(JSON.stringify(K1_METINLERI.asistan)))
  })
  it('öneri soruları yönlendirme içermez ("dikkat etmeliyim" yok)', () => {
    for (const s of K1_METINLERI.asistan.oneriler) assert.ok(!/dikkat etmeli|almalı|satmalı|hangi hisse/i.test(s), s)
  })
  it('Fonlar metninde dönem vaadi yok ("Bu yıl", "1 yıl", "yılbaşından beri")', () => {
    const m = JSON.stringify(K1_METINLERI.fonlar)
    assert.ok(!/bu yıl|1 yıl|yılbaşından beri|en çok değer kazanan/i.test(m), m)
  })
  it('bütün sabit metinler ilke taramasından geçer', () => {
    const hepsi = JSON.stringify(K1_METINLERI).match(/"([^"]+)"/g)?.map((s) => s.slice(1, -1)) ?? []
    for (const m of hepsi) assert.ok(ilkeTemiz(m), m)
  })
})
