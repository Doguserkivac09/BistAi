/**
 * Piyasa "büyük resim" Faz 1a — müdür DÜZELT listesi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md rev.3).
 * 1: kart haberleri kesmeden önce, ayrı ve geniş okumadan seçilir (D6/D12). 2: fiyat durumu nötr ve gerçek pencereyle.
 * 3: fed/tahvil_dolar Emtia sekmesine bağlanmaz. 4: FOMC uzun adı. 5: "konu eşleşmesi; fiyat etkisi ölçülmedi".
 * 6: ulaşılmaz `reasoning` dalı yok.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { okumaYaniti, kartHaberleri, type HaberSatiri, type ResmiAciklama } from '../dunya-gundemi/okuma'
import { KART_HABER_GUN, KART_HABER_SATIR, KART_ILGILI_GUN } from '../dunya-gundemi/sabitler'
import { konuBaglantisi } from '../dunya-gundemi/konu-kart'
import { konular } from '../dunya-gundemi/olay-turu'
import { fiyatDurumu } from '../piyasa/fiyat-durumu'
import { ResmiAciklamalar } from '../../components/new/dunya/ResmiAciklamalar'
import { IlgiliResmiHaber } from '../../components/new/piyasa/IlgiliResmiHaber'

;(globalThis as { React?: typeof React }).React = React

const KOK = join(__dirname, '..', '..')

/** PiyasaScreen Faz 1b'de bölündü (spec B8, kabul 13): metinler sekme dosyalarına taşındı; kaynak testleri aileyi okur. */
const piyasaAilesi = () =>
  [join(KOK, 'components', 'new', 'PiyasaScreen.tsx'), ...readdirSync(join(KOK, 'components', 'new', 'piyasa')).filter((f) => f.endsWith('.tsx')).map((f) => join(KOK, 'components', 'new', 'piyasa', f))]
    .map((f) => readFileSync(f, 'utf8')).join('\n')
const metin = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'")
const SIMDI = new Date('2026-12-20T14:00:00Z')
const saatOnce = (s: number) => new Date(SIMDI.getTime() - s * 3600_000).toISOString()
const satir = (id: string, kimlik: string, baslik: string, saat: number): HaberSatiri => ({
  id, kaynak_turu: 'resmi', url: 'https://www.eia.gov/a', yayinci_kimligi: kimlik, haber_zamani: saatOnce(saat), baslik_gosterilir: baslik,
})

describe('1: kart haberleri kesmeden önce seçilir (D6/D12)', () => {
  // 70 alakasız yeni kayıt (son 7 gün) + 40 gün önceki tek EIA petrol haberi.
  const yeni = Array.from({ length: 70 }, (_, i) =>
    satir(`f${i}`, 'fed', 'Federal Reserve Board issues enforcement action with former employee', 1 + i))
  const eski = satir('eia-eski', 'eia', 'Global seaborne diesel exports recovered in October', 24 * 40)
  const tum = [...yeni, eski]

  // 7 günlük `resmi` ana listesi Faz 1b DÜZELT 4'te kalktı; kart seçiminin kesmeden önce yapıldığı beklentisi kalır.
  it('70 yeni alakasız kayda rağmen eski EIA petrol haberi Brent kartında görünür', () => {
    const y = okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: tum })
    assert.ok(!('resmi' in y))
    assert.ok(y.kartHaberleri)
    assert.deepEqual(y.kartHaberleri!.kartlar.brent.map((r) => r.id), ['eia-eski'])
    // Faz 1b (B3a): pencereGun yerine taranan en eski kayıt (kart penceresi 90 güne kırpılmış).
    assert.equal(y.kartHaberleri!.enEski, eski.haber_zamani)
    assert.equal(y.kartHaberleri!.sinir, null)
  })
  it('kart penceresi açıkça sabit (90 gün; sorgu geri bakışı 365); dışındaki kayıt alınmaz', () => {
    assert.equal(KART_ILGILI_GUN, 90)
    assert.equal(KART_HABER_GUN, 365)
    const k = kartHaberleri([satir('cok-eski', 'eia', 'Crude oil inventories', 24 * 91)], SIMDI)
    assert.deepEqual(k.kartlar.brent, [])
  })
  it('satır sınırı dolduysa "sinir" dolu: kaç kayıt ve en eski taranan zaman', () => {
    const k = kartHaberleri(tum, SIMDI, tum.length)
    assert.deepEqual(k.sinir, { kayit: tum.length, enEski: eski.haber_zamani })
    assert.ok(KART_HABER_SATIR >= 500)
  })
  it('kart okuması yapılamadıysa kartHaberleri ve gundem null; tazelik/ölçüm alanları yine döner', () => {
    const y = okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: null })
    assert.equal(y.kartHaberleri, null)
    assert.equal(y.gundem, null)
    assert.ok(y.tazelik && y.olcum)
  })
  it('route: kart haberleri ayrı sorgu, aynı sütunlar, açık pencere ve satır sınırı', () => {
    const kaynak = readFileSync(join(KOK, 'app/api/dunya-gundemi/route.ts'), 'utf8')
    assert.ok(kaynak.includes('KART_HABER_GUN'))
    assert.ok(kaynak.includes('.limit(KART_HABER_SATIR)'))
    assert.equal((kaynak.match(/select\(HABER_SUTUNLARI\)/g) ?? []).length, 1)
  })

  const hazir = (haberler: ResmiAciklama[], sinir: { kayit: number; enEski: string } | null = null) =>
    metin(renderToStaticMarkup(createElement(IlgiliResmiHaber, { haberler, durum: 'hazir', bayat: false, enEski: saatOnce(24 * 30), sinir, simdi: SIMDI.getTime() })))
  it('boş metin taranan pencereyi söyler (Faz 1b: gerçek en eski kayıttan, B3a)', () => {
    const t = hazir([])
    assert.match(t, /İlgili resmi haber yok \(20 Kasım 2026'dan bu yana kaydedilen yayınlar tarandı\) · yalnız Fed, ECB, Avrupa Komisyonu ve EIA yayınlarına bakılır/)
  })
  it('satır sınırına takıldıysa "yok" demez, "son N kayıtta yok" der', () => {
    const t = hazir([], { kayit: 1000, enEski: saatOnce(24 * 30) })
    assert.ok(!/İlgili resmi haber yok/.test(t))
    assert.ok(!/90 gün/.test(t))
    assert.match(t, /Son 1000 resmi kayıtta ilgili haber yok \(en eskisi 20 Kas\)/)
  })
  it('eski haberin tarihi ve kaç gün önce olduğu görünür; alt satır "konu eşleşmesi; fiyat etkisi ölçülmedi"', () => {
    const y = kartHaberleri(tum, SIMDI)
    const t = hazir(y.kartlar.brent)
    assert.match(t, /10 Kas/)
    assert.match(t, /40 gün önce/)
    assert.match(t, /konu eşleşmesi; fiyat etkisi ölçülmedi/)
  })
})

