/**
 * Piyasa "büyük resim" Faz 1a (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md, rev.3, kabul 1–9'un Faz 1a kısmı):
 * olay türü, konu grupları (okuma anında), sözlük genişletme, grup→kart tablosu, Emtia kartında ilgili resmi haber,
 * Dünya kartında nötr konu rozeti, PiyasaScreen D-5 metinleri.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { OLAY_TURLERI, olayTuru, konular, type OlayTuru } from '../dunya-gundemi/olay-turu'
import { KATALOG_SURUMU, VARLIK_SOZLUGU, basliktakiGruplar } from '../dunya-gundemi/varlik-sozlugu'
import { GRUP_KART, KONU_ADI, kartIcinHaberler, konuBaglantisi, kartaBagliGruplar } from '../dunya-gundemi/konu-kart'
import { okumaYaniti, type ResmiAciklama } from '../dunya-gundemi/okuma'
import { ResmiAciklamalar } from '../../components/new/dunya/ResmiAciklamalar'
import { IlgiliResmiHaber } from '../../components/new/piyasa/IlgiliResmiHaber'

;(globalThis as { React?: typeof React }).React = React

const KOK = join(__dirname, '..', '..')

/** PiyasaScreen Faz 1b'de bölündü (spec B8, kabul 13): metinler sekme dosyalarına taşındı; kaynak testleri aileyi okur. */
const piyasaAilesi = () =>
  [join(KOK, 'components', 'new', 'PiyasaScreen.tsx'), ...readdirSync(join(KOK, 'components', 'new', 'piyasa')).filter((f) => f.endsWith('.tsx')).map((f) => join(KOK, 'components', 'new', 'piyasa', f))]
    .map((f) => readFileSync(f, 'utf8')).join('\n')
const metin = (html: string) => html.replace(/<[^>]+>/g, '')

const FIXTURE = join(__dirname, 'fixtures', 'dunya-rss')
const basliklar = (dosya: string) =>
  [...readFileSync(join(FIXTURE, dosya), 'utf8').matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1].trim().replace(/&amp;/g, '&'))

describe('olay türü (kapalı union, ayrı ad alanı)', () => {
  it('kabul 1: Fed enforcement → denetim, konular boş', () => {
    const b = 'Federal Reserve Board issues enforcement action with former employee of Heritage State Bank'
    assert.equal(olayTuru('fed', b), 'denetim')
    assert.deepEqual(konular('fed', b), [])
  })
  it('Fed fixture: üç başlığın hiçbiri karar değil', () => {
    for (const b of basliklar('fed_press.xml').slice(1)) assert.notEqual(olayTuru('fed', b), 'karar', b)
  })
  it('Fed: FOMC açıklaması karar, tutanak tutanak; Fed karar konusu fed', () => {
    assert.equal(olayTuru('fed', 'Federal Reserve issues FOMC statement'), 'karar')
    assert.deepEqual(konular('fed', 'Federal Reserve issues FOMC statement'), ['fed'])
    assert.equal(olayTuru('fed', 'Minutes of the Federal Open Market Committee, October 28-29, 2026'), 'tutanak')
  })
  it('kabul 2: ECB politika açıklaması karar; "in addition to decisions setting interest rates" diger (negatif)', () => {
    assert.equal(olayTuru('ecb', 'Christine Lagarde, Boris Vujčić: Monetary policy statement (with Q&A)'), 'karar')
    const b = 'Decisions taken by the Governing Council of the ECB (in addition to decisions setting interest rates)'
    assert.equal(olayTuru('ecb', b), 'diger')
    assert.deepEqual(konular('ecb', b), [], 'diger türü konu rozeti almaz (başlıkta "interest rates" geçse de)')
    assert.equal(olayTuru('ecb', 'Monetary policy decisions'), 'karar')
    assert.equal(olayTuru('ecb', 'ECB wage tracker at 2.7% in 2027'), 'veri')
  })
  it('EIA öğeleri veri; bilinmeyen kaynak diger', () => {
    assert.equal(olayTuru('eia', 'Global seaborne diesel exports recovered in October'), 'veri')
    assert.equal(olayTuru('bilinmeyen_kurum', 'Federal Reserve issues FOMC statement'), 'diger')
  })
  it('AB Komisyonu: açıklama konuşma; rekabet/devlet yardımı denetim', () => {
    assert.equal(olayTuru('ab_komisyonu', 'Statement by President von der Leyen on the attacks by Russia on commercial vessels in the Black sea'), 'konusma')
    assert.equal(olayTuru('ab_komisyonu', 'Commission approves €2 billion German State aid scheme'), 'denetim')
  })
  it('hiçbir olay türü değeri varlık grubu kimliği değildir; union kapalı', () => {
    const gruplar = new Set(VARLIK_SOZLUGU.map((g) => g.id))
    for (const t of OLAY_TURLERI) assert.ok(!gruplar.has(t), t)
    assert.deepEqual([...OLAY_TURLERI].sort(), ['denetim', 'diger', 'karar', 'konusma', 'tutanak', 'veri'])
    const t: OlayTuru = olayTuru('fed', 'x')
    assert.ok(OLAY_TURLERI.includes(t))
  })
  it('konular ülke grubu içermez', () => {
    const ulke = new Set(VARLIK_SOZLUGU.filter((g) => g.tur === 'ulke').map((g) => g.id))
    for (const k of konular('ab_komisyonu', 'Statement by President von der Leyen on the attacks by Russia on commercial vessels in the Black sea')) assert.ok(!ulke.has(k), k)
  })
})

