/**
 * SINIR: Testlerde `staticGenerationAsyncStorage` deposu yok; `unstable_cache`'in depo-yok dalı çalışır
 * (bayat kayıtta yeniden hesaplar). Canlıdaki stale-while-revalidate (bayatı hemen dön + arkada yenile) ve
 * geri çağrı içindeki fetch'lerin no-store olması burada sınanmaz — canlı "Sayfa açılış ölçümü" ile izlenir.
 *
 * Sayfa hızı Faz 4 — sunucu tarafı paylaşımlı önbellek (spec 2026-12-22-sunucu-onbellegi, rev.2).
 * Next Data Cache (`unstable_cache`) gerçek kodla sınanır: `NEXT_RUNTIME` + sahte `globalThis.__incrementalCache`.
 * Çalıştır: npm test
 */

// Gerçek unstable_cache için: Next modüllerinden ÖNCE yüklenmeli.
import './yardimci/next-als'
import { describe, it, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { NextRequest } from 'next/server'

import { paylasimliOnbellek, OnbellegeYazilmaz } from '../sunucu-onbellek'
import { onbellekYasSiniriMs, onbellekBayatMi } from '../cache-headers'
import { makroBundleKismiMi, type MacroBundle } from '../macro-service'
import { veriYasiMetni, taramaZamaniMetni } from '../zaman-metni'
import { sektorOnbellegeUygunMu } from '../sektorler-okuma'
import type { OHLCVCandle } from '@/types'

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')

// ── Sahte Next Data Cache ───────────────────────────────────────────

interface SahteOnbellek {
  kayitlar: Map<string, string>
  setSayisi: number
  anahtarlar: string[]
  revalidateler: unknown[]
}

/** Next'in IncrementalCache arayüzünün unstable_cache'in kullandığı kısmı. Kayıt hiç bayatlamaz (swr eski değeri döner). */
function sahteOnbellekKur(t: TestContext): SahteOnbellek {
  const s: SahteOnbellek = { kayitlar: new Map(), setSayisi: 0, anahtarlar: [], revalidateler: [] }
  const g = globalThis as unknown as { __incrementalCache?: unknown }
  const eskiRuntime = process.env.NEXT_RUNTIME
  process.env.NEXT_RUNTIME = 'nodejs'
  g.__incrementalCache = {
    isOnDemandRevalidate: false,
    fetchCacheKey: async (k: string) => { s.anahtarlar.push(k); return k },
    get: async (k: string) => {
      const body = s.kayitlar.get(k)
      return body === undefined ? null : { value: { kind: 'FETCH', data: { body } }, isStale: false }
    },
    set: async (k: string, v: { data: { body: string } }, ctx: { revalidate: unknown }) => {
      s.setSayisi++
      s.revalidateler.push(ctx.revalidate)
      s.kayitlar.set(k, v.data.body)
    },
  }
  t.after(() => {
    delete g.__incrementalCache
    if (eskiRuntime === undefined) delete process.env.NEXT_RUNTIME
    else process.env.NEXT_RUNTIME = eskiRuntime
  })
  return s
}

/** cacheNewResult beklenmeden çağrılır; yazmanın bitmesi için bir tur bekle. */
const tur = () => new Promise((ok) => setImmediate(ok))

// ── Sarmalayıcı ─────────────────────────────────────────────────────

describe('paylasimliOnbellek', () => {
  it('Next ortamı yoksa fn her seferinde doğrudan çağrılır; değer JSON\'dan geçer (Date → string)', async () => {
    assert.ok(!process.env.NEXT_RUNTIME)
    let n = 0
    const f = paylasimliOnbellek(async () => { n++; return { t: new Date('2026-12-21T09:00:00Z'), x: 1 } }, 'test-dogrudan', { saniye: 60 })
    const a = await f()
    await f()
    assert.equal(n, 2)
    assert.deepEqual(a, { t: '2026-12-21T09:00:00.000Z', x: 1 })
  })

  it('Next ortamında: ilk çağrı yazar (revalidate 60), ikincisi önbellekten; anahtar iletilir', async (t) => {
    const s = sahteOnbellekKur(t)
    let n = 0
    const f = paylasimliOnbellek(async () => { n++; return { n, t: new Date('2026-12-21T09:00:00Z') } }, 'test-anahtar-1', { saniye: 60 })
    const a = await f()
    await tur()
    const b = await f()
    assert.equal(n, 1)
    assert.deepEqual(a, { n: 1, t: '2026-12-21T09:00:00.000Z' })
    assert.deepEqual(b, a)
    assert.equal(s.setSayisi, 1)
    assert.deepEqual(s.revalidateler, [60])
    assert.ok(s.anahtarlar.some((k) => k.includes('test-anahtar-1')))
  })

  it('farklı anahtar ayrı kayıt', async (t) => {
    const s = sahteOnbellekKur(t)
    const f1 = paylasimliOnbellek(async () => 1, 'test-ayri-1', { saniye: 60 })
    const f2 = paylasimliOnbellek(async () => 2, 'test-ayri-2', { saniye: 60 })
    assert.equal(await f1(), 1)
    await tur()
    assert.equal(await f2(), 2)
    await tur()
    assert.equal(s.kayitlar.size, 2)
  })

  it('NEXT_RUNTIME var ama önbellek yok (Invariant) → fn bir kez doğrudan çağrılır', async (t) => {
    const eski = process.env.NEXT_RUNTIME
    process.env.NEXT_RUNTIME = 'nodejs'
    t.after(() => { if (eski === undefined) delete process.env.NEXT_RUNTIME; else process.env.NEXT_RUNTIME = eski })
    let n = 0
    const f = paylasimliOnbellek(async () => { n++; return 'deger' }, 'test-invariant', { saniye: 60 })
    assert.equal(await f(), 'deger')
    assert.equal(n, 1)
  })

  it('Next yapılandırma hatası (Invariant revalidate) yutulmaz — yalnız "incrementalCache missing" doğrudan yola düşer', async (t) => {
    const eski = process.env.NEXT_RUNTIME
    process.env.NEXT_RUNTIME = 'nodejs'
    t.after(() => { if (eski === undefined) delete process.env.NEXT_RUNTIME; else process.env.NEXT_RUNTIME = eski })
    // Next yapılandırma hatası kurulumda eşzamanlı fırlar; sessizce önbelleksiz yola düşmez.
    assert.throws(() => paylasimliOnbellek(async () => 'deger', 'test-revalidate-0', { saniye: 0 }), /revalidate/)
  })
  it('sektör ve makro okuma önbelleği 300 sn (alt katman Yahoo fetch süresiyle uyumlu)', () => {
    assert.match(oku('lib/sektorler-okuma.ts'), /\{ saniye: 300 \}/)
    assert.match(oku('lib/macro-service.ts'), /\{ saniye: 300 \}/)
  })

  it('fn\'in kendi "Invariant" hatası yutulmaz, fn ikinci kez çağrılmaz', async (t) => {
    sahteOnbellekKur(t)
    let n = 0
    const f = paylasimliOnbellek(async () => { n++; throw new Error('Invariant: fn içinden') }, 'test-fn-invariant', { saniye: 60 })
    await assert.rejects(f(), /fn içinden/)
    assert.equal(n, 1)
  })

  it('fn\'in kendi "Invariant" hatası Next ortamı + önbellek yokken de fn\'i ikinci kez çağırtmaz', async (t) => {
    const eski = process.env.NEXT_RUNTIME
    process.env.NEXT_RUNTIME = 'nodejs'
    t.after(() => { if (eski === undefined) delete process.env.NEXT_RUNTIME; else process.env.NEXT_RUNTIME = eski })
    let n = 0
    const f = paylasimliOnbellek(async () => { n++; throw new Error('Invariant: fn içinden') }, 'test-fn-invariant-2', { saniye: 60 })
    await assert.rejects(f(), /fn içinden/)
    assert.equal(n, 1)
  })

  it('OnbellegeYazilmaz → sonuç döner, önbelleğe yazılmaz; sonraki çağrı yeniden hesaplar', async (t) => {
    const s = sahteOnbellekKur(t)
    let n = 0
    const f = paylasimliOnbellek(async () => { n++; throw new OnbellegeYazilmaz({ n }, 'eksik veri') }, 'test-yazilmaz', { saniye: 60 })
    assert.deepEqual(await f(), { n: 1 })
    await tur()
    assert.deepEqual(await f(), { n: 2 })
    assert.equal(s.setSayisi, 0)
  })

  it('OnbellegeYazilmaz Next ortamı yokken de sonucu döner', async () => {
    const f = paylasimliOnbellek(async () => { throw new OnbellegeYazilmaz([1, 2], 'neden') }, 'test-yazilmaz-2', { saniye: 60 })
    assert.deepEqual(await f(), [1, 2])
  })
})

// ── Yaş sınırı ──────────────────────────────────────────────────────

describe('onbellekYasSiniriMs / onbellekBayatMi (seans kuralı ortak)', () => {
  const DK = 60_000
  it('seans içinde ve 18:45 TR\'ye kadar 10 dk; sonrası, hafta sonu ve tatil 2 saat', () => {
    assert.equal(onbellekYasSiniriMs(new Date('2026-12-21T09:00:00Z')), 10 * DK) // Pzt 12:00
    assert.equal(onbellekYasSiniriMs(new Date('2026-12-21T15:44:00Z')), 10 * DK) // 18:44
    assert.equal(onbellekYasSiniriMs(new Date('2026-12-21T15:45:00Z')), 120 * DK) // 18:45
    assert.equal(onbellekYasSiniriMs(new Date('2026-12-19T09:00:00Z')), 120 * DK) // Cumartesi
    assert.equal(onbellekYasSiniriMs(new Date('2026-05-19T09:00:00Z')), 120 * DK) // 19 Mayıs
  })
  it('yaş sınırı aşılınca bayat; geçersiz zaman bayat', () => {
    const simdi = new Date('2026-12-21T09:00:00Z')
    assert.equal(onbellekBayatMi('2026-12-21T08:51:00Z', simdi), false)
    assert.equal(onbellekBayatMi('2026-12-21T08:50:00Z', simdi), false)
    assert.equal(onbellekBayatMi('2026-12-21T08:49:59Z', simdi), true)
    const hs = new Date('2026-12-19T12:00:00Z')
    assert.equal(onbellekBayatMi('2026-12-19T10:30:00Z', hs), false)
    assert.equal(onbellekBayatMi('2026-12-19T09:59:00Z', hs), true)
    assert.equal(onbellekBayatMi('bozuk', simdi), true)
    assert.equal(onbellekBayatMi(undefined, simdi), true)
  })

  it('fiyat oturmadan hesaplanan kayıt (18:30 TR) kapanış sonrası (18:50 TR) bayattır — veri denetimi D8', () => {
    // 2026-12-21 Pazartesi: 18:30 TR = 15:30Z, 18:50 TR = 15:50Z
    assert.equal(onbellekBayatMi('2026-12-21T15:30:00Z', new Date('2026-12-21T15:50:00Z')), true)
    // kapanış oturduktan sonra hesaplanan kayıt 2 saat geçerli
    assert.equal(onbellekBayatMi('2026-12-21T15:46:00Z', new Date('2026-12-21T17:00:00Z')), false)
  })

  it('sektör CDN başlığı istek anına değil hesap anına (asOf) göre seçilir', () => {
    assert.match(oku('app/api/sectors/route.ts'), /sektorlerCacheHeader\([^;]*new Date\(govde\.asOf\)/)
  })
})

// ── Makro yedek/kısmi işareti ───────────────────────────────────────

const q = { price: 1 } as never
function tamBundle(): MacroBundle {
  const ind = (source: string) => ({ name: 'x', value: 1, previousValue: null, change: null, changeDirection: 'flat' as const, unit: '%', source, updatedAt: '', history: [] })
  return {
    yahoo: { vix: q, dxy: q, us10y: q, usdtry: q, eem: q, brent: q, gold: q, silver: q, copper: q, bist100: q, fetchedAt: '' },
    turkey: {
      policyRate: ind('TradingEconomics (scrape)'), inflation: ind('TradingEconomics (scrape)'),
      bond10y: ind('doviz.com (scrape)'), cds5y: ind('USD/TRY volatility proxy'), usdtry: null, fetchedAt: '',
    },
    fred: { fedFundsRate: q, cpiYoY: null, gdpGrowth: null, unemployment: null, pmi: null, fetchedAt: '' },
    fetchedAt: '2026-12-21T09:00:00.000Z',
  }
}

describe('makroBundleKismiMi', () => {
  it('tam bundle → false (CDS proxy kalıcı ve etiketli; yedek sayılmaz)', () => {
    assert.equal(makroBundleKismiMi(tamBundle(), true), false)
  })
  it('sabit yedek değer (hardcoded / proxy-estimate / error-fallback) → true', () => {
    for (const src of ['hardcoded-fallback', 'tuik-hardcoded-fallback', 'proxy-estimate', 'proxy-error-fallback']) {
      const b = tamBundle()
      b.turkey!.policyRate!.source = src
      assert.equal(makroBundleKismiMi(b, true), true, src)
    }
  })
  it('kaynak tümden düştü → true', () => {
    const y = tamBundle(); y.yahoo = { vix: null, dxy: null, us10y: null, usdtry: null, eem: null, brent: null, gold: null, silver: null, copper: null, bist100: null, fetchedAt: '' }
    assert.equal(makroBundleKismiMi(y, true), true)
    const tr = tamBundle(); tr.turkey = null
    assert.equal(makroBundleKismiMi(tr, true), true)
    const tr2 = tamBundle(); tr2.turkey!.inflation = null
    assert.equal(makroBundleKismiMi(tr2, true), true)
    const f = tamBundle(); f.fred = { fedFundsRate: null, cpiYoY: null, gdpGrowth: null, unemployment: null, pmi: null, fetchedAt: '' }
    assert.equal(makroBundleKismiMi(f, true), true)
    // FRED anahtarı hiç yoksa FRED boşluğu kalıcı yapılandırmadır, geçici düşüş değil
    assert.equal(makroBundleKismiMi(f, false), false)
  })
})

// ── Sektör önbelleğe uygunluk ───────────────────────────────────────

describe('sektorOnbellegeUygunMu', () => {
  const sem = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`S${i}`, {}]))
  it('veri yok → hayır; eksik oranı > %10 → hayır; ≤ %10 → evet; makro kısmi → hayır', () => {
    assert.equal(sektorOnbellegeUygunMu({ semboller: {}, eksik: [] }, false), false)
    assert.equal(sektorOnbellegeUygunMu({ semboller: sem(90), eksik: Array(10).fill('X') }, false), true) // %10
    assert.equal(sektorOnbellegeUygunMu({ semboller: sem(89), eksik: Array(11).fill('X') }, false), false) // %11
    assert.equal(sektorOnbellegeUygunMu({ semboller: sem(61), eksik: [] }, true), false)
  })
})

