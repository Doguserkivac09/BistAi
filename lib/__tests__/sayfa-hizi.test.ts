/**
 * Sayfa hızı Faz 3 — önbellek başlıkları + sektör istek çığı (spec 2026-12-21-sayfa-hizi, rev.2 A/B/C).
 * Çalıştır: npm test
 */

import { describe, it, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NextRequest } from 'next/server'

import {
  ohlcvCacheHeader,
  sektorlerCacheHeader,
  KISA_ONBELLEK,
  UZUN_ONBELLEK,
  MACRO_CACHE_CONTROL,
  FONLAR_CACHE_CONTROL,
} from '../cache-headers'
import { getPeriodReturn, getLastPrice, sembolOzeti, sektorSembolOzetleri, ESKI_MUM_ISLEM_GUNU } from '../sector-returns'
import { sinirliParalel } from '../havuz'
import type { OHLCVCandle } from '@/types'

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')

// TR = UTC+3. 2026-12-21 Pazartesi.
const ACIK = new Date('2026-12-21T09:00:00Z') // 12:00 TR
const SEANS_ONCESI = new Date('2026-12-21T05:00:00Z') // 08:00 TR
const SEANS_SONRASI = new Date('2026-12-21T17:00:00Z') // 20:00 TR
const HAFTA_SONU = new Date('2026-12-19T09:00:00Z') // Cumartesi
const TATIL = new Date('2026-05-19T09:00:00Z') // 19 Mayıs (Salı)

const KISA = 'public, s-maxage=60, stale-while-revalidate=300'
const UZUN = 'public, s-maxage=300, stale-while-revalidate=3600'

describe('ohlcvCacheHeader (A)', () => {
  it('sabitler spec ile aynı', () => {
    assert.equal(KISA_ONBELLEK, KISA)
    assert.equal(UZUN_ONBELLEK, UZUN)
  })
  it('seans açık / seans öncesi → kısa', () => {
    assert.equal(ohlcvCacheHeader(null, false, ACIK), KISA)
    assert.equal(ohlcvCacheHeader('1d', false, ACIK), KISA)
    assert.equal(ohlcvCacheHeader(null, false, SEANS_ONCESI), KISA)
  })
  it('seans sonrası / hafta sonu / tatil günlük veri → uzun', () => {
    assert.equal(ohlcvCacheHeader(null, false, SEANS_SONRASI), UZUN)
    assert.equal(ohlcvCacheHeader('1d', false, HAFTA_SONU), UZUN)
    assert.equal(ohlcvCacheHeader('1wk', false, TATIL), UZUN)
    assert.equal(ohlcvCacheHeader('1mo', false, SEANS_SONRASI), UZUN)
  })
  it('kapanış oturana kadar (18:45 TR) seans sonrası da kısa; 18:45 ve sonrası uzun', () => {
    // 2026-12-21 Pazartesi; TR = UTC+3
    assert.equal(ohlcvCacheHeader(null, false, new Date('2026-12-21T15:15:00Z')), KISA) // 18:15
    assert.equal(ohlcvCacheHeader(null, false, new Date('2026-12-21T15:44:00Z')), KISA) // 18:44
    assert.equal(ohlcvCacheHeader(null, false, new Date('2026-12-21T15:45:00Z')), UZUN) // 18:45
    assert.equal(sektorlerCacheHeader(true, false, new Date('2026-12-21T15:20:00Z')), KISA)
  })
  it('gün içi tf her zaman kısa', () => {
    for (const tf of ['15m', '30m', '1h']) {
      for (const t of [ACIK, SEANS_ONCESI, SEANS_SONRASI, HAFTA_SONU, TATIL]) {
        assert.equal(ohlcvCacheHeader(tf, false, t), KISA, `${tf} ${t.toISOString()}`)
      }
    }
  })
  it('boş yanıt → no-store', () => {
    for (const t of [ACIK, SEANS_SONRASI, HAFTA_SONU]) {
      assert.equal(ohlcvCacheHeader(null, true, t), 'no-store')
      assert.equal(ohlcvCacheHeader('15m', true, t), 'no-store')
    }
  })
})

