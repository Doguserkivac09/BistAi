/**
 * G5: kimliksiz fan-out uçlarında hız sınırı + sembol evreni doğrulaması + tüketici sağlamlığı
 * (spec docs/specs/2026-12-22-hiz-siniri-g5.md kabul 4, 5, 9; Kararlar 1-2).
 * Çalıştır: npm test
 */

import { describe, it, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextRequest } from 'next/server'
import ts from 'typescript'

import { bistSembolu, LISTE_DISI_METNI, BIST_KUMESI } from '../sembol-evreni'
import { panelYanitiOku, mtfYanitiGecerli } from '../panel-yaniti'
import { portfolyoSinyalYanitiOku, sinyalHucreDurumu } from '../portfolyo-sinyal'
import { SinyalHucresi } from '../../components/watchlist/SinyalHucresi'
import { FinansalKartlarGorunum } from '../../components/new/hisse/FinansalSekmesi'
import { finansalKartlar, karVerisiOku, ISY_ALINAMADI } from '../hisse/finansal'
import { MtfSinyalGorunum } from '../../components/MtfSinyalTablosu'
import { ZamanDilimleriPaneli } from '../../components/new/hisse/ZamanDilimleriPaneli'

// tsx klasik JSX dönüşümü kullanır; bileşenler global React bekler.
;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '')

let ipSayac = 1
const yeniIp = () => `10.55.${Math.floor(ipSayac / 250)}.${ipSayac++ % 250}`
const istek = (yol: string, ip = yeniIp()) =>
  new NextRequest(`http://localhost${yol}`, { headers: { 'x-real-ip': ip } })

function fetchSay(t: TestContext, yanit: () => Response = () => new Response('yok', { status: 404 })) {
  const urller: string[] = []
  t.mock.method(globalThis, 'fetch', async (girdi: string | URL | Request) => {
    urller.push(typeof girdi === 'string' ? girdi : girdi instanceof URL ? girdi.href : girdi.url)
    return yanit()
  })
  return urller
}

async function limitAsilir(gonder: (ip: string) => Promise<Response>, limit: number) {
  const ip = yeniIp()
  for (let i = 0; i < limit; i++) {
    const r = await gonder(ip)
    assert.notEqual(r.status, 429, `${i + 1}. istek 429 olmamalı`)
  }
  const son = await gonder(ip)
  assert.equal(son.status, 429)
  assert.equal(son.headers.get('cache-control'), 'no-store')
  assert.ok(Number(son.headers.get('retry-after')) >= 1)
}

describe('sembol evreni', () => {
  it('bistSembolu: trim + büyük harf + liste üyeliği', () => {
    assert.equal(bistSembolu(' thyao '), 'THYAO')
    assert.equal(bistSembolu('AAPL'), null)
    assert.equal(bistSembolu('ZZZZZ'), null)
    assert.equal(bistSembolu(''), null)
    assert.equal(bistSembolu(null), null)
    assert.ok(BIST_KUMESI.size >= 600)
  })
  it('ortak liste dışı metni birebir', () => {
    assert.equal(LISTE_DISI_METNI, 'Bu sembol henüz uygulamanın hisse listesinde değil; analiz panelleri liste güncellenince açılır.')
  })
  it('hisse-kapsam kümeyi ortak modülden alıyor (tek kaynak)', () => {
    const src = oku('lib/hisse-kapsam.ts')
    assert.match(src, /from '@\/lib\/sembol-evreni'/)
    assert.doesNotMatch(src, /new Set<string>\(BIST_SYMBOLS\)/)
  })
})

describe('silinen uçlar (Karar 2)', () => {
  it('fundamentals?symbol= ve chart-image yok; fundamentals/[sembol] duruyor', () => {
    assert.equal(existsSync(join(KOK, 'app/api/fundamentals/route.ts')), false)
    assert.equal(existsSync(join(KOK, 'app/api/chart-image')), false)
    assert.equal(existsSync(join(KOK, 'app/api/fundamentals/[sembol]/route.ts')), true)
  })
})

