/**
 * G5 denetim düzeltmeleri (spec docs/specs/2026-12-22-hiz-siniri-g5.md; İ3 dürüstlük + G4).
 * "Alınamadı" ile "bulunamadı" ayrışır; izleme listesinde 20 sınırı ayrı durumdur;
 * route hata gövdesi iç ayrıntı taşımaz.
 * Çalıştır: npm test
 */

import { describe, it, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NextRequest } from 'next/server'

import { bistSembolu, LISTE_DISI_METNI } from '../sembol-evreni'
import { MTF_ALINAMADI, KAR_KALITESI_ALINAMADI, TEMEL_VERI_ALINAMADI } from '../panel-yaniti'
import { portfolyoSinyalYanitiOku, sinyalHucreDurumu } from '../portfolyo-sinyal'
import { SinyalHucresi } from '../../components/watchlist/SinyalHucresi'
import { temelAnalizMesaji } from '../../components/TemelAnalizKarti'
import { FinansalKartlarGorunum } from '../../components/new/hisse/FinansalSekmesi'
import { finansalKartlar, ISY_ALINAMADI } from '../hisse/finansal'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#x27;|&#39;/g, "'")

let ipSayac = 1
const istek = (yol: string) =>
  new NextRequest(`http://localhost${yol}`, { headers: { 'x-real-ip': `10.77.${Math.floor(ipSayac / 250)}.${ipSayac++ % 250}` } })

function fetchSay(t: TestContext) {
  const urller: string[] = []
  t.mock.method(globalThis, 'fetch', async (girdi: string | URL | Request) => {
    urller.push(typeof girdi === 'string' ? girdi : girdi instanceof URL ? girdi.href : girdi.url)
    return new Response('yok', { status: 404 })
  })
  return urller
}

describe('ortak "alınamadı" metinleri lib/panel-yaniti\'dan', () => {
  it('metinler birebir', () => {
    assert.equal(MTF_ALINAMADI, 'Zaman dilimi verisi şu an alınamadı.')
    assert.equal(KAR_KALITESI_ALINAMADI, "İş Yatırım'dan kâr kalitesi verisi şu an alınamadı.")
    assert.equal(TEMEL_VERI_ALINAMADI, 'Temel veri şu an alınamadı.')
  })
  it('ZamanDilimleriPaneli metni eski kabuktan değil lib\'den alıyor', () => {
    const src = oku('components/new/hisse/ZamanDilimleriPaneli.tsx')
    assert.doesNotMatch(src, /from '@\/components\/MtfSinyalTablosu'/)
    assert.match(src, /MTF_ALINAMADI[^;]*from '@\/lib\/panel-yaniti'/)
  })
  it('Kâr verisi hata metni (Finansal sekmesi; eski KarKalitesi kartı K2 DÜZELT 10 ile silindi)', () => {
    const t = metin(renderToStaticMarkup(createElement(FinansalKartlarGorunum, { kartlar: finansalKartlar({ kar: { durum: 'hata' }, fund: null, banka: false }) })))
    assert.ok(t.includes(ISY_ALINAMADI))
    assert.match(ISY_ALINAMADI, /şu an alınamadı/)
  })
})

describe('TemelAnalizKarti: hata ≠ bulunamadı (İ3)', () => {
  const dolu = { marketCap: 1e9, peRatio: 8, eps: 1, priceToBook: 1.2, week52High: 10, week52Low: 5 }
  const bos = { marketCap: null, peRatio: null, eps: null, priceToBook: null, week52High: null, week52Low: null }
  it('hata → "şu an alınamadı"', () => {
    assert.equal(temelAnalizMesaji({ tur: 'hata' }), TEMEL_VERI_ALINAMADI)
  })
  it('evren dışı → ortak liste dışı metni', () => {
    assert.equal(temelAnalizMesaji({ tur: 'evren_disi' }), LISTE_DISI_METNI)
  })
  it('gerçekten boş yanıt → "bulunamadı"; dolu → mesaj yok', () => {
    assert.equal(temelAnalizMesaji({ tur: 'tamam', veri: bos as never }), 'Temel veri bulunamadı.')
    assert.equal(temelAnalizMesaji({ tur: 'tamam', veri: dolu as never }), null)
    assert.equal(temelAnalizMesaji({ tur: 'yukleniyor' }), null)
  })
})