describe('sektorlerCacheHeader (B)', () => {
  it('eksik boş → seans kuralı; eksik dolu → s-maxage=60; veri yok → no-store', () => {
    assert.equal(sektorlerCacheHeader(true, false, ACIK), KISA)
    assert.equal(sektorlerCacheHeader(true, false, HAFTA_SONU), UZUN)
    assert.equal(sektorlerCacheHeader(true, true, HAFTA_SONU), 'public, s-maxage=60')
    assert.equal(sektorlerCacheHeader(true, true, ACIK), 'public, s-maxage=60')
    assert.equal(sektorlerCacheHeader(false, true, ACIK), 'no-store')
    assert.equal(sektorlerCacheHeader(false, false, HAFTA_SONU), 'no-store')
  })
})

describe('macro / fonlar başlıkları (C)', () => {
  it('sabitler', () => {
    assert.equal(MACRO_CACHE_CONTROL, 'public, s-maxage=60, stale-while-revalidate=600')
    assert.equal(FONLAR_CACHE_CONTROL, 'public, s-maxage=1800, stale-while-revalidate=86400')
  })
  it('route\'lar sabitleri kullanır; fonlar available:false 300 sn kalır', () => {
    const macro = oku('app/api/macro/route.ts')
    assert.match(macro, /'Cache-Control': MACRO_CACHE_CONTROL/)
    assert.ok(!macro.includes('stale-while-revalidate=120'))
    const fonlar = oku('app/api/fonlar/route.ts')
    assert.match(fonlar, /'Cache-Control': FONLAR_CACHE_CONTROL/)
    assert.match(fonlar, /available: false[\s\S]*?'Cache-Control': 'public, s-maxage=300'/)
  })
})

// ── Yardımcı: mum üretimi ───────────────────────────────────────────

function gunEkle(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** `son` tarihinde biten, kapanışları 100,101,... olan `n` mum (hepsi hacimli). */
function mumlar(n: number, son: string, hacim = 1000): OHLCVCandle[] {
  return Array.from({ length: n }, (_, i) => {
    const c = 100 + i
    return { date: gunEkle(son, i - (n - 1)), open: c, high: c, low: c, close: c, volume: hacim }
  })
}

describe('sector-returns (B) — istemciden taşınan getiri hesabı', () => {
  it('getPeriodReturn: hacimsiz mumları atar, yetersiz veride null, taban 0 → null', () => {
    const c = mumlar(10, '2026-12-18')
    // son = 109, 5 gün önce = 104 → (109-104)/104 = %4.81
    assert.equal(getPeriodReturn(c, 5), 4.81)
    assert.equal(getPeriodReturn(c, 9), 9)
    assert.equal(getPeriodReturn(c, 10), null)
    const hacimsiz = [...c, { date: '2026-12-19', open: 500, high: 500, low: 500, close: 500, volume: 0 }]
    assert.equal(getPeriodReturn(hacimsiz, 5), 4.81)
    const sifir = mumlar(3, '2026-12-18').map((m, i) => (i === 0 ? { ...m, close: 0 } : m))
    assert.equal(getPeriodReturn(sifir, 2), null)
  })
  it('getLastPrice: son hacimli kapanış; yoksa null', () => {
    assert.equal(getLastPrice(mumlar(4, '2026-12-18')), 103)
    assert.equal(getLastPrice(mumlar(4, '2026-12-18', 0)), null)
    assert.equal(getLastPrice([]), null)
  })
  it('sembolOzeti: 5/20/60 + son fiyat + son mum tarihi', () => {
    const o = sembolOzeti(mumlar(80, '2026-12-18'))
    assert.equal(o.lastPrice, 179)
    assert.equal(o.change5d, getPeriodReturn(mumlar(80, '2026-12-18'), 5))
    assert.equal(o.change60d, getPeriodReturn(mumlar(80, '2026-12-18'), 60))
    assert.equal(o.sonMum, '2026-12-18')
    assert.deepEqual(sembolOzeti([]), { change5d: null, change20d: null, change60d: null, lastPrice: null, sonMum: null })
  })
  it(`sektorSembolOzetleri: veri yok veya son mumdan sonra ${ESKI_MUM_ISLEM_GUNU}'den fazla BIST işlem günü geçmiş → eksik`, () => {
    assert.equal(ESKI_MUM_ISLEM_GUNU, 2)
    const simdi = new Date('2026-12-21T09:00:00Z') // Pazartesi 12:00 TR
    const r = sektorSembolOzetleri(
      { TAZE: mumlar(80, '2026-12-18'), SINIR: mumlar(80, '2026-12-17'), ESKI: mumlar(80, '2026-12-16'), BOS: [] },
      ['TAZE', 'SINIR', 'ESKI', 'BOS', 'HIC'],
      simdi,
    )
    assert.deepEqual(Object.keys(r.semboller).sort(), ['SINIR', 'TAZE'])
    assert.deepEqual(r.eksik.sort(), ['BOS', 'ESKI', 'HIC'])
    assert.equal(r.semboller.TAZE!.sonMum, '2026-12-18')
  })
  it('uzun bayram tatili sonrası ilk gün semboller eksik sayılmaz (Kurban 2026: son mum 26 Mayıs, açılış 1 Haziran)', () => {
    const r = sektorSembolOzetleri({ THYAO: mumlar(80, '2026-05-26') }, ['THYAO'], new Date('2026-06-01T08:00:00Z'))
    assert.deepEqual(r.eksik, [])
    assert.ok(r.semboller.THYAO)
  })
  it('istemcide kopya kalmadı; 61 /api/ohlcv isteği ve ölü candlesBySymbol kalktı', () => {
    const c = oku('app/sektorler/SektorlerClient.tsx')
    assert.ok(!/function getPeriodReturn|function getLastPrice|function tradingDays/.test(c))
    assert.ok(!c.includes('/api/ohlcv'))
    assert.ok(!c.includes('candlesBySymbol'))
    assert.match(c, /from '@\/lib\/sector-returns'/)
    // son güncelleme tarayıcı saatinden değil, asOf'tan
    assert.ok(!c.includes('setLastUpdated(new Date())'))
    assert.match(c, /asOf/)
  })
})

describe('sinirliParalel', () => {
  it('eşzamanlılık sınırını aşmaz, sırayı korur, hatayı rejected olarak döner', async () => {
    let aktif = 0
    let enCok = 0
    const r = await sinirliParalel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 3, async (x) => {
      aktif++
      enCok = Math.max(enCok, aktif)
      await new Promise((ok) => setTimeout(ok, 2))
      aktif--
      if (x === 5) throw new Error('beş')
      return x * 2
    })
    assert.equal(enCok, 3)
    assert.equal(r.length, 12)
    assert.deepEqual(r[0], { status: 'fulfilled', value: 2 })
    assert.equal(r[4]!.status, 'rejected')
    assert.deepEqual(r[11], { status: 'fulfilled', value: 24 })
  })
  it('sectors route sınırı 8 ile kullanır', () => {
    const k = oku('app/api/sectors/route.ts')
    assert.match(k, /sinirliParalel\([^)]*SEKTOR_ESZAMANLILIK/)
    assert.match(k, /const SEKTOR_ESZAMANLILIK = 8\b/)
  })
})

