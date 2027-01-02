/**
 * Bugün Faz A2 — masaüstü zaman çizelgesi (docs/specs/2027-01-02-bugun-sinematik-akis.md Faz A kabul 4–7, S-3,
 * "Müdür kararları"). Saf yardımcılar (dönem dilimi, taban, değişim, "son veri" noktası, gün kapısı, istek planı) ve
 * bileşenin render/kaynak korumaları. Haber işareti (Faz B) ve AI baloncuğu (Faz C) yok.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import type { OHLCVCandle } from '../../types'
import { ENDEKS_ARALIKLARI, gunIciDilim, gunlukDilim, takvimDilimi } from '../piyasa/endeks'
import * as zc from '../bugun/zaman-cizelgesi'
import {
  KUTU_ADLARI, VARSAYILAN_ARALIK, ZAMAN_ARALIKLARI, ZAMAN_KAYNAGI, ZAMAN_TAKVIM_GUNU, donemKutulari,
  zamanBasligi, zamanCizelgesiGorunumu, type ZamanAraligi,
} from '../bugun/zaman-cizelgesi'
import { bugunIstekPlani, islemMumlari, kahramanGorunumu } from '../bugun/sinematik'
import { K2_DOSYALAR, K2_YASAK_KALIPLAR } from '../k2'
import { taraYasakKelime } from '../ilkeler/tarama'
import { ZamanCizelgesi, ZamanPaneli } from '../../components/new/bugun/sinematik/ZamanCizelgesi'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const gmum = (date: string, close: number): OHLCVCandle => ({ date, open: close, high: close, low: close, close, volume: 1e6 })
const dmum = (iso: string, close: number): OHLCVCandle => ({ date: Date.parse(iso) / 1000, open: close, high: close, low: close, close, volume: 1e5 })
const GUN_MS = 86_400_000

/** `son`'dan geriye her takvim günü (hafta sonu dahil — dilim takvim gününe göre), kapanış 1000 + sıra. */
function takvimSerisi(son: string, adet: number): OHLCVCandle[] {
  const t0 = Date.parse(`${son}T00:00:00Z`)
  return Array.from({ length: adet }, (_, i) => gmum(new Date(t0 - (adet - 1 - i) * GUN_MS).toISOString().slice(0, 10), 1000 + i))
}

/** 22 Ara 2026 (Salı) ile biten hafta içi günlük seri; son iki kapanış 11748,3 → 11842,3. */
function haftaIci(adet: number): OHLCVCandle[] {
  const gunler: string[] = []
  for (let t = Date.parse('2026-12-22T00:00:00Z'); gunler.length < adet; t -= GUN_MS) {
    const g = new Date(t).getUTCDay()
    if (g !== 0 && g !== 6) gunler.unshift(new Date(t).toISOString().slice(0, 10))
  }
  return gunler.map((d, i) => gmum(d, i === adet - 1 ? 11842.3 : i === adet - 2 ? 11748.3 : 11000 + i * 10))
}

/** 22 Ara 10:00–18:00 TSİ 15 dk; son kapanış `son`. */
function gunIci(son: number, gun = '2026-12-22'): OHLCVCandle[] {
  return Array.from({ length: 33 }, (_, i) => dmum(new Date(Date.parse(`${gun}T10:00:00+03:00`) + i * 900_000).toISOString(), i === 32 ? son : 11760 + i))
}

const GUNLUK = haftaIci(260)
const KAPALI = new Date('2026-12-22T19:00:00+03:00')
const hazir = (mumlar: OHLCVCandle[]) => ({ durum: 'hazir' as const, mumlar })
const gor = (aralik: ZamanAraligi, o: Partial<Parameters<typeof zamanCizelgesiGorunumu>[0]> = {}) =>
  zamanCizelgesiGorunumu({ aralik, gunluk: hazir(GUNLUK), gunIci: hazir(gunIci(11842.3)), alindi: KAPALI, bayat: false, ...o })