describe('sözlük genişletme (KATALOG_SURUMU 2)', () => {
  it('kabul 8: KATALOG_SURUMU === 2', () => {
    assert.equal(KATALOG_SURUMU, 2)
  })
  it('kabul 3: EIA diesel → petrol, Brent kartına bağlı', () => {
    const k = konular('eia', 'Global seaborne diesel exports recovered in October')
    assert.ok(k.includes('petrol'))
    assert.ok(GRUP_KART.petrol.includes('brent'))
  })
  it('kabul 3: refinery/refineries, crude oil, gasoline petrol grubunda', () => {
    for (const b of ['In-state refineries supply most of the transportation fuels consumed in Alaska', 'A refinery outage', 'Crude oil inventories', 'Gasoline prices in summer']) {
      assert.ok(basliktakiGruplar(b).includes('petrol'), b)
    }
  })
  it('yanlış pozitif: nuclear capacity → petrol/nukleer yok; yalnız "fuel" ya da "energy" grup almaz', () => {
    const g = basliktakiGruplar('Operators plan to increase nuclear capacity by 1 gigawatt by 2034 from planned uprates')
    assert.ok(!g.includes('petrol'))
    assert.ok(!g.includes('nukleer'))
    assert.deepEqual(basliktakiGruplar('Fuel use in transport'), [])
    assert.deepEqual(basliktakiGruplar('Energy outlook for the region'), [])
    assert.deepEqual(basliktakiGruplar('Transportation fuels consumed in winter'), [])
  })
  it('yanlış pozitif: "oil" ve "gold" alt dizgi olarak eşleşmez (Goldman, toil)', () => {
    assert.deepEqual(basliktakiGruplar('Goldman Sachs reports toil'), [])
  })
})

