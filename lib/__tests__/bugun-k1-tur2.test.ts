/**
 * K1 Faz 2 — tur-2 denetim düzeltmeleri (veri B1/B2, dürüstlük, mimari M4; 2026-12-27).
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { buildOzet, buildHighlights, veriGunuBul, hacimOlcumu, ESIK, type ScanRow } from '../bugun-ozet'
import { summaryParcalari, type OzetZamani } from '../ozet-cumlesi/bugun'
import { fundamentalsOku } from '../firsatlar-fundamentals-runner'
import { K1_METINLERI } from '../k1-metinleri'
import { GozlemlerBolumu, BilancolarBolumu } from '../../components/new/bugun/GozlemBolumleri'
import { PiyasadaBugun } from '../../components/new/bugun/PiyasadaBugun'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim()
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => metin(renderToStaticMarkup(el))

function r(over: Partial<ScanRow> & { sembol: string }): ScanRow {
  return { changePercent: 0.5, lastClose: 100, lastVolume: 1_000_000, relVol5: 1, pct52wHigh: -10, sector: 'banka', ...over }
}

describe('veriGunuBul: temsilci kayıt yalnız aynı koşudan (B1, D37)', () => {
  const asOf = '2026-12-22T09:00:00Z' // 12:00 TSİ koşusu
  it('aynı koşu, işlem günü, hacimli son mum → mumun tarihi', () => {
    assert.equal(veriGunuBul({ tarih: '2026-12-22', hacim: 5e6, scannedAt: '2026-12-22T09:02:00Z' }, asOf), '2026-12-22')
  })
  it('bayat temsilci (07:30 koşusundan kalmış satır) → tarama anı kuralı', () => {
    // 07:30 satırının son mumu önceki gün; asOf 12:00 → o gün
    assert.equal(veriGunuBul({ tarih: '2026-12-21', hacim: 5e6, scannedAt: '2026-12-22T04:30:00Z' }, asOf), '2026-12-22')
  })
  it('tatil tekrarı mumu (işlem günü değil ya da hacimsiz) kabul edilmez', () => {
    // 2026-12-25 Cuma tatil değil; 2027-01-01 resmî tatil
    assert.equal(veriGunuBul({ tarih: '2027-01-01', hacim: 5e6, scannedAt: '2027-01-01T09:00:00Z' }, '2027-01-01T09:00:00Z'), '2026-12-31')
    assert.equal(veriGunuBul({ tarih: '2026-12-22', hacim: 0, scannedAt: '2026-12-22T09:00:00Z' }, asOf), '2026-12-22')
    assert.equal(veriGunuBul({ tarih: '2026-12-21', hacim: 0, scannedAt: '2026-12-22T04:30:00Z' }, '2026-12-22T04:30:00Z'), '2026-12-21')
  })
  it('temsilci yoksa tarama anı kuralı', () => {
    assert.equal(veriGunuBul(null, '2026-12-28T04:30:00Z'), '2026-12-25')
  })
  it('route temsilci sorgusunda scanned_at okur', () => {
    assert.match(oku('app/api/bugun/route.ts'), /select\('candles_json, scanned_at'\)/)
  })
})

describe('hacim katı ölçülemedi (B2, D38)', () => {
  it('veri günü yarım gün → yarim_gun', () => {
    assert.equal(hacimOlcumu([r({ sembol: 'A', relVol5: 3 })], '2026-05-26'), 'yarim_gun')
  })
  it('likit evrende relVol5 hepsi null → olculemedi; biri varsa olculdu', () => {
    assert.equal(hacimOlcumu([r({ sembol: 'A', relVol5: null }), r({ sembol: 'B', relVol5: null })], '2026-12-22'), 'olculemedi')
    assert.equal(hacimOlcumu([r({ sembol: 'A', relVol5: null }), r({ sembol: 'B', relVol5: 1.1 })], '2026-12-22'), 'olculdu')
    assert.equal(hacimOlcumu([], '2026-12-22'), 'olculemedi')
  })
  it('Piyasada bugün: yarım günde "yok" demez', () => {
    const t = html(createElement(PiyasadaBugun, {
      durum: 'hazir', hacimliler: [], hacimOlcumu: 'yarim_gun', traded: [], sectors: [], haberDurumu: 'hazir', haberler: [], an: new Date(0),
    }))
    assert.match(t, /Yarım işlem gününde hacim katı hesaplanmaz\./)
    assert.ok(!/katını aşan likit hisse yok/.test(t))
  })
  it('Piyasada bugün: ölçülemediyse ayrı metin', () => {
    const t = html(createElement(PiyasadaBugun, {
      durum: 'hazir', hacimliler: [], hacimOlcumu: 'olculemedi', traded: [], sectors: [], haberDurumu: 'hazir', haberler: [], an: new Date(0),
    }))
    assert.match(t, /Bu taramada hacim katı ölçülemedi\./)
  })
  it('Gözlemler: hacim ölçülemediyse boş metin bunu söyler', () => {
    const t = html(createElement(GozlemlerBolumu, { durum: 'hazir', gozlemler: [], hacimOlcumu: 'yarim_gun' }))
    assert.match(t, /Yarım işlem gününde hacim katı hesaplanmaz/)
    assert.ok(!/^.*olağan dışı bir hareket görünmüyor\.$/.test(t))
  })
})

describe('Gözlemler: tazelik ve kısmi gün (D38)', () => {
  it('tazelik notu başlıkta; seans içinde kısmi gün notu ve "Şimdilik … görünmüyor"', () => {
    const t = html(createElement(GozlemlerBolumu, { durum: 'hazir', gozlemler: [], tazelik: 'seans içi tarama 14:05, gecikmeli', tarama: 'seans' }))
    assert.match(t, /seans içi tarama 14:05, gecikmeli/)
    assert.match(t, /Şimdilik likit hisselerde olağan dışı bir hareket görünmüyor/)
    assert.ok(t.includes(K1_METINLERI.bugun.kismiGunNotu))
  })
  it('dolu listede seans içi notu', () => {
    const t = html(createElement(GozlemlerBolumu, {
      durum: 'hazir', tarama: 'seans', gozlemler: [{ sym: 'A', what: 'Hacim', note: 'n', chg: 1 }],
    }))
    assert.ok(t.includes(K1_METINLERI.bugun.kismiGunNotu))
  })
  it('ekran Gözlemler\'e tazelik ve tarama durumu verir', () => {
    assert.match(oku('components/new/BugunScreen.tsx'), /<GozlemlerBolumu[\s\S]*?tazelik=[\s\S]*?tarama=/)
  })
})

describe('tavan notu yok', () => {
  it('sert yükselişte yalnız oran', () => {
    assert.equal(buildHighlights([r({ sembol: 'S', changePercent: 9.8 })])[0]!.note, 'Gün içinde %9,8 yükseldi')
    assert.ok(!('tavanYakin' in ESIK))
    assert.ok(!/tavan/.test(oku('lib/bugun-ozet.ts')))
  })
})

describe('bilanço: hata ≠ hazırlanmadı (M4)', () => {
  const sahte = (sonuc: { data: unknown; error: unknown }) => ({
    from: () => ({ select: () => ({ eq: () => ({ gt: () => ({ maybeSingle: async () => sonuc }) }) }) }),
  }) as never
  it('okuma hatası → hata; kayıt yok → yok; geçerli → hazir; bozuk JSON → hata', async () => {
    assert.equal((await fundamentalsOku(sahte({ data: null, error: { message: 'x' } }))).durum, 'hata')
    assert.equal((await fundamentalsOku(sahte({ data: null, error: null }))).durum, 'yok')
    const h = await fundamentalsOku(sahte({ data: { explanation: JSON.stringify({ items: {} }) }, error: null }))
    assert.equal(h.durum, 'hazir')
    assert.equal((await fundamentalsOku(sahte({ data: { explanation: '{bozuk' }, error: null }))).durum, 'hata')
  })
  it('route: ölü .catch yok; earningsDurum alanı', () => {
    const t = oku('app/api/bugun/route.ts')
    assert.ok(!/getStoredFundamentals/.test(t))
    assert.match(t, /fundamentalsOku\(sb\)/)
    assert.match(t, /earningsDurum/)
  })
  it('ekran: hazırlanmadı ayrı metin', () => {
    const t = html(createElement(BilancolarBolumu, { durum: 'hazir', bilancolar: [], bilancoDurum: 'hazirlanmadi' }))
    assert.match(t, /Bilanço tarihleri listesi henüz hazırlanmadı\./)
  })
})

describe('sektör cümlesi: en yüksek ≤ %0 iken "en güçlü" yok', () => {
  const Z: OzetZamani = { veriGunu: '2026-12-22', taramaDurumu: 'kapali', taramaSaati: null, kapanis: 'kapali', sonIslemGunu: '2026-12-22' }
  const o = (enYuksek: number, enDusuk: number) => ({
    ...buildOzet([]),
    sectors: [{ id: 'a', name: 'A', chg: enYuksek, n: 3 }, { id: 'b', name: 'B', chg: enDusuk, n: 3 }],
  })
  it('en yüksek 0, en düşük eksi → artıda sektör yok', () => {
    const t = summaryParcalari(o(0, -1), null, Z, null).join(' ')
    assert.ok(!/en güçlü/i.test(t), t)
    assert.match(t, /Artıda sektör yoktu/)
    // En üstteki sektör görünen değerde %0,0: "en az düşen" denmez, yatay denir.
    assert.ok(!/en az düşen/.test(t), t)
    assert.match(t, /A yatay kaldı, en sert düşen B oldu/)
  })
  it('hepsi 0 → değişmedi', () => {
    assert.match(summaryParcalari(o(0, 0), null, Z, null).join(' '), /Sektör ortancaları değişmedi/)
  })
})

describe('sektör cümlesi: momentum çağrışımlı "güçlü/zayıf" yok (borsa müdürü, K3 Faz A)', () => {
  const Z: OzetZamani = { veriGunu: '2026-12-22', taramaDurumu: 'kapali', taramaSaati: null, kapanis: 'kapali', sonIslemGunu: '2026-12-22' }
  const o = (enYuksek: number, enDusuk: number) => ({
    ...buildOzet([]),
    sectors: [{ id: 'a', name: 'A', chg: enYuksek, n: 3 }, { id: 'b', name: 'B', chg: enDusuk, n: 3 }],
  })
  it('karışık gün → en çok yükselen / en çok düşen', () => {
    const t = summaryParcalari(o(1.5, -0.8), null, Z, null).join(' ')
    assert.ok(!/güçlü|zayıf/i.test(t), t)
    assert.match(t, /En çok yükselen sektör A, en çok düşen B oldu\./)
  })
  it('en düşük yatay (+%0,0) → "en çok düşen" denmez', () => {
    const t = summaryParcalari(o(1.5, 0), null, Z, null).join(' ')
    assert.ok(!/düşen/.test(t), t)
    assert.match(t, /Eksi sektör yoktu; en çok yükselen A oldu, B yatay kaldı\./)
  })
  it('hepsi artıda → en çok yükselen', () => {
    const t = summaryParcalari(o(1.5, 0.3), null, Z, null).join(' ')
    assert.ok(!/güçlü|zayıf/i.test(t), t)
    assert.match(t, /Tüm sektörler artıdaydı; en çok yükselen A oldu\./)
  })
})
