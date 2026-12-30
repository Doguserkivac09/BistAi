/**
 * K1 Faz 2 — Bugün ekranı (docs/specs/2026-12-27-tasarim-k1.md; kullanıcı kararı 2 "C seçeneği",
 * onaylı görsel docs/tasarim/2026-12-k1/01-bugun-c.png).
 *
 * Saf hesaplar (`lib/bugun/gorunum.ts`, `lib/bugun-ozet.ts`), bölüm bileşenlerinin hata/boş/dolu
 * durumları (render) ve kaynak bağlantıları (K1 dosya listesi, akıllı para noktası yok, gizli
 * özellikler yok).
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { buildOzet, ESIK, type ScanRow } from '../bugun-ozet'
import { buildSummary, summaryParcalari, type OzetZamani } from '../ozet-cumlesi/bugun'
import {
  bugunPortfoyKarti, takipSatirlari, goreceZaman, gundemSec, hacimKatiMetni, tlHacimMetni,
  bugunUstSatiri, baslikVeOzet, eskiVeriGunu,
} from '../bugun/gorunum'
import { K1_METINLERI } from '../k1-metinleri'
import { K1_DOSYALAR } from '../k1-dosyalar'
import { K2_DOSYALAR, K2_YASAK_KALIPLAR, k2EkraniMi } from '../k2'
import { k1EkraniMi } from '../k1-ekranlar'
import type { KapanisNoktasi } from '../toplu-kapanis'
import { PortfoyBolumu } from '../../components/new/bugun/PortfoyBolumu'
import { Radarim } from '../../components/new/bugun/Radarim'
import { PiyasadaBugun } from '../../components/new/bugun/PiyasadaBugun'
import { GozlemlerBolumu, BilancolarBolumu } from '../../components/new/bugun/GozlemBolumleri'

// tsx klasik JSX dönüşümü: bileşen dosyaları React'i içe aktarmıyor (piyasa-k1.test.ts ile aynı).
;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
/** Yorumlar çıkarılmış kaynak (açıklama yorumları yasak kelimeyi anlatabilir; kod/metin taşımamalı). */
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

function r(over: Partial<ScanRow> & { sembol: string }): ScanRow {
  return { changePercent: 0.5, lastClose: 100, lastVolume: 1_000_000, relVol5: 1, pct52wHigh: -10, sector: 'banka', ...over }
}

/** Ardışık hafta içi kapanışlar; son gün `son`. */
function seri(son: string, kapanislar: number[]): KapanisNoktasi[] {
  const gunler: string[] = []
  for (let t = Date.parse(`${son}T12:00:00Z`); gunler.length < kapanislar.length; t -= 86_400_000) {
    const g = new Date(t).getUTCDay()
    if (g !== 0 && g !== 6) gunler.unshift(new Date(t).toISOString().slice(0, 10))
  }
  return kapanislar.map((kapanis, i) => ({ tarih: gunler[i]!, kapanis }))
}

const Z: OzetZamani = { veriGunu: '2026-12-22', taramaDurumu: 'kapali', taramaSaati: null, kapanis: 'kapali', sonIslemGunu: '2026-12-22' }
const E = (chg: number) => ({ chg, tarih: '2026-12-22' })
/** bugunPortfoyKarti girdisi (sonTarih seriden). */
const F = (seriler: Record<string, KapanisNoktasi[]>, alindi: string) => ({
  seriler, alindi, sonTarih: Object.fromEntries(Object.entries(seriler).map(([k, v]) => [k, v.at(-1)!.tarih])),
})

// 22 Ara 2026 Salı 19:00 TSİ — kapanış oturmuş; 23 Ara 14:00 seans içi; 27 Ara Pazar.
const KAPANIS_SONRASI = new Date('2026-12-22T19:00:00+03:00')
const SEANS_ICI = new Date('2026-12-23T14:00:00+03:00')
const PAZAR = new Date('2026-12-27T11:00:00+03:00')

