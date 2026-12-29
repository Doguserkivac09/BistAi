/**
 * K2 Hisse Detay — borsa müdürü son DÜZELT turu.
 *  1. Nominal kâr/hasılat yıllık değişiminin yanında olgu olarak yıllık TÜFE (değer, dönem ya da okunma
 *     tarihi, kaynak); reel yüzde hesaplanmaz (D10, TMS-29). Okunamazsa "TÜFE şu an alınamadı".
 *  2. Dipnot "İş Yatırım kümülatif tablolarından türetildi · nominal TL"; çeyreklik değişim satırı yok.
 *  3. /api/earnings-quality ham çeyrek serisi yerine türetilmiş son çeyrek özeti döner (veri minimizasyonu);
 *     eski önbellek kaydı (quarterlyNetIncome) okunmaya devam eder.
 *  4. BIST 100 rozeti: endeks günü hissenin gününden farklıysa tarih.
 *  5. Hacim katı kısa: "5 g. ort. ×1,8".
 * Örnek değerler yalnız testtir.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { tufeOlgusu, tufeOku, tufeEki, TUFE_ALINAMADI } from '../hisse/tufe'
import { hisseOzeti } from '../hisse/ozet'
import { ceyrekKarOzeti, netKarDegisimleri } from '../hisse/ceyrek-kar'
import { finansalKartlar, karVerisiOku } from '../hisse/finansal'
import { endeksTarihNotu } from '../hisse/gunluk'
import { IstatistikKutusu } from '../../components/new/hisse/IstatistikKutusu'

;(globalThis as { React?: typeof React }).React = React
const oku = (y: string) => readFileSync(join(process.cwd(), y), 'utf8')
const metin = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const gosterge = (source: string, value = 31.07, history: { date: string; value: number }[] = []) => ({
  name: 'TÜFE', value, previousValue: null, change: null, changeDirection: 'flat' as const, unit: '%', source,
  updatedAt: '2026-12-28T22:30:00.000Z', history,
})
const TE = { yoy: 31.07, source: 'TradingEconomics', asOf: '2026-12-29', period: null }
const EVDS = { yoy: 31.07, source: 'TCMB EVDS', asOf: '2026-12-29', period: '2026-11' }

describe('1 — TÜFE olgusu', () => {
  it('sunucu: kaynak adı sadeleşir, okunma günü İstanbul saatiyle; sabit yedek değer TÜFE sayılmaz (İ3)', () => {
    assert.deepEqual(tufeOlgusu(gosterge('TradingEconomics (scrape)')), TE)
    assert.deepEqual(tufeOlgusu(gosterge('TCMB EVDS', 31.07, [{ date: '2026-10-01', value: 32 }, { date: '2026-11-01', value: 31.07 }])), EVDS)
    assert.equal(tufeOlgusu(gosterge('tuik-hardcoded-fallback', 33)), null)
    assert.equal(tufeOlgusu(gosterge('TradingEconomics (scrape)', Number.NaN)), null)
    assert.equal(tufeOlgusu(null), null)
  })
  it('istemci okuyucu biçimi doğrular', () => {
    assert.deepEqual(tufeOku(TE), TE)
    assert.equal(tufeOku({ yoy: '31', source: 'x', asOf: '2026-12-29', period: null }), null)
    assert.equal(tufeOku(undefined), null)
  })
  it('metin: dönem biliniyorsa ay, bilinmiyorsa "son açıklanan" + okunma tarihi; yoksa "alınamadı"', () => {
    assert.equal(tufeEki(TE), "son açıklanan yıllık TÜFE %31,1 — TradingEconomics, 29 Ara 2026'da okundu")
    assert.equal(tufeEki(EVDS), 'yıllık TÜFE %31,1 — Kas 2026, TCMB EVDS')
    assert.equal(tufeEki(null), TUFE_ALINAMADI)
    assert.equal(TUFE_ALINAMADI, 'TÜFE şu an alınamadı')
  })
  it('özet kâr cümlesi: yüzdenin yanında TÜFE; okunamazsa cümle düşmez, "alınamadı" yazar', () => {
    const y = { oran: 0.38, olgu: null, tabanEtiket: '2025/3. çeyrek' }
    assert.equal(hisseOzeti({ kar: { etiket: '2026/3. çeyrek', yillik: y, tufe: TE } })[0],
      "2026/3. çeyrekte net kâr, geçen yılın aynı çeyreğine göre %38 arttı (nominal; son açıklanan yıllık TÜFE %31,1 — TradingEconomics, 29 Ara 2026'da okundu).")
    assert.equal(hisseOzeti({ kar: { etiket: '2026/3. çeyrek', yillik: y, tufe: null } })[0],
      '2026/3. çeyrekte net kâr, geçen yılın aynı çeyreğine göre %38 arttı (nominal; TÜFE şu an alınamadı).')
  })
  it('Finansal: yıllık satırların dipnotunda aynı TÜFE; reel yüzde hesaplanmaz', () => {
    const ceyrekKar = netKarDegisimleri([{ label: '2025Q3', netIncome: 100 }, { label: '2026Q3', netIncome: 138 }])
    const k = finansalKartlar({ kar: { durum: 'tamam', ceyrekKar, hasilatYoY: 0.21, tufe: TE }, fund: null, banka: false })
    const yillik = k.find((x) => x.baslik === 'Net kâr')!.satirlar.find((s) => /^Yıllık değişim/.test(s.etiket))!
    assert.match(yillik.dipnot!, /son açıklanan yıllık TÜFE %31,1 — TradingEconomics, 29 Ara 2026'da okundu$/)
    const has = k.find((x) => x.baslik === 'Satışlar')!.satirlar.find((s) => /yıllık değişim/.test(s.etiket))!
    assert.match(has.dipnot!, /nominal · son açıklanan yıllık TÜFE/)
    const yok = finansalKartlar({ kar: { durum: 'tamam', ceyrekKar, hasilatYoY: 0.21, tufe: null }, fund: null, banka: false })
    assert.match(yok.find((x) => x.baslik === 'Net kâr')!.satirlar.find((s) => /^Yıllık değişim/.test(s.etiket))!.dipnot!, /TÜFE şu an alınamadı$/)
    for (const d of ['lib/hisse/finansal.ts', 'lib/hisse/ozet.ts', 'lib/hisse/tufe.ts']) assert.doesNotMatch(oku(d), /\breel\b(?! yüzde hesaplanmaz)/i, d)
  })
  it('route: TÜFE değeri tarih + kaynakla yanıtta; okuyucu kar.tufe olarak verir', async () => {
    const r0 = oku('app/api/earnings-quality/route.ts')
    assert.match(r0, /inflation = tufeOlgusu\(infl\)/)
    assert.match(r0, /quarterNetIncome, inflation,/)
    const r = await karVerisiOku(new Response(JSON.stringify({ applicable: true, netIncome: 5, inflation: TE }), { status: 200 }))
    assert.deepEqual(r.tufe, TE)
    const eski = await karVerisiOku(new Response(JSON.stringify({ applicable: true, netIncome: 5 }), { status: 200 }))
    assert.equal(eski.tufe, null)
  })
})

describe('2 — dipnot ve çeyreklik satır', () => {
  it('dipnot türetildiğini söyler; hiçbir dalda "Çeyreklik değişim" yok', () => {
    const ceyrekKar = netKarDegisimleri([{ label: '2025Q3', netIncome: 100 }, { label: '2026Q2', netIncome: 110 }, { label: '2026Q3', netIncome: 138 }])
    for (const kar of [{ durum: 'tamam' as const, ceyrekKar }, { durum: 'tamam' as const }, { durum: 'hata' as const }]) {
      const net = finansalKartlar({ kar, fund: null, banka: false }).find((x) => x.baslik === 'Net kâr')!.satirlar
      assert.ok(!net.some((s) => /Çeyreklik|önceki çeyreğe/.test(s.etiket)), JSON.stringify(kar))
    }
    const net = finansalKartlar({ kar: { durum: 'tamam', ceyrekKar }, fund: null, banka: false }).find((x) => x.baslik === 'Net kâr')!.satirlar
    assert.match(net.find((s) => s.etiket === 'Net kâr (2026/3. çeyrek)')!.dipnot!, /^İş Yatırım kümülatif tablolarından türetildi · nominal TL/)
    assert.ok(!('ceyreklik' in ceyrekKar!))
  })
})

describe('3 — veri minimizasyonu', () => {
  const seri = [
    { label: '2025Q2', netIncome: 50 }, { label: '2025Q3', netIncome: 100 }, { label: '2025Q4', netIncome: 90 },
    { label: '2026Q1', netIncome: 80 }, { label: '2026Q2', netIncome: 110 }, { label: '2026Q3', netIncome: 138 },
  ]
  const beklenen = { etiket: '2026/3. çeyrek', netKar: 138, yillik: { oran: (138 - 100) / 100, olgu: null, tabanEtiket: '2025/3. çeyrek' } }
  it('sunucu: yalnız son çeyrek, net kâr, taban etiketi, oran ya da olgu', () => {
    assert.deepEqual(ceyrekKarOzeti(seri), { label: '2026Q3', netIncome: 138, yoyBaseLabel: '2025Q3', yoyRatio: (138 - 100) / 100, yoyFact: null })
    assert.deepEqual(ceyrekKarOzeti([{ label: '2025Q3', netIncome: -5 }, { label: '2026Q3', netIncome: 10 }]),
      { label: '2026Q3', netIncome: 10, yoyBaseLabel: '2025Q3', yoyRatio: null, yoyFact: 'zarardan-kara' })
    assert.deepEqual(ceyrekKarOzeti([{ label: '2026Q3', netIncome: 10 }]), { label: '2026Q3', netIncome: 10, yoyBaseLabel: null, yoyRatio: null, yoyFact: null })
    assert.equal(ceyrekKarOzeti([]), null)
    // taban çeyrek var ama değeri yok → kıyas yapılmadı: taban etiketi null ("veri yok"), "hesaplanmadı" değil
    assert.deepEqual(ceyrekKarOzeti([{ label: '2025Q3', netIncome: null as unknown as number }, { label: '2026Q3', netIncome: 10 }]),
      { label: '2026Q3', netIncome: 10, yoyBaseLabel: null, yoyRatio: null, yoyFact: null })
  })
  it('route ham seriyi dönmez', () => {
    const r = oku('app/api/earnings-quality/route.ts')
    assert.doesNotMatch(r, /quarterlyNetIncome/)
    assert.match(r, /quarterNetIncome = ceyrekKarOzeti\(/)
  })
  it('istemci: yeni biçim ve eski önbellek kaydı aynı sonucu verir; bozuk biçim yok sayılır', async () => {
    const yeni = await karVerisiOku(new Response(JSON.stringify({ applicable: true, quarterNetIncome: ceyrekKarOzeti(seri) }), { status: 200 }))
    assert.deepEqual(yeni.ceyrekKar, beklenen)
    const eski = await karVerisiOku(new Response(JSON.stringify({ applicable: true, quarterlyNetIncome: seri }), { status: 200 }))
    assert.deepEqual(eski.ceyrekKar, beklenen)
    const bozuk = await karVerisiOku(new Response(JSON.stringify({ applicable: true, quarterNetIncome: { label: 3, yoyFact: 'uydurma' } }), { status: 200 }))
    assert.equal(bozuk.ceyrekKar, null)
  })
})

describe('4 — BIST 100 rozet tarihi', () => {
  it('endeks günü farklıysa kısa tarih; aynıysa ya da bilinmiyorsa yok', () => {
    assert.equal(endeksTarihNotu('2026-12-26', '2026-12-29'), '26 Ara')
    assert.equal(endeksTarihNotu('2026-12-29', '2026-12-29'), null)
    assert.equal(endeksTarihNotu(null, '2026-12-29'), null)
    assert.equal(endeksTarihNotu('2026-12-29', null), null)
    assert.match(oku('components/new/HisseDetayScreen.tsx'), /endeksTarihNotu\(/)
  })
})

describe('5 — hacim katı kısa yazım', () => {
  it('"5 g. ort. ×1,8" (tek satır); uzun hali title\'da', () => {
    const h = renderToStaticMarkup(createElement(IstatistikKutusu, { tlHacim: 6.8e9, hacimKati5: 1.8, piyasaDegeri: null, seansSuruyor: false }))
    assert.match(metin(h), /5 g\. ort\. ×1,8/)
    assert.doesNotMatch(h, /<br/)
    assert.match(h, /title="5 günlük ortalamanın 1,8 katı"/)
  })
})

describe('4 — denetçi NOT\'ları (son)', () => {
  it('route: no-data yanıtı da TÜFE taşır', () => {
    assert.match(oku('app/api/earnings-quality/route.ts'), /reason: 'no-data', verdict: 'belirsiz', inflation,/)
  })
  it('banka satırı TÜFE eki yalnız banka değeri varken', () => {
    const bk = (banka: object) => finansalKartlar({ kar: { durum: 'tamam', tufe: TE }, fund: null, banka } as never)
      .find((x) => x.baslik === 'Net kâr')!.satirlar.find((s) => /son 12 ay, bir yıl/.test(s.etiket))!
    assert.doesNotMatch(bk({ durum: 'hata', netKarYoYPct: null }).dipnot ?? '', /TÜFE/)
    assert.match(bk({ durum: 'tamam', netKarYoYPct: 12.3, sonCeyrek: '2026/3' }).dipnot ?? '', /TÜFE %31,1/)
  })
})
