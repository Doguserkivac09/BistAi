/**
 * K1 Faz 1c — Piyasa ekranı (docs/specs/2026-12-27-tasarim-k1.md Faz 1c; kullanıcı kararları 1–3).
 *
 * Özet cümlenin girdileri GERÇEK kaynaktan (müdür kararı, Faz 1a → 1b notu):
 *  - `kapanis` = `kapanisDurumu(an)`, `sonIslemGunu` = `sonIslemGunu(an)` (lib/portfoy-ozet.ts)
 *  - `asOfDate` ve `chg` asOfDate mumunun kendisinden (quote alanından değil)
 *  - `kurZamani` gerçek `macro_snapshots` kayıt zamanından (`created_at`); yoksa Dolar/Brent yok
 * Tazelik etiketleri veri zamanından türetilir; seans içi grafik "gecikmeli".
 * Çalıştır: npm test
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  endeksOzeti, endeksTazeligi, gunIciDilim, gunlukDilim, kayitZamani, piyasaOzetGirdisi, trSaatMetni,
} from '../piyasa/endeks'
import { piyasaOzetCumlesi } from '../ozet-cumlesi/piyasa'
import { kapanisDurumu, sonIslemGunu } from '../portfoy-ozet'
import { varliklarGorunumu, type MakroKayit } from '../piyasa/buyuk-resim'
import { k1EkraniMi } from '../k1-ekranlar'
import { K1_DOSYALAR } from '../k1-dosyalar'
import type { OHLCVCandle } from '../../types'
import { BuyukResim } from '../../components/new/piyasa/BuyukResim'
import { BistEndeksi } from '../../components/new/piyasa/BistEndeksi'
import { VarliklarSeridi } from '../../components/new/piyasa/VarliklarSeridi'
import { SektorSeridi } from '../../components/new/piyasa/SektorSeridi'
import { PiyasaCercevesi } from '../../components/new/piyasa/PiyasaCercevesi'
import YasalFeragat from '../../components/new/YasalFeragat'

;(globalThis as { React?: typeof React }).React = React

const KOK = join(__dirname, '..', '..')
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")

const mum = (date: string | number, close: number): OHLCVCandle => ({ date, open: close, high: close, low: close, close, volume: 1 })
/** 22 Ara 2026 Salı, 19:00 TSİ — kapanış oturdu. */
const KAPANIS_SONRASI = new Date('2026-12-22T19:00:00+03:00')
const SEANS_ICI = new Date('2026-12-22T14:00:00+03:00')

const GUNLUK = [mum('2026-12-18', 10900), mum('2026-12-19', 11010), mum('2026-12-22', 11098)]

const gecmisSatir = (tarih: string, o: Partial<MakroKayit> = {}): MakroKayit => ({
  snapshot_date: tarih, usdtry: 51.44, brent: 88.76, gold: 4312, dxy: 100, us10y: 4.2, vix: 15, bist100: 11010, silver: 30, eem: 40, ...o,
})

describe('endeksOzeti: değer, değişim ve tarih son mumun kendisinden', () => {
  it('son mum 22 Ara → asOfDate 22 Ara; chg önceki mumun kapanışına göre', () => {
    const o = endeksOzeti(GUNLUK)
    assert.equal(o.deger, 11098)
    assert.equal(o.asOfDate, '2026-12-22')
    assert.ok(Math.abs(o.chg! - ((11098 - 11010) / 11010) * 100) < 1e-9)
  })
  it('sırasız girdi tarihe göre sıralanır; geçersiz mumlar atlanır', () => {
    const o = endeksOzeti([GUNLUK[2], mum('bozuk', 5), GUNLUK[0], mum('2026-12-23', Number.NaN), GUNLUK[1]])
    assert.equal(o.asOfDate, '2026-12-22')
    assert.equal(o.deger, 11098)
  })
  it('tek mum → değişim yok (null), boş → hepsi null', () => {
    assert.deepEqual(endeksOzeti([GUNLUK[0]]), { deger: 10900, chg: null, asOfDate: '2026-12-18' })
    assert.deepEqual(endeksOzeti([]), { deger: null, chg: null, asOfDate: null })
  })
  it('gün içi (saniye zaman damgalı) mumlar günlük özete girmez', () => {
    assert.deepEqual(endeksOzeti([mum(1766400000, 1)]), { deger: null, chg: null, asOfDate: null })
  })
})