describe('bugun-ozet: hacmi olağan dışı artanlar (relVol5)', () => {
  it('5 günlük ortalamaya göre hacim katına göre sıralanır; fiyat yönünden bağımsız', () => {
    const o = buildOzet([
      r({ sembol: 'A', relVol5: 3.4, changePercent: 4.1 }),
      r({ sembol: 'B', relVol5: 2.9, changePercent: -2.6 }),
      r({ sembol: 'C', relVol5: 5.0, changePercent: 0.2 }),
      r({ sembol: 'D', relVol5: 1.2, changePercent: 9 }),
    ])
    assert.deepEqual(o.hacimliler.map((x) => x.sym), ['C', 'A', 'B'])
    assert.equal(o.hacimliler[2]!.chg, -2.6)
  })
  it(`eşik ${ESIK.hacimKati} kat; altı "olağan dışı" sayılmaz, relVol5 bilinmeyen girmez`, () => {
    const o = buildOzet([r({ sembol: 'A', relVol5: ESIK.hacimKati - 0.01 }), r({ sembol: 'B', relVol5: null })])
    assert.equal(o.hacimliler.length, 0)
  })
  it('likit olmayan ve veri hatalı satır girmez', () => {
    const o = buildOzet([
      r({ sembol: 'SIG', relVol5: 9, lastClose: 1, lastVolume: 1000 }),
      r({ sembol: 'BOZUK', relVol5: 9, changePercent: 400 }),
    ])
    assert.equal(o.hacimliler.length, 0)
  })
})

describe('bugun-ozet: summaryParcalari', () => {
  it('buildSummary parçaların birleşimi; parçalar ayrı cümle', () => {
    const rows = Array.from({ length: 60 }, (_, i) => r({ sembol: `S${i}`, changePercent: i % 3 === 0 ? -1 : 1, sector: ['banka', 'holding', 'enerji'][i % 3]! }))
    const o = buildOzet(rows)
    const p = summaryParcalari(o, E(0.8), Z)
    assert.ok(p.length >= 2)
    assert.equal(p.join(' '), buildSummary(o, E(0.8), Z))
    assert.match(p[0]!, /^BIST 100/)
  })
  it('veri yoksa boş dizi', () => {
    assert.deepEqual(summaryParcalari(buildOzet([]), null, Z), [])
  })
})

describe('Bugün başlığı', () => {
  it('ilk parça başlık, kalanı özet; parça yoksa "Bugün"', () => {
    assert.deepEqual(baslikVeOzet(['BIST 100 %0,8 yükselişte.', "Hisselerin %62'si artıda."], null), {
      baslik: 'BIST 100 %0,8 yükselişte.', ozet: "Hisselerin %62'si artıda.",
    })
    assert.deepEqual(baslikVeOzet(['Tek cümle.'], null), { baslik: 'Tek cümle.', ozet: null })
    assert.deepEqual(baslikVeOzet(undefined, 'Eski yanıt özeti.'), { baslik: 'Bugün', ozet: 'Eski yanıt özeti.' })
    assert.deepEqual(baslikVeOzet([], null), { baslik: 'Bugün', ozet: null })
  })
  it('üst satır: tarih (TSİ) + borsa durumu; eski tarama günü yazılır', () => {
    assert.equal(bugunUstSatiri(KAPANIS_SONRASI, 'BIST kapalı', null), 'Bugün · 22 Aralık · BIST kapalı')
    assert.equal(bugunUstSatiri(PAZAR, 'Hafta sonu', '2026-12-25'), 'Bugün · 27 Aralık · Hafta sonu · veriler 25 Ara')
    assert.equal(bugunUstSatiri(new Date('2026-12-22T22:30:00Z'), null, null), 'Bugün · 23 Aralık')
  })
  it('eskiVeriGunu: tarama günü bugün değilse o gün, bugünse null', () => {
    assert.equal(eskiVeriGunu('2026-12-25', PAZAR), '2026-12-25')
    assert.equal(eskiVeriGunu('2026-12-22', KAPANIS_SONRASI), null)
    assert.equal(eskiVeriGunu(null, PAZAR), null)
  })
  it('özet cümle "AI" etiketi ve gözlem çerçevesi metni', () => {
    assert.equal(K1_METINLERI.bugun.gozlemCercevesi, 'Aşağıdakiler gözlemdir: ne olduğunu ve neyle kıyaslandığını yazar, yön tahmini yapmaz.')
    assert.ok(!/\bAI\b/.test(JSON.stringify(K1_METINLERI.bugun)))
  })
})

