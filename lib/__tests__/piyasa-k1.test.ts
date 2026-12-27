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
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  aralikOzeti, endeksOzeti, endeksTazeligi, gunIciDilim, gunlukDilim, kayitAniMetni, kayitZamani, piyasaOzetGirdisi, trSaatMetni,
} from '../piyasa/endeks'
import { GOSTERGE_ETIKETI, turkiyeGostergesi } from '../piyasa/turkiye-gosterge'
import { endeksOlcekMetni } from '../piyasa/endeks'
import { piyasaOzetCumlesi } from '../ozet-cumlesi/piyasa'
import { kapanisDurumu, sonIslemGunu } from '../portfoy-ozet'
import { ilkSonYuzde, varliklarGorunumu, type MakroKayit } from '../piyasa/buyuk-resim'
import { degisimMetni } from '../k1-bicim'
import { k1EkraniMi } from '../k1-ekranlar'
import { K1_DOSYALAR } from '../k1-dosyalar'
import type { OHLCVCandle } from '../../types'
import { BuyukResim } from '../../components/new/piyasa/BuyukResim'
import { BistEndeksi } from '../../components/new/piyasa/BistEndeksi'
import { VarliklarSeridi } from '../../components/new/piyasa/VarliklarSeridi'
import { SektorSeridi } from '../../components/new/piyasa/SektorSeridi'
import { PiyasaCercevesi } from '../../components/new/piyasa/PiyasaCercevesi'
import YasalFeragat from '../../components/new/YasalFeragat'
import { EmtiaSekmesi } from '../../components/new/piyasa/EmtiaSekmesi'
import { GundemSekmesi } from '../../components/new/piyasa/GundemSekmesi'
import { GozlemMaddesi } from '../../components/new/k1/GozlemMaddesi'

;(globalThis as { React?: typeof React }).React = React

const KOK = join(__dirname, '..', '..')
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")

const mum = (date: string | number, close: number): OHLCVCandle => ({ date, open: close, high: close, low: close, close, volume: 1 })
/** 22 Ara 2026 Salı, 19:00 TSİ — kapanış oturdu. */
const KAPANIS_SONRASI = new Date('2026-12-22T19:00:00+03:00')
const SEANS_ICI = new Date('2026-12-22T14:00:00+03:00')