describe('kayitZamani: Dolar/Brent zamanı gerçek kayıt anından', () => {
  it('son dolu kaydın created_at değeri TSİ saatle yazılır', () => {
    const k = kayitZamani([
      gecmisSatir('2026-12-21', { created_at: '2026-12-21T06:02:00Z' }),
      gecmisSatir('2026-12-22', { created_at: '2026-12-22T06:03:10Z', usdtry: 51.5, brent: 89 }),
    ])
    assert.deepEqual(k, { usdtry: 51.5, brent: 89, zaman: '22 Ara 09:03' })
  })
  it('created_at yoksa zaman null (sabit saat uydurulmaz)', () => {
    assert.equal(kayitZamani([gecmisSatir('2026-12-22')]).zaman, null)
    assert.equal(kayitZamani([gecmisSatir('2026-12-22', { created_at: 'bozuk' })]).zaman, null)
  })
  it('Dolar ve Brent boş kayıt atlanır; önceki dolu kayıt kullanılır', () => {
    const k = kayitZamani([
      gecmisSatir('2026-12-21', { created_at: '2026-12-21T06:02:00Z' }),
      gecmisSatir('2026-12-22', { created_at: '2026-12-22T06:03:00Z', usdtry: null, brent: null }),
    ])
    assert.equal(k.zaman, '21 Ara 09:02')
  })
  it('trSaatMetni İstanbul saatiyle', () => {
    assert.equal(trSaatMetni(Date.parse('2026-12-22T15:10:00Z')), '22 Ara 18:10')
  })
})

