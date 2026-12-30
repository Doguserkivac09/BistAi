/**
 * Portföyüm hızı (spec docs/specs/2026-12-22-portfoy-hizi.md rev.2, Kabul 1-6).
 * Toplu kapanış ucu, parçalara bölme, eksik kapsamlı toplam, tarihe göre hizalı eğri,
 * fiyat yaşı / bayat / günlük değişim etiketleri, kart iskeleti, derin bağlantı.
 * Çalıştır: npm test
 */

import { describe, it, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextRequest } from 'next/server'

import {
  kanonikSemboller,
  parcalara,
  topluKapanisGetir,
  mumlardanKapanis,
  TOPLU_EN_COK,
} from '../toplu-kapanis'
import {
  portfoyOzeti,
  degerEgrisi,
  dagilimHesapla,
  fiyatYasiSatiri,
  bayatEtiketi,
  gunlukDegisimEtiketi,
  sonIslemGunu,
  karPctSirala,
  type KapanisNoktasi,
} from '../portfoy-ozet'
import { hubSekmesiCoz } from '../portfolyo-sekmeleri'
import { DegerKarti, DagilimKarti } from '../../components/new/portfoyum/PortfoyKartlari'
import type { OHLCVCandle } from '@/types'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, ' ')

// TR = UTC+3. 2026-12-21 Pazartesi, 2026-12-19 Cumartesi, 2026-12-18 Cuma.
const ACIK = new Date('2026-12-21T09:00:00Z') // Pzt 12:00 TR
const SEANS_SONRASI = new Date('2026-12-21T17:00:00Z') // Pzt 20:00 TR
const HAFTA_SONU = new Date('2026-12-19T09:00:00Z') // Cmt 12:00 TR
const SEANS_ONCESI = new Date('2026-12-21T05:00:00Z') // Pzt 08:00 TR
const KISA = 'public, s-maxage=60, stale-while-revalidate=300'

const n = (tarih: string, kapanis: number): KapanisNoktasi => ({ tarih, kapanis })

// ── Parçalara bölme / kanonik ───────────────────────────────────────

describe('kanonik sembol listesi ve parçalar', () => {
  it('büyük harf + .IS silinir + tekrarsız + sıralı', () => {
    assert.deepEqual(kanonikSemboller([' thyao', 'ASELS', 'THYAO.IS', '', 'akbnk']), ['AKBNK', 'ASELS', 'THYAO'])
  })
  it('25\'lik parçalar', () => {
    assert.equal(TOPLU_EN_COK, 25)
    const x = Array.from({ length: 30 }, (_, i) => `S${i}`)
    assert.deepEqual(parcalara(x, 25).map((p) => p.length), [25, 5])
    assert.deepEqual(parcalara([], 25), [])
  })
})

// ── İstemci: istek sayısı (Kabul 1) ─────────────────────────────────

function sahteIstemciFetch(evrenDisi: string[] = [], bozukParca = false) {
  const urller: string[] = []
  const f = (async (girdi: string | URL | Request) => {
    const url = String(girdi)
    urller.push(url)
    if (url.startsWith('/api/ohlcv/toplu')) {
      if (bozukParca) return new Response('x', { status: 503 })
      const sem = decodeURIComponent(new URL(url, 'http://x').searchParams.get('semboller') ?? '').split(',')
      const seriler: Record<string, KapanisNoktasi[]> = {}
      const sonTarih: Record<string, string> = {}
      for (const s of sem) {
        if (evrenDisi.includes(s)) continue
        seriler[s] = [n('2026-12-17', 10), n('2026-12-18', 11)]
        sonTarih[s] = '2026-12-18'
      }
      return Response.json({ seriler, sonTarih, alindi: '2026-12-19T09:00:00.000Z', alinamadi: [], evren_disi: sem.filter((s) => evrenDisi.includes(s)) })
    }
    if (url.startsWith('/api/ohlcv?')) {
      return Response.json({ candles: [{ date: '2026-12-18', open: 5, high: 5, low: 5, close: 5, volume: 10 }] })
    }
    return new Response('yok', { status: 404 })
  }) as typeof fetch
  return { f, urller }
}

