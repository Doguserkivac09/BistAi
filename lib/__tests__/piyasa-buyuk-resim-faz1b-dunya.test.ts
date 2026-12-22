/**
 * Piyasa "Büyük resim" Faz 1b — Dünya listeleri (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md "Teknik tasarım
 * (Faz 1b)" B3/B3a, kabul 6–8): yayın türü kademeleri, konu grupları, sınırlar, gerçek en eski kayıttan pencere metni.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { gundemListeleri, kartHaberleri, okumaYaniti, type HaberSatiri } from '../dunya-gundemi/okuma'
import {
  GUNDEM_KADEME_SATIR, GUNDEM_KISA_KADEME_SATIR, GUNDEM_KISA_KONU, GUNDEM_KONU_SATIR, KART_HABER_GUN, KART_HABER_SATIR, KART_ILGILI_GUN,
} from '../dunya-gundemi/sabitler'
import { kararYokMetni, pencereBasligi, uzunTarihten } from '../dunya-gundemi/pencere-metni'
import { DunyaListeleri } from '../../components/new/dunya/DunyaListeleri'
import { IlgiliResmiHaber } from '../../components/new/piyasa/IlgiliResmiHaber'

;(globalThis as { React?: typeof React }).React = React

const KOK = join(__dirname, '..', '..')
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")
const render = (el: React.ReactElement) => metin(renderToStaticMarkup(el))
// ── Dünya listeleri ───────────────────────────────────────────────────────

const SIMDI = new Date('2026-12-22T12:00:00Z')
const gunOnceIso = (g: number) => new Date(SIMDI.getTime() - g * 86_400_000).toISOString()
let sira = 0
const satir = (kimlik: string, baslik: string, g: number, id = `s${sira++}`): HaberSatiri => ({
  id, kaynak_turu: 'resmi', url: 'https://www.federalreserve.gov/a', yayinci_kimligi: kimlik, haber_zamani: gunOnceIso(g), baslik_gosterilir: baslik,
})
const FED_KARAR = 'Federal Reserve issues FOMC statement'
const FED_NOT = 'Implementation note issued December 10, 2026'
const ECB_KARAR = 'Monetary policy decisions'
const AB_KARAR = 'Commission adopts new rules on packaging'
const EIA_VERI = 'Crude oil inventories rose in November'

describe('kabul 6: tür sırası', () => {
  it('Fed kararı (20 gün önce) + EIA verisi (dün) + AB kararı (dün) → Fed kararı, AB kararı, EIA verisi', () => {
    const g = gundemListeleri([satir('eia', EIA_VERI, 1), satir('ab_komisyonu', AB_KARAR, 1), satir('fed', FED_KARAR, 20)], SIMDI)
    const sirali = g.turSirasi.flatMap((k) => k.haberler.map((h) => h.baslik))
    assert.deepEqual(sirali, [FED_KARAR, AB_KARAR, EIA_VERI])
    assert.equal(g.turSirasi[0].kademe, 1)
    assert.equal(g.turSirasi[0].baslik, 'Fed ve ECB para politikası kararları (TCMB bu kaynaklarda yok)')
  })
  it('aynı zamanlı Fed ve ECB kararı → Fed önce; aynı kaynak+zaman → id sırası', () => {
    const g = gundemListeleri([satir('ecb', ECB_KARAR, 2, 'a'), satir('fed', FED_KARAR, 2, 'c'), satir('fed', FED_NOT, 2, 'b')], SIMDI)
    assert.deepEqual(g.turSirasi[0].haberler.map((h) => h.id), ['b', 'c', 'a'])
  })
  it('kısa görünüm: aynı gün FOMC statement + implementation note + ECB kararı → kademe 1\'de 2 satır', () => {
    const g = gundemListeleri([satir('fed', FED_KARAR, 3, 'f1'), satir('fed', FED_NOT, 3, 'f2'), satir('ecb', ECB_KARAR, 3, 'e1')], SIMDI)
    const k1 = g.turSirasi[0]
    assert.equal(k1.haberler.length, 3)
    assert.equal(k1.kisa.length, 2)
    assert.deepEqual(k1.kisa.map((h) => h.kaynak).sort(), ['ECB', 'Fed'])
  })
  it('boş kademe (1 hariç) gizlenir; kademe 1 her zaman var', () => {
    const g = gundemListeleri([satir('eia', EIA_VERI, 1)], SIMDI)
    assert.deepEqual(g.turSirasi.map((k) => k.kademe), [1, 5])
    assert.equal(g.turSirasi[0].haberler.length, 0)
  })
  it('diğer kademe kısa görünümü en çok GUNDEM_KISA_KADEME_SATIR', () => {
    const g = gundemListeleri(Array.from({ length: 4 }, (_, i) => satir('eia', EIA_VERI, i + 1)), SIMDI)
    assert.equal(g.turSirasi[1].kisa.length, GUNDEM_KISA_KADEME_SATIR)
  })
})

describe('kabul 7: sınırlar ve konu grupları (D6)', () => {
  it('sabitler', () => {
    assert.equal(GUNDEM_KADEME_SATIR, 5)
    assert.equal(GUNDEM_KONU_SATIR, 5)
    assert.equal(GUNDEM_KISA_KADEME_SATIR, 2)
    assert.equal(GUNDEM_KISA_KONU, 5)
  })
  it('40 AB kararı + 1 ECB kararı → ECB kararı kademe 1\'de; AB kademesi 5 satır, adet 40', () => {
    const g = gundemListeleri([...Array.from({ length: 40 }, (_, i) => satir('ab_komisyonu', AB_KARAR, 1 + i / 10)), satir('ecb', ECB_KARAR, 30)], SIMDI)
    assert.equal(g.turSirasi[0].haberler[0].kaynak, 'ECB')
    const ab = g.turSirasi.find((k) => k.kademe === 3)!
    assert.equal(ab.haberler.length, GUNDEM_KADEME_SATIR)
    assert.equal(ab.adet, 40)
  })
  it('12 konusuz haber → "Konu eşleşmesi yok" 5 satır, adet 12; en sonda', () => {
    const g = gundemListeleri([...Array.from({ length: 12 }, (_, i) => satir('eia', 'Electricity generation in Texas', 1 + i)), satir('eia', EIA_VERI, 20)], SIMDI)
    const son = g.konular.at(-1)!
    assert.equal(son.grup, null)
    assert.equal(son.haberler.length, GUNDEM_KONU_SATIR)
    assert.equal(son.adet, 12)
    assert.equal(g.konular[0].grup, 'petrol')
  })
  it('birden çok konulu haber her grupta; denetim haberi "Konu eşleşmesi yok"ta', () => {
    const g = gundemListeleri([
      satir('eia', 'OPEC crude oil production rose', 1, 'cok'),
      satir('fed', 'Federal Reserve Board issues enforcement action with former employee', 2, 'den'),
    ], SIMDI)
    const grup = (x: string | null) => g.konular.find((k) => k.grup === x)
    assert.ok(grup('petrol')!.haberler.some((h) => h.id === 'cok'))
    assert.ok(grup('opec')!.haberler.some((h) => h.id === 'cok'))
    assert.ok(grup(null)!.haberler.some((h) => h.id === 'den'))
  })
  it('grup sırası: en yeni haberi en yeni olan önce', () => {
    const g = gundemListeleri([satir('eia', 'Gold demand report', 5), satir('eia', EIA_VERI, 1)], SIMDI)
    assert.deepEqual(g.konular.map((k) => k.grup), ['petrol', 'altin'])
  })
})

describe('kabul 8: pencere gerçek en eski kayıttan (B3a)', () => {
  const kasim24 = { ...satir('eia', EIA_VERI, 0), haber_zamani: '2026-11-24T14:00:00Z' }
  it('başlık "24 Kasım 2026\'dan bu yana kaydedilen yayınlar"; "90 gün" yok', () => {
    const g = gundemListeleri([kasim24, satir('eia', EIA_VERI, 1)], SIMDI)
    assert.equal(g.enEski, '2026-11-24T14:00:00Z')
    assert.equal(g.sinir, null)
    const b = pencereBasligi(g.enEski, g.sinir)
    assert.equal(b, "24 Kasım 2026'dan bu yana kaydedilen yayınlar")
    assert.ok(!b.includes('90'))
  })
  it('Fed/ECB kararı yok → kademe 1 boş metni; satır sınırı dolu → "son 1000 resmi kayıtta"', () => {
    const g = gundemListeleri([kasim24], SIMDI)
    assert.equal(kararYokMetni(g.enEski, g.sinir), "24 Kasım 2026'dan bu yana kaydedilen yayınlarda Fed/ECB kararı yok")
    const dolu = gundemListeleri([kasim24, satir('eia', EIA_VERI, 1)], SIMDI, 2)
    assert.deepEqual(dolu.sinir, { kayit: 2, enEski: '2026-11-24T14:00:00Z' })
    assert.equal(kararYokMetni(dolu.enEski, dolu.sinir), 'son 2 resmi kayıtta Fed/ECB kararı yok')
    assert.equal(pencereBasligi(dolu.enEski, dolu.sinir), 'son 2 resmi kayıt (en eski 24 Kasım 2026)')
    assert.equal(pencereBasligi(null, null), 'kayıtlı resmi yayın yok')
  })
  it('Türkçe ayrılma eki yıla göre', () => {
    assert.equal(uzunTarihten('2027-03-05T10:00:00Z'), "5 Mart 2027'den")
    assert.equal(uzunTarihten('2025-03-05T10:00:00Z'), "5 Mart 2025'ten")
    assert.equal(uzunTarihten('2030-03-05T10:00:00Z'), "5 Mart 2030'dan")
  })
  it('kartHaberleri.enEski (pencereGun yok); kart penceresi 90 gün, sorgu geri bakışı 365', () => {
    assert.equal(KART_HABER_GUN, 365)
    assert.equal(KART_ILGILI_GUN, 90)
    const k = kartHaberleri([satir('eia', EIA_VERI, 100), satir('eia', EIA_VERI, 10, 'yeni')], SIMDI)
    assert.ok(!('pencereGun' in k))
    assert.deepEqual(k.kartlar.brent.map((r) => r.id), ['yeni'], '100 günlük haber kartta "ilgili" görünmez')
    assert.equal(k.enEski, new Date(SIMDI.getTime() - KART_ILGILI_GUN * 86_400_000).toISOString(), 'max(enEski, şimdi−90 gün)')
    const kisa = kartHaberleri([satir('eia', 'Electricity', 10, 'x')], SIMDI)
    assert.equal(kisa.enEski, gunOnceIso(10))
    assert.equal(kartHaberleri([], SIMDI).enEski, null)
  })
  it('Emtia kartı boş metni enEski\'den; "90 gün" yok', () => {
    const t = render(createElement(IlgiliResmiHaber, { haberler: [], durum: 'hazir', bayat: false, enEski: '2026-11-24T14:00:00Z', sinir: null }))
    assert.match(t, /İlgili resmi haber yok \(24 Kasım 2026'dan bu yana kaydedilen yayınlar tarandı\)/)
    assert.ok(!t.includes('90 gün'))
    assert.ok(!oku('components/new/piyasa/IlgiliResmiHaber.tsx').includes('KART_HABER_GUN'))
  })
  it('"N gün önce" istemcide zaman + simdi\'den; sunucu yanıtında metin yok', () => {
    const y = okumaYaniti([], [], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [satir('eia', EIA_VERI, 10)] })
    assert.ok(!JSON.stringify(y).includes('gün önce'))
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: y.gundem, gorunum: 'tam', simdi: SIMDI.getTime() }))
    assert.match(t, /10 gün önce/)
  })
  it('kartSatirlari null → gundem: null; şerit "alınamadı"', () => {
    const y = okumaYaniti([], [], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: null })
    assert.equal(y.gundem, null)
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: null, gorunum: 'kisa' }))
    assert.match(t, /alınamadı/)
    assert.ok(!t.includes('yayın yok'))
  })
  it('satır sınırı KART_HABER_SATIR ile aynı (1000)', () => {
    assert.equal(KART_HABER_SATIR, 1000)
  })
})

describe('Dünya listeleri render', () => {
  const g = gundemListeleri([satir('fed', FED_KARAR, 2), satir('eia', EIA_VERI, 1), satir('ecb', ECB_KARAR, 2)], SIMDI)
  it('iki liste: "Yayın türüne göre" alt satırı ve "Konuya göre"; kaynak satırı; önem kelimesi yok', () => {
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'tam', simdi: SIMDI.getTime() }))
    assert.match(t, /Yayın türüne göre/)
    assert.match(t, /Sıra yayının türüne göredir \(merkez bankası kararları önce\); piyasa etkisinin büyüklüğü ölçülmedi\./)
    assert.match(t, /Konuya göre/)
    assert.match(t, /Petrol \(1 kayıt\)/)
    assert.match(t, /Yalnız Fed, ECB, Avrupa Komisyonu ve ABD EIA yayın başlıkları/)
    assert.match(t, /bu yana kaydedilen yayınlar/)
    assert.ok(!/önem/i.test(t))
  })
  it('kısa görünüm "Tümü → Dünya" bağlantısı; tam görünümde yok', () => {
    const kisa = renderToStaticMarkup(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'kisa', simdi: SIMDI.getTime() }))
    assert.match(kisa, /href="\/makro\/dunya"/)
    const tam = renderToStaticMarkup(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'tam', simdi: SIMDI.getTime() }))
    assert.ok(!/href="\/makro\/dunya"/.test(tam))
  })
  it('yükleniyor iskelet; hata "alınamadı"', () => {
    assert.match(renderToStaticMarkup(createElement(DunyaListeleri, { durum: 'yukleniyor', gundem: null, gorunum: 'kisa' })), /animate-pulse/)
    assert.match(render(createElement(DunyaListeleri, { durum: 'hata', gundem: null, gorunum: 'kisa' })), /alınamadı/)
  })
  it('Dünya sayfası iki listeyi kullanır; 7 günlük ResmiAciklamalar listesi yok', () => {
    const k = oku('components/new/DunyaGundemiScreen.tsx')
    assert.ok(k.includes('<DunyaListeleri'))
    assert.ok(!k.includes('<ResmiAciklamalar'))
  })
})