describe('Portföyün kartı (bugunPortfoyKarti)', () => {
  const alindi = KAPANIS_SONRASI.toISOString()
  const seriler = {
    THYAO: seri('2026-12-22', [300, 305]),
    ASELS: seri('2026-12-22', [70, 69.3]),
    GARAN: seri('2026-12-22', [140, 140.56]),
  }
  it('değer, önceki işlem gününe göre değişim, en çok artan/düşen', () => {
    const k = bugunPortfoyKarti([
      { sembol: 'THYAO', miktar: 10, alis_fiyati: 250 },
      { sembol: 'THYAO.IS', miktar: 10, alis_fiyati: 260 },
      { sembol: 'ASELS', miktar: 100, alis_fiyati: 50 },
      { sembol: 'GARAN', miktar: 50, alis_fiyati: 100 },
    ], F(seriler, alindi))!
    assert.equal(k.deger, 20 * 305 + 100 * 69.3 + 50 * 140.56)
    const prev = 20 * 300 + 100 * 70 + 50 * 140
    assert.ok(Math.abs(k.gunluk!.kar - (k.deger - prev)) < 1e-6)
    assert.ok(Math.abs(k.gunluk!.pct - ((k.deger - prev) / prev) * 100) < 1e-9)
    assert.equal(k.gunluk!.tarih, '2026-12-22')
    assert.equal(k.gunluk!.etiket, 'son işlem günü (22 Ara)')
    assert.equal(k.enCokArtan!.sym, 'THYAO')
    assert.equal(k.enCokDusen!.sym, 'ASELS')
    assert.equal(k.toplamPozisyon, 3)
    assert.equal(k.fiyatliPozisyon, 3)
    assert.equal(k.gunluk!.kapsam, 3)
  })
  it('seans içinde bugünün mumu → "bugün, gecikmeli"', () => {
    const k = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 1 }], F({ THYAO: seri('2026-12-23', [300, 303]) }, SEANS_ICI.toISOString()))!
    assert.equal(k.gunluk!.etiket, 'bugün, gecikmeli')
  })
  it('önceki kapanışı olmayan sembol günlük değişimi şişirmez (kapsam dışı kalır)', () => {
    const k = bugunPortfoyKarti([
      { sembol: 'THYAO', miktar: 10 },
      { sembol: 'YENI', miktar: 1000 },
    ], F({ THYAO: seri('2026-12-22', [300, 303]), YENI: seri('2026-12-22', [50]) }, alindi))!
    assert.ok(Math.abs(k.gunluk!.pct - 1) < 1e-9)
    assert.equal(k.gunluk!.kapsam, 1)
    assert.equal(k.fiyatliPozisyon, 2)
  })
  it('fiyatı alınamayan pozisyon değere girmez, eksik listesinde', () => {
    const k = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 10 }, { sembol: 'YOK', miktar: 5 }], F({ THYAO: seri('2026-12-22', [300, 303]) }, alindi))!
    assert.equal(k.deger, 3030)
    assert.deepEqual(k.eksik, ['YOK'])
  })
  it('tek pozisyonda en çok artan/düşen gösterilmez; hepsi artıdaysa "düşen" yok', () => {
    const tek = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 10 }], F({ THYAO: seri('2026-12-22', [300, 303]) }, alindi))!
    assert.equal(tek.enCokArtan, null)
    assert.equal(tek.enCokDusen, null)
    const art = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 1 }, { sembol: 'GARAN', miktar: 1 }], F({ THYAO: seri('2026-12-22', [300, 303]), GARAN: seri('2026-12-22', [100, 100.5]) }, alindi))!
    assert.equal(art.enCokArtan!.sym, 'THYAO')
    assert.equal(art.enCokDusen, null)
  })
  it('pozisyon yoksa null; hiç fiyat yoksa değer null', () => {
    assert.equal(bugunPortfoyKarti([], F({}, alindi)), null)
    const k = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 1 }], F({}, alindi))!
    assert.equal(k.deger, null)
    assert.equal(k.gunluk, null)
  })
})