describe('topluKapanisGetir (Kabul 1)', () => {
  it('3 sembol → 1 istek', async () => {
    const { f, urller } = sahteIstemciFetch()
    const r = await topluKapanisGetir(['THYAO', 'ASELS', 'AKBNK'], f)
    assert.equal(urller.length, 1)
    assert.deepEqual(Object.keys(r.seriler).sort(), ['AKBNK', 'ASELS', 'THYAO'])
  })
  it('30 sembol → 2 istek', async () => {
    const { f, urller } = sahteIstemciFetch()
    await topluKapanisGetir(Array.from({ length: 30 }, (_, i) => `S${String(i).padStart(2, '0')}`), f)
    assert.equal(urller.length, 2)
  })
  it('evren dışı sembol tekil /api/ohlcv\'ye düşer', async () => {
    const { f, urller } = sahteIstemciFetch(['YENIHA'])
    const r = await topluKapanisGetir(['THYAO', 'YENIHA'], f)
    assert.equal(urller.length, 2)
    assert.ok(urller[1]!.startsWith('/api/ohlcv?symbol=YENIHA&days=30'))
    assert.deepEqual(r.seriler.YENIHA, [n('2026-12-18', 5)])
    assert.equal(r.sonTarih.YENIHA, '2026-12-18')
  })
  it('parça hatası → o parçanın sembolleri alınamadı (fiyat uydurulmaz)', async (t) => {
    t.mock.method(console, 'warn', () => {})
    const { f } = sahteIstemciFetch([], true)
    const r = await topluKapanisGetir(['THYAO', 'ASELS'], f)
    assert.deepEqual(r.alinamadi, ['ASELS', 'THYAO'])
    assert.deepEqual(r.seriler, {})
  })
  it('boş liste → istek yok', async () => {
    const { f, urller } = sahteIstemciFetch()
    const r = await topluKapanisGetir([], f)
    assert.equal(urller.length, 0)
    assert.deepEqual(r.seriler, {})
  })
})

describe('mumlardanKapanis', () => {
  it('hacimsiz ve sayısal olmayan mumları atar', () => {
    const m: OHLCVCandle[] = [
      { date: '2026-12-17', open: 1, high: 1, low: 1, close: 10, volume: 5 },
      { date: '2026-12-18', open: 1, high: 1, low: 1, close: 10, volume: 0 },
      { date: 1766000000, open: 1, high: 1, low: 1, close: 10, volume: 5 },
    ]
    assert.deepEqual(mumlardanKapanis(m), [n('2026-12-17', 10)])
  })
})

// ── Toplu uç (Kabul 2, 3) ───────────────────────────────────────────

function yahooYaniti(kapanislar: Array<[string, number]>): Response {
  return Response.json({
    chart: { result: [{
      meta: { regularMarketPrice: 1, regularMarketChangePercent: 0 },
      timestamp: kapanislar.map(([d]) => Date.parse(d + 'T07:00:00Z') / 1000),
      indicators: { quote: [{
        open: kapanislar.map(([, c]) => c), high: kapanislar.map(([, c]) => c), low: kapanislar.map(([, c]) => c),
        close: kapanislar.map(([, c]) => c), volume: kapanislar.map(() => 1000),
      }] },
    }] },
  })
}

function sahteYahoo(t: TestContext, yanit: (url: string) => Response) {
  const urller: string[] = []
  t.mock.method(globalThis, 'fetch', async (girdi: string | URL | Request) => {
    const url = typeof girdi === 'string' ? girdi : girdi instanceof URL ? girdi.href : girdi.url
    urller.push(url)
    return yanit(url)
  })
  return urller
}

let ipSayac = 1
const istek = (yol: string, ip = `10.77.0.${ipSayac++}`) =>
  new NextRequest(`http://localhost${yol}`, { headers: { 'x-real-ip': ip } })

interface TopluGovde {
  seriler: Record<string, KapanisNoktasi[]>
  sonTarih: Record<string, string>
  alindi: string
  alinamadi: string[]
  evren_disi: string[]
}