describe('GET /api/mtf-analiz', () => {
  it('evren dışı → 400 evren_disi, dış çağrı yok', async (t) => {
    const urller = fetchSay(t)
    const { GET } = await import('../../app/api/mtf-analiz/route')
    for (const s of ['AAPL', 'ZZZZZ']) {
      const r = await GET(istek(`/api/mtf-analiz?symbol=${s}`))
      assert.equal(r.status, 400)
      assert.deepEqual(await r.json(), { error: 'evren_disi' })
    }
    assert.equal(urller.length, 0)
  })
  it('31. istekte 429', async (t) => {
    fetchSay(t)
    const { GET } = await import('../../app/api/mtf-analiz/route')
    await limitAsilir((ip) => GET(istek('/api/mtf-analiz?symbol=ZZZZZ', ip)), 30)
  })
})

describe('GET /api/portfolyo/sinyaller', () => {
  it('yalnız evrendeki sembole dış çağrı; kapsamDisi ve alinamadi ayrı', async (t) => {
    t.mock.method(console, 'error', () => {})
    const urller = fetchSay(t)
    const { GET } = await import('../../app/api/portfolyo/sinyaller/route')
    const r = await GET(istek('/api/portfolyo/sinyaller?semboller=THYAO,AAPL'))
    assert.equal(r.status, 200)
    const g = (await r.json()) as { sinyaller: Record<string, unknown>; kapsamDisi: string[]; alinamadi: string[] }
    assert.deepEqual(g.kapsamDisi, ['AAPL'])
    assert.deepEqual(g.alinamadi, ['THYAO'])
    assert.ok(urller.length > 0)
    assert.ok(urller.every((u) => u.includes('THYAO') && !u.includes('AAPL')))
  })
  it('parametre yok → boş biçim', async () => {
    const { GET } = await import('../../app/api/portfolyo/sinyaller/route')
    assert.deepEqual(await (await GET(istek('/api/portfolyo/sinyaller'))).json(), { sinyaller: {}, kapsamDisi: [], alinamadi: [], sinirDisi: [] })
  })
  it('11. istekte 429', async (t) => {
    fetchSay(t)
    const { GET } = await import('../../app/api/portfolyo/sinyaller/route')
    await limitAsilir((ip) => GET(istek('/api/portfolyo/sinyaller?semboller=ZZZZZ', ip)), 10)
  })
})

describe('GET /api/fundamentals/[sembol]', () => {
  it('evren dışı → 400 evren_disi, dış çağrı yok', async (t) => {
    const urller = fetchSay(t)
    const { GET } = await import('../../app/api/fundamentals/[sembol]/route')
    for (const s of ['AAPL', 'ZZZZZ']) {
      const r = await GET(istek(`/api/fundamentals/${s}`), { params: { sembol: s } })
      assert.equal(r.status, 400)
      assert.deepEqual(await r.json(), { error: 'evren_disi' })
    }
    assert.equal(urller.length, 0)
  })
  it('61. istekte 429', async (t) => {
    fetchSay(t)
    const { GET } = await import('../../app/api/fundamentals/[sembol]/route')
    await limitAsilir((ip) => GET(istek('/api/fundamentals/ZZZZZ', ip), { params: { sembol: 'ZZZZZ' } }), 60)
  })
})