describe('Takip listen satırları (takipSatirlari)', () => {
  const s = { THYAO: seri('2026-12-22', Array.from({ length: 25 }, (_, i) => 280 + i)), ASELS: seri('2026-12-22', [70, 69]) }
  it('ilk 3 sembol, sıra korunur; fiyat son kapanış, sparkline son 20 kapanış', () => {
    const t = takipSatirlari(['THYAO', 'ASELS', 'GARAN', 'AKBNK'], s, KAPANIS_SONRASI.toISOString())
    assert.deepEqual(t.map((x) => x.sym), ['THYAO', 'ASELS', 'GARAN'])
    assert.equal(t[0]!.fiyat, 304)
    assert.equal(t[0]!.spark.length, 20)
    assert.ok(Math.abs(t[1]!.chg! - ((69 - 70) / 70) * 100) < 1e-9)
    assert.equal(t[0]!.aciklama, 'kapanış 22 Ara')
  })
  it('fiyatı alınamayan sembol: fiyat ve değişim null, açıklama dürüst', () => {
    const t = takipSatirlari(['GARAN'], s, KAPANIS_SONRASI.toISOString())
    assert.equal(t[0]!.fiyat, null)
    assert.equal(t[0]!.chg, null)
    assert.equal(t[0]!.aciklama, 'fiyat alınamadı')
  })
  it('son iki kapanış ardışık işlem günü değilse değişim yok', () => {
    const t = takipSatirlari(['X'], { X: [{ tarih: '2026-12-15', kapanis: 10 }, { tarih: '2026-12-22', kapanis: 11 }] }, KAPANIS_SONRASI.toISOString())
    assert.equal(t[0]!.chg, null)
  })
  it('seans içinde bugünün mumu → "seans içi, gecikmeli"', () => {
    const t = takipSatirlari(['X'], { X: seri('2026-12-23', [10, 11]) }, SEANS_ICI.toISOString())
    assert.equal(t[0]!.aciklama, 'seans içi, gecikmeli')
  })
})

describe('biçim yardımcıları', () => {
  it('hacim katı ve TL hacim', () => {
    assert.equal(hacimKatiMetni(3.44), '3,4×')
    assert.equal(hacimKatiMetni(null), '—')
    assert.equal(tlHacimMetni(14_230_000_000), '14,2 mr ₺')
    assert.equal(tlHacimMetni(850_400_000), '850 mn ₺')
    assert.equal(tlHacimMetni(12_345), '12.345 ₺')
  })
  it('göreli zaman', () => {
    const an = new Date('2026-12-22T19:00:00+03:00')
    assert.equal(goreceZaman('2026-12-22T18:59:40+03:00', an), 'az önce')
    assert.equal(goreceZaman('2026-12-22T18:25:00+03:00', an), '35 dk önce')
    assert.equal(goreceZaman('2026-12-22T17:00:00+03:00', an), '2 saat önce')
    assert.equal(goreceZaman('2026-12-21T12:00:00+03:00', an), 'dün')
    assert.equal(goreceZaman('2026-12-19T12:00:00+03:00', an), '3 gün önce')
    assert.equal(goreceZaman('bozuk', an), null)
  })
  it('gündem: son 7 gün, yeniden eskiye, ilk 2', () => {
    const an = new Date('2026-12-22T19:00:00+03:00')
    const h = [
      { baslik: 'eski', tarih: '2026-12-10T10:00:00+03:00' },
      { baslik: 'b', tarih: '2026-12-22T10:00:00+03:00' },
      { baslik: 'a', tarih: '2026-12-22T17:00:00+03:00' },
      { baslik: 'c', tarih: '2026-12-21T10:00:00+03:00' },
      { baslik: 'bozuk', tarih: 'x' },
    ]
    assert.deepEqual(gundemSec(h, an).map((x) => x.baslik), ['a', 'b'])
  })
})