describe('GET /api/ohlcv/toplu (Kabul 2, 3)', () => {
  it('26 sembol → 400; boş → 400; biçim hatası → 400', async (t) => {
    const urller = sahteYahoo(t, () => yahooYaniti([['2026-12-18', 1]]))
    const { GET } = await import('../../app/api/ohlcv/toplu/route')
    const s26 = Array.from({ length: 26 }, (_, i) => `S${i}`).join(',')
    for (const q of [`semboller=${s26}`, 'semboller=', '', 'semboller=THY%20AO;DROP']) {
      const r = await GET(istek(`/api/ohlcv/toplu?${q}`))
      assert.equal(r.status, 400, q)
      assert.equal(r.headers.get('cache-control'), 'no-store')
    }
    assert.equal(urller.length, 0)
  })
  it('tam yanıt → 200, kanonik sıralı, seans kuralı başlığı', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: ACIK.getTime() })
    sahteYahoo(t, () => yahooYaniti([['2026-12-18', 10], ['2026-12-21', 11]]))
    const { GET } = await import('../../app/api/ohlcv/toplu/route')
    const r = await GET(istek('/api/ohlcv/toplu?semboller=thyao,AKBNK,THYAO'))
    assert.equal(r.status, 200)
    assert.equal(r.headers.get('cache-control'), KISA)
    const g = (await r.json()) as TopluGovde
    assert.deepEqual(Object.keys(g.seriler), ['AKBNK', 'THYAO'])
    assert.deepEqual(g.seriler.THYAO, [n('2026-12-18', 10), n('2026-12-21', 11)])
    assert.equal(g.sonTarih.AKBNK, '2026-12-21')
    assert.deepEqual(g.alinamadi, [])
    assert.deepEqual(g.evren_disi, [])
    assert.ok(Number.isFinite(Date.parse(g.alindi)))
  })
  it('evren dışı sembol → 200 + evren_disi, Yahoo\'ya gidilmez, EKSIK_ONBELLEK', async (t) => {
    const urller = sahteYahoo(t, () => yahooYaniti([['2026-12-18', 10]]))
    const { GET } = await import('../../app/api/ohlcv/toplu/route')
    const r = await GET(istek('/api/ohlcv/toplu?semboller=GARAN,AAPL'))
    assert.equal(r.status, 200)
    const g = (await r.json()) as TopluGovde
    assert.deepEqual(g.evren_disi, ['AAPL'])
    assert.ok(urller.every((u) => !u.includes('AAPL')))
    assert.equal(urller.length, 1)
    assert.equal(r.headers.get('cache-control'), 'public, s-maxage=60')
  })
  it('bir sembolün Yahoo hatası diğerlerini düşürmez → alinamadi + EKSIK_ONBELLEK', async (t) => {
    t.mock.method(console, 'error', () => {})
    sahteYahoo(t, (u) => (u.includes('ASELS') ? new Response('x', { status: 500 }) : yahooYaniti([['2026-12-18', 7]])))
    const { GET } = await import('../../app/api/ohlcv/toplu/route')
    const r = await GET(istek('/api/ohlcv/toplu?semboller=ASELS,HALKB'))
    const g = (await r.json()) as TopluGovde
    assert.deepEqual(g.alinamadi, ['ASELS'])
    assert.deepEqual(Object.keys(g.seriler), ['HALKB'])
    assert.equal(r.headers.get('cache-control'), 'public, s-maxage=60')
  })
  it('hepsi alınamadı → no-store', async (t) => {
    t.mock.method(console, 'error', () => {})
    sahteYahoo(t, () => new Response('x', { status: 500 }))
    const { GET } = await import('../../app/api/ohlcv/toplu/route')
    const r = await GET(istek('/api/ohlcv/toplu?semboller=ISCTR'))
    assert.equal(r.status, 200)
    assert.equal(r.headers.get('cache-control'), 'no-store')
  })
  it('Yahoo eşzamanlılığı en çok 8', async (t) => {
    let aktif = 0
    let enCok = 0
    t.mock.method(globalThis, 'fetch', async () => {
      aktif++
      enCok = Math.max(enCok, aktif)
      await new Promise((r) => setTimeout(r, 5))
      aktif--
      return yahooYaniti([['2026-12-18', 3]])
    })
    const { GET } = await import('../../app/api/ohlcv/toplu/route')
    const { BIST_SYMBOLS } = await import('@/types')
    const s = BIST_SYMBOLS.slice(100, 125).join(',')
    const r = await GET(istek(`/api/ohlcv/toplu?semboller=${s}`))
    assert.equal(r.status, 200)
    assert.ok(enCok <= 8 && enCok > 1, `en çok ${enCok}`)
  })
  it('ayrı RL kovası 20/dk → 21. istek 429 + Retry-After + no-store', async (t) => {
    sahteYahoo(t, () => yahooYaniti([['2026-12-18', 1]]))
    const { GET } = await import('../../app/api/ohlcv/toplu/route')
    const ip = '10.78.1.1'
    for (let i = 0; i < 20; i++) {
      assert.notEqual((await GET(istek('/api/ohlcv/toplu?semboller=VAKBN', ip))).status, 429)
    }
    const son = await GET(istek('/api/ohlcv/toplu?semboller=VAKBN', ip))
    assert.equal(son.status, 429)
    assert.ok(Number(son.headers.get('retry-after')) >= 1)
    assert.equal(son.headers.get('cache-control'), 'no-store')
    assert.ok(oku('app/api/ohlcv/toplu/route.ts').includes('`ohlcv-toplu:${'))
  })
})

