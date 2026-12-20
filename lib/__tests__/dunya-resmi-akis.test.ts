/**
 * Dünya Gündemi — resmi akış ayrıştırıcıları (kabul 1). Yalnız gerçek fixture'lar (Faz 0 ve Faz 1a sondası).
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { RESMI_AKISLAR, resmiAkisAyristir, xmlCoz } from '../dunya-gundemi/resmi-akislar'

const fx = (ad: string) => readFileSync(join(process.cwd(), 'lib/__tests__/fixtures/dunya-rss', ad))
const akis = (kimlik: string) => RESMI_AKISLAR.find((a) => a.kimlik === kimlik)!

describe('resmi akış listesi', () => {
  it('4 etkin akış (OFAC donmuş akış olarak çıkarıldı), hepsi https', () => {
    assert.deepEqual(RESMI_AKISLAR.map((a) => a.kimlik), ['fed', 'ecb', 'ab_komisyonu', 'eia'])
    for (const a of RESMI_AKISLAR) assert.ok(a.url.startsWith('https://'), a.url)
  })
})

describe('resmiAkisAyristir — gerçek fixture\'lar', () => {
  it('Fed: CDATA link ve tarih', () => {
    const r = resmiAkisAyristir(xmlCoz(fx('fed_press.xml')), akis('fed'))
    assert.equal(r.ogeler.length, 3)
    assert.deepEqual(r.ogeler[0], {
      baslik: 'Federal Reserve Board invites comment on proposal to update more than 20 fixed-dollar thresholds across its banking regulations to reflect changes in the economy',
      url: 'https://www.federalreserve.gov/newsevents/pressreleases/bcreg20261217a.htm',
      zaman: '2026-12-17T20:30:00.000Z',
    })
  })
  it('ECB: başlık kırpılır, &amp; çözülür, saat dilimi uygulanır', () => {
    const r = resmiAkisAyristir(xmlCoz(fx('ecb_press.xml')), akis('ecb'))
    assert.equal(r.ogeler.length, 3)
    assert.equal(r.ogeler[1].baslik, 'ECB wage tracker at 2.7% in 2027')
    assert.equal(r.ogeler[1].zaman, '2026-12-18T09:00:00.000Z')
    assert.equal(r.ogeler[2].baslik, 'Christine Lagarde, Boris Vujčić: Monetary policy statement (with Q&A)')
  })
  it('Avrupa Komisyonu', () => {
    const r = resmiAkisAyristir(xmlCoz(fx('ec_press.xml')), akis('ab_komisyonu'))
    assert.equal(r.ogeler.length, 3)
    assert.equal(r.ogeler[0].url, 'https://ec.europa.eu/commission/presscorner/detail/en/statement_26_2889')
    assert.equal(r.ogeler[0].zaman, '2026-12-20T09:51:15.000Z')
    assert.match(r.ogeler[2].baslik, /€1\.55 billion/)
  })
  it('OFAC: hafta günü olmayan tarih ve EDT', () => {
    const ofac = { kimlik: 'ofac', ad: 'ABD Hazine (OFAC)', url: 'https://home.treasury.gov/system/files/126/ofac.xml', alanlar: ['treasury.gov'] }
    const r = resmiAkisAyristir(xmlCoz(fx('ofac.xml')), ofac)
    assert.equal(r.ogeler.length, 3)
    assert.deepEqual(r.ogeler[0], {
      baslik: 'Counter Terrorism Designations',
      url: 'https://home.treasury.gov/policy-issues/financial-sanctions/recent-actions/20230105',
      zaman: '2023-01-05T14:30:00.000Z',
    })
  })
  it('EIA: ISO-8859-1 bildirimi, çift boşluklu tarih', () => {
    const r = resmiAkisAyristir(xmlCoz(fx('eia.xml')), akis('eia'))
    assert.equal(r.ogeler.length, 3)
    assert.equal(r.ogeler[0].baslik, 'Operators plan to increase nuclear capacity by 1 gigawatt by 2034 from planned uprates')
    assert.equal(r.ogeler[0].zaman, '2026-12-18T14:00:00.000Z')
  })
})

describe('resmiAkisAyristir — savunma', () => {
  const fed = () => akis('fed')
  it('akışın alan adı dışındaki ya da http(s) olmayan link atılır (sayılır)', () => {
    const xml = `<rss><channel>
      <item><title>A</title><link>https://kotu.example/x</link><pubDate>Thu, 17 Dec 2026 20:30:00 GMT</pubDate></item>
      <item><title>B</title><link>javascript:alert(1)</link><pubDate>Thu, 17 Dec 2026 20:30:00 GMT</pubDate></item>
      <item><title>C</title><link>https://www.federalreserve.gov/a.htm</link><pubDate>Thu, 17 Dec 2026 20:30:00 GMT</pubDate></item>
    </channel></rss>`
    const r = resmiAkisAyristir(xml, fed())
    assert.deepEqual(r.ogeler.map((o) => o.baslik), ['C'])
    assert.equal(r.hatali, 2)
  })
  it('tarihsiz ya da başlıksız öğe atılır; başlıktaki HTML temizlenir', () => {
    const xml = `<rss><channel>
      <item><title>X</title><link>https://www.federalreserve.gov/a.htm</link></item>
      <item><title></title><link>https://www.federalreserve.gov/b.htm</link><pubDate>Thu, 17 Dec 2026 20:30:00 GMT</pubDate></item>
      <item><title><![CDATA[<b>Fed</b> &lt;i&gt;karar&lt;/i&gt;]]></title><link>https://www.federalreserve.gov/c.htm</link><pubDate>Thu, 17 Dec 2026 20:30:00 GMT</pubDate></item>
    </channel></rss>`
    const r = resmiAkisAyristir(xml, fed())
    assert.deepEqual(r.ogeler.map((o) => o.baslik), ['Fed karar'])
    assert.equal(r.hatali, 2)
  })
  it('öğesi olmayan yanıt boş liste döner (çağıran başarı saymaz, D6)', () => {
    assert.equal(resmiAkisAyristir('<html>bakım</html>', fed()).ogeler.length, 0)
  })
})