/** 18 Ara Cuma, 21 Ara Pazartesi, 22 Ara Salı — ardışık işlem günleri. */
const GUNLUK = [mum('2026-12-18', 10900), mum('2026-12-21', 11010), mum('2026-12-22', 11098)]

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
  it('son mum eski (D8) → "son kayıt 21 Ara", "kapattı" yok', () => {
    const c = piyasaOzetCumlesi(piyasaOzetGirdisi({ mumlar: GUNLUK.slice(0, 2), gecmis, an: KAPANIS_SONRASI }))
    assert.match(c, /son kayıt 21 Ara/)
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
    assert.deepEqual(gunIciDilim([]), { degerler: [], sonZaman: null, gun: null })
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

// ── Faz 1c denetçi düzeltmeleri ───────────────────────────────────────────

describe('D6: chg yalnız ardışık işlem günlerinde; çift tarih tekilleşir', () => {
  it('aynı tarihli iki mum → sonuncusu tutulur', () => {
    const o = endeksOzeti([mum('2026-12-21', 11010), mum('2026-12-22', 11000), mum('2026-12-22', 11098)])
    assert.equal(o.deger, 11098)
    assert.ok(Math.abs(o.chg! - ((11098 - 11010) / 11010) * 100) < 1e-9)
  })
  it('hafta sonu atlanır (Cuma → Pazartesi ardışık)', () => {
    assert.notEqual(endeksOzeti([mum('2026-12-18', 100), mum('2026-12-21', 101)]).chg, null)
  })
  it('arada işlem günü eksik → chg null, cümlede değişim yok', () => {
    const o = endeksOzeti([mum('2026-12-17', 100), mum('2026-12-22', 101)])
    assert.equal(o.chg, null)
    const c = piyasaOzetCumlesi(piyasaOzetGirdisi({ mumlar: [mum('2026-12-17', 100), mum('2026-12-22', 11098)], gecmis: [], an: KAPANIS_SONRASI }))
    assert.equal(c, 'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde kapattı.')
  })
})

describe('D3: alan grafiğinin ölçek satırı', () => {
  it('aralık değişimi, en düşük, en yüksek', () => {
    assert.equal(aralikOzeti([10800, 10790, 11098], '1H'), '1H: +2,8% · en düşük kapanış 10.790 · en yüksek kapanış 11.098')
    assert.equal(aralikOzeti([1], '1H'), null)
  })
  it('BistEndeksi grafiğin altında yazar', () => {
    const t = metin(renderToStaticMarkup(createElement(BistEndeksi, { durum: 'hazir', mumlar: GUNLUK, an: KAPANIS_SONRASI })))
    assert.match(t, /1H: \+1,8% · en düşük kapanış 10\.900 · en yüksek kapanış 11\.098/)
  })
})

describe('D1–D2: sparkline rengi çizginin kendi yönünden; faiz ve VIX renksiz', () => {
  const s = Array.from({ length: 22 }, (_, i) => gecmisSatir(new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), {
    brent: i === 21 ? 60 : 70 + i, // seri yükseliyor, son kayıt düşüş
    vix: 15 + i, us10y: 4 + i / 100,
  }))
  const html = renderToStaticMarkup(createElement(VarliklarSeridi, { durum: 'hazir', satirlar: s, simdi: KAPANIS_SONRASI.getTime() }))
  const satir = (ad: string) => html.split('<li').find((x) => x.includes(ad))!
  it('Brent: 21 kayıtta ilk→son düşüş → çizgi kırmızı; son değişim de kırmızı', () => {
    assert.match(satir('Brent'), /<svg[^>]*class="text-k1-down /)
  })
  it('ABD 10Y ve VIX: yön rengi yok (işaret kalır)', () => {
    for (const ad of ['ABD 10Y', 'VIX']) {
      assert.ok(!/k1-up|k1-down/.test(satir(ad)), ad)
    }
    assert.match(metin(satir('VIX')), /\+/)
  })
  it('Emtia: çizgi rengi seriden (günlük değişimden değil)', () => {
    const k = oku('components/new/piyasa/EmtiaSekmesi.tsx')
    assert.ok(k.includes('degisimYonu(ilkSonYuzde(seri))'))
  })
})

describe('D4: Türkiye göstergeleri — yedek değer yok, CDS tahmini, kaynak ve alınma anı', () => {
  it('sabit yedek kaynak → veri yok', () => {
    for (const source of ['hardcoded-fallback', 'tuik-hardcoded-fallback', 'proxy-estimate', 'proxy-error-fallback']) {
      assert.equal(turkiyeGostergesi({ value: 40, source, updatedAt: '2026-12-22T15:00:00Z' }, source.startsWith('proxy') ? 'cds' : 'faiz').deger, null, source)
    }
  })
  it('CDS: etiket "tahmini", alt satır gerçek CDS değil', () => {
    assert.equal(GOSTERGE_ETIKETI.cds, 'CDS 5Y (tahmini)')
    assert.deepEqual(turkiyeGostergesi({ value: 312.4, source: 'USD/TRY volatility proxy' }, 'cds'), { deger: '312', alt: 'USD/TRY oynaklığından türetilmiş, gerçek CDS değil' })
  })
  it('faiz ve enflasyon: kaynak + alınma anı', () => {
    assert.deepEqual(turkiyeGostergesi({ value: 38, source: 'TradingEconomics (scrape)', updatedAt: '2026-12-22T15:50:00Z' }, 'faiz'), { deger: '%38', alt: 'TradingEconomics · son açıklanan değer · alındı 22 Ara 18:50' })
    assert.deepEqual(turkiyeGostergesi({ value: 31.23, source: 'TCMB EVDS', updatedAt: null }, 'enflasyon'), { deger: '%31,2', alt: 'TCMB EVDS · son açıklanan değer' })
  })
  it('macro-service aynı kalıbı kullanır (tek kaynak)', () => {
    assert.ok(oku('lib/macro-service.ts').includes("import { YEDEK_KAYNAK } from '@/lib/piyasa/turkiye-gosterge'"))
  })
  it('Emtia render: CDS tahmini ve yedek faiz "veri yok"', () => {
    const t = metin(renderToStaticMarkup(createElement(EmtiaSekmesi, {
      makro: { turkey: { policyRate: { value: 40, source: 'hardcoded-fallback' }, cds5y: { value: 312, source: 'USD/TRY volatility proxy' }, inflation: null, bond10y: null } },
      makroDurumu: 'hazir', gecmis: [], gecmisDurumu: 'hazir', dunya: null, dunyaDurumu: 'hazir', simdi: KAPANIS_SONRASI,
    })))
    assert.match(t, /CDS 5Y \(tahmini\)312USD\/TRY oynaklığından türetilmiş, gerçek CDS değil/)
    assert.match(t, /TCMB Faiziveri yok/)
    assert.ok(!t.includes('%40'))
  })
})

describe('D5: Varlıklar kayıt saati gerçek kayıt anından', () => {
  it('created_at varsa "son kayıt 22 Ara 09:47"; sabit "09:00 TSİ" yok', () => {
    const t = metin(renderToStaticMarkup(createElement(VarliklarSeridi, {
      durum: 'hazir', satirlar: [gecmisSatir('2026-12-19', { created_at: '2026-12-19T06:47:00Z' }), gecmisSatir('2026-12-22', { created_at: '2026-12-22T06:47:38Z' })], simdi: KAPANIS_SONRASI.getTime(),
    })))
    assert.match(t, /son kayıt 22 Ara 09:47 \(/)
    assert.ok(!t.includes('09:00'))
  })
  it('created_at yoksa saatsiz ifade', () => {
    const t = metin(renderToStaticMarkup(createElement(VarliklarSeridi, { durum: 'hazir', satirlar: [gecmisSatir('2026-12-22')], simdi: KAPANIS_SONRASI.getTime() })))
    assert.match(t, /son kayıt 22 Ara, günlük sabah kaydı/)
    assert.ok(!t.includes('09:00'))
  })
  it('kayitAniMetni tek yardımcı (özet cümle de kullanır)', () => {
    assert.equal(kayitAniMetni(gecmisSatir('2026-12-22', { created_at: '2026-12-22T06:47:38Z' })), '22 Ara 09:47')
    assert.equal(kayitAniMetni(gecmisSatir('2026-12-22')), null)
    assert.ok(oku('components/new/piyasa/VarliklarSeridi.tsx').includes('kayitAniMetni('))
  })
})

describe('D11: GozlemMaddesi yalnız güvenli bağlantı çizer', () => {
  const r = (href: string) => renderToStaticMarkup(createElement(GozlemMaddesi, { baslik: 'B', href }))
  it('javascript: ve //host bağlantı üretmez; data: da', () => {
    for (const h of ['javascript:alert(1)', '//evil.com/x', 'data:text/html,x', 'JAVASCRIPT:alert(1)', '/\\evil.com', '/\t/evil.com']) {
      assert.ok(!/<a\s/.test(r(h)), h)
    }
  })
  it('iç yol Link, https dış bağlantı yeni sekmede', () => {
    assert.match(r('/makro?tab=emtia'), /<a [^>]*href="\/makro\?tab=emtia"/)
    assert.match(r('https://www.ecb.europa.eu/x'), /target="_blank" rel="noopener noreferrer nofollow"/)
  })
})

describe('D7: ölü kod kalktı', () => {
  it('ResmiAciklamalar dosyası ve KonuRozetleri bileşeni yok; konuRozetleri fonksiyonu var', () => {
    assert.ok(!existsSync(join(KOK, 'components/new/dunya/ResmiAciklamalar.tsx')))
    const k = oku('components/new/dunya/KonuRozetleri.tsx')
    assert.ok(!k.includes('export function KonuRozetleri'))
    assert.ok(k.includes('export function konuRozetleri'))
  })
})

describe('D8–D10: Sektörler ve Gündem metinleri', () => {
  it('lider hisse ifadesi ölçüyü söyler', () => {
    const k = oku('components/new/piyasa/SektorlerSekmesi.tsx')
    assert.ok(k.includes('Sektör · 20 günde en çok yükselen'))
    assert.ok(k.includes('Alt satırdaki hisse: sektörün temsilci hisseleri içinde 20 günlük getirisi en yüksek olan.'))
    assert.ok(k.includes("'Güç skoru en yüksek sektörün temsilci hisseleri içinde 20 günde en çok yükselen'"))
    assert.ok(!k.includes('fmtPct'))
  })
  it('Gündem başlıkları tırnak içinde', () => {
    const t = metin(renderToStaticMarkup(createElement(GundemSekmesi, {
      haberler: [{ baslik: 'Örnek başlık', kaynak: 'Ajans', tarih: '2026-12-22T10:00:00Z', link: '#' }], kap: [], yukleniyor: false,
    })))
    assert.match(t, /“Örnek başlık”/)
  })
})

describe('D7: RESMI_GUN sabiti de kalktı (tek kullanıcısı ResmiAciklamalar idi)', () => {
  it('sabitler.ts RESMI_GUN dışa aktarmaz', () => {
    assert.ok(!oku('lib/dunya-gundemi/sabitler.ts').includes('RESMI_GUN'))
  })
})

// ── Faz 1c tur 2 ─────────────────────────────────────────────────────────

describe('T2-1/2: 1G ölçek yüzdesi başlıktaki değişimle aynı taban', () => {
  const ozet = endeksOzeti(GUNLUK) // 11010 → 11098, 22 Ara
  it('gün içi dilim aynı günse yüzde = ozet.chg', () => {
    const m = endeksOlcekMetni({ aralik: '1G', degerler: [11050, 10990, 11098], gun: '2026-12-22', ozet })
    assert.equal(m, `1G: ${degisimMetni(ozet.chg)} · en düşük 10.990 · en yüksek 11.098`)
    assert.ok(!m!.includes(degisimMetni(ilkSonYuzde([11050, 10990, 11098]))))
  })
  it('gün farklıysa ya da chg null ise yüzde yok, yalnız uçlar', () => {
    assert.equal(endeksOlcekMetni({ aralik: '1G', degerler: [11050, 11098], gun: '2026-12-21', ozet }), '1G: en düşük 11.050 · en yüksek 11.098')
    assert.equal(endeksOlcekMetni({ aralik: '1G', degerler: [11050, 11098], gun: '2026-12-22', ozet: { ...ozet, chg: null } }), '1G: en düşük 11.050 · en yüksek 11.098')
  })
  it('günlük aralıkta uçlar "kapanış"', () => {
    assert.equal(endeksOlcekMetni({ aralik: '1H', degerler: [10900, 11098], gun: null, ozet }), '1H: +1,8% · en düşük kapanış 10.900 · en yüksek kapanış 11.098')
  })
  it('gunIciDilim son TR gününü döndürür', () => {
    assert.equal(gunIciDilim([mum(Date.parse('2026-12-22T07:00:00Z') / 1000, 2)]).gun, '2026-12-22')
  })
})

describe('T2-3: CDS proxy tabanı', () => {
  it('<= 280 → veri yok (alt sınıra kırpılmış, ölçüm değil)', () => {
    assert.equal(turkiyeGostergesi({ value: 280, source: 'USD/TRY volatility proxy' }, 'cds').deger, null)
    assert.equal(turkiyeGostergesi({ value: 262, source: 'USD/TRY volatility proxy' }, 'cds').deger, null)
    assert.equal(turkiyeGostergesi({ value: 281, source: 'USD/TRY volatility proxy' }, 'cds').deger, '281')
  })
})

describe('T2-4: çizgi ve değişim açıklaması bir kez', () => {
  it('Emtia başlık altında', () => {
    const t = metin(renderToStaticMarkup(createElement(EmtiaSekmesi, {
      makro: { fetchedAt: '2026-12-22T15:50:00Z' } as never, makroDurumu: 'hazir', gecmis: [], gecmisDurumu: 'hazir', dunya: null, dunyaDurumu: 'hazir', simdi: KAPANIS_SONRASI,
    })))
    assert.equal(t.split('Çizgi: son 20 günün günlük kaydı, rengi bu dönemdeki yön. Sağdaki değişim: günlük.').length, 2)
  })
  it('Varlıklar tek satır, eski cümle tekrarlanmaz', () => {
    const t = metin(renderToStaticMarkup(createElement(VarliklarSeridi, { durum: 'hazir', satirlar: [gecmisSatir('2026-12-19'), gecmisSatir('2026-12-22')], simdi: KAPANIS_SONRASI.getTime() })))
    assert.equal(t.split('Çizgi: son 20 kayıt; sağdaki değişim önceki kayda göre.').length, 2)
    assert.ok(!t.includes('Sağdaki değişim önceki kayda göre.'))
    assert.match(t, /Kayıt hafta içi her sabah bir kez alınır; saati biliniyorsa yukarıda son kaydın yanında yazar\./)
  })
})

describe('T2-5: GozlemMaddesi guvenliIcYol kullanır', () => {
  it('kaynakta guvenliIcYol(href, null)', () => {
    assert.ok(oku('components/new/k1/GozlemMaddesi.tsx').includes('guvenliIcYol(href, null)'))
  })
})

describe('T2-7/8/10/12', () => {
  it('turkiye-gosterge kendi saat biçimini kurmaz (trSaatMetni)', () => {
    const k = oku('lib/piyasa/turkiye-gosterge.ts')
    assert.ok(k.includes('trSaatMetni'))
    assert.ok(!k.includes('Intl.DateTimeFormat'))
  })
  it('BistEndeksi: chg null iken açıklama değişimin neden yazılmadığını söyler', () => {
    const t = metin(renderToStaticMarkup(createElement(BistEndeksi, { durum: 'hazir', mumlar: [mum('2026-12-17', 100), mum('2026-12-22', 11098)], an: KAPANIS_SONRASI })))
    assert.match(t, /Endeks puanı; önceki işlem gününün kaydı eksik, değişim yazılmadı/)
  })
  it('DXY alt satırı yaşla', () => {
    const t = metin(renderToStaticMarkup(createElement(EmtiaSekmesi, {
      makro: { fetchedAt: new Date(KAPANIS_SONRASI.getTime() - 10 * 60_000).toISOString(), indicators: { dxy: { price: 100.4 } } } as never,
      makroDurumu: 'hazir', gecmis: [], gecmisDurumu: 'hazir', dunya: null, dunyaDurumu: 'hazir', simdi: KAPANIS_SONRASI,
    })))
    assert.match(t, /DXY100,4Yahoo Finance · 10 dk önce/)
  })
})

describe('T2: endeksOzeti tatil köprüleri (time-align takvimi)', () => {
  it('28 Eki (yarım gün) → 30 Eki: 29 Ekim tatil, ardışık', () => {
    assert.notEqual(endeksOzeti([mum('2026-10-28', 100), mum('2026-10-30', 101)]).chg, null)
  })
  it('26 May → 1 Haz: Kurban Bayramı tatili, ardışık', () => {
    assert.notEqual(endeksOzeti([mum('2026-05-26', 100), mum('2026-06-01', 101)]).chg, null)
  })
  it('27 Eki → 30 Eki: 28 Ekim işlem günü eksik → null', () => {
    assert.equal(endeksOzeti([mum('2026-10-27', 100), mum('2026-10-30', 101)]).chg, null)
  })
})