// ── Toplam: maliyetle doldurma yok (Kabul 3) ────────────────────────

describe('portfoyOzeti — eksik kapsam (Kabul 3)', () => {
  const poz = [
    { sembol: 'AKBNK', lot: 10, maliyet: 100 },
    { sembol: 'ASELS', lot: 5, maliyet: 500 },
    { sembol: 'THYAO', lot: 2, maliyet: 40 },
  ]
  it('eksik sembol toplam değere maliyetle girmez; kapsam n/N', () => {
    const o = portfoyOzeti(poz, {
      AKBNK: [n('2026-12-17', 9), n('2026-12-18', 12)],
      THYAO: [n('2026-12-17', 20), n('2026-12-18', 25)],
    })
    assert.equal(o.toplamPozisyon, 3)
    assert.equal(o.fiyatliPozisyon, 2)
    assert.deepEqual(o.eksik, ['ASELS'])
    assert.equal(o.toplamDeger, 10 * 12 + 2 * 25) // 170; ASELS'in 500 maliyeti eklenmez
    assert.equal(o.toplamMaliyet, 640)
    assert.equal(o.fiyatliMaliyet, 140)
    assert.equal(o.kar, 30)
    assert.ok(Math.abs(o.karPct! - (30 / 140) * 100) < 1e-9)
  })
  it('hiç fiyat yoksa değer/K-Z null', () => {
    const o = portfoyOzeti(poz, {})
    assert.equal(o.toplamDeger, null)
    assert.equal(o.kar, null)
    assert.equal(o.karPct, null)
    assert.equal(o.gunluk, null)
    assert.deepEqual(o.egri, [])
  })
  it('günlük değişim yalnız en yeni tarihli semboller; kapsam sayısı', () => {
    const o = portfoyOzeti(poz, {
      AKBNK: [n('2026-12-17', 10), n('2026-12-18', 11)],
      ASELS: [n('2026-12-16', 100), n('2026-12-17', 90)], // bayat: 18'i yok
      THYAO: [n('2026-12-17', 20), n('2026-12-18', 22)],
    })
    assert.equal(o.gunluk!.tarih, '2026-12-18')
    assert.equal(o.gunluk!.kapsam, 2)
    assert.equal(o.gunluk!.kar, 10 * 1 + 2 * 2)
  })
})

// ── Eğri: tarihe göre hizalı (Kabul 5) ──────────────────────────────

describe('degerEgrisi — tarihe göre hizalı (Kabul 5)', () => {
  it('eksik günlü sembol sıra numarasıyla kaydırılmaz; son nokta toplam değere eşit', () => {
    const seriler = {
      A: [n('2026-12-15', 1), n('2026-12-16', 2), n('2026-12-17', 3), n('2026-12-18', 4)],
      B: [n('2026-12-15', 10), n('2026-12-17', 30), n('2026-12-18', 40)], // 16'sı eksik (durdurma)
    }
    const e = degerEgrisi({ A: 1, B: 1 }, seriler)
    assert.deepEqual(e, [
      { tarih: '2026-12-15', deger: 11 },
      { tarih: '2026-12-16', deger: 12 }, // B önceki kapanışla (10), A'nın 17'si değil
      { tarih: '2026-12-17', deger: 33 },
      { tarih: '2026-12-18', deger: 44 },
    ])
    const o = portfoyOzeti([{ sembol: 'A', lot: 1, maliyet: 1 }, { sembol: 'B', lot: 1, maliyet: 1 }], seriler)
    assert.equal(o.egri.at(-1)!.deger, o.toplamDeger)
  })
  it('geç başlayan sembol: eğri tüm sembollerin verisi olduğu ilk günden başlar', () => {
    const e = degerEgrisi({ A: 1, B: 2 }, {
      A: [n('2026-12-15', 1), n('2026-12-16', 2), n('2026-12-17', 3)],
      B: [n('2026-12-16', 5), n('2026-12-17', 6)],
    })
    assert.deepEqual(e.map((x) => x.tarih), ['2026-12-16', '2026-12-17'])
    assert.deepEqual(e.map((x) => x.deger), [12, 15])
  })
})