describe('GET /api/earnings-quality', () => {
  it('evren dışı → 400 evren_disi; ai_cache okunmaz/yazılmaz (hiç ağ çağrısı yok)', async (t) => {
    const eski = { u: process.env.NEXT_PUBLIC_SUPABASE_URL, k: process.env.SUPABASE_SERVICE_ROLE_KEY }
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key'
    t.after(() => {
      if (eski.u === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = eski.u
      if (eski.k === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = eski.k
    })
    const urller = fetchSay(t)
    const { GET } = await import('../../app/api/earnings-quality/route')
    for (const s of ['AAPL', 'ZZZZZ']) {
      const r = await GET(istek(`/api/earnings-quality?symbol=${s}`))
      assert.equal(r.status, 400)
      assert.deepEqual(await r.json(), { error: 'evren_disi' })
    }
    assert.equal(urller.length, 0)
  })
  it('21. istekte 429', async (t) => {
    fetchSay(t)
    const { GET } = await import('../../app/api/earnings-quality/route')
    await limitAsilir((ip) => GET(istek('/api/earnings-quality?symbol=ZZZZZ', ip)), 20)
  })
})

describe('kaynak taraması (kabul 5)', () => {
  const UCLAR = [
    'app/api/mtf-analiz/route.ts',
    'app/api/portfolyo/sinyaller/route.ts',
    'app/api/fundamentals/[sembol]/route.ts',
    'app/api/earnings-quality/route.ts',
    'app/api/weekly-picks/route.ts',
  ]
  for (const yol of UCLAR) {
    it(`${yol}: checkRateLimit + hizSiniriYaniti`, () => {
      const src = oku(yol)
      assert.match(src, /checkRateLimit\(/)
      assert.match(src, /hizSiniriYaniti\(/)
    })
  }
  it('weekly-picks: ilk deyim bakım kontrolü, ardından hız sınırı', () => {
    const sf = ts.createSourceFile('w.ts', oku('app/api/weekly-picks/route.ts'), ts.ScriptTarget.Latest, true)
    let govde: ts.Block | undefined
    sf.forEachChild((n) => { if (ts.isFunctionDeclaration(n) && n.name?.text === 'GET' && n.body) govde = n.body })
    assert.ok(govde)
    const [ilk, ikinci] = govde.statements
    assert.ok(ilk && ts.isIfStatement(ilk))
    assert.equal(ilk.expression.getText().replace(/\s/g, ''), "isUnderMaintenance('aiPortfoyler')")
    assert.match(ikinci!.getText(), /checkRateLimit\(/)
  })
})

describe('panelYanitiOku', () => {
  const js = (g: unknown, status = 200) => new Response(JSON.stringify(g), { status, headers: { 'content-type': 'application/json' } })
  it('400 evren_disi → evren_disi; diğer 400 / 429 / 500 → hata', async () => {
    assert.deepEqual(await panelYanitiOku(js({ error: 'evren_disi' }, 400)), { tur: 'evren_disi' })
    assert.deepEqual(await panelYanitiOku(js({ error: 'symbol gerekli' }, 400)), { tur: 'hata' })
    assert.deepEqual(await panelYanitiOku(js({ error: 'Çok fazla istek.' }, 429)), { tur: 'hata' })
    assert.deepEqual(await panelYanitiOku(new Response('x', { status: 500 })), { tur: 'hata' })
  })
  it('200 ama biçim bozuk → hata; geçerli → tamam', async () => {
    assert.deepEqual(await panelYanitiOku(js({ error: 'x' }), mtfYanitiGecerli), { tur: 'hata' })
    const veri = { rows: [] }
    assert.deepEqual(await panelYanitiOku(js(veri), mtfYanitiGecerli), { tur: 'tamam', veri })
  })
})

describe('watchlist sinyal hücresi (kabul 9)', () => {
  const yanit = { sinyaller: { THYAO: [{ type: 'RSI Uyumsuzluğu', direction: 'yukari', severity: 'orta' }], GARAN: [] }, kapsamDisi: ['YENIHA'], alinamadi: ['ASELS'], sinirDisi: [] }
  it('durumlar ayrışır', () => {
    assert.equal(sinyalHucreDurumu(null, 'THYAO').tur, 'yukleniyor')
    assert.equal(sinyalHucreDurumu('hata', 'THYAO').tur, 'alinamadi')
    assert.equal(sinyalHucreDurumu(yanit, 'ASELS').tur, 'alinamadi')
    assert.equal(sinyalHucreDurumu(yanit, 'YENIHA').tur, 'kapsam_disi')
    assert.equal(sinyalHucreDurumu(yanit, 'GARAN').tur, 'yok')
    assert.equal(sinyalHucreDurumu(yanit, 'THYAO').tur, 'var')
    assert.equal(sinyalHucreDurumu(yanit, 'AKBNK').tur, 'alinamadi') // yanıtta hiç yoksa "yok" sayılmaz
  })
  it('429 / bozuk gövde → hata (eskiden "Sinyal yok")', async () => {
    assert.equal(await portfolyoSinyalYanitiOku(new Response('{"error":"Çok fazla istek."}', { status: 429 })), 'hata')
    assert.equal(await portfolyoSinyalYanitiOku(new Response('{"THYAO":[]}', { status: 200 })), 'hata')
  })
  it('metinler', () => {
    const r = (d: ReturnType<typeof sinyalHucreDurumu>) => metin(renderToStaticMarkup(createElement(SinyalHucresi, { durum: d })))
    assert.match(r({ tur: 'yukleniyor' }), /—/)
    const al = r({ tur: 'alinamadi' })
    assert.match(al, /—/)
    assert.match(al, /alınamadı/)
    assert.match(r({ tur: 'kapsam_disi' }), /kapsam dışı/)
    assert.equal(r({ tur: 'yok' }), 'Sinyal yok')
    for (const d of [{ tur: 'yukleniyor' }, { tur: 'alinamadi' }, { tur: 'kapsam_disi' }] as const) {
      assert.doesNotMatch(r(d), /Sinyal yok/)
    }
    assert.match(r(sinyalHucreDurumu(yanit, 'THYAO')), /RSI Uyumsuzluğu/)
  })
})

// Eski KarKalitesi kartı K2'de silindi (DÜZELT 10); aynı korumalar kâr verisinin yeni tüketicisinde:
// Hisse Detay Finansal sekmesi (lib/hisse/finansal.ts + FinansalKartlarGorunum).
describe('Kâr verisi — Finansal sekmesi (kabul 9)', () => {
  const r = (kar: Parameters<typeof finansalKartlar>[0]['kar']) =>
    metin(renderToStaticMarkup(createElement(FinansalKartlarGorunum, { kartlar: finansalKartlar({ kar, fund: null, banka: false }) })))
  it('okuma hatası → "şu an alınamadı"; "bulunamadı" görünmez', () => {
    const t = r({ durum: 'hata' })
    assert.ok(t.includes(ISY_ALINAMADI))
    assert.match(t, /şu an alınamadı/)
    assert.doesNotMatch(t, /bulunamadı/)
  })
  it('evren dışı → ortak liste dışı metni', () => {
    const t = r({ durum: 'evren_disi' })
    assert.ok(t.includes(LISTE_DISI_METNI))
    assert.doesNotMatch(t, /bulunamadı/)
  })
  it('yanıt okuyucu: 429 → hata, 400 evren_disi → evren_disi, reason error → hata', async () => {
    assert.equal((await karVerisiOku(new Response('{"error":"Çok fazla istek."}', { status: 429 }))).durum, 'hata')
    assert.equal((await karVerisiOku(new Response('{"error":"evren_disi"}', { status: 400 }))).durum, 'evren_disi')
    assert.equal((await karVerisiOku(new Response('{"applicable":false,"reason":"error","notes":["İş Yatırım verisi alınamadı."]}', { status: 200 }))).durum, 'hata')
  })
})

describe('MTF bileşenleri: 400/429\'da çökme yok, metin var (kabul 9)', () => {
  const durumlar = [
    { d: { tur: 'hata' } as const, beklenen: /şu an alınamadı/ },
    { d: { tur: 'evren_disi' } as const, beklenen: new RegExp(LISTE_DISI_METNI.replace(/[.;]/g, '\\$&')) },
  ]
  for (const { d, beklenen } of durumlar) {
    it(`MtfSinyalGorunum ${d.tur}`, () => {
      assert.match(metin(renderToStaticMarkup(createElement(MtfSinyalGorunum, { durum: d }))), beklenen)
    })
    it(`ZamanDilimleriPaneli ${d.tur}`, () => {
      const t = metin(renderToStaticMarkup(createElement(ZamanDilimleriPaneli, { durum: d, satirlar: () => 'SATIRLAR' })))
      assert.doesNotMatch(t, /SATIRLAR/)
      assert.match(t, /Zaman dilimleri/)
      assert.match(t, beklenen)
    })
  }
  it('tüketiciler yanıtı panelYanitiOku ile okuyor (r.ok kontrolsüz .json() yok)', () => {
    for (const yol of ['components/MtfSinyalTablosu.tsx', 'components/new/HisseDetayScreen.tsx', 'components/TemelAnalizKarti.tsx', 'components/SahiplikKarti.tsx']) {
      assert.match(oku(yol), /panelYanitiOku(<[^>]*>)?\(/, yol)
    }
  })
  it('fundamentals tüketicileri evren dışında ortak metni gösteriyor', () => {
    for (const yol of ['components/new/HisseDetayScreen.tsx', 'components/TemelAnalizKarti.tsx', 'components/SahiplikKarti.tsx']) {
      assert.match(oku(yol), /LISTE_DISI_METNI/, yol)
    }
  })
})