// ── Route testleri: Yahoo fetch'i taklit edilir ─────────────────────

type SahteYahoo = (url: string) => Response

function yahooYaniti(candles: OHLCVCandle[]): Response {
  return Response.json({
    chart: {
      result: [{
        meta: { regularMarketPrice: 1, regularMarketChangePercent: 0 },
        timestamp: candles.map((c) => Date.parse(String(c.date) + 'T07:00:00Z') / 1000),
        indicators: { quote: [{
          open: candles.map((c) => c.open), high: candles.map((c) => c.high), low: candles.map((c) => c.low),
          close: candles.map((c) => c.close), volume: candles.map((c) => c.volume),
        }] },
      }],
    },
  })
}

function sahteFetch(t: TestContext, yanit: SahteYahoo) {
  t.mock.method(globalThis, 'fetch', async (girdi: string | URL | Request) => {
    const url = typeof girdi === 'string' ? girdi : girdi instanceof URL ? girdi.href : girdi.url
    return yanit(url)
  })
}

let ipSayac = 1
const istek = (yol: string) =>
  new NextRequest(`http://localhost${yol}`, { headers: { 'x-real-ip': `10.9.0.${ipSayac++}` } })

describe('GET /api/ohlcv (A)', () => {
  it('başarılı günlük yanıt → seans kuralı başlığı (seans açık → kısa)', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: ACIK.getTime() })
    sahteFetch(t, () => yahooYaniti(mumlar(30, '2026-12-19')))
    const { GET } = await import('../../app/api/ohlcv/route')
    const r = await GET(istek('/api/ohlcv?symbol=AAOHA&days=30'))
    assert.equal(r.status, 200)
    assert.equal(r.headers.get('cache-control'), KISA)
    assert.equal(((await r.json()) as { candles: unknown[] }).candles.length, 30)
  })
  it('seans sonrası günlük → uzun; gün içi tf → kısa', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: SEANS_SONRASI.getTime() })
    sahteFetch(t, () => yahooYaniti(mumlar(30, '2026-12-19')))
    const { GET } = await import('../../app/api/ohlcv/route')
    assert.equal((await GET(istek('/api/ohlcv?symbol=AAOHB&days=30'))).headers.get('cache-control'), UZUN)
    assert.equal((await GET(istek('/api/ohlcv?symbol=AAOHB&tf=1d'))).headers.get('cache-control'), UZUN)
    assert.equal((await GET(istek('/api/ohlcv?symbol=AAOHB&tf=15m'))).headers.get('cache-control'), KISA)
  })
  it('boş candles → no-store', async (t) => {
    t.mock.method(console, 'error', () => {})
    sahteFetch(t, () => new Response('yok', { status: 404 }))
    const { GET } = await import('../../app/api/ohlcv/route')
    const r = await GET(istek('/api/ohlcv?symbol=AAOHC'))
    assert.equal(r.headers.get('cache-control'), 'no-store')
    const r2 = await GET(istek('/api/ohlcv?symbol=AAOHC&tf=1h'))
    assert.equal(r2.headers.get('cache-control'), 'no-store')
  })
  it('catch yolu → {candles:[]} + no-store', async (t) => {
    t.mock.method(console, 'error', () => {})
    sahteFetch(t, () => new Response('{bozuk json', { status: 200 }))
    const { GET } = await import('../../app/api/ohlcv/route')
    const r = await GET(istek('/api/ohlcv?symbol=AAOHD'))
    assert.deepEqual(await r.json(), { candles: [] })
    assert.equal(r.headers.get('cache-control'), 'no-store')
  })
  it('429 → no-store', async (t) => {
    sahteFetch(t, () => yahooYaniti(mumlar(5, '2026-12-19')))
    const { GET } = await import('../../app/api/ohlcv/route')
    const ip = '10.9.9.9'
    let son: Response | null = null
    for (let i = 0; i < 401; i++) {
      son = await GET(new NextRequest('http://localhost/api/ohlcv', { headers: { 'x-real-ip': ip } }))
    }
    assert.equal(son!.status, 429)
    assert.equal(son!.headers.get('cache-control'), 'no-store')
  })
  it('days=abc → 90 (range=3mo; NaN anahtarı yok)', async (t) => {
    const urller: string[] = []
    sahteFetch(t, (u) => { urller.push(u); return yahooYaniti(mumlar(30, '2026-12-19')) })
    const { GET } = await import('../../app/api/ohlcv/route')
    await GET(istek('/api/ohlcv?symbol=AAOHE&days=abc'))
    assert.equal(urller.length, 1)
    assert.match(urller[0]!, /range=3mo/)
  })
})