describe('piyasaOzetGirdisi: kapanış ve son işlem günü lib/portfoy-ozet.ts\'ten', () => {
  const gecmis = [gecmisSatir('2026-12-22', { created_at: '2026-12-22T06:03:00Z' })]
  it('kapanış sonrası: tam cümle, kayıt zamanıyla', () => {
    const g = piyasaOzetGirdisi({ mumlar: GUNLUK, gecmis, an: KAPANIS_SONRASI })
    assert.equal(g.kapanis, kapanisDurumu(KAPANIS_SONRASI))
    assert.equal(g.sonIslemGunu, sonIslemGunu(KAPANIS_SONRASI))
    assert.equal(
      piyasaOzetCumlesi(g),
      'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde, %0,8 artışla kapattı. Dolar 51,44 TL, Brent 88,8 dolar (son kayıt 22 Ara 09:03).',
    )
  })
  it('seans içinde "kapattı" demez', () => {
    const c = piyasaOzetCumlesi(piyasaOzetGirdisi({ mumlar: GUNLUK, gecmis, an: SEANS_ICI }))
    assert.ok(!c.includes('kapattı'), c)
    assert.match(c, /gecikmeli/)
  })
  it('son mum eski (D8) → "son kayıt 19 Ara", "kapattı" yok', () => {
    const c = piyasaOzetCumlesi(piyasaOzetGirdisi({ mumlar: GUNLUK.slice(0, 2), gecmis, an: KAPANIS_SONRASI }))
    assert.match(c, /son kayıt 19 Ara/)
    assert.ok(!c.includes('kapattı'))
  })
  it('kayıt zamanı yoksa Dolar/Brent cümleye girmez', () => {
    const c = piyasaOzetCumlesi(piyasaOzetGirdisi({ mumlar: GUNLUK, gecmis: [gecmisSatir('2026-12-22')], an: KAPANIS_SONRASI }))
    assert.equal(c, 'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde, %0,8 artışla kapattı.')
  })
  it('kaynakta sabit "09:00" kur zamanı yok', () => {
    assert.ok(!/['"`]09:00['"`]/.test(oku('lib/piyasa/endeks.ts')))
    assert.ok(!/kurZamani:\s*['"`]/.test(oku('components/new/piyasa/BuyukResim.tsx')))
  })
})

describe('endeksTazeligi: veri zamanından türetilir', () => {
  it('kapanış sonrası ve son mum bugün → "22 Ara · gün sonu"', () => {
    assert.equal(endeksTazeligi('2026-12-22', KAPANIS_SONRASI), '22 Ara · gün sonu')
  })
  it('seans içi → gecikmeli; "gün sonu" yok', () => {
    assert.equal(endeksTazeligi('2026-12-22', SEANS_ICI), '22 Ara · seans içi, gecikmeli')
  })
  it('seans sonu (18:20) → kapanış kesinleşmedi', () => {
    assert.equal(endeksTazeligi('2026-12-22', new Date('2026-12-22T18:20:00+03:00')), '22 Ara · kapanış kesinleşmedi')
  })
  it('eski mum → "son kayıt 19 Ara"; tarih yok → null', () => {
    assert.equal(endeksTazeligi('2026-12-19', KAPANIS_SONRASI), 'son kayıt 19 Ara')
    assert.equal(endeksTazeligi(null, KAPANIS_SONRASI), null)
  })
})

describe('grafik dilimleri', () => {
  const gunluk = Array.from({ length: 400 }, (_, i) => mum(new Date(Date.UTC(2025, 10, 1 + i)).toISOString().slice(0, 10), 100 + i))
  it('1H = son mumdan geriye 7 takvim günü (son gün dahil)', () => {
    assert.equal(gunlukDilim(gunluk, '1H').length, 8)
    assert.equal(gunlukDilim(gunluk, '1H').at(-1), 499)
  })
  it('1A / 3A / 1Y takvim günüyle', () => {
    assert.equal(gunlukDilim(gunluk, '1A').length, 31)
    assert.equal(gunlukDilim(gunluk, '3A').length, 92)
    assert.equal(gunlukDilim(gunluk, '1Y').length, 366)
  })
  it('1G: yalnız son TSİ gününün gün içi mumları; son mum zamanı', () => {
    const d = (iso: string) => Date.parse(iso) / 1000
    const r = gunIciDilim([mum(d('2026-12-19T14:00:00Z'), 1), mum(d('2026-12-22T07:00:00Z'), 2), mum(d('2026-12-22T14:45:00Z'), 3)])
    assert.deepEqual(r.degerler, [2, 3])
    assert.equal(r.sonZaman, Date.parse('2026-12-22T14:45:00Z'))
    assert.deepEqual(gunIciDilim([]), { degerler: [], sonZaman: null })
  })
})

describe('Varlıklar görünümü: renk ve sparkline için sayısal alanlar', () => {
  const s = Array.from({ length: 22 }, (_, i) => gecmisSatir(new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), { brent: 70 + i, us10y: 4 + i / 100 }))
  it('oncekiDeger yüzde / bp, birim ve son 21 kaydın serisi', () => {
    const g = varliklarGorunumu(s)
    const brent = g.satirlar.find((r) => r.alan === 'brent')!
    assert.equal(brent.birim, '%')
    assert.ok(Math.abs(brent.oncekiDeger! - (1 / 90) * 100) < 1e-9)
    assert.equal(brent.seri.length, 21)
    assert.equal(brent.seri.at(-1), 91)
    const faiz = g.satirlar.find((r) => r.alan === 'us10y')!
    assert.equal(faiz.birim, 'bp')
    assert.ok(Math.abs(faiz.oncekiDeger! - 1) < 1e-9)
  })
  it('veri hatası şüphesinde sayısal değişim yok', () => {
    const g = varliklarGorunumu([gecmisSatir('2026-12-21'), gecmisSatir('2026-12-22', { us10y: 42 })])
    assert.equal(g.satirlar.find((r) => r.alan === 'us10y')!.oncekiDeger, null)
  })
})

describe('kabuk: K1 ekranında içerik zemini K1', () => {
  it('k1EkraniMi: /makro ve /makro/dunya evet, diğerleri hayır', () => {
    assert.equal(k1EkraniMi('/makro'), true)
    assert.equal(k1EkraniMi('/makro/dunya'), true)
    for (const y of ['/bugun', '/makrox', '/fonlar', '/', '']) assert.equal(k1EkraniMi(y), false, y)
  })
  it('AppShell zemin seçimini k1EkraniMi ile yapar', () => {
    assert.ok(oku('components/new/AppShell.tsx').includes('k1EkraniMi('))
  })
})

describe('K1 dosya listesi: Piyasa dosyaları (kabul 2)', () => {
  const PIYASA = [
    'components/new/PiyasaScreen.tsx', 'components/new/PiyasaSekmeleri.tsx', 'components/new/DunyaGundemiScreen.tsx',
    'components/new/piyasa/PiyasaCercevesi.tsx', 'components/new/piyasa/BuyukResim.tsx', 'components/new/piyasa/BistEndeksi.tsx',
    'components/new/piyasa/VarliklarSeridi.tsx', 'components/new/piyasa/SektorSeridi.tsx', 'components/new/piyasa/EmtiaSekmesi.tsx',
    'components/new/piyasa/SektorlerSekmesi.tsx', 'components/new/piyasa/GundemSekmesi.tsx', 'components/new/piyasa/IlgiliResmiHaber.tsx',
    'components/new/dunya/DunyaListeleri.tsx', 'components/new/dunya/KonuRozetleri.tsx', 'components/new/dunya/DurumSatiri.tsx',
    'components/new/dunya/NasilCalisir.tsx', 'app/(uygulama)/makro/page.tsx',
  ]
  it('hepsi listede', () => {
    for (const d of PIYASA) assert.ok(K1_DOSYALAR.includes(d), d)
  })
  it('sektör çubukları nötr (CubukSatir tur="notr"); Varlıklar renkli yalnız fiyat değişiminde', () => {
    const s = oku('components/new/piyasa/SektorSeridi.tsx')
    assert.ok(s.includes('tur="notr"'))
    assert.ok(!s.includes('tur="fiyat"'))
    assert.ok(oku('components/new/piyasa/VarliklarSeridi.tsx').includes('renkli'))
  })
  it('içerik sütunu en fazla 760px', () => {
    assert.ok(oku('components/new/piyasa/PiyasaCercevesi.tsx').includes('max-w-[760px]'))
  })
})

describe('render', () => {
  const gecmis = [gecmisSatir('2026-12-19', { created_at: '2026-12-19T06:01:00Z' }), gecmisSatir('2026-12-22', { created_at: '2026-12-22T06:03:00Z' })]
  const bos = { sektorler: [], asOf: null, eksik: [], semboller: {} }
  it('Büyük resim: özet cümle, BIST 100 büyük rakamı, grafik kaynağı ve tarihi', () => {
    const t = metin(renderToStaticMarkup(createElement(BuyukResim, {
      endeks: { durum: 'hazir', mumlar: GUNLUK },
      gecmis: { durum: 'hazir', satirlar: gecmis },
      sektor: { durum: 'hazir', ...bos },
      dunya: { durum: 'yukleniyor', veri: null },
      an: KAPANIS_SONRASI,
    })))
    assert.match(t, /BIST 100, 22 Ara işlem gününü 11\.098 seviyesinde, %0,8 artışla kapattı\. Dolar 51,44 TL, Brent 88,8 dolar \(son kayıt 22 Ara 09:03\)\./)
    assert.match(t, /11\.098/)
    assert.match(t, /\+0,8%/)
    assert.match(t, /Kaynak: Yahoo Finance · son veri 22 Ara/)
    assert.ok(!t.includes('gecikmeli'))
  })
  it('BIST 100 seans içinde grafik "gecikmeli" yazar', () => {
    const t = metin(renderToStaticMarkup(createElement(BistEndeksi, { durum: 'hazir', mumlar: GUNLUK, an: SEANS_ICI })))
    assert.match(t, /gecikmeli/)
  })
  it('BIST 100 okunamadı → "alınamadı"; yükleniyor → iskelet', () => {
    assert.match(metin(renderToStaticMarkup(createElement(BistEndeksi, { durum: 'hata', mumlar: [], an: KAPANIS_SONRASI }))), /alınamadı/)
    assert.match(renderToStaticMarkup(createElement(BistEndeksi, { durum: 'yukleniyor', mumlar: [], an: KAPANIS_SONRASI })), /animate-pulse/)
  })
  it('Varlıklar: önceki kayda göre değişim işaretli; renk yalnız k1 yön sınıflarıyla', () => {
    const degisen = [gecmisSatir('2026-12-19'), gecmisSatir('2026-12-22', { brent: 90, gold: 4200 })]
    const html = renderToStaticMarkup(createElement(VarliklarSeridi, { durum: 'hazir', satirlar: degisen, simdi: KAPANIS_SONRASI.getTime() }))
    assert.match(metin(html), /önceki kayda göre/)
    assert.match(html, /text-k1-up-metin[^"]*">\+1,4%/)
    assert.match(html, /text-k1-down-metin[^"]*">-2,6%/)
  })
  it('Sektör şeridi çubukları mavi/nötr, yeşil/kırmızı yok', () => {
    const html = renderToStaticMarkup(createElement(SektorSeridi, {
      durum: 'hazir', asOf: null, eksik: [], semboller: {},
      sektorler: [{ sectorId: 'banka', shortName: 'Banka', perf20d: 5, perf60d: 3 }, { sectorId: 'enerji', shortName: 'Enerji', perf20d: -4, perf60d: 1 }],
    }))
    assert.ok(html.includes('bg-k1-bilgi'))
    assert.ok(!/k1-up|k1-down/.test(html))
  })
  it('çerçeve: başlık, sekmeler, K1 feragat; eski cam/ambient yok', () => {
    const html = renderToStaticMarkup(createElement(PiyasaCercevesi, { aktif: 'buyuk', onSec: () => {}, tazelik: '22 Ara · gün sonu', children: createElement('p', null, 'gövde') }))
    assert.match(html, /<h1[^>]*>Piyasa<\/h1>/)
    assert.match(metin(html), /22 Ara · gün sonu/)
    assert.match(metin(html), /Yatırım tavsiyesi değildir\./)
    assert.ok(!/ie-glass|ie-ambient|bg-warn/.test(html))
  })
  it('YasalFeragat varsayılan görünümü değişmedi; k1 görünümü eski token taşımaz', () => {
    assert.match(renderToStaticMarkup(createElement(YasalFeragat, {})), /border-warn\/30 bg-warn\/\[0\.07\]/)
    const k1 = renderToStaticMarkup(createElement(YasalFeragat, { gorunum: 'k1' }))
    assert.ok(!/warn|text-t2|text-ink/.test(k1), k1)
    assert.match(metin(k1), /Yatırım tavsiyesi değildir\./)
  })
})

describe('/api/macro geçmişi kayıt zamanını taşır', () => {
  it('select created_at içerir', () => {
    assert.ok(/'snapshot_date, created_at,/.test(oku('app/api/macro/route.ts')))
  })
})