describe('bölümler: hata ≠ boş (render)', () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => metin(renderToStaticMarkup(el))

  it('Portföyün: hata metni; dolu kartta değer, değişim etiketi ve not', () => {
    assert.match(html(createElement(PortfoyBolumu, { durum: 'hata', kart: null })), /şu an alınamadı/)
    const k = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 10 }, { sembol: 'ASELS', miktar: 10 }], F({ THYAO: seri('2026-12-22', [300, 303]), ASELS: seri('2026-12-22', [70, 69]) }, KAPANIS_SONRASI.toISOString()))
    const t = html(createElement(PortfoyBolumu, { durum: 'hazir', kart: k }))
    assert.match(t, /Toplam değer/)
    assert.match(t, /3\.720 ₺/)
    assert.match(t, /son işlem günü \(22 Ara\)/)
    // K3 Faz A: K2 yüzde biçimi (işaret önde, lib/hisse/bicim.ts).
    assert.match(t, /En çok artan THYAO \+%1,00/)
    assert.match(t, /En çok düşen ASELS -%1,43/)
    assert.ok(t.includes(K1_METINLERI.bugun.portfoyNotu))
  })
  it('Portföyün: eksik fiyatta n/N pozisyon yazar', () => {
    const k = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 10 }, { sembol: 'YOK', miktar: 1 }], F({ THYAO: seri('2026-12-22', [300, 303]) }, KAPANIS_SONRASI.toISOString()))
    assert.match(html(createElement(PortfoyBolumu, { durum: 'hazir', kart: k })), /1\/2 pozisyon/)
  })
  // K3 Faz A: "Takip listen" → Radarım (spec tablosu). "Tümü" bağlantısı Faz C canlıya çıkana dek Takip sekmesine
  // değil, Bugün'deki tam takip listesine (#takip-listen) gider (spec kabul 9).
  it('Takip listen (Radarım): hata, boş ve "Tümünü gör" bağlantısı', () => {
    const ortak = { genis: false, onGenislet: () => {}, taramaGunu: null }
    assert.match(html(createElement(Radarim, { durum: 'hata', satirlar: [], toplam: 0, ...ortak })), /şu an alınamadı/)
    assert.match(html(createElement(Radarim, { durum: 'hazir', satirlar: [], toplam: 0, ...ortak })), /Takip listen boş/)
    const satirlar = takipSatirlari(['THYAO'], { THYAO: seri('2026-12-22', [300, 303]) }, KAPANIS_SONRASI.toISOString()).map((x) => ({ ...x, cip: null }))
    const h = renderToStaticMarkup(createElement(Radarim, { durum: 'hazir', satirlar, toplam: 7, ...ortak }))
    assert.match(h, /href="#takip-listen"/)
    assert.ok(!/portfolyo\?tab=takip/.test(h))
    assert.match(metin(h), /Tümünü gör/)
    assert.match(metin(h), /listende 7 hisse var/)
  })
  it('Gözlemler: hata, boş, dolu (konu etiketi + ölçülen olgu)', () => {
    assert.match(html(createElement(GozlemlerBolumu, { durum: 'hata', gozlemler: [] })), /şu an alınamadı/)
    assert.match(html(createElement(GozlemlerBolumu, { durum: 'hazir', gozlemler: [] })), /olağan dışı bir hareket görünmüyor/)
    const t = html(createElement(GozlemlerBolumu, { durum: 'hazir', gozlemler: [
      { sym: 'THYAO', what: 'Hacim', note: 'Son 5 günün ortalamasının 2,8 katı hacim', chg: 2.4 },
      { sym: 'A', what: 'Zirve', note: 'n', chg: 1 }, { sym: 'B', what: 'Zirve', note: 'n', chg: 1 }, { sym: 'C', what: 'Zirve', note: 'n', chg: 1 },
    ] }))
    assert.match(t, /THYAO · Hacim/)
    assert.match(t, /Son 5 günün ortalamasının 2,8 katı hacim/)
    assert.ok(!t.includes('C · Zirve'), 'ilk 3')
  })
  it('Piyasada bugün: hata; boş metinler; hacim başlığında 5 gün ve yön notu', () => {
    const ortak = { haberDurumu: 'hazir' as const, haberler: [], an: KAPANIS_SONRASI }
    assert.match(html(createElement(PiyasadaBugun, { durum: 'hata', hacimliler: [], traded: [], sectors: [], ...ortak })), /şu an alınamadı/)
    const bos = html(createElement(PiyasadaBugun, { durum: 'hazir', hacimliler: [], traded: [], sectors: [], ...ortak }))
    assert.match(bos, /5 günlük ortalama/)
    assert.match(bos, /Son 7 günde haber başlığı yok/)
    const dolu = html(createElement(PiyasadaBugun, {
      durum: 'hazir',
      hacimliler: [{ sym: 'KONTR', chg: 4.1, relVol5: 3.4 }],
      traded: [{ sym: 'THYAO', chg: 2.4, tlHacim: 14.2e9 }],
      sectors: [{ id: 'banka', name: 'Bankacılık', chg: 2.1, n: 12 }],
      haberDurumu: 'hazir',
      haberler: [{ baslik: 'Brent haftalık kayıpla kapandı', link: 'https://example.com/a', tarih: '2026-12-22T17:00:00+03:00', kaynak: 'Reuters' }],
      an: KAPANIS_SONRASI,
    }))
    assert.match(dolu, /Hacmi olağan dışı artanlar/)
    assert.match(dolu, /3,4×/)
    assert.ok(dolu.includes(K1_METINLERI.bugun.hacimNotu))
    assert.match(dolu, /14,2 mr ₺/)
    assert.match(dolu, /Bankacılık/)
    assert.match(dolu, /ortanca değişim/)
    assert.match(dolu, /“Brent haftalık kayıpla kapandı”/)
    assert.match(dolu, /Reuters · 2 saat önce · fiyat etkisi ölçülmedi/)
    assert.ok(!/ortalama değişim/.test(dolu), 'sektör değeri medyandır')
  })
  it('Piyasada bugün: haber okunamadıysa ayrı hata metni', () => {
    const t = html(createElement(PiyasadaBugun, { durum: 'hazir', hacimliler: [], traded: [], sectors: [], haberDurumu: 'hata', haberler: [], an: KAPANIS_SONRASI }))
    assert.match(t, /Haberler şu an alınamadı/)
  })
  it('Yaklaşan bilançolar: tahmini etiketi; boş ve hata', () => {
    const t = html(createElement(BilancolarBolumu, { durum: 'hazir', bilancolar: [{ sym: 'TUPRS', ts: 0, date: '8 Oca', note: 'Tahmini tarih' }] }))
    assert.match(t, /TUPRS/)
    assert.match(t, /8 Oca/)
    assert.ok(t.includes(K1_METINLERI.bugun.bilancoNotu))
    assert.match(html(createElement(BilancolarBolumu, { durum: 'hazir', bilancolar: [] })), /tahmini bilanço tarihi olan hisse yok/)
    assert.match(html(createElement(BilancolarBolumu, { durum: 'hata', bilancolar: [] })), /şu an alınamadı/)
  })
})

