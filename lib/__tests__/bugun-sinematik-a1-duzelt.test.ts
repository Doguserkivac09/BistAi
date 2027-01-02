/**
 * Bugün Faz A1 — DÜZELT turu (mimari + dürüstlük + veri; docs/specs/2027-01-02-bugun-sinematik-akis.md).
 * Breadth tek kaynak (özet cümlesi = kutu), PostgREST son mum sessiz null'u, kutuların kendi zamanı, masaüstü portföy
 * notu, arka plan serisinin günü ve ölçek ipucu, metin düzeltmeleri, biçim yardımcılarının tekrarı.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import type { OHLCVCandle } from '../../types'
import { breadthHesapla, breadthYanitindan, buildOzet, type Breadth, type ScanRow } from '../bugun-ozet'
import { summaryParcalari, type OzetZamani } from '../ozet-cumlesi/bugun'
import { breadthMetni, kahramanGorunumu, kahramanSerisi } from '../bugun/sinematik'
import { bugunPortfoyKarti } from '../bugun/gorunum'
import { K1_METINLERI } from '../k1-metinleri'
import { isaretliTl } from '../k1-bicim'
import { Kahraman } from '../../components/new/bugun/sinematik/Kahraman'
import { PortfoyKutusu } from '../../components/new/bugun/sinematik/AltSerit'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const ciz = (el: React.ReactElement) => renderToStaticMarkup(el)
const mum = (date: string, close: number, high = close, low = close): OHLCVCandle => ({ date, open: close, high, low, close, volume: 1e6 })

const GUN = '2026-12-22'
const KAPALI: OzetZamani = { veriGunu: GUN, taramaDurumu: 'kapali', taramaSaati: '18:50', kapanis: 'kapali', sonIslemGunu: GUN }

/** 60 satır bugünün mumuyla (%60 artıda) + 40 satır eski günün mumuyla (hepsi artıda). Süzgeçsiz oran %76 olurdu. */
function karisikSatirlar() {
  const bugun = Array.from({ length: 60 }, (_, i) => ({ sembol: `B${i}`, chg: i % 5 < 3 ? 1 : -1, sonMum: GUN }))
  const eski = Array.from({ length: 40 }, (_, i) => ({ sembol: `E${i}`, chg: 2, sonMum: '2026-12-19' }))
  return [...bugun, ...eski]
}
const scanRow = (s: { sembol: string; chg: number }): ScanRow => ({
  sembol: s.sembol, changePercent: s.chg, lastClose: 100, lastVolume: 1_000_000, relVol5: 1, pct52wHigh: -10, sector: 'banka',
})