// ── Zaman metinleri ─────────────────────────────────────────────────

describe('zaman metinleri', () => {
  it('veriYasiMetni: şimdi / sn / dk / sa önce; geçersiz → null', () => {
    const simdi = Date.parse('2026-12-21T09:00:00Z')
    assert.equal(veriYasiMetni('2026-12-21T08:59:50Z', simdi), 'şimdi')
    assert.equal(veriYasiMetni('2026-12-21T08:59:15Z', simdi), '45 sn önce')
    assert.equal(veriYasiMetni('2026-12-21T08:53:00Z', simdi), '7 dk önce')
    assert.equal(veriYasiMetni(new Date('2026-12-21T06:30:00Z'), simdi), '2 sa önce')
    assert.equal(veriYasiMetni('bozuk', simdi), null)
    assert.equal(veriYasiMetni(null, simdi), null)
  })
  it('taramaZamaniMetni: GG.AA.YYYY SS:DD, Europe/Istanbul; geçersiz → null', () => {
    assert.equal(taramaZamaniMetni('2026-12-21T16:05:00Z'), '21.12.2026 19:05')
    assert.equal(taramaZamaniMetni('2026-01-02T22:30:00Z'), '03.01.2026 01:30')
    assert.equal(taramaZamaniMetni(undefined), null)
    assert.equal(taramaZamaniMetni('bozuk'), null)
  })
  it('ekranlar ortak fonksiyonu kullanır; kopya biçimleyici kalmadı', () => {
    const sk = oku('app/sektorler/SektorlerClient.tsx')
    assert.match(sk, /veriYasiMetni/)
    assert.ok(!/diffSec/.test(sk))
    // PiyasaScreen Faz 1b'de bölündü (piyasa spec B8): Emtia/Sektörler gövdeleri components/new/piyasa/ altında.
    const p = ['components/new/PiyasaScreen.tsx', 'components/new/piyasa/EmtiaSekmesi.tsx', 'components/new/piyasa/SektorlerSekmesi.tsx'].map(oku).join('\n')
    assert.match(p, /veriYasiMetni\([^)]*fetchedAt/)
    assert.match(p, /veriYasiMetni\([^)]*asOf/)
    // Zaman satırı yalnız fiyat kartlarını kapsar: aylık faiz/enflasyon ve proxy CDS "şimdi" damgası almaz
    assert.ok(!p.includes('Fiyatlar ve makro göstergeler'))
    assert.match(p, /Fiyatlar · hesaplandı/)
    for (const yol of ['components/new/FonlarScreen.tsx', 'components/new/FonDetayScreen.tsx']) {
      const c = oku(yol)
      assert.match(c, /taramaZamaniMetni\([^)]*scannedAt/, yol)
      assert.match(c, /Tarama: /, yol)
    }
  })
})