// ── Aralıklar ve istek planı ────────────────────────────────────────────────
describe('aralıklar ve istek planı (kabul 4, S-3)', () => {
  it('sekmeler 1G · 1H · 1A · 6A · 1Y; varsayılan 1G; Piyasa aralıkları değişmedi', () => {
    assert.deepEqual(ZAMAN_ARALIKLARI.map((a) => a.key), ['1G', '1H', '1A', '6A', '1Y'])
    assert.equal(VARSAYILAN_ARALIK, '1G')
    assert.deepEqual(ENDEKS_ARALIKLARI.map((a) => a.key), ['1G', '1H', '1A', '3A', '1Y'])
    assert.deepEqual(ZAMAN_TAKVIM_GUNU, { '1H': 7, '1A': 30, '6A': 182, '1Y': 365 })
  })
  it('1G A1\'in 15 dk serisinden, diğerleri günlük (days=365) seriden: yeni uç yok', () => {
    assert.deepEqual(ZAMAN_KAYNAGI, { '1G': 'gunIci', '1H': 'gunluk', '1A': 'gunluk', '6A': 'gunluk', '1Y': 'gunluk' })
    assert.deepEqual(bugunIstekPlani(false), { gunIci: false, radarAdet: 3 })
    assert.deepEqual(bugunIstekPlani(true), { gunIci: true, radarAdet: 5 })
  })
  it('BugunScreen: /api/ohlcv uçları değişmedi (3 kutu + tek 15 dk); bileşen istek atmaz', () => {
    const t = kod('components/new/BugunScreen.tsx')
    assert.equal((t.match(/'\/api\/ohlcv\?symbol=/g) ?? []).length, 4)
    assert.equal((t.match(/\/api\/ohlcv\?symbol=XU100&tf=15m/g) ?? []).length, 1)
    for (const d of ['components/new/bugun/sinematik/ZamanCizelgesi.tsx', 'lib/bugun/zaman-cizelgesi.ts']) {
      assert.ok(!/fetch\(|getir\(|\/api\//.test(kod(d)), d)
    }
  })
  it('SinematikBugun zaman çizelgesine mevcut xu100 ve gunIci durumlarını verir', () => {
    const t = kod('components/new/bugun/sinematik/SinematikBugun.tsx')
    assert.match(t, /<ZamanCizelgesi[\s\S]*?gunluk=\{xu100\}[\s\S]*?gunIci=\{gunIci\}/)
  })
})

// ── Dilim (kabul 7) ─────────────────────────────────────────────────────────
describe('takvim dilimi (parametreli; Piyasa çıktısı aynı)', () => {
  const m = takvimSerisi('2026-12-22', 400)
  it('7/30/91/365 gün = Piyasa gunlukDilim 1H/1A/3A/1Y', () => {
    for (const [gun, ar] of [[7, '1H'], [30, '1A'], [91, '3A'], [365, '1Y']] as const) {
      assert.deepEqual(takvimDilimi(m, gun).map((x) => x.kapanis), gunlukDilim(m, ar), ar)
    }
  })
  it('6A = son mumdan geriye 182 takvim günü (son gün dahil)', () => {
    const d = takvimDilimi(m, ZAMAN_TAKVIM_GUNU['6A'])
    assert.equal(d.length, 183)
    assert.equal(d[0]!.tarih, '2026-06-23')
    assert.equal(d.at(-1)!.tarih, '2026-12-22')
  })
  it('boş girdi → boş', () => assert.deepEqual(takvimDilimi([], 7), []))
})

// ── Dönem kutuları (kabul 6) ────────────────────────────────────────────────
describe('dönem kutuları', () => {
  it('[100, 120, 90, 110] → 100 / 120 / 90 / +%10', () => {
    assert.deepEqual(donemKutulari([100, 120, 90, 110], 100), { taban: 100, yuksek: 120, dusuk: 90, degisim: 10 })
  })
  it('taban yok → değişim null; < 2 nokta → null', () => {
    assert.deepEqual(donemKutulari([100, 120], null), { taban: null, yuksek: 120, dusuk: 100, degisim: null })
    assert.equal(donemKutulari([100], 100), null)
  })
  it('günlük aralık: taban dönem başı kapanışı (tarihli), değişim aynı tabandan', () => {
    const v = gor('1A')
    assert.equal(v.durum, 'tamam')
    const d = takvimDilimi(GUNLUK, 30)
    assert.equal(v.kutular!.tabanAdi, 'Dönem başı')
    assert.equal(v.kutular!.taban, d[0]!.kapanis)
    assert.match(v.kutular!.tabanNotu!, new RegExp(`${Number(d[0]!.tarih.slice(8))} (Kas|Ara) kapanışı`))
    const bek = ((d.at(-1)!.kapanis - d[0]!.kapanis) / d[0]!.kapanis) * 100
    assert.ok(Math.abs(v.kutular!.degisim! - bek) < 1e-9)
    assert.equal(v.kutular!.yuksek, Math.max(...d.map((x) => x.kapanis)))
    assert.match(v.ucNotu, /günlük kapanış/)
  })
  it('1G: taban önceki işlem günü kapanışı, değişim kahramandakiyle aynı sayı (D36)', () => {
    const v = gor('1G')
    const k = kahramanGorunumu({ durum: 'hazir', mumlar: GUNLUK, alindi: KAPALI, an: KAPALI, veriBayat: false })
    assert.equal(v.kutular!.tabanAdi, 'Önceki kapanış')
    assert.equal(v.kutular!.taban, 11748.3)
    assert.match(v.kutular!.tabanNotu!, /21 Ara kapanışı/)
    assert.equal(v.kutular!.degisim, k.chg)
    assert.match(v.ucNotu, /15 dk/)
  })
})

// ── Gün kapısı (S-3) ────────────────────────────────────────────────────────
describe('1G gün kapısı', () => {
  it('15 dk serinin günü günlük kapanışın günü değilse değişim yazılmaz, nedeni söylenir', () => {
    const v = gor('1G', { gunIci: hazir(gunIci(11700, '2026-12-21')) })
    assert.equal(v.durum, 'tamam')
    assert.equal(v.kutular!.degisim, null)
    assert.equal(v.kutular!.taban, null)
    assert.match(v.kutular!.degisimNotu!, /21 Ara.*22 Ara/)
  })
  it('günlük seri alınamadıysa 1G çizilir ama değişim yok', () => {
    const v = gor('1G', { gunluk: { durum: 'hata', mumlar: [] } })
    assert.equal(v.durum, 'tamam')
    assert.equal(v.kutular!.degisim, null)
    assert.ok(v.kutular!.degisimNotu)
  })
  it('gunIciDilim zamanları değerleriyle bire bir (ayrı yardımcı yok)', () => {
    const m = [...gunIci(11842.3, '2026-12-21'), ...gunIci(11842.3)]
    const d = gunIciDilim(m)
    assert.equal(d.zamanlar.length, d.degerler.length)
    assert.equal(d.zamanlar.at(-1), d.sonZaman)
    assert.equal(d.zamanlar[0], Date.parse('2026-12-22T10:00:00+03:00'))
    assert.ok(!('gunIciZamanlari' in zc))
  })
  it('15 dk seri günlük seriden eski günse: kutu günlük kapanışı (tarihli), nokta günlü etiket, "güncel değil" notu', () => {
    const v = gor('1G', { gunIci: hazir(gunIci(11700, '2026-12-21')) })
    assert.equal(v.sonVeri!.deger, 11842.3)
    assert.equal(v.sonVeri!.zaman, '22 Ara kapanış')
    assert.equal(v.sonVeri!.noktaEtiketi, 'son 15 dk mum · 21 Ara 18:00 · 11.700,00')
    assert.equal(v.sonVeri!.not, '15 dk seri güncel değil')
    assert.equal(gor('1G').sonVeri!.not, null)
    const t = metin(renderToStaticMarkup(createElement(ZamanPaneli, { gorunum: v })))
    assert.match(t, /15 dk seri güncel değil/)
    assert.match(t, /Son: 11\.842,30 · 22 Ara kapanış/)
  })
  it('günlük seri yokken 15 dk değeri kendi saatiyle kalır (eski gün iddiası yok)', () => {
    const v = gor('1G', { gunluk: { durum: 'hata', mumlar: [] } })
    assert.equal(v.sonVeri!.deger, 11842.3)
    assert.equal(v.sonVeri!.not, null)
  })
})

// ── Sıfır/negatif taban (İ3: neden yazılır) ─────────────────────────────────
describe('taban ≤ 0', () => {
  it('günlük aralıkta dönem başı ≤ 0 → değişim yok, neden yazılı', () => {
    const m = haftaIci(10).map((x) => (x.date === '2026-12-15' ? gmum('2026-12-15', 0) : x))
    const v = gor('1H', { gunluk: hazir(m) })
    assert.equal(v.kutular!.degisim, null)
    assert.match(v.kutular!.degisimNotu!, /sıfır ya da negatif.*değişim yazılmadı/)
    assert.equal(gor('1H').kutular!.degisimNotu, null)
  })
  it('1G önceki kapanış ≤ 0 → neden "yok" değil "sıfır ya da negatif"', () => {
    const m = GUNLUK.map((x) => (x.date === '2026-12-21' ? gmum('2026-12-21', 0) : x))
    const v = gor('1G', { gunluk: hazir(m) })
    assert.equal(v.kutular!.degisim, null)
    assert.match(v.kutular!.degisimNotu!, /sıfır ya da negatif/)
  })
})

// ── Son veri (kabul 5) ──────────────────────────────────────────────────────
describe('"son veri" noktası', () => {
  it('günlük: son kapanış + "22 Ara kapanış"; nokta son indekste', () => {
    const v = gor('1Y')
    assert.equal(v.sonVeri!.deger, 11842.3)
    assert.equal(v.sonVeri!.zaman, '22 Ara kapanış')
    assert.equal(v.sonVeri!.noktaIndeks, v.degerler.length - 1)
    assert.equal(v.sonVeri!.noktaEtiketi, null)
  })
  it('1G, 15 dk son değer = günlük kapanış, seans sonu → saate "kapanış kesinleşmedi" eki; seans içi "gecikmeli"', () => {
    assert.equal(gor('1G', { alindi: new Date('2026-12-22T18:20:00+03:00') }).sonVeri!.zaman, '22 Ara 18:00 · kapanış kesinleşmedi')
    assert.equal(gor('1G', { alindi: new Date('2026-12-22T14:05:00+03:00') }).sonVeri!.zaman, '22 Ara 18:00 · gecikmeli')
  })
  it('seans içi: "seans içi, gecikmeli"; seans sonu: "kapanış kesinleşmedi"', () => {
    const seans = new Date('2026-12-22T14:05:00+03:00')
    assert.equal(gor('1H', { alindi: seans }).sonVeri!.zaman, '22 Ara · seans içi, gecikmeli')
    const sonu = new Date('2026-12-22T18:20:00+03:00')
    assert.equal(gor('1H', { alindi: sonu }).sonVeri!.zaman, '22 Ara · kapanış kesinleşmedi')
  })
  it('1G, 15 dk son değer = günlük kapanış → kutu saatli, nokta etiketsiz', () => {
    const v = gor('1G')
    assert.equal(v.sonVeri!.deger, 11842.3)
    assert.equal(v.sonVeri!.zaman, '22 Ara 18:00')
    assert.equal(v.sonVeri!.noktaEtiketi, null)
  })
  it('1G, 15 dk son değer ≠ günlük kapanış → kutu günlük kapanışı, nokta "son 15 dk mum"', () => {
    const v = gor('1G', { gunIci: hazir(gunIci(11830.1)) })
    assert.equal(v.sonVeri!.deger, 11842.3)
    assert.equal(v.sonVeri!.zaman, '22 Ara kapanış')
    assert.match(v.sonVeri!.noktaEtiketi!, /^son 15 dk mum · 18:00 · 11\.830,10$/)
  })
  it('bayat bayrağı kutuya geçer', () => {
    assert.equal(gor('1A', { bayat: true }).sonVeri!.bayat, true)
    assert.equal(gor('1A').sonVeri!.bayat, false)
  })
})

// ── Durumlar, ölçek, etiketler ──────────────────────────────────────────────
describe('durumlar, ölçek ve eksen', () => {
  it('yükleniyor / hata / yetersiz veri ayrı', () => {
    assert.equal(gor('1H', { gunluk: { durum: 'yukleniyor', mumlar: [] } }).durum, 'yukleniyor')
    assert.equal(gor('1H', { gunluk: { durum: 'hata', mumlar: [] } }).durum, 'hata')
    assert.equal(gor('1H', { gunluk: hazir([gmum('2026-12-22', 1)]) }).durum, 'yok')
    assert.equal(gor('1G', { gunIci: { durum: 'hata', mumlar: [] } }).durum, 'hata')
    assert.equal(gor('1G', { gunIci: hazir([]) }).durum, 'yok')
  })
  it('ölçek = serinin en düşük ve en yüksek değeri', () => {
    const v = gor('6A')
    assert.deepEqual(v.olcek, { dusuk: Math.min(...v.degerler), yuksek: Math.max(...v.degerler) })
  })
  it('1G ekseni saat başları; 6A ekseni ay başları', () => {
    assert.deepEqual(gor('1G').xEtiketleri.map((e) => e.metin), ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'])
    const ay = gor('6A').xEtiketleri.map((e) => e.metin)
    assert.deepEqual(ay, ['Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'])
  })
  it('başlık ve alt başlık tarihleri taşır', () => {
    assert.equal(gor('1G').baslik, '22 Ara · 10:00 – 18:00')
    assert.match(gor('6A').ust, /^BIST 100 · \d+ işlem günü$/)
    assert.deepEqual(zamanBasligi('1G', '2026-12-22'), { ince: '22 Aralık,', kalin: 'saat saat' })
    assert.deepEqual(zamanBasligi('6A', null), { ince: 'Son 6 ay,', kalin: 'günlük kapanış' })
  })
  it('seri istenen aralığı kapsamıyorsa kapsam notu (İ3)', () => {
    assert.equal(gor('1A').kapsamNotu, null)
    const kisa = haftaIci(22)
    assert.match(gor('1Y', { gunluk: hazir(kisa) }).kapsamNotu!, /veri .* başlıyor/)
  })
  it('işlem günü olmayan mum (tatil tekrarı) atılır — kahramanla aynı süzgeç', () => {
    const m = [...GUNLUK, gmum('2026-12-26', 99999)] // Cumartesi
    assert.equal(gor('1H', { gunluk: hazir(m) }).sonVeri!.deger, 11842.3)
  })
})

// ── Bileşen ─────────────────────────────────────────────────────────────────
describe('ZamanCizelgesi bileşeni', () => {
  const props = { gunluk: hazir(GUNLUK), gunIci: hazir(gunIci(11830.1)), alindi: KAPALI, bayat: false, tazelik: '22 Ara kapanışı · Yahoo · gecikmeli olabilir' }
  it('varsayılan 1G seçili; beş sekme; son veri, dönem kutuları, ölçek görünür', () => {
    const html = renderToStaticMarkup(createElement(ZamanCizelgesi, props))
    const t = metin(html)
    assert.equal((html.match(/role="tab"/g) ?? []).length, 5)
    assert.match(html, /data-zaman-sekme="1G"[^>]*aria-selected="true"|aria-selected="true"[^>]*data-zaman-sekme="1G"/)
    assert.match(t, /Zaman çizelgesi/i)
    assert.match(t, /Son veri/)
    assert.match(t, /Son: 11\.842,30 · 22 Ara kapanış/)
    assert.match(t, /son 15 dk mum · 18:00/)
    assert.match(t, /Önceki kapanış/)
    assert.match(t, /En yüksek kapanış/)
    assert.match(t, /En düşük kapanış/)
    assert.deepEqual(KUTU_ADLARI, { yuksek: 'En yüksek kapanış', dusuk: 'En düşük kapanış' })
    assert.match(t, /Değişim/)
    assert.match(html, /data-olcek=""/)
  })
  it('erişilebilirlik: ölçek role="img" + anlamlı etiket; sekme paneli odaklanabilir', () => {
    const html = renderToStaticMarkup(createElement(ZamanCizelgesi, props))
    assert.match(html, /<div[^>]*data-olcek=""[^>]*role="img"[^>]*aria-label="BIST 100 grafik ölçeği: en düşük [\d.,]+, orta [\d.,]+, en yüksek [\d.,]+"/)
    assert.match(html, /role="tabpanel"[^>]*tabindex="0"|tabindex="0"[^>]*role="tabpanel"/i)
  })
  it('haber işareti, efsanesi, "Şu an" ve AI yok (Faz B/C)', () => {
    const t = metin(renderToStaticMarkup(createElement(ZamanCizelgesi, props)))
    assert.ok(!/Haber|haber|Şu an|şu an|AI Asistan|önemli/.test(t), t)
  })
  it('bayat → "bayat" etiketi; hata metni ≠ boş metni', () => {
    const b = metin(renderToStaticMarkup(createElement(ZamanPaneli, { gorunum: gor('1A', { bayat: true }) })))
    assert.match(b, /bayat/)
    const h = metin(renderToStaticMarkup(createElement(ZamanPaneli, { gorunum: gor('1A', { gunluk: { durum: 'hata', mumlar: [] } }) })))
    const y = metin(renderToStaticMarkup(createElement(ZamanPaneli, { gorunum: gor('1A', { gunluk: hazir([]) }) })))
    assert.match(h, /alınamadı/)
    assert.match(y, /yeterli veri yok/)
  })
  it('1G gün kapısında değişim "—" ve neden yazılı', () => {
    const t = metin(renderToStaticMarkup(createElement(ZamanPaneli, { gorunum: gor('1G', { gunIci: hazir(gunIci(11700, '2026-12-21')) }) })))
    assert.match(t, /değişim yazılmadı/)
  })
  it('günlük aralıkta "Dönem başı" ve taban tarihi', () => {
    const t = metin(renderToStaticMarkup(createElement(ZamanPaneli, { gorunum: gor('6A') })))
    assert.match(t, /Dönem başı/)
    assert.match(t, /kapanışı/)
  })
})

describe('dosya kuralları', () => {
  it('K2 listesinde, yasak kalıp yok, ≤ 400 satır, yasak kelime yok', () => {
    const c = 'components/new/bugun/sinematik/ZamanCizelgesi.tsx'
    assert.ok(K2_DOSYALAR.includes(c))
    kod(c).split('\n').forEach((s, i) => { for (const k of K2_YASAK_KALIPLAR) assert.ok(!k.test(s), `${c}:${i + 1} ${k}`) })
    for (const d of [c, 'lib/bugun/zaman-cizelgesi.ts']) {
      const t = oku(d)
      assert.ok(t.split('\n').length <= 400, d)
      assert.equal(taraYasakKelime(t, d).length, 0, d)
    }
  })
  it('tek tanımlar: takvimDilimi ve GUN_MS endeks.ts\'te, islemMumlari sinematik.ts\'te; Piyasa gunlukDilim ona delege', () => {
    const z = kod('lib/bugun/zaman-cizelgesi.ts')
    assert.ok(!/86_400_000|function takvimDilimi|function islemMumlari|function gunIciZamanlari/.test(z))
    assert.ok(!/gecerliGun\(m\.date\) && islemGunuMu/.test(kod('lib/bugun/sinematik.ts').replace(/export function islemMumlari[\s\S]*?\n\}/, '')))
    assert.match(kod('lib/piyasa/endeks.ts'), /export function gunlukDilim[\s\S]*?takvimDilimi\(/)
    assert.deepEqual(islemMumlari([gmum('2026-12-26', 1), gmum('2026-12-22', 2), dmum('2026-12-22T10:00:00Z', 3)]).map((m) => m.close), [2])
  })
  it('animasyonlu sayma / canlı nabız yok', () => {
    assert.ok(!/requestAnimationFrame|animate-ping|countUp|useSpring/.test(kod('components/new/bugun/sinematik/ZamanCizelgesi.tsx')))
  })
})