// ── 1. Breadth tek kaynak ──────────────────────────────────────────────────
describe('breadth tek kaynak: özet cümlesi kutuyla aynı süzgeçli sayımı kullanır', () => {
  const satirlar = karisikSatirlar()
  const breadth = breadthHesapla(satirlar.map((s) => ({ changePercent: s.chg, sonMum: s.sonMum })), GUN)!
  const ozet = buildOzet(satirlar.map(scanRow))

  it('eski günlü satır varken özet oranı kutuyla tutarlı (%60, süzgeçsiz %76 değil)', () => {
    const p = summaryParcalari(ozet, null, KAPALI, breadth)
    const cumle = p.find((s) => /hisselerin/.test(s))!
    assert.equal(cumle, "22 Ara işlem gününde hisselerin %60'ı artıda kapandı.")
    const oran = Number(cumle.match(/%(\d+)'/)![1])
    assert.equal(oran, Math.round((breadth.up / breadth.total) * 100))
    assert.equal(breadthMetni(breadth), '36 artıda · 24 ekside · 0 yatay / 60')
  })
  it('breadth null ya da total < 50 → oran cümlesi yok', () => {
    assert.ok(!summaryParcalari(ozet, null, KAPALI, null).some((s) => /hisselerin/.test(s)))
    const az: Breadth = { up: 30, down: 19, flat: 0, total: 49, disarida: 0, gun: GUN }
    assert.ok(!summaryParcalari(ozet, null, KAPALI, az).some((s) => /hisselerin/.test(s)))
  })
  it('BugunOzet süzgeçsiz breadth taşımaz', () => {
    assert.ok(!('breadth' in ozet))
    assert.ok(!/breadth/.test(kod('lib/bugun-ozet.ts').match(/export interface BugunOzet \{[\s\S]*?\n\}/)![0]))
  })
  it('/api/bugun: summaryParcalari süzgeçli breadth ile çağrılır (mobil cümle de aynı kaynaktan)', () => {
    const r = kod('app/api/bugun/route.ts')
    assert.match(r, /summaryParcalari\([\s\S]*?\},\s*breadth,?\s*\)/)
    assert.ok(!/ozet\.breadth/.test(r))
  })
})

// ── 2. PostgREST son mum sessiz null ───────────────────────────────────────
describe('breadthYanitindan: JSON yolu hiçbir satırda tarih döndürmezse null + hata', () => {
  it('satır var ama geçerli son_mum yok → breadth null, hata metni', () => {
    const r = breadthYanitindan([{ change_percent: 1, son_mum: null }, { change_percent: -1, son_mum: 'abc' }, { change_percent: 2 }], GUN)
    assert.equal(r.breadth, null)
    assert.ok(r.hata && /son_mum/.test(r.hata))
  })
  it('geçerli satırlar varken normal sayım; hata yok', () => {
    const r = breadthYanitindan([{ change_percent: 1, son_mum: GUN }, { change_percent: -1, son_mum: '2026-12-19' }, { change_percent: 'x', son_mum: GUN }], GUN)
    assert.equal(r.hata, null)
    assert.deepEqual(r.breadth, { up: 1, down: 0, flat: 0, total: 1, disarida: 2, gun: GUN })
  })
  it('boş yanıt hata değildir; veriGunu yoksa null (hata değil)', () => {
    assert.deepEqual(breadthYanitindan([], GUN), { breadth: { up: 0, down: 0, flat: 0, total: 0, disarida: 0, gun: GUN }, hata: null })
    assert.deepEqual(breadthYanitindan([{ change_percent: 1, son_mum: GUN }], null), { breadth: null, hata: null })
  })
  it('route breadthYanitindan kullanır ve hatayı console.error ile yazar', () => {
    const r = kod('app/api/bugun/route.ts')
    assert.match(r, /breadthYanitindan\(/)
    assert.match(r, /console\.error\([^)]*hata/)
  })
})

// ── Kahraman yardımcıları ──────────────────────────────────────────────────
function kahramanProps(over: Partial<Parameters<typeof Kahraman>[0]> = {}): Parameters<typeof Kahraman>[0] {
  const aksam = new Date('2026-12-22T19:00:00+03:00')
  return {
    selam: 'İyi akşamlar', ad: null, tarihSatiri: null, durumSatiri: null,
    endeks: kahramanGorunumu({ durum: 'hazir', mumlar: [mum('2026-12-19', 11748.3), mum(GUN, 11842.3, 11900, 11700)], alindi: aksam, an: aksam, veriBayat: false }),
    seri: null, ozetDurum: 'hazir', ozet: null, ozetNotu: null,
    bist30: { ad: 'BIST 30', durum: 'yok', deger: null, chg: null, not: null, kaynak: '', tarih: null },
    usd: { ad: 'USD/TRY', durum: 'yok', deger: null, chg: null, not: null, kaynak: '', tarih: null },
    breadth: { durum: 'hazir', veri: { up: 359, down: 217, flat: 27, total: 603, disarida: 7, gun: GUN }, zaman: null },
    ...over,
  }
}
const breadthKutusu = (h: string) => metin(h.slice(h.indexOf('data-breadth-kutu'), h.indexOf('Aşağı kaydır')))

// ── 3. Breadth kutusu kendi zamanı ─────────────────────────────────────────
describe('breadth kutusu tarama durumu ve saatini taşır', () => {
  it('seans içi: "seans içi tarama 14:05, gecikmeli" kutuda', () => {
    const h = ciz(createElement(Kahraman, kahramanProps({ breadth: { durum: 'hazir', veri: { up: 359, down: 217, flat: 27, total: 603, disarida: 7, gun: GUN }, zaman: 'seans içi tarama 14:05, gecikmeli' } })))
    assert.match(breadthKutusu(h), /seans içi tarama 14:05, gecikmeli/)
  })
  it('seans sonu: "kapanış kesinleşmedi" kutuda', () => {
    const h = ciz(createElement(Kahraman, kahramanProps({ breadth: { durum: 'hazir', veri: { up: 1, down: 1, flat: 0, total: 2, disarida: 0, gun: GUN }, zaman: 'seans sonu taraması; kapanış kesinleşmedi' } })))
    assert.match(breadthKutusu(h), /kapanış kesinleşmedi/)
  })
  it('BugunScreen kutuya tarama notunu (taramaNotu) verir', () => {
    assert.match(kod('components/new/BugunScreen.tsx'), /breadth: \{ durum: ozet\.durum, veri: veri\?\.breadth, zaman: notu \}/)
  })
})

// ── 4. Masaüstü portföy notu ───────────────────────────────────────────────
describe('masaüstü portföy kutusu notu kutuyla çelişmez; mobil metin aynı', () => {
  it('"Portföy sekmesinde" yok; maliyete göre tanımı var', () => {
    const seriler = { THYAO: [{ tarih: '2026-12-19', kapanis: 100 }, { tarih: GUN, kapanis: 110 }] }
    const kart = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 10, alis_fiyati: 80 }], { seriler, sonTarih: { THYAO: GUN }, alindi: '2026-12-22T16:00:00Z' })!
    const m = metin(ciz(createElement(PortfoyKutusu, { durum: 'hazir', kart })))
    assert.ok(!/Portföy sekmesinde/.test(m), m)
    assert.match(m, /maliyete göre: girilen alış fiyatlarına göre, fiyatı alınan pozisyonlar/)
  })
  it('mobil not değişmedi', () => {
    assert.equal(K1_METINLERI.bugun.portfoyNotu, 'Değişim, son fiyatın önceki işlem günü kapanışına göre farkı; maliyetine göre kâr/zarar Portföy sekmesinde.')
    assert.match(kod('components/new/bugun/PortfoyBolumu.tsx'), /K1_METINLERI\.bugun\.portfoyNotu\b/)
  })
})