describe('grup → kart sabit tablosu (kabul 4)', () => {
  it('tablo kilitli', () => {
    const bagli = Object.fromEntries(Object.entries(GRUP_KART).filter(([, v]) => v.length > 0))
    assert.deepEqual(bagli, {
      fed: ['us10y', 'dxy'],
      opec: ['brent'],
      petrol: ['brent'],
      altin: ['gold'],
      metal: ['copper'],
      tahvil_dolar: ['us10y', 'dxy'],
    })
    assert.deepEqual(GRUP_KART.ecb, [])
  })
  it('her ülke dışı grubun tabloda ve ad listesinde girişi var; ülkeler yok', () => {
    for (const g of VARLIK_SOZLUGU) {
      if (g.tur === 'ulke') {
        assert.ok(!(g.id in GRUP_KART), g.id)
      } else {
        assert.ok(g.id in GRUP_KART, g.id)
        assert.ok(KONU_ADI[g.id]?.length, g.id)
      }
    }
  })
  it('gümüş/USDTRY/VIX/XU100 hiçbir gruptan bağlanmaz', () => {
    for (const kart of ['silver', 'usdtry', 'vix', 'bist100'] as const) assert.deepEqual(kartaBagliGruplar(kart), [])
  })
  it('eşlemesi olmayan grup bağlantısız metin rozeti; eşlemesi olan Emtia sekmesine bağlanır', () => {
    assert.equal(konuBaglantisi('gazze'), null)
    assert.equal(konuBaglantisi('nato'), null)
    assert.equal(konuBaglantisi('petrol'), '/makro?tab=emtia')
  })
})

const SIMDI = new Date('2026-12-20T14:00:00Z')
const saatOnce = (s: number) => new Date(SIMDI.getTime() - s * 3600_000).toISOString()
const haber = (id: string, kimlik: string, baslik: string, saat: number) => ({
  id, kaynak_turu: 'resmi', url: 'https://www.eia.gov/a', alan_adi: 'www.eia.gov', yayinci_kimligi: kimlik, dil: 'en', haber_zamani: saatOnce(saat), baslik_gosterilir: baslik,
})

describe('okuma yanıtı: olay_turu + konular okuma anında', () => {
  it('her resmi öğe olay_turu ve konular taşır', () => {
    // 7 günlük `resmi` alanı kalktı (Faz 1b DÜZELT 4); öğeler `gundem` (kartSatirlari) üzerinden.
    const y = okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [
      haber('a', 'eia', 'Global seaborne diesel exports recovered in October', 3),
      haber('b', 'fed', 'Federal Reserve Board issues enforcement action with former employee of Heritage State Bank', 2),
    ] })
    const liste = y.gundem!.turSirasi.flatMap((k) => k.haberler)
    const a = liste.find((r) => r.id === 'a')!
    const b = liste.find((r) => r.id === 'b')!
    assert.equal(a.olay_turu, 'veri')
    assert.ok(a.konular.includes('petrol'))
    assert.equal(b.olay_turu, 'denetim')
    assert.deepEqual(b.konular, [])
  })
  it('kabul 8: migration dosyası eklenmedi (bu işin tarihli migration\'ı yok)', () => {
    const dizin = join(KOK, 'supabase', 'migrations')
    if (existsSync(dizin)) assert.ok(!readdirSync(dizin).some((d) => d.startsWith('20261222')))
  })
})

const ra = (id: string, kaynak: string, baslik: string, saat: number, k: string[], tur: OlayTuru = 'veri'): ResmiAciklama => ({
  id, kaynak, url: 'https://www.eia.gov/a', baslik, zaman: saatOnce(saat), olay_turu: tur, konular: k,
})