describe('HisseDetayScreen temel veri hatası', () => {
  it('fundamentals isteği hatayı yutmuyor, metrik alanında TEMEL_VERI_ALINAMADI', () => {
    const src = oku('components/new/HisseDetayScreen.tsx')
    const bas = src.indexOf('/api/fundamentals/')
    assert.ok(bas > 0)
    const blok = src.slice(bas, src.indexOf('return () =>', bas))
    assert.doesNotMatch(blok, /\.catch\(\(\) => \{\s*\}\)/)
    assert.match(blok, /\.catch\([\s\S]*'hata'/)
    assert.match(src, /TEMEL_VERI_ALINAMADI/)
  })
})

describe('bistSembolu: sondaki .IS', () => {
  it('normalizeSymbol kuralıyla aynı', () => {
    assert.equal(bistSembolu('thyao.is'), 'THYAO')
    assert.equal(bistSembolu(' GARAN.IS '), 'GARAN')
    assert.equal(bistSembolu('AAPL.IS'), null)
    assert.equal(bistSembolu('.IS'), null)
  })
})

describe('GET /api/portfolyo/sinyaller: 20 sınırı ve yansıtma', () => {
  it('tekrar ayıklandıktan sonra 20\'yi aşanlar sinirDisi; bunlara dış çağrı yok', async (t) => {
    const urller = fetchSay(t)
    const { GET } = await import('../../app/api/portfolyo/sinyaller/route')
    const semboller = Array.from({ length: 22 }, (_, i) => `ZZQ${i + 1}`)
    const param = [semboller[0], semboller[0], ...semboller].join(',')
    const g = (await (await GET(istek(`/api/portfolyo/sinyaller?semboller=${param}`))).json()) as Record<string, string[]>
    assert.deepEqual(g.kapsamDisi, semboller.slice(0, 20))
    assert.deepEqual(g.sinirDisi, ['ZZQ21', 'ZZQ22'])
    assert.equal(urller.length, 0)
  })
  it('biçime uymayan girdi yansıtılmadan düşer', async (t) => {
    fetchSay(t)
    const { GET } = await import('../../app/api/portfolyo/sinyaller/route')
    const kotu = encodeURIComponent('<script>x</script>,ÇOKUZUNSEMBOLADI123,A B,ZZZZZ')
    const g = (await (await GET(istek(`/api/portfolyo/sinyaller?semboller=${kotu}`))).json()) as Record<string, string[]>
    assert.deepEqual(g.kapsamDisi, ['ZZZZZ'])
    assert.deepEqual(g.sinirDisi, [])
  })
  it('parametre yok → boş biçim (sinirDisi dahil)', async () => {
    const { GET } = await import('../../app/api/portfolyo/sinyaller/route')
    assert.deepEqual(await (await GET(istek('/api/portfolyo/sinyaller'))).json(), { sinyaller: {}, kapsamDisi: [], alinamadi: [], sinirDisi: [] })
  })
})

describe('izleme listesi hücresi: sınır dışı', () => {
  const yanit = { sinyaller: {}, kapsamDisi: [], alinamadi: [], sinirDisi: ['KCHOL'] }
  it('sinirDisi → sinir_disi (alınamadı değil)', () => {
    assert.equal(sinyalHucreDurumu(yanit, 'KCHOL').tur, 'sinir_disi')
  })
  it('okuyucu sinirDisi\'ni taşır; eksikse boş dizi', async () => {
    const js = (g: unknown) => new Response(JSON.stringify(g), { status: 200 })
    const a = await portfolyoSinyalYanitiOku(js(yanit))
    assert.notEqual(a, 'hata')
    assert.deepEqual(a !== 'hata' && a.sinirDisi, ['KCHOL'])
    const b = await portfolyoSinyalYanitiOku(js({ sinyaller: {}, kapsamDisi: [], alinamadi: [] }))
    assert.deepEqual(b !== 'hata' && b.sinirDisi, [])
    assert.equal(await portfolyoSinyalYanitiOku(js({ ...yanit, sinirDisi: [1] })), 'hata')
  })
  it('metin: "ilk 20 hisse taranır"; "alınamadı"/"Sinyal yok" değil', () => {
    const html = renderToStaticMarkup(createElement(SinyalHucresi, { durum: { tur: 'sinir_disi' } }))
    assert.match(html, /ilk 20 hisse taranır/i)
    assert.doesNotMatch(metin(html), /alınamadı|Sinyal yok/)
  })
})

describe('G4: hata gövdesi iç ayrıntı taşımaz', () => {
  for (const yol of ['app/api/mtf-analiz/route.ts', 'app/api/fundamentals/[sembol]/route.ts', 'app/api/earnings-quality/route.ts']) {
    it(yol, () => {
      const src = oku(yol)
      assert.doesNotMatch(src, /error:\s*msg/)
      assert.match(src, /console\.error\(/)
    })
  }
  it('fundamentals: Yahoo hatasında gövde sabit metin', async (t) => {
    t.mock.method(console, 'error', () => {})
    t.mock.method(console, 'warn', () => {})
    fetchSay(t)
    const { GET } = await import('../../app/api/fundamentals/[sembol]/route')
    const r = await GET(istek('/api/fundamentals/THYAO'), { params: { sembol: 'THYAO' } })
    assert.equal(r.ok, false)
    assert.deepEqual(await r.json(), { error: 'Temel veri alınamadı.' })
  })
})

describe('guvenli-yol sözleşmesi', () => {
  it('dosya yorumu çözülmüş değerin yönlendirmede kullanılmayacağını söyler', () => {
    assert.match(oku('lib/auth/guvenli-yol.ts'), /decodeURIComponent/)
  })
})