// ── Dağılım ─────────────────────────────────────────────────────────

describe('dagilimHesapla', () => {
  const g = [
    { sembol: 'A', sektor: 'Banka', maliyet: 100, deger: 300 as number | null },
    { sembol: 'B', sektor: 'Enerji', maliyet: 100, deger: null },
  ]
  it('eksik varsa tamamen maliyet bazlı (karışık toplam yok)', () => {
    const d = dagilimHesapla(g)
    assert.equal(d.baz, 'maliyet')
    assert.deepEqual(d.dilimler.map((x) => [x.ad, x.pct]), [['Banka', 50], ['Enerji', 50]])
  })
  it('hepsi fiyatlıysa değer bazlı', () => {
    const d = dagilimHesapla([g[0]!, { ...g[1]!, deger: 100 }])
    assert.equal(d.baz, 'deger')
    assert.equal(d.dilimler[0]!.pct, 75)
  })
})

// ── Etiketler (Kabul 6) ─────────────────────────────────────────────

describe('fiyat yaşı / bayat / günlük etiket (Kabul 6)', () => {
  it('seans içi: gecikmeli + saat', () => {
    assert.equal(fiyatYasiSatiri(ACIK.toISOString(), '2026-12-21'), 'Yahoo · seans içi, gecikmeli · 12:00 itibarıyla')
  })
  it('seans dışı: kapanış + gün', () => {
    assert.equal(fiyatYasiSatiri(HAFTA_SONU.toISOString(), '2026-12-18'), 'Yahoo · kapanış · 18 Ara Cum')
    assert.equal(fiyatYasiSatiri(SEANS_SONRASI.toISOString(), '2026-12-21'), 'Yahoo · kapanış · 21 Ara Pzt')
    assert.equal(fiyatYasiSatiri(HAFTA_SONU.toISOString(), null), null)
  })
  it('son işlem günü: hafta sonu → Cuma; seans öncesi → önceki iş günü; seans içi → bugün', () => {
    assert.equal(sonIslemGunu(HAFTA_SONU), '2026-12-18')
    assert.equal(sonIslemGunu(SEANS_ONCESI), '2026-12-18')
    assert.equal(sonIslemGunu(ACIK), '2026-12-21')
    assert.equal(sonIslemGunu(SEANS_SONRASI), '2026-12-21')
  })
  it('bayat: son işlem gününden eski sonTarih işaretlenir', () => {
    assert.equal(bayatEtiketi('2026-12-17', HAFTA_SONU.toISOString()), 'bayat · son fiyat 17 Ara')
    assert.equal(bayatEtiketi('2026-12-18', HAFTA_SONU.toISOString()), null)
  })
  it('günlük değişim: seans dışı "bugün" değil', () => {
    assert.equal(gunlukDegisimEtiketi(HAFTA_SONU.toISOString(), '2026-12-18'), 'son işlem günü (18 Ara)')
    assert.equal(gunlukDegisimEtiketi(SEANS_SONRASI.toISOString(), '2026-12-21'), 'son işlem günü (21 Ara)')
    assert.equal(gunlukDegisimEtiketi(ACIK.toISOString(), '2026-12-21'), 'bugün, gecikmeli')
    assert.ok(!gunlukDegisimEtiketi(HAFTA_SONU.toISOString(), '2026-12-18').includes('bugün'))
  })
})

describe('sıralama', () => {
  it('karPct azalan, null\'lar sonda, eşitlikte sembol (kararlı)', () => {
    const x = [
      { sembol: 'C', karPct: null }, { sembol: 'B', karPct: 5 }, { sembol: 'A', karPct: null },
      { sembol: 'D', karPct: 5 }, { sembol: 'E', karPct: -2 },
    ]
    assert.deepEqual([...x].sort(karPctSirala).map((g) => g.sembol), ['B', 'D', 'E', 'A', 'C'])
  })
})

// ── Kart iskeleti ve metinleri (Kabul 3, 4) ─────────────────────────