describe('2: fiyat durumu nötr, gerçek pencere', () => {
  const nokta = (tarih: string, deger: number) => ({ tarih, deger })
  const seri = [
    nokta('2026-12-02', 10), nokta('2026-12-03', 10), nokta('2026-12-04', 10), nokta('2026-12-05', 10),
    nokta('2026-12-08', 10), nokta('2026-12-09', 10), nokta('2026-12-10', 10),
    // 11–15 Aralık kaydı yok (null atlandı): "son 5 kayıt" gerçek tarih aralığını söylemeli.
    nokta('2026-12-16', 11), nokta('2026-12-17', 11), nokta('2026-12-18', 12), nokta('2026-12-19', 12),
  ]
  it('etiket gerçek gözlem sayısını yazar; "Dönem" ve "5g" yok', () => {
    const d = fiyatDurumu(seri)!
    assert.equal(d.etiket, 'Son 11 kaydın ort. üstünde')
    assert.ok(!d.not.includes('5g'))
  })
  it('not: ortalama aralığı, son 5 kaydın gerçek tarihleri ve son kayıt tarihi', () => {
    const d = fiyatDurumu(seri)!
    assert.match(d.not, /ort\. 2–19 Ara/)
    assert.match(d.not, /5 kayıt önceye göre \(9→19 Ara\) \+20,0%/)
  })
  it('başlangıç kaydı 0 ise değişim parçası gösterilmez', () => {
    const d = fiyatDurumu(seri.map((n, i) => (i === 5 ? { ...n, deger: 0 } : n)))!
    assert.ok(!d.not.includes('önceye göre'))
    assert.match(d.not, /son kayıt 19 Ara/)
    assert.match(d.not, /son kayıt 19 Ara/)
  })
  it('altında / eşit; 6\'dan kısa seri null', () => {
    const alt = seri.map((n, i) => ({ ...n, deger: 20 - i }))
    assert.equal(fiyatDurumu(alt)!.etiket, 'Son 11 kaydın ort. altında')
    assert.equal(fiyatDurumu(seri.map((n) => ({ ...n, deger: 5 })))!.etiket, 'Son 11 kaydın ort. düzeyinde')
    assert.equal(fiyatDurumu(seri.slice(0, 5)), null)
  })
  it('PiyasaScreen: yeşil/kırmızı ve extrabold rozet yok; fiyatDurumu kullanılır', () => {
    const k = piyasaAilesi()
    assert.ok(!k.includes('Dönem ort.'))
    assert.ok(!k.includes('trendVerdict'))
    assert.ok(!k.includes('tv.color'))
    assert.ok(k.includes('fiyatDurumu('))
  })
})

describe('3–6', () => {
  it('3: fed ve tahvil_dolar Emtia sekmesine bağlanmaz (düz metin rozet)', () => {
    assert.equal(konuBaglantisi('fed'), null)
    assert.equal(konuBaglantisi('tahvil_dolar'), null)
    assert.equal(konuBaglantisi('altin'), '/makro?tab=emtia')
    const html = renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [{
      id: '1', kaynak: 'Fed', url: null, baslik: 'X', zaman: saatOnce(1), olay_turu: 'karar', konular: ['fed'],
    }] }))
    assert.ok(!/href="[^"]*"[^>]*>Konu: Fed/.test(html))
  })
  it('4: "Federal Open Market Committee" fed konusu alır (FOMC tutanağı)', () => {
    assert.deepEqual(konular('fed', 'Minutes of the Federal Open Market Committee, October 28-29, 2026'), ['fed'])
  })
  it('5: rozet listesinin altında "konu eşleşmesi; fiyat etkisi ölçülmedi"', () => {
    const t = metin(renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [{
      id: '1', kaynak: 'ABD EIA', url: null, baslik: 'Diesel', zaman: saatOnce(1), olay_turu: 'veri', konular: ['petrol'],
    }] })))
    assert.match(t, /konu eşleşmesi; fiyat etkisi ölçülmedi/)
  })
  it('6: PiyasaScreen ulaşılmaz bestSector.reasoning dalını içermez', () => {
    const k = piyasaAilesi()
    assert.ok(!k.includes('bestSector.reasoning'))
  })
})