// ── Kapsam: cron / sicil yolları değişmez ───────────────────────────

function tsDosyalari(dizin: string): string[] {
  const out: string[] = []
  for (const ad of readdirSync(dizin)) {
    if (ad === 'node_modules' || ad === '__tests__' || ad.startsWith('.')) continue
    const tam = join(dizin, ad)
    if (statSync(tam).isDirectory()) out.push(...tsDosyalari(tam))
    else if (/\.tsx?$/.test(ad)) out.push(relative(KOK, tam))
  }
  return out
}

describe('kapsam (point-in-time yolları önbelleksiz kalır)', () => {
  it('getMacroFullOkuma yalnız okuma yollarında: /api/macro, sektör okuma ve AI Asistan bağlamı', () => {
    const kullananlar = [...tsDosyalari(join(KOK, 'app')), ...tsDosyalari(join(KOK, 'lib')), ...tsDosyalari(join(KOK, 'components'))]
      .filter((y) => y !== 'lib/macro-service.ts' && oku(y).includes('getMacroFullOkuma'))
      .sort()
    // lib/sohbet/baglam-veri.ts: /api/chat'in makro bağlamı (okuma yolu; spec 2026-12-30-ai-asistan-talimati PR-1a madde 3
    // "getMacroFullOkuma() doğrudan çağrılır, HTTP yok" — eskiden aynı önbellekli /api/macro'ya HTTP ile gidiyordu).
    assert.deepEqual(kullananlar, ['app/api/macro/route.ts', 'lib/sektorler-okuma.ts', 'lib/sohbet/baglam-veri.ts'])
    for (const y of ['app/api/cron/viop-scan/route.ts', 'app/api/cron/apex-portfolio/route.ts', 'app/api/cron/ai-portfolio/route.ts',
      'app/api/firsatlar/route.ts', 'app/api/alerts/route.ts', 'app/api/simulasyon/route.ts']) {
      assert.ok(!oku(y).includes('getMacroFullOkuma'), y)
    }
  })
  it('sarmalayıcıyı kullanan yerler: macro-service (yalnız okuma) ve sektör okuma; fon deposu ve fonlar route\'u değil', () => {
    const kullananlar = [...tsDosyalari(join(KOK, 'app')), ...tsDosyalari(join(KOK, 'lib'))]
      .filter((y) => y !== 'lib/sunucu-onbellek.ts' && oku(y).includes('paylasimliOnbellek'))
      .sort()
    assert.deepEqual(kullananlar, ['lib/macro-service.ts', 'lib/sektorler-okuma.ts'])
    const ms = oku('lib/macro-service.ts')
    assert.equal(ms.match(/paylasimliOnbellek\(/g)?.length, 1)
    const getMacroFullGovde = ms.slice(ms.indexOf('export async function getMacroFull('), ms.indexOf('export async function getMacroScore'))
    assert.ok(!getMacroFullGovde.includes('Okuma') && !getMacroFullGovde.includes('paylasimli'))
  })
})

// ── Route testleri: gerçek unstable_cache + sahte veri kaynakları ───

function gunEkle(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
function mumlar(n: number, son: string): OHLCVCandle[] {
  return Array.from({ length: n }, (_, i) => {
    const c = 100 + i
    return { date: gunEkle(son, i - (n - 1)), open: c, high: c, low: c, close: c, volume: 1000 }
  })
}
function yahooYaniti(candles: OHLCVCandle[]): Response {
  return Response.json({
    chart: {
      result: [{
        meta: { regularMarketPrice: 1, regularMarketChangePercent: 0, chartPreviousClose: 1 },
        timestamp: candles.map((c) => Date.parse(String(c.date) + 'T07:00:00Z') / 1000),
        indicators: { quote: [{
          open: candles.map((c) => c.open), high: candles.map((c) => c.high), low: candles.map((c) => c.low),
          close: candles.map((c) => c.close), volume: candles.map((c) => c.volume),
        }] },
      }],
    },
  })
}

/** Tüm makro kaynakları dolu: Yahoo (makro + hisse), TradingEconomics, doviz.com. FRED anahtarı testte yok. */
function sahteKaynaklar(t: TestContext, eksikSembol: (sembol: string) => boolean = () => false) {
  t.mock.method(globalThis, 'fetch', async (girdi: string | URL | Request) => {
    const u = typeof girdi === 'string' ? girdi : girdi instanceof URL ? girdi.href : girdi.url
    if (u.includes('tradingeconomics.com/turkey/interest-rate')) {
      return new Response('benchmark interest rate in Turkey was last recorded at 38 percent')
    }
    if (u.includes('tradingeconomics.com/turkey/inflation-cpi')) {
      return new Response('inflation rate in turkey was last recorded at 31 percent')
    }
    if (u.includes('doviz.com')) return new Response('<span data-socket-key="TAHVIL10Y" data-socket-attr="s">30,50</span>')
    const m = u.match(/\/v8\/finance\/chart\/([^?]+)/)
    if (m) {
      const sembol = decodeURIComponent(m[1]!).replace(/\.IS$/, '')
      if (eksikSembol(sembol)) return new Response('yok', { status: 404 })
      return yahooYaniti(mumlar(80, '2026-12-18'))
    }
    return new Response('yok', { status: 503 })
  })
}

function sessiz(t: TestContext) {
  t.mock.method(console, 'error', () => {})
  t.mock.method(console, 'warn', () => {})
  t.mock.method(console, 'log', () => {})
}

let ipSayac = 1
const istek = (yol: string) =>
  new NextRequest(`http://localhost${yol}`, { headers: { 'x-real-ip': `10.6.0.${ipSayac++}` } })

// Saatler TR (UTC+3), 2026-12-21 Pazartesi, seans açık. Bellek önbellekleri (Türkiye 15 dk, makro 5 dk,
// OHLCV 5 dk) testler arasında bir saat ilerletilerek boşaltılır; sıra önemlidir.
describe('GET /api/sectors + /api/macro paylaşımlı önbellek', () => {
  it('makro yedek değerli → ne makro ne sektör yanıtı önbelleğe yazılır', async (t) => {
    sessiz(t)
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-21T07:00:00Z') }) // 10:00
    const s = sahteOnbellekKur(t)
    // TradingEconomics ve doviz.com düşmüş → sabit yedek değerler
    t.mock.method(globalThis, 'fetch', async (girdi: string | URL | Request) => {
      const u = typeof girdi === 'string' ? girdi : girdi instanceof URL ? girdi.href : girdi.url
      if (u.includes('/v8/finance/chart/')) return yahooYaniti(mumlar(80, '2026-12-18'))
      return new Response('yok', { status: 503 })
    })
    const { GET } = await import('../../app/api/sectors/route')
    const r = await GET(istek('/api/sectors'))
    assert.equal(r.status, 200)
    await tur()
    assert.equal(s.setSayisi, 0)
    const macro = await import('../../app/api/macro/route')
    const m = await macro.GET(istek('/api/macro'))
    assert.equal(m.status, 200)
    await tur()
    assert.equal(s.setSayisi, 0)
  })

  it('eksik oranı > %10 → sektör yanıtı yazılmaz (makro yazılır), yanıt yine döner', async (t) => {
    sessiz(t)
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-21T08:00:00Z') }) // 11:00
    const s = sahteOnbellekKur(t)
    const dusen = new Set(['GARAN', 'AKBNK', 'YKBNK', 'ISCTR', 'HALKB', 'VAKBN', 'THYAO', 'PGSUS', 'TUPRS', 'EREGL', 'KRDMD', 'SISE', 'ASELS', 'BIMAS', 'MGROS'])
    sahteKaynaklar(t, (x) => dusen.has(x))
    const { GET } = await import('../../app/api/sectors/route')
    const r = await GET(istek('/api/sectors'))
    const b = (await r.json()) as { eksik: string[]; semboller: Record<string, unknown> }
    const oran = b.eksik.length / (b.eksik.length + Object.keys(b.semboller).length)
    assert.ok(oran > 0.1, `eksik oranı ${oran}`)
    assert.equal(r.headers.get('cache-control'), 'public, s-maxage=60')
    await tur()
    // yalnız makro okuma kaydı yazıldı, sektör kaydı yok
    assert.equal(s.setSayisi, 1)
    assert.ok([...s.kayitlar.values()][0]!.includes('"macroScore"'))
  })

  it('tam veri: yazılır; 5 dk sonra asOf ve makro fetchedAt önbellekteki değer; 15 dk sonra taze hesap', async (t) => {
    sessiz(t)
    const T0 = Date.parse('2026-12-21T09:00:00Z') // 12:00
    t.mock.timers.enable({ apis: ['Date'], now: T0 })
    const s = sahteOnbellekKur(t)
    sahteKaynaklar(t)
    const { GET } = await import('../../app/api/sectors/route')
    const macro = await import('../../app/api/macro/route')

    const r1 = (await (await GET(istek('/api/sectors'))).json()) as { asOf: string; eksik: string[] }
    assert.equal(r1.asOf, new Date(T0).toISOString())
    assert.deepEqual(r1.eksik, [])
    await tur()
    assert.equal(s.setSayisi, 2) // sektör + makro

    t.mock.timers.setTime(T0 + 5 * 60_000)
    const r2res = await GET(istek('/api/sectors'))
    const r2 = (await r2res.json()) as { asOf: string }
    assert.equal(r2.asOf, new Date(T0).toISOString())
    // CDN başlığı şimdiki zamana göre (seans açık, eksik yok → kısa)
    assert.equal(r2res.headers.get('cache-control'), 'public, s-maxage=60, stale-while-revalidate=300')
    const m2 = (await (await macro.GET(istek('/api/macro'))).json()) as { fetchedAt: string }
    assert.equal(m2.fetchedAt, new Date(T0).toISOString())
    await tur()
    assert.equal(s.setSayisi, 2)

    t.mock.timers.setTime(T0 + 15 * 60_000)
    const r3 = (await (await GET(istek('/api/sectors'))).json()) as { asOf: string }
    assert.equal(r3.asOf, new Date(T0 + 15 * 60_000).toISOString())
    const m3 = (await (await macro.GET(istek('/api/macro'))).json()) as { fetchedAt: string }
    assert.equal(m3.fetchedAt, new Date(T0 + 15 * 60_000).toISOString())
  })
})