describe('DegerKarti / DagilimKarti (Kabul 3, 4)', () => {
  it('fiyatlar gelene kadar hiçbir sayı yok (iskelet)', () => {
    const html = renderToStaticMarkup(createElement(DegerKarti, { ozet: null, fiyatYasi: null, gunlukEtiket: null }))
    assert.ok(!/\d/.test(metin(html)), metin(html))
    const d = renderToStaticMarkup(createElement(DagilimKarti, { dagilim: null }))
    assert.ok(!/\d/.test(metin(d)), metin(d))
  })
  it('eksik kapsam: "Toplam değer (2/3 pozisyon) · ASELS fiyatı alınamadı" + brüt notu', () => {
    const o = portfoyOzeti(
      [{ sembol: 'AKBNK', lot: 10, maliyet: 100 }, { sembol: 'ASELS', lot: 5, maliyet: 500 }, { sembol: 'THYAO', lot: 2, maliyet: 40 }],
      { AKBNK: [n('2026-12-17', 9), n('2026-12-18', 12)], THYAO: [n('2026-12-17', 20), n('2026-12-18', 25)] },
    )
    const m = metin(renderToStaticMarkup(createElement(DegerKarti, {
      ozet: o, fiyatYasi: 'Yahoo · kapanış · 18 Ara Cum', gunlukEtiket: 'son işlem günü (18 Ara)',
    })))
    assert.ok(m.includes('Toplam değer (2/3 pozisyon) · ASELS fiyatı alınamadı'), m)
    assert.ok(m.includes('brüt (komisyon, temettü hariç)'), m)
    assert.ok(m.includes('Yahoo · kapanış · 18 Ara Cum'), m)
    assert.ok(m.includes('son işlem günü (18 Ara)'), m)
    assert.ok(m.includes('Bugünkü lotlarla hesaplanır, geçmiş alım/satım yansımaz'), m)
    assert.ok(m.includes('170'), m) // 10×12 + 2×25
    assert.ok(!m.includes('670'), 'eksik pozisyonun maliyeti (500) değere eklenmemeli')
    assert.ok(m.includes('Maliyet (tümü)'), m)
  })
  it('hiç fiyat yok: değer "—" + "fiyatlar şu an alınamadı"', () => {
    const o = portfoyOzeti([{ sembol: 'AKBNK', lot: 10, maliyet: 100 }], {})
    const m = metin(renderToStaticMarkup(createElement(DegerKarti, { ozet: o, fiyatYasi: null, gunlukEtiket: null })))
    assert.ok(m.includes('—'))
    assert.ok(m.includes('fiyatlar şu an alınamadı'), m)
  })
  it('maliyet bazlı dağılım yazılı', () => {
    const m = metin(renderToStaticMarkup(createElement(DagilimKarti, {
      dagilim: dagilimHesapla([{ sektor: 'Banka', maliyet: 1, deger: null }]),
    })))
    assert.ok(m.includes('maliyet bazlı'), m)
  })
})

// ── Yapı: istemci, HoldingCard, derin bağlantı (Kabul 1, 5) ──────────

describe('yapı', () => {
  it('PortfoyumScreen sembol başına /api/ohlcv istemiyor; maliyetle doldurma yok', () => {
    const c = oku('components/new/PortfoyumScreen.tsx')
    assert.ok(!c.includes('/api/ohlcv?symbol'))
    assert.ok(c.includes('topluKapanisGetir'))
    assert.ok(!/deger \?\? g\.maliyet/.test(c))
    assert.ok(!c.includes('GERÇEK portföy değeri'))
  })
  it('HoldingCard render içinde tanımlı değil (modül düzeyi)', () => {
    const c = oku('components/new/PortfoyumScreen.tsx')
    const k = oku('components/new/portfoyum/PortfoyKartlari.tsx')
    assert.ok(!/function HoldingCard/.test(c))
    assert.ok(/^export function HoldingCard/m.test(k))
  })
  it('Takip listesi toplu ucu kullanır', () => {
    const c = oku('components/new/portfoyum/EskiSekmeler.tsx') // K3 Faz B: eski sekmeler buraya taşındı
    assert.ok(!c.includes('/api/ohlcv?symbol'))
    assert.ok(c.includes('topluKapanisGetir'))
  })
  it('?tab= sunucuda beyaz listeyle çözülür; istemci useEffect kalktı', () => {
    assert.equal(hubSekmesiCoz('alarmlar'), 'alarmlar')
    assert.equal(hubSekmesiCoz('takip'), 'takip')
    assert.equal(hubSekmesiCoz('kotu'), 'ozet')
    assert.equal(hubSekmesiCoz(['sinyal', 'x']), 'sinyal')
    assert.equal(hubSekmesiCoz(undefined), 'ozet')
    const hub = oku('components/new/PortfolyoHubScreen.tsx')
    assert.ok(!hub.includes('window.location.search'))
    assert.ok(oku('app/(uygulama)/portfolyo/page.tsx').includes('initialTab'))
  })
})