describe('Emtia kartında ilgili resmi haber (kabul 5)', () => {
  const liste = [
    ra('1', 'ABD EIA', 'A', 1, ['petrol']),
    ra('2', 'ABD EIA', 'B', 50, ['petrol']),
    ra('3', 'Fed', 'C', 2, ['fed'], 'karar'),
    ra('4', 'ABD EIA', 'D', 100, ['petrol']),
    ra('5', 'ABD EIA', 'E', 30, ['petrol']),
    ra('6', 'Fed', 'F', 0.5, ['altin'], 'denetim'),
  ]
  it('Brent: konulu haberlerin en yenisi, en çok 3', () => {
    assert.deepEqual(kartIcinHaberler(liste, 'brent').map((r) => r.id), ['1', '5', '2'])
  })
  it('denetim/diger türü bağlanmaz (konular dolu gelse bile)', () => {
    assert.deepEqual(kartIcinHaberler(liste, 'gold'), [])
  })
  it('render: tarih + kaynak; hiç yoksa "İlgili resmi haber yok"', () => {
    const t = metin(renderToStaticMarkup(createElement(IlgiliResmiHaber, { haberler: kartIcinHaberler(liste, 'brent'), durum: 'hazir', bayat: false })))
    assert.match(t, /İlgili resmi haber/)
    assert.match(t, /ABD EIA/)
    assert.match(t, /20 Ara|19 Ara|16 Ara/)
    const bos = metin(renderToStaticMarkup(createElement(IlgiliResmiHaber, { haberler: [], durum: 'hazir', bayat: false })))
    assert.match(bos, /İlgili resmi haber yok/)
  })
  it('kabul 9: bayat veri "(bayat)" der; hata/yükleme "yok" ya da 0 demez', () => {
    const bayat = metin(renderToStaticMarkup(createElement(IlgiliResmiHaber, { haberler: kartIcinHaberler(liste, 'brent'), durum: 'hazir', bayat: true })))
    assert.match(bayat, /\(bayat\)/)
    const hata = metin(renderToStaticMarkup(createElement(IlgiliResmiHaber, { haberler: [], durum: 'hata', bayat: false })))
    assert.ok(!hata.includes('haber yok'))
    assert.match(hata, /alınamadı/)
  })
})

describe('Dünya kartında nötr konu rozeti', () => {
  it('"Konu: Petrol" rozeti, Emtia sekmesine bağlantı; bağlantısız grup düz metin', () => {
    const html = renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [ra('1', 'ABD EIA', 'Diesel', 1, ['petrol', 'gazze'])] }))
    const t = metin(html)
    assert.match(t, /Konu: Petrol/)
    assert.match(t, /Konu: Gazze/)
    assert.match(html, /href="\/makro\?tab=emtia"[^>]*>Konu: Petrol/)
    assert.ok(!/href="[^"]*"[^>]*>Konu: Gazze/.test(html))
  })
  it('denetim türü rozet almaz', () => {
    const t = metin(renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [ra('1', 'Fed', 'X', 1, ['fed'], 'denetim')] })))
    assert.ok(!t.includes('Konu:'))
  })
  it('rozet metninde yön/etki kelimesi yok', () => {
    for (const ad of Object.values(KONU_ADI)) {
      assert.ok(!/(iyi|kötü|olumlu|olumsuz|yüksel|düş|pozitif|negatif)/i.test(ad), ad)
    }
  })
})

describe('PiyasaScreen D-5 metinleri (kabul 6–7)', () => {
  const kaynak = piyasaAilesi()
  it('yasak etiketler yok', () => {
    for (const y of ['Güçlü Pozitif', "'Pozitif'", 'Zayıf', 'Risk-On', 'Risk-Off', 'Para girişi', 'Para çıkışı']) assert.ok(!kaynak.includes(y), y)
  })
  it('ivme listesi "(para akışı ölçülmedi)"; güç skoru makro uyumu "elle atanmış varsayım, ölçülmedi"', () => {
    assert.ok(kaynak.includes('(para akışı ölçülmedi)'))
    assert.ok(kaynak.includes('elle atanmış varsayım, ölçülmedi'))
  })
  it('kabul 7: yeni metinlerde iyi/kötü etki dili yok', () => {
    const dosyalar = [
      kaynak,
      readFileSync(join(KOK, 'components', 'new', 'piyasa', 'IlgiliResmiHaber.tsx'), 'utf8'),
      readFileSync(join(KOK, 'components', 'new', 'dunya', 'ResmiAciklamalar.tsx'), 'utf8'),
    ]
    for (const d of dosyalar) assert.ok(!/(iyi etki|kötü etki|olumlu etki|olumsuz etki)/i.test(d))
  })
})
