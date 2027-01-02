/**
 * Bugün Faz A1 — masaüstü (≥ 1024 px) kahraman + alt şerit + breadth (docs/specs/2027-01-02-bugun-sinematik-akis.md
 * Faz A + "Müdür kararları"). Saf hesaplar (istek planı, kahraman tazeliği, breadth süzgeci, sütun notları), ortak
 * `useGenisEkran` aboneliği ve yeni bileşenlerin render/kaynak korumaları. Mobil (< 1024) çıktının değişmediği
 * K1_GORSEL 390 referanslarıyla ayrıca doğrulanır.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import type { OHLCVCandle } from '../../types'
import { GENIS_EKRAN_SORGUSU, genisEkranAboneligi, useGenisEkran } from '../use-genis-ekran'
import {
  BILANCO_SUTUN, RADAR_ADET, breadthMetni, breadthNotu, bugunIstekPlani, gozlemSutunNotu, kahramanGorunumu, kahramanSerisi,
  kahramanDurumSatiri, puanMetni, rakamParcalari, uzunTarih,
} from '../bugun/sinematik'
import { breadthHesapla, type Breadth } from '../bugun-ozet'
import { bugunPortfoyKarti } from '../bugun/gorunum'
import { K2_DOSYALAR, K2_YASAK_KALIPLAR } from '../k2'
import { taraYasakKelime } from '../ilkeler/tarama'
import { Kahraman } from '../../components/new/bugun/sinematik/Kahraman'
import { AltSerit, RadarSutunu, PortfoyKutusu } from '../../components/new/bugun/sinematik/AltSerit'
import { BilancoSutunu } from '../../components/new/bugun/sinematik/SeritSutunlari'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const ciz = (el: React.ReactElement) => renderToStaticMarkup(el)
const mum = (date: string, close: number, high = close, low = close): OHLCVCandle => ({ date, open: close, high, low, close, volume: 1e6 })

const SINEMATIK = [
  'components/new/bugun/sinematik/SinematikBugun.tsx',
  'components/new/bugun/sinematik/Kahraman.tsx',
  'components/new/bugun/sinematik/AltSerit.tsx',
  'components/new/bugun/sinematik/SeritSutunlari.tsx',
]

// ── useGenisEkran (S-4) ─────────────────────────────────────────────────────
describe('useGenisEkran: null / true / false', () => {
  function sahtePencere(baslangic: boolean) {
    const dinleyiciler = new Set<() => void>()
    const mq = {
      matches: baslangic,
      addEventListener: (_: 'change', f: () => void) => { dinleyiciler.add(f) },
      removeEventListener: (_: 'change', f: () => void) => { dinleyiciler.delete(f) },
    }
    const sorgular: string[] = []
    return {
      pencere: { matchMedia: (q: string) => { sorgular.push(q); return mq } },
      degistir: (v: boolean) => { mq.matches = v; for (const f of dinleyiciler) f() },
      dinleyiciler, sorgular,
    }
  }
  it('sorgu lg (1024 px); ilk değer hemen true/false bildirilir', () => {
    assert.equal(GENIS_EKRAN_SORGUSU, '(min-width: 1024px)')
    const p = sahtePencere(true)
    const gelen: boolean[] = []
    genisEkranAboneligi(p.pencere, (v) => gelen.push(v))
    assert.deepEqual(p.sorgular, ['(min-width: 1024px)'])
    assert.deepEqual(gelen, [true])
    const q = sahtePencere(false)
    const gelen2: boolean[] = []
    genisEkranAboneligi(q.pencere, (v) => gelen2.push(v))
    assert.deepEqual(gelen2, [false])
  })
  it('değişimi izler; kapatınca dinleyici kalmaz', () => {
    const p = sahtePencere(false)
    const gelen: boolean[] = []
    const kapat = genisEkranAboneligi(p.pencere, (v) => gelen.push(v))
    p.degistir(true)
    p.degistir(false)
    assert.deepEqual(gelen, [false, true, false])
    kapat()
    assert.equal(p.dinleyiciler.size, 0)
  })
  it('sunucu çiziminde (efekt yok) değer null', () => {
    function Yazici() {
      const g = useGenisEkran()
      return createElement('span', null, g === null ? 'null' : String(g))
    }
    assert.equal(metin(ciz(createElement(Yazici))), 'null')
  })
  it('GenelSekmesi ortak hook’u kullanır; yerel matchMedia kopyası yok', () => {
    const t = kod('components/new/hisse/GenelSekmesi.tsx')
    assert.match(t, /useGenisEkran\(\)/)
    assert.ok(!/matchMedia/.test(t))
  })
})

// ── İstek planı: mobilde 15m yok, Radarım 3 ────────────────────────────────
describe('istek planı (S-4)', () => {
  it('null → plan yok; mobil → 15m yok, Radarım 3; masaüstü → 15m, Radarım 5', () => {
    assert.equal(bugunIstekPlani(null), null)
    assert.deepEqual(bugunIstekPlani(false), { gunIci: false, radarAdet: 3 })
    assert.deepEqual(bugunIstekPlani(true), { gunIci: true, radarAdet: 5 })
    assert.deepEqual(RADAR_ADET, { mobil: 3, genis: 5 })
  })
  const t = kod('components/new/BugunScreen.tsx')
  it('BugunScreen: 15 dk ucu tek sabit, yalnız plan.gunIci iken ve bir kez istenir', () => {
    assert.equal((t.match(/\/api\/ohlcv\?symbol=XU100&tf=15m/g) ?? []).length, 1)
    assert.match(t, /plan\?\.gunIci/)
    assert.match(t, /gunIciIstendi/)
  })
  it('BugunScreen: takip fiyatları plan.radarAdet kadar; plan yokken istek yok', () => {
    assert.match(t, /slice\(0, plan\.radarAdet\)/)
    assert.match(t, /if \(!plan\) return/)
    assert.match(t, /takipSatirlari\([^)]*plan\.radarAdet\)/)
  })
  it('masaüstü ağacı next/dynamic; CSS ile iki ağaç yok; null iken yerleşim çizilmez', () => {
    assert.match(t, /dynamic\(\s*\(\) => import\('\.\/bugun\/sinematik\/SinematikBugun'\)/)
    assert.ok(!/hidden lg:block/.test(t))
    assert.match(t, /genis === null/)
    for (const d of SINEMATIK) assert.ok(!/hidden lg:block/.test(kod(d)), d)
  })
})

// ── Breadth süzgeci ─────────────────────────────────────────────────────────
describe('breadth (müdür kararı): yalnız son mumu veriGunu olanlar', () => {
  const satirlar = [
    { changePercent: 1.2, sonMum: '2026-12-31' },
    { changePercent: 0.4, sonMum: '2026-12-31' },
    { changePercent: -2, sonMum: '2026-12-31' },
    { changePercent: 0, sonMum: '2026-12-31' },
    { changePercent: 3, sonMum: '2026-12-30' }, // eski gün: sayılmaz
    { changePercent: null, sonMum: '2026-12-31' }, // değişim yok: sayılmaz
    { changePercent: 900, sonMum: '2026-12-31' }, // veri hatası sınırı: sayılmaz
    { changePercent: -1, sonMum: null }, // mum günü bilinmiyor: sayılmaz
  ]
  it('sayım ve dışarıda kalan', () => {
    assert.deepEqual(breadthHesapla(satirlar, '2026-12-31'), { up: 2, down: 1, flat: 1, total: 4, disarida: 4, gun: '2026-12-31' })
  })
  it('veriGunu yok → null; hiç satır sayılmadıysa total 0', () => {
    assert.equal(breadthHesapla(satirlar, null), null)
    assert.deepEqual(breadthHesapla([{ changePercent: 1, sonMum: '2026-12-30' }], '2026-12-31'), { up: 0, down: 0, flat: 0, total: 0, disarida: 1, gun: '2026-12-31' })
  })
  it('gösterim "N artıda · M ekside · K yatay / toplam" + dışarıda kalan notu', () => {
    const b: Breadth = { up: 359, down: 217, flat: 27, total: 603, disarida: 7, gun: '2026-12-31' }
    assert.equal(breadthMetni(b), '359 artıda · 217 ekside · 27 yatay / 603')
    assert.match(breadthNotu(b)!, /7 hisse sayılmadı/)
    assert.match(breadthNotu(b)!, /31 Ara/)
    assert.ok(!/sayılmadı/.test(breadthNotu({ ...b, disarida: 0 })!))
    assert.equal(breadthMetni(null), null)
    assert.equal(breadthMetni({ ...b, total: 0 }), null)
  })
  it('/api/bugun: breadth ayrı sorguda (candles_json->-1), hata tarama yanıtını düşürmez', () => {
    const r = kod('app/api/bugun/route.ts')
    assert.match(r, /candles_json->-1->>date/)
    assert.match(r, /breadthYanitindan\(/) // A1 DÜZELT: ham yanıt → breadthHesapla tek yardımcıda
    assert.match(r, /\bbreadth,\n/)
  })
})

// ── Kahraman: tazelik ve bayat soluklaşma ───────────────────────────────────
describe('kahraman görünümü', () => {
  const seri = [mum('2026-12-29', 11600), mum('2026-12-30', 11748.3), mum('2026-12-31', 11842.3, 11900, 11700)]
  const aksam = new Date('2026-12-31T19:00:00+03:00')
  it('değer, değişim, puan, gün içi aralık, kapanış tazeliği', () => {
    const k = kahramanGorunumu({ durum: 'hazir', mumlar: seri, alindi: aksam, an: aksam, veriBayat: false })
    assert.equal(k.durum, 'tamam')
    assert.equal(k.deger, 11842.3)
    assert.ok(Math.abs(k.chg! - ((11842.3 - 11748.3) / 11748.3) * 100) < 1e-9)
    assert.ok(Math.abs(k.puan! - 94) < 1e-9)
    assert.deepEqual(k.aralik, { dusuk: 11700, yuksek: 11900 })
    assert.equal(k.tazelik, '31 Ara kapanışı · Yahoo · gecikmeli olabilir')
    assert.equal(k.bayat, false)
    assert.equal(puanMetni(k.puan), '+94,00 puan')
    assert.deepEqual(rakamParcalari(11842.3), { tam: '11.842', kesir: ',30' })
  })
  it('seans içi ve seans sonu metinleri', () => {
    const seans = new Date('2026-12-31T14:05:00+03:00')
    assert.match(kahramanGorunumu({ durum: 'hazir', mumlar: seri, alindi: seans, an: seans, veriBayat: false }).tazelik!, /seans içi · 14:05 alındı · Yahoo · ~15 dk gecikmeli/)
    const sonu = new Date('2026-12-31T18:20:00+03:00')
    assert.match(kahramanGorunumu({ durum: 'hazir', mumlar: seri, alindi: sonu, an: sonu, veriBayat: false }).tazelik!, /kapanış henüz kesinleşmedi/)
  })
  it('bayat: son mum son işlem gününden eski ya da veriBayat', () => {
    const sonra = new Date('2027-01-05T19:00:00+03:00')
    const eski = kahramanGorunumu({ durum: 'hazir', mumlar: seri, alindi: sonra, an: sonra, veriBayat: false })
    assert.equal(eski.bayat, true)
    assert.equal(eski.bayatNedeni, 'son kayıt 31 Ara')
    const tarama = kahramanGorunumu({ durum: 'hazir', mumlar: seri, alindi: aksam, an: aksam, veriBayat: true })
    assert.equal(tarama.bayat, true)
  })
  it('hata / boş / aralıksız mum', () => {
    assert.equal(kahramanGorunumu({ durum: 'hata', mumlar: [], alindi: null, an: aksam, veriBayat: false }).durum, 'hata')
    assert.equal(kahramanGorunumu({ durum: 'hazir', mumlar: [], alindi: aksam, an: aksam, veriBayat: false }).durum, 'yok')
    const duz = kahramanGorunumu({ durum: 'hazir', mumlar: [mum('2026-12-30', 1), mum('2026-12-31', 2)], alindi: aksam, an: aksam, veriBayat: false })
    assert.equal(duz.aralik, null)
  })
  it('arka plan serisi: son gün 15 dk; < 2 nokta → null', () => {
    const t = (iso: string, c: number) => ({ date: Date.parse(iso) / 1000, open: c, high: c, low: c, close: c, volume: 1 }) as unknown as OHLCVCandle
    const s = kahramanSerisi([t('2026-12-30T15:00:00Z', 1), t('2026-12-31T07:00:00Z', 2), t('2026-12-31T07:15:00Z', 3)], '2026-12-31')
    assert.deepEqual(s?.degerler, [2, 3])
    assert.equal(s?.etiket, 'BIST 100 · 31 Ara gün içi, 15 dk')
    assert.equal(kahramanSerisi([t('2026-12-31T07:00:00Z', 2)], '2026-12-31'), null)
    assert.equal(kahramanSerisi([], '2026-12-31'), null)
  })
})

describe('kahraman üst satırları', () => {
  it('uzun tarih (İstanbul) ve durum satırı', () => {
    assert.equal(uzunTarih(new Date('2026-12-31T22:30:00Z')), 'Cuma, 1 Ocak 2027')
    assert.equal(uzunTarih(new Date('2026-12-31T16:00:00Z')), 'Perşembe, 31 Aralık 2026')
    assert.equal(kahramanDurumSatiri('BIST kapalı', '2026-12-31'), 'BIST kapalı · veri günü 31 Ara · gecikmeli olabilir')
    assert.equal(kahramanDurumSatiri('Hafta sonu', null), 'Hafta sonu · gecikmeli olabilir')
  })
})

// ── Kahraman render ─────────────────────────────────────────────────────────
function kahramanProps(over: Partial<Parameters<typeof Kahraman>[0]> = {}): Parameters<typeof Kahraman>[0] {
  const aksam = new Date('2026-12-31T19:00:00+03:00')
  return {
    selam: 'İyi akşamlar', ad: 'Ayşe', tarihSatiri: 'Perşembe, 31 Aralık 2026', durumSatiri: 'BIST kapalı · veri günü 31 Ara · gecikmeli olabilir',
    endeks: kahramanGorunumu({ durum: 'hazir', mumlar: [mum('2026-12-30', 11748.3), mum('2026-12-31', 11842.3, 11900, 11700)], alindi: aksam, an: aksam, veriBayat: false }),
    seri: null,
    ozetDurum: 'hazir', ozet: '31 Ara işlem gününde hisselerin %60’ı artıda kapandı.', ozetNotu: 'Tarama özeti · gün sonu, 31 Ara',
    bist30: { ad: 'BIST 30', durum: 'tamam', deger: 13245.12, chg: 0.98, not: 'Yahoo · 31 Ara kapanış', kaynak: 'Yahoo', tarih: '2026-12-31' },
    usd: { ad: 'USD/TRY', durum: 'tamam', deger: 35.32, chg: 0.12, not: 'Yahoo · 31 Ara · 19:00’da alındı, gecikmeli olabilir', kaynak: 'Yahoo', tarih: '2026-12-31' },
    breadth: { durum: 'hazir', veri: { up: 359, down: 217, flat: 27, total: 603, disarida: 7, gun: '2026-12-31' }, zaman: 'gün sonu, 31 Ara' },
    ...over,
  }
}

describe('Kahraman render', () => {
  it('PİYASA NABZI, selam+ad, dev rakam, değişim+puan+aralık, tazelik, özet, kutular, aşağı kaydır, gözlem notu', () => {
    const h = ciz(createElement(Kahraman, kahramanProps()))
    const m = metin(h)
    for (const s of ['Piyasa nabzı', 'İyi akşamlar Ayşe', '11.842', ',30', '+94,00 puan', 'gün içi 11.700 – 11.900', '31 Ara kapanışı · Yahoo · gecikmeli olabilir',
      '31 Ara işlem gününde', 'BIST 30', '13.245,12', 'Yahoo · 31 Ara kapanış', 'USD/TRY', '19:00’da alındı', '359 artıda · 217 ekside · 27 yatay / 603',
      '7 hisse sayılmadı', 'Aşağı kaydır', 'Gözlem akışı · al/sat önerisi değil', 'BIST kapalı · veri günü 31 Ara · gecikmeli olabilir']) {
      assert.ok(m.includes(s), `eksik: ${s}`)
    }
    assert.match(h, /min-h-\[calc\(100svh-64px\)\]/)
  })
  it('yasak öğeler yok: gram altın, "Şu an", "AI" etiketi, sayma animasyonu', () => {
    const m = metin(ciz(createElement(Kahraman, kahramanProps())))
    assert.ok(!/gram altın/i.test(m))
    assert.ok(!/Şu an\b/.test(m))
    assert.ok(!/\bAI\b/.test(m))
    for (const d of SINEMATIK) assert.ok(!/requestAnimationFrame|animate-ping|countUp|useSpring/.test(kod(d)), d)
  })
  it('bayat: dev rakam soluk; "bayat" etiketi değişim yüzdesiyle aynı boyutta', () => {
    const sonra = new Date('2027-01-05T19:00:00+03:00')
    const endeks = kahramanGorunumu({ durum: 'hazir', mumlar: [mum('2026-12-30', 11748.3), mum('2026-12-31', 11842.3)], alindi: sonra, an: sonra, veriBayat: false })
    const h = ciz(createElement(Kahraman, kahramanProps({ endeks })))
    const rakam = h.match(/<p[^>]*data-dev-rakam="[^"]*"[^>]*>/)?.[0] ?? ''
    assert.match(rakam, /data-dev-rakam="bayat"/)
    assert.match(rakam, /opacity-45/)
    const boyut = (isaret: string) => h.match(new RegExp(`<[a-z]+[^>]*${isaret}[^>]*class="([^"]*)"|<[a-z]+[^>]*class="([^"]*)"[^>]*${isaret}`))
    const degisim = boyut('data-degisim=""')
    const bayat = boyut('data-bayat=""')
    assert.ok(degisim && bayat, 'iki öğe de var')
    const sinif = (mt: RegExpMatchArray) => (mt[1] ?? mt[2] ?? '').split(/\s+/).find((c) => /^text-\[\d+px\]$|^lg:text-|^text-\[clamp/.test(c))
    assert.equal(sinif(bayat!), sinif(degisim!))
    assert.match(metin(h), /bayat · son kayıt 31 Ara/)
    const taze = ciz(createElement(Kahraman, kahramanProps()))
    assert.match(taze, /data-dev-rakam="taze"/)
    assert.ok(!/data-bayat=""/.test(taze))
  })
  it('XU100 hata → "BIST 100 şu an alınamadı" (büyük 0 / — yok); /api/bugun hata → özet hata metni, rakam kalır', () => {
    const hata = metin(ciz(createElement(Kahraman, kahramanProps({ endeks: kahramanGorunumu({ durum: 'hata', mumlar: [], alindi: null, an: null, veriBayat: false }) }))))
    assert.match(hata, /BIST 100 şu an alınamadı/)
    const ozetHata = metin(ciz(createElement(Kahraman, kahramanProps({ ozetDurum: 'hata', ozet: null, breadth: { durum: 'hata', veri: null, zaman: null } }))))
    assert.match(ozetHata, /Günün özeti şu an alınamadı/)
    assert.match(ozetHata, /11\.842/)
    assert.match(ozetHata, /Artıda \/ ekside şu an alınamadı/i)
  })
  it('arka plan grafiği yalnız seri varken; etiketli', () => {
    const yok = ciz(createElement(Kahraman, kahramanProps()))
    assert.ok(!/data-kahraman-grafik/.test(yok))
    const var_ = ciz(createElement(Kahraman, kahramanProps({ seri: { degerler: [1, 2, 3, 2], gun: '2026-12-31', etiket: 'BIST 100 · 31 Ara gün içi, 15 dk', dusuk: 1, yuksek: 3 } })))
    assert.match(var_, /data-kahraman-grafik/)
    assert.match(metin(var_), /BIST 100 · 31 Ara gün içi, 15 dk/)
  })
})

// ── Alt şerit ───────────────────────────────────────────────────────────────
const SATIR = (sym: string) => ({ sym, fiyat: 100, chg: 1.2, spark: [1, 2, 3], aciklama: 'kapanış 31 Ara', tarih: '2026-12-31', bayat: null, cip: null })

describe('alt şerit', () => {
  it('Radarım masaüstünde 5 satır; satırda tarih; oturum yoksa giriş bağlantısı', () => {
    const h = ciz(createElement(RadarSutunu, { durum: 'hazir', satirlar: ['THYAO', 'ASELS', 'GARAN', 'TUPRS', 'BIMAS'].map(SATIR), toplam: 7 }))
    assert.equal((h.match(/<li[\s>]/g) ?? []).length, 5)
    assert.match(metin(h), /kapanış 31 Ara/)
    assert.match(metin(h), /Tümünü gör/)
    const yok = metin(ciz(createElement(RadarSutunu, { durum: 'yok', satirlar: [], toplam: 0 })))
    assert.match(yok, /Takip listesi için giriş yap/)
    assert.match(metin(ciz(createElement(RadarSutunu, { durum: 'hata', satirlar: [], toplam: 0 }))), /şu an alınamadı/)
    assert.match(metin(ciz(createElement(RadarSutunu, { durum: 'hazir', satirlar: [], toplam: 0 }))), /Takip listen boş/)
  })
  it('Portföy kutusu: "bugün" ve "maliyete göre" ayrı etiket; maliyeti bilinmeyen pozisyon varsa maliyete göre yazılmaz', () => {
    const seriler = { THYAO: [{ tarih: '2026-12-30', kapanis: 100 }, { tarih: '2026-12-31', kapanis: 110 }] }
    const kart = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 10, alis_fiyati: 80 }], { seriler, sonTarih: { THYAO: '2026-12-31' }, alindi: '2026-12-31T16:00:00Z' })!
    assert.ok(kart.maliyet && Math.abs(kart.maliyet.pct - 37.5) < 1e-9)
    const m = metin(ciz(createElement(PortfoyKutusu, { durum: 'hazir', kart })))
    assert.match(m, /bugün/)
    assert.match(m, /maliyete göre/)
    assert.match(m, /\+%37,5/)
    const eksik = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 10, alis_fiyati: null }], { seriler, sonTarih: { THYAO: '2026-12-31' }, alindi: '2026-12-31T16:00:00Z' })!
    assert.equal(eksik.maliyet, null)
  })
  it('Bilançolar: başlıkta kaynak, her satırda "tahmini"', () => {
    const b = [
      { sym: 'GARAN', ts: 1, date: '5 Oca', note: 'Tahmini tarih' },
      { sym: 'TUPRS', ts: 2, date: '8 Oca', note: 'Tahmini tarih' },
    ]
    const m = metin(ciz(createElement(BilancoSutunu, { durum: 'hazir', bilancolar: b, bilancoDurum: 'hazir' })))
    assert.equal(BILANCO_SUTUN.kaynak, "Kaynak: Yahoo tahmini; kesin tarih KAP'ta")
    assert.ok(m.includes("Kaynak: Yahoo tahmini; kesin tarih KAP'ta"))
    assert.equal((m.match(/\btahmini\b/g) ?? []).length, 1 + 2)
    assert.ok(!/açıklama bekleniyor/.test(m))
    assert.match(metin(ciz(createElement(BilancoSutunu, { durum: 'hazir', bilancolar: null, bilancoDurum: 'hata' }))), /şu an alınamadı/)
  })
  it('Gözlemler sütun notu: gün sonu taraması · tarih; seans içi/bayat taramaNotu', () => {
    assert.equal(gozlemSutunNotu('gün sonu, 31 Ara', 'kapali', '2026-12-31', false), 'gün sonu taraması · 31 Ara')
    assert.equal(gozlemSutunNotu('seans içi tarama 14:05, gecikmeli', 'seans', '2026-12-31', false), 'seans içi tarama 14:05, gecikmeli')
    assert.equal(gozlemSutunNotu('tarama verisi 25 Ara · bayat, beklenen veri günü 30 Ara', 'kapali', '2026-12-25', true), 'tarama verisi 25 Ara · bayat, beklenen veri günü 30 Ara')
  })
  it('AltSerit: portföy kutusu oturum yokken çizilmez; dört sütun başlığı', () => {
    const ortak = {
      radar: { durum: 'yok' as const, satirlar: [], toplam: 0 },
      gozlem: { durum: 'hazir' as const, gozlemler: [], not: null, tarama: 'kapali' as const, hacimOlcumu: 'olculdu' as const },
      sektor: { durum: 'hazir' as const, sektorler: [], not: null },
      bilanco: { durum: 'hazir' as const, bilancolar: [], bilancoDurum: 'hazir' as const },
    }
    const m = metin(ciz(createElement(AltSerit, { ...ortak, portfoy: null })))
    for (const s of ['Radarım', 'Gözlemler', 'Sektörler', 'Bilançolar']) assert.ok(m.includes(s), s)
    assert.ok(!/Portföyün/.test(m))
  })
})

// ── Dosya kuralları ─────────────────────────────────────────────────────────
describe('dosya kuralları', () => {
  it('yeni dosyalar K2 listesinde, K2 yasak kalıpları yok, ≤ 400 satır, yasak kelime yok', () => {
    for (const d of [...SINEMATIK, 'lib/bugun/sinematik.ts', 'lib/use-genis-ekran.ts']) {
      const t = oku(d)
      assert.ok(t.split('\n').length <= 400, `${d} satır`)
      assert.equal(taraYasakKelime(t, d).length, 0, d)
    }
    for (const d of SINEMATIK) {
      assert.ok(K2_DOSYALAR.includes(d), d)
      kod(d).split('\n').forEach((s, i) => { for (const k of K2_YASAK_KALIPLAR) assert.ok(!k.test(s), `${d}:${i + 1} ${k}`) })
    }
  })
  it('feragat ve gözlem notu masaüstü ağacında', () => {
    const t = kod('components/new/bugun/sinematik/SinematikBugun.tsx')
    assert.match(t, /<YasalFeragat/)
    assert.match(t, /<PiyasadaBugun/)
  })
})