describe('GET /api/sectors tüm sektörler (B)', () => {
  // Önce çalışmalı: fetchOHLCV yalnız dolu sonucu bellekte tutar; sonraki test sektör sembollerini doldurur.
  it('hiç veri yok → no-store, tüm semboller eksik', async (t) => {
    t.mock.method(console, 'error', () => {})
    t.mock.method(console, 'warn', () => {})
    t.mock.method(console, 'log', () => {})
    sahteFetch(t, () => new Response('yok', { status: 503 }))
    const { GET } = await import('../../app/api/sectors/route')
    const r = await GET(istek('/api/sectors'))
    const b = (await r.json()) as { eksik: string[]; semboller: Record<string, unknown> }
    assert.deepEqual(b.semboller, {})
    assert.ok(b.eksik.includes('GARAN') && b.eksik.length >= 50)
    assert.equal(r.headers.get('cache-control'), 'no-store')
  })
  it('mevcut alanlar korunur; asOf, semboller, eksik eklenir; başlık kuralı', async (t) => {
    t.mock.method(console, 'error', () => {})
    t.mock.method(console, 'warn', () => {})
    t.mock.method(console, 'log', () => {})
    t.mock.timers.enable({ apis: ['Date'], now: HAFTA_SONU.getTime() })
    sahteFetch(t, (u) => {
      if (u.includes('/v8/finance/chart/GARAN.IS')) return new Response('yok', { status: 404 })
      if (u.includes('/v8/finance/chart/') && u.includes('.IS')) return yahooYaniti(mumlar(80, '2026-12-18'))
      return new Response('yok', { status: 503 })
    })
    const { GET } = await import('../../app/api/sectors/route')
    const r = await GET(istek('/api/sectors'))
    assert.equal(r.status, 200)
    const b = (await r.json()) as {
      sectors: Array<{ sectorId: string; macroAlignment: number; compositeScore: number }>
      bestSector: unknown; worstSector: unknown; calculatedAt: string
      asOf: string; semboller: Record<string, { change5d: number | null; lastPrice: number | null; sonMum: string | null }>; eksik: string[]
    }
    assert.ok(Array.isArray(b.sectors) && b.sectors.length > 0)
    assert.ok('macroAlignment' in b.sectors[0]! && 'compositeScore' in b.sectors[0]!)
    assert.ok('bestSector' in b && 'worstSector' in b && typeof b.calculatedAt === 'string')
    assert.equal(b.asOf, HAFTA_SONU.toISOString())
    assert.deepEqual(b.eksik, ['GARAN'])
    assert.equal(b.semboller.AKBNK!.lastPrice, 179)
    assert.equal(b.semboller.AKBNK!.sonMum, '2026-12-18')
    assert.ok(!('GARAN' in b.semboller))
    assert.equal(r.headers.get('cache-control'), 'public, s-maxage=60')
  })
})

