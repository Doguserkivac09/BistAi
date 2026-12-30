/**
 * Portföyüm hızı — müdür DÜZELT turu (spec docs/specs/2026-12-22-portfoy-hizi.md rev.2).
 * Getiri kapsamı, portföy özeti metni (AI etiketi yok), kapanış oturma eşiği, kanonik sembol,
 * bayat sayısı, açılış penceresi, son mum hacmi, önceki işlem günü, pozisyon yükleme hatası.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { kanonikSembol, mumlardanKapanis } from '../toplu-kapanis'
import {
  portfoyOzeti,
  portfoyOzetMetni,
  dagilimHesapla,
  fiyatYasiSatiri,
  bayatSayisi,
  type KapanisNoktasi,
} from '../portfoy-ozet'
import { KAPANIS_OTURMA_DK, YARIM_GUN_KAPANIS_OTURMA_DK } from '../cache-headers'
import { DegerKarti } from '../../components/new/portfoyum/PortfoyKartlari'
import type { OHLCVCandle } from '@/types'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const n = (tarih: string, kapanis: number): KapanisNoktasi => ({ tarih, kapanis })

const EKSIKLI = () =>
  portfoyOzeti(
    [{ sembol: 'AKBNK', lot: 10, maliyet: 100 }, { sembol: 'ASELS', lot: 5, maliyet: 500 }, { sembol: 'THYAO', lot: 2, maliyet: 40 }],
    { AKBNK: [n('2026-12-17', 9), n('2026-12-18', 12)], THYAO: [n('2026-12-17', 20), n('2026-12-18', 25)] },
  )

describe('1 — Getiri etiketi kapsam taşır', () => {
  it('DegerKarti: "Getiri (2/3 pozisyon)"', () => {
    const m = metin(renderToStaticMarkup(createElement(DegerKarti, { ozet: EKSIKLI(), fiyatYasi: null, gunlukEtiket: null })))
    assert.ok(m.includes('Getiri (2/3 pozisyon)'), m)
  })
  // K3 Faz B: masaüstü 3 özet kutusu (OzetKutulari) kalktı — riskten ayrı ikinci bir getiri kutusu İ4'e aykırıydı;
  // getiri yalnız değer kartında, iki risk satırıyla aynı ağırlıkta (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md kabul 12).
  it('getiri riskten ayrı ikinci bir kutuda gösterilmez (OzetKutulari yok)', () => {
    assert.ok(!/OzetKutulari/.test(oku('components/new/PortfoyumScreen.tsx')))
    assert.ok(!/OzetKutulari/.test(oku('components/new/portfoyum/PortfoyKartlari.tsx')))
  })
})

describe('2 — Portföy özeti: olgu, AI etiketi ve yargı yok', () => {
  const tam = () =>
    portfoyOzeti(
      [{ sembol: 'AKBNK', lot: 10, maliyet: 100 }, { sembol: 'THYAO', lot: 2, maliyet: 40 }],
      { AKBNK: [n('2026-12-17', 9), n('2026-12-18', 12)], THYAO: [n('2026-12-17', 20), n('2026-12-18', 25)] },
    )
  it('sektör sayısı ve en büyük pay olarak yazılır', () => {
    const d = dagilimHesapla([
      { sektor: 'Bankacılık', maliyet: 100, deger: 120 },
      { sektor: 'Ulaştırma', maliyet: 40, deger: 50 },
    ])
    const t = portfoyOzetMetni(tam(), d)!
    assert.equal(t, 'Toplam getiri +%21,4 (brüt). 2 sektör; en büyük pay Bankacılık %71.')
    assert.ok(!/çeşitlendirme|risk|iyi|yoğun/i.test(t), t)
  })
  it('tek sektör: yargısız', () => {
    const t = portfoyOzetMetni(tam(), dagilimHesapla([{ sektor: 'Bankacılık', maliyet: 1, deger: 1 }]))!
    assert.equal(t, 'Toplam getiri +%21,4 (brüt). Tek sektör: Bankacılık.')
  })
  it('eksik fiyat varken metin yok', () => {
    assert.equal(portfoyOzetMetni(EKSIKLI(), dagilimHesapla([{ sektor: 'B', maliyet: 1, deger: null }])), null)
    assert.equal(portfoyOzetMetni(null, null), null)
  })
  it('ekranda "✦ AI · Portföy notu" ve AI stili yok; "Portföy özeti" var', () => {
    const c = oku('components/new/PortfoyumScreen.tsx')
    assert.ok(!c.includes('✦ AI'))
    assert.ok(!c.includes('Portföy notu'))
    assert.ok(!c.includes('ie-glass-ai'))
    assert.ok(!c.includes('çeşitlendirme'))
    assert.ok(c.includes('Portföy özeti'))
    assert.ok(c.includes('portfoyOzetMetni'))
  })
})

describe('3 — kapanış oturma eşiği (cache-headers ortak sabit)', () => {
  it('sabitler', () => {
    assert.equal(KAPANIS_OTURMA_DK, 18 * 60 + 45)
    assert.equal(YARIM_GUN_KAPANIS_OTURMA_DK, 12 * 60 + 55)
    assert.ok(/from '@\/lib\/cache-headers'/.test(oku('lib/portfoy-ozet.ts')))
  })
  it('normal gün 18:20 → seans sonu, kesinleşmedi', () => {
    assert.equal(
      fiyatYasiSatiri('2026-12-21T15:20:00Z', '2026-12-21'),
      'Yahoo · seans sonu, kapanış henüz kesinleşmedi · 18:20 itibarıyla',
    )
  })
  it('yarım gün 12:45 → seans sonu, kesinleşmedi', () => {
    assert.equal(
      fiyatYasiSatiri('2026-10-28T09:45:00Z', '2026-10-28'),
      'Yahoo · seans sonu, kapanış henüz kesinleşmedi · 12:45 itibarıyla',
    )
  })
  it('normal gün 18:50 → kapanış; yarım gün 13:00 → kapanış', () => {
    assert.equal(fiyatYasiSatiri('2026-12-21T15:50:00Z', '2026-12-21'), 'Yahoo · kapanış · 21 Ara Pzt')
    assert.equal(fiyatYasiSatiri('2026-10-28T10:00:00Z', '2026-10-28'), 'Yahoo · kapanış · 28 Eki Çar')
  })
})

describe('4 — kanonik anahtar', () => {
  it('kanonikSembol', () => {
    assert.equal(kanonikSembol(' thyao.IS '), 'THYAO')
    assert.equal(kanonikSembol('ASELS'), 'ASELS')
  })
  it('"THYAO.IS" pozisyonu THYAO serisiyle eşleşir', () => {
    const o = portfoyOzeti([{ sembol: 'THYAO.IS', lot: 2, maliyet: 40 }], { THYAO: [n('2026-12-17', 20), n('2026-12-18', 25)] })
    assert.equal(o.fiyatliPozisyon, 1)
    assert.equal(o.toplamDeger, 50)
    assert.deepEqual(o.eksik, [])
    assert.equal(o.egri.at(-1)!.deger, 50)
  })
  it('ekranlar ham p.sembol / w.sembol ile aramıyor', () => {
    const c = oku('components/new/PortfoyumScreen.tsx')
    assert.ok(c.includes('kanonikSembol(p.sembol)'))
    assert.ok(!/bySym\.get\(p\.sembol\)/.test(c))
    const h = oku('components/new/portfoyum/EskiSekmeler.tsx') // K3 Faz B: eski sekmeler buraya taşındı
    assert.ok(!/sparks\.get\(w\.sembol\)/.test(h))
    assert.ok(h.includes('kanonikSembol(w.sembol)'))
  })
})

describe('5 — bayat sayısı', () => {
  const alindi = '2026-12-19T09:00:00Z' // Cmt; son işlem günü 18 Ara
  it('bayatSayisi yalnız eski tarihli sembolleri sayar', () => {
    assert.equal(bayatSayisi({ A: '2026-12-17', B: '2026-12-18', C: '2026-12-16' }, ['A', 'B', 'C', 'D'], alindi), 2)
    assert.equal(bayatSayisi({ B: '2026-12-18' }, ['B'], alindi), 0)
  })
  it('DegerKarti: "· 2 fiyat bayat"; 0 iken yok', () => {
    const m = metin(renderToStaticMarkup(createElement(DegerKarti, {
      ozet: EKSIKLI(), fiyatYasi: 'Yahoo · kapanış · 18 Ara Cum', gunlukEtiket: null, bayatSayisi: 2,
    })))
    assert.ok(m.includes('Yahoo · kapanış · 18 Ara Cum · 2 fiyat bayat'), m)
    const m0 = metin(renderToStaticMarkup(createElement(DegerKarti, {
      ozet: EKSIKLI(), fiyatYasi: 'Yahoo · kapanış · 18 Ara Cum', gunlukEtiket: null, bayatSayisi: 0,
    })))
    assert.ok(!m0.includes('bayat'), m0)
  })
})

describe('6 — 10:00–10:30: referans bugün değilse seans dışı biçim', () => {
  it('10:15 TR, referans önceki gün → kapanış', () => {
    assert.equal(fiyatYasiSatiri('2026-12-21T07:15:00Z', '2026-12-18'), 'Yahoo · kapanış · 18 Ara Cum')
  })
  it('10:45 TR, referans bugün → seans içi', () => {
    assert.equal(fiyatYasiSatiri('2026-12-21T07:45:00Z', '2026-12-21'), 'Yahoo · seans içi, gecikmeli · 10:45 itibarıyla')
  })
})

describe('7 — mumlardanKapanis: son mum hacimsiz olabilir', () => {
  it('ara hacimsiz/null mum atılır, son mum kalır', () => {
    const m = [
      { date: '2026-12-16', open: 1, high: 1, low: 1, close: 9, volume: 5 },
      { date: '2026-12-17', open: 1, high: 1, low: 1, close: 9, volume: 0 },
      { date: '2026-12-18', open: 1, high: 1, low: 1, close: 9, volume: null },
      { date: '2026-12-21', open: 1, high: 1, low: 1, close: 11, volume: 0 },
    ] as unknown as OHLCVCandle[]
    // 21 Ara 2026 Pazartesi, 11:00 TR → bugünkü seans mumu hacimsiz olabilir, kalır
    assert.deepEqual(mumlardanKapanis(m, new Date('2026-12-21T08:00:00Z')), [n('2026-12-16', 9), n('2026-12-21', 11)])
  })
  it('hacimsiz son mum bugün değilse ya da işlem günü değilse atılır (tatil tekrarı)', () => {
    const m = [
      { date: '2026-12-18', open: 1, high: 1, low: 1, close: 9, volume: 5 },
      { date: '2026-12-19', open: 1, high: 1, low: 1, close: 9, volume: 0 }, // Cumartesi tekrar mumu
    ] as unknown as OHLCVCandle[]
    assert.deepEqual(mumlardanKapanis(m, new Date('2026-12-19T09:00:00Z')), [n('2026-12-18', 9)])
    const t = [
      { date: '2026-12-31', open: 1, high: 1, low: 1, close: 9, volume: 5 },
      { date: '2027-01-01', open: 1, high: 1, low: 1, close: 9, volume: 0 }, // yılbaşı tatili
    ] as unknown as OHLCVCandle[]
    assert.deepEqual(mumlardanKapanis(t, new Date('2027-01-01T09:00:00Z')), [n('2026-12-31', 9)])
    const d = [
      { date: '2026-12-17', open: 1, high: 1, low: 1, close: 9, volume: 5 },
      { date: '2026-12-18', open: 1, high: 1, low: 1, close: 9, volume: 0 }, // dünün hacimsiz mumu
    ] as unknown as OHLCVCandle[]
    assert.deepEqual(mumlardanKapanis(d, new Date('2026-12-21T08:00:00Z')), [n('2026-12-17', 9)])
  })
})

describe('8 — günlük değişim: önceki kapanış önceki işlem günü olmalı', () => {
  it('arada gün atılmışsa sembol günlük kapsamdan çıkar', () => {
    const o = portfoyOzeti(
      [{ sembol: 'AKBNK', lot: 10, maliyet: 100 }, { sembol: 'THYAO', lot: 2, maliyet: 40 }],
      {
        AKBNK: [n('2026-12-16', 10), n('2026-12-18', 12)], // 17 Ara yok
        THYAO: [n('2026-12-17', 20), n('2026-12-18', 22)],
      },
    )
    assert.equal(o.gunluk!.kapsam, 1)
    assert.equal(o.gunluk!.kar, 4)
  })
  it('hafta sonu/tatil atlaması gün atılması sayılmaz (Cuma → Pazartesi)', () => {
    const o = portfoyOzeti([{ sembol: 'A', lot: 1, maliyet: 1 }], { A: [n('2026-12-18', 10), n('2026-12-21', 11)] })
    assert.equal(o.gunluk!.kapsam, 1)
  })
})

describe('9 — pozisyon yükleme hatası', () => {
  it('try/catch + hata metni; 401 dalı istekNo kontrolünden sonra', () => {
    const c = oku('components/new/PortfoyumScreen.tsx')
    assert.ok(c.includes('Pozisyonlar şu an alınamadı'))
    const yukle = c.slice(c.indexOf('const loadPositions'), c.indexOf('useEffect(() => { void loadPositions'))
    assert.ok(/try \{/.test(yukle) && /catch \(e\)/.test(yukle), yukle)
    assert.ok(yukle.indexOf('no !== istekNo.current') < yukle.indexOf('r.status === 401'), yukle)
  })
  it('yenileme hatasında eski pozisyon ve fiyatlar ekranda kalmaz', () => {
    const c = oku('components/new/PortfoyumScreen.tsx')
    const yakala = c.slice(c.indexOf('} catch (e) {', c.indexOf('const loadPositions')), c.indexOf('setYukHata(false);'))
    assert.ok(yakala.includes('setPositions([])') && yakala.includes('setFiyat(null)'), yakala)
  })
})