// ── 5–6. Arka plan serisi: gün kapısı ve ölçek ipucu ───────────────────────
describe('arka plan serisi', () => {
  const t = (iso: string, c: number) => ({ date: Date.parse(iso) / 1000, open: c, high: c, low: c, close: c, volume: 1 }) as unknown as OHLCVCandle
  const mumlar = [t('2026-12-22T07:00:00Z', 11700), t('2026-12-22T07:15:00Z', 11900), t('2026-12-22T07:30:00Z', 11842)]
  it('seri günü endeks gününden farklıysa (ya da endeks günü yoksa) seri yok', () => {
    assert.equal(kahramanSerisi(mumlar, '2026-12-19'), null)
    assert.equal(kahramanSerisi(mumlar, null), null)
    assert.equal(kahramanSerisi(mumlar, GUN)?.gun, GUN)
  })
  it('seri düşük–yüksek taşır; kahraman köşede ölçek ipucu yazar', () => {
    const s = kahramanSerisi(mumlar, GUN)!
    assert.equal(s.dusuk, 11700)
    assert.equal(s.yuksek, 11900)
    const m = metin(ciz(createElement(Kahraman, kahramanProps({ seri: s }))))
    assert.match(m, /en yüksek 11\.900/)
    assert.match(m, /en düşük 11\.700/)
  })
  it('SinematikBugun seriyi endeksin günüyle çağırır', () => {
    assert.match(kod('components/new/bugun/sinematik/SinematikBugun.tsx'), /kahramanSerisi\(gunIci\.mumlar, endeks\.tarih\)/)
  })
})

// ── 7. Metinler ────────────────────────────────────────────────────────────
describe('metin düzeltmeleri', () => {
  it('changelog 0.8.0: "1024 pikselin altında Bugün ekranı değişmedi"', () => {
    const c = JSON.parse(oku('changelog.json')) as { versions: { version: string; items: { text: string }[] }[] }
    const t = c.versions.find((v) => v.version === '0.8.0')!.items.map((i) => i.text).join(' ')
    assert.match(t, /1024 pikselin altında Bugün ekranı değişmedi/)
    assert.ok(!/Telefonda ve tablette/.test(t))
  })
  it('masaüstü gündem notu', () => {
    assert.match(kod('components/new/bugun/sinematik/SinematikBugun.tsx'), /gundemNotu="başlıklar kaynaktan aynen · anlık, arşivlenmez"/)
  })
})

// ── 8. Tekrarlar ───────────────────────────────────────────────────────────
describe('biçim yardımcıları tek yerde', () => {
  it('isaretliTl lib/k1-bicim.ts\'te; iki bileşende yerel kopya yok', () => {
    assert.equal(isaretliTl(1546), '+1.546 ₺')
    assert.equal(isaretliTl(-20), '-20 ₺')
    assert.equal(isaretliTl(0), '0 ₺')
    for (const d of ['components/new/bugun/sinematik/AltSerit.tsx', 'components/new/bugun/PortfoyBolumu.tsx']) {
      assert.ok(!/const isaretliTl\s*=/.test(kod(d)), d)
      assert.match(kod(d), /isaretliTl/, d)
    }
  })
  it('uzun ay adları tek dizi (gorunum.ts AY_ADI); sinematik.ts kopya tutmaz', () => {
    const s = kod('lib/bugun/sinematik.ts')
    assert.ok(!/'Ocak'/.test(s))
    assert.match(s, /AY_ADI/)
  })
})