describe('hata yanıtları önbelleğe girmez (güvenlik denetimi G7)', () => {
  it('next.config.mjs ohlcv/macro/sectors için genel Cache-Control koymaz (tek kaynak: lib/cache-headers.ts)', () => {
    const c = oku('next.config.mjs')
    for (const yol of ['/api/ohlcv', '/api/macro', '/api/sectors']) {
      assert.ok(!c.includes(`source: '${yol}'`), `${yol} next.config.mjs'te hâlâ var`)
    }
  })
  it('400 / 429 / 500 yollarında no-store', async (t) => {
    t.mock.method(console, 'error', () => {})
    const ohlcv = await import('../../app/api/ohlcv/route')
    const r400 = await ohlcv.GET(istek('/api/ohlcv'))
    assert.equal(r400.status, 400)
    assert.equal(r400.headers.get('cache-control'), 'no-store')
    const sectors = await import('../../app/api/sectors/route')
    let s: Response | null = null
    for (let i = 0; i < 21; i++) {
      s = await sectors.GET(new NextRequest('http://localhost/api/sectors?list=true', { headers: { 'x-real-ip': '10.8.8.8' } }))
    }
    assert.equal(s!.status, 429)
    assert.equal(s!.headers.get('cache-control'), 'no-store')
    const macro = await import('../../app/api/macro/route')
    let m: Response | null = null
    for (let i = 0; i < 31; i++) {
      m = await macro.GET(new NextRequest('http://localhost/api/macro?history=true', { headers: { 'x-real-ip': '10.7.7.7' } }))
    }
    assert.equal(m!.status, 429)
    assert.equal(m!.headers.get('cache-control'), 'no-store')
  })
})

describe('sektör yön dağılımı — veri yokken "yatay" uydurulmaz (dürüstlük İ3)', () => {
  it('ortalaması null sektör hiçbir gruba sayılmaz', async () => {
    const { sektorYonDagilimi } = await import('../sector-returns')
    assert.deepEqual(sektorYonDagilimi([null, null, null], 20), { yukari: 0, asagi: 0, yatay: 0, veriVar: 0 })
    assert.deepEqual(sektorYonDagilimi([3, -3, 1, null], 20), { yukari: 1, asagi: 1, yatay: 1, veriVar: 3 })
    assert.deepEqual(sektorYonDagilimi([1, -1, 0.5], 5), { yukari: 1, asagi: 1, yatay: 1, veriVar: 3 })
  })
  it('istemci özet çubuğunu yalnız verisi olan sektör varken gösterir ve eşiği lib\'den alır', () => {
    const c = oku('app/sektorler/SektorlerClient.tsx')
    assert.ok(c.includes('sektorYonDagilimi'))
    assert.ok(!/function classifyDirection|function dirThreshold/.test(c))
    assert.match(c, /yonDagilimi\.veriVar > 0/)
  })
})

describe('makro geçmişi CDN önbelleği', () => {
  it('günlük anlık görüntü uzun önbellekle sunulur', async () => {
    const { MACRO_GECMIS_CACHE_CONTROL } = await import('../cache-headers')
    assert.equal(MACRO_GECMIS_CACHE_CONTROL, 'public, s-maxage=3600, stale-while-revalidate=86400')
    assert.match(oku('app/api/macro/route.ts'), /'Cache-Control': MACRO_GECMIS_CACHE_CONTROL/)
  })
})