describe('kaynak bağlantıları', () => {
  const BUGUN_DOSYALARI = [
    'app/(uygulama)/bugun/page.tsx',
    'components/new/BugunScreen.tsx',
    'components/new/bugun/PortfoyBolumu.tsx',
    'components/new/bugun/Radarim.tsx',
    'components/new/bugun/PiyasadaBugun.tsx',
    'components/new/bugun/GozlemBolumleri.tsx',
    'components/new/bugun/ortak.tsx',
  ]
  // K3 Faz A: Bugün K1'den K2'ye geçti (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md kabul 1–2).
  it('Bugün dosyaları K2 listesinde (K1 listesinde değil) ve yasak kalıp yok, ≤ 400 satır', () => {
    for (const d of BUGUN_DOSYALARI) {
      assert.ok(K2_DOSYALAR.includes(d), d)
      assert.ok(!K1_DOSYALAR.includes(d), d)
      const t = oku(d)
      for (const k of K2_YASAK_KALIPLAR) assert.ok(!k.test(t), `${d}: ${k}`)
      assert.ok(t.split('\n').length <= 400, d)
    }
    assert.ok(oku('lib/bugun/gorunum.ts').split('\n').length <= 400)
  })
  it('/bugun K2 ekranı (içerik zemini K2), K1 değil', () => {
    assert.equal(k1EkraniMi('/bugun'), false)
    assert.equal(k2EkraniMi('/bugun'), true)
  })
  it('akıllı para renk noktası ve /api/smart-signal yok (İ1, spec Faz 2)', () => {
    for (const d of BUGUN_DOSYALARI.filter((x) => existsSync(join(KOK, x)))) {
      const t = kod(d)
      assert.ok(!/smart-signal|noktaRengi|akıllı para/i.test(t), d)
    }
  })
  it('takip listesi sparkline /api/ohlcv/toplu üzerinden (topluKapanisGetir)', () => {
    assert.match(oku('components/new/BugunScreen.tsx'), /topluKapanisGetir\(/)
  })
  it('bakımdaki/gizli özellikler Bugün\'de yok (Fırsatlar, AI Portföyleri)', () => {
    for (const d of BUGUN_DOSYALARI) {
      const t = kod(d)
      assert.ok(!/weekly-picks|ai-portfolio|apex-portfolio|ai-portfoyler|firsatlar|Haftanın seçimleri|AI Portföyleri/i.test(t), d)
    }
  })
  it('Takvim bloğu yok (spec "Veri kaynağı gerekir")', () => {
    assert.ok(!/Takvim|economic-calendar|TCMB faiz kararı/.test(kod('components/new/BugunScreen.tsx')))
  })
  it('sayfa açıklaması hüküm dili taşımaz', () => {
    const t = oku('app/(uygulama)/bugun/page.tsx')
    assert.ok(!/Ne Yapmalıyım|aksiyon|Uzak Dur|Güçlü İzle|Değerlendir/i.test(t))
  })
})
