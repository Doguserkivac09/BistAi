/**
 * K3 Faz C DÜZELT turu (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "Faz C uygulama notları"):
 * dürüstlük D1–D4, veri V1–V7, mimari A1–A2 bulguları.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  SINYAL_TURU_ETIKETI, sinyalAciklamasi, sinyalSatirlari, sinyalOzetMetni, sinyalTaramaGunu, takipOzeti,
  alarmKosulu, tsiZaman, ALARM_KONTROL_NOTU,
} from '../portfoy-sekme'
import type { SmartSignalResult } from '../smart-signal/types'
import { takipNotlari, takipSatirlari } from '../bugun/gorunum'
import { hicAlinamadi } from '../toplu-kapanis'
import { yonIsareti, yonSinifi } from '../hisse/bicim'
import { ilkSonYuzde } from '../bicim-cekirdek'
import { kisiselOku, kisiselGetir, kisiselSemboller } from '../kisisel-oku'
import { TakipListesi } from '../../components/new/portfoyum/TakipSekmesi'
import { AlarmListesi } from '../../components/new/portfoyum/AlarmlarSekmesi'
import { SinyalListesi } from '../../components/new/portfoyum/SinyalTakipSekmesi'
import { Radarim } from '../../components/new/bugun/Radarim'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

function sonuc(symbol: string, o: Partial<SmartSignalResult> = {}): SmartSignalResult {
  return {
    symbol, status: 'NEUTRAL', technical_score: 2, smart_money_score: 3, total_score: 5, risk: 'MEDIUM', action: 'Watch',
    summary: 'şablon özet', flags: [], smart_money_source: 'ohlcv-proxy', price: 100, changePercent: -1.1, ...o,
  }
}
const sinyalHtml = (satirlar: ReturnType<typeof sinyalSatirlari>, ek: Record<string, unknown> = {}) =>
  metin(renderToStaticMarkup(createElement(SinyalListesi, { durum: 'hazir', satirlar, filtre: 'all', onFiltre: () => {}, onYenile: () => {}, gun: '29 Ara', ...ek })))

// ── D1: teknik puan ve "/7" yok; kalıbın yönü yazılır ───────────────────────
describe('D1 teknik kalıp (puan/tavan yok)', () => {
  it('hap adı "Teknik kalıp"', () => {
    assert.equal(SINYAL_TURU_ETIKETI.teknik, 'Teknik kalıp')
  })
  it('açıklamada rakam, "/7" ve "puan" yok; yükseliş yönlü koşullar tanımlanır', () => {
    for (const p of [6, 7]) {
      const a = sinyalAciklamasi(sonuc('A', { technical_score: p }), 'teknik', '29 Ara')
      // Tek rakam koşulun eşiği (RSI 40 ve altı, borsa müdürü K3-C son tur); puan/tavan rakamı yok.
      assert.ok(!/\d/.test(a.replace(/MA50/g, '').replace(/40 ve altı/, '')), a)
      assert.ok(!/puan/i.test(a), a)
      assert.match(a, /yükseliş yönünde/)
      assert.match(a, /RSI/)
      assert.match(a, /MACD/)
      assert.match(a, /MA50/)
      assert.match(a, /hacim/i)
    }
  })
  it('liste: "Teknik puan" ve "/7" görünmez', () => {
    const t = sinyalHtml(sinyalSatirlari(['THYAO'], [], [sonuc('THYAO', { technical_score: 7 })]))
    assert.ok(!/Teknik puan|\/7/.test(t), t)
    assert.ok(t.includes('Teknik kalıp'), t)
  })
  it('kaynak: technical_score metne yazılmaz', () => {
    for (const d of ['lib/portfoy-sekme.ts', 'components/new/portfoyum/SinyalTakipSekmesi.tsx']) {
      const t = kod(d)
      assert.ok(!/\$\{[^}]*technical_score/.test(t), d)
      assert.ok(!/\/7\b/.test(t), d)
    }
  })
})

// ── D2: "<gün> taramasında" ─────────────────────────────────────────────────
describe('D2 tarama günü', () => {
  it('scoredAt TR günü; beklenen tarama gününden eskiyse eski', () => {
    // 29 Ara 18:10 TSİ tarama, 30 Ara 15:00 TSİ (seans içinde): beklenen 29 Ara → eski değil
    assert.deepEqual(sinyalTaramaGunu('2026-12-29T15:10:00Z', new Date('2026-12-30T12:00:00Z')), { gun: '29 Ara', eski: false })
    // 28 Ara taraması, 30 Ara 15:00: beklenen 29 Ara → eski
    assert.deepEqual(sinyalTaramaGunu('2026-12-28T15:10:00Z', new Date('2026-12-30T12:00:00Z')), { gun: '28 Ara', eski: true })
    // 29 Ara taraması, 30 Ara 20:00 TSİ (tarama saati geçti): beklenen 30 Ara → eski
    assert.deepEqual(sinyalTaramaGunu('2026-12-29T15:10:00Z', new Date('2026-12-30T17:00:00Z')), { gun: '29 Ara', eski: true })
    // TR günü sınırı: 29 Ara 21:30Z = 30 Ara 00:30 TSİ
    assert.equal(sinyalTaramaGunu('2026-12-29T21:30:00Z', new Date('2026-12-30T12:00:00Z'))?.gun, '30 Ara')
  })
  it('scoredAt yok ya da geçersiz → null', () => {
    assert.equal(sinyalTaramaGunu(null, new Date()), null)
    assert.equal(sinyalTaramaGunu('abc', new Date()), null)
  })
  it('açıklama ve özet "bugün" demez; günü yazar', () => {
    const a = sinyalAciklamasi(sonuc('A'), null, '29 Ara')
    assert.equal(a, '29 Ara taramasında kural eşiğini geçen gözlem yok.')
    assert.equal(sinyalAciklamasi(sonuc('A'), null, null), 'Son taramada kural eşiğini geçen gözlem yok.')
    const s = sinyalSatirlari(['THYAO', 'GARAN'], [], [sonuc('THYAO', { technical_score: 6 }), sonuc('GARAN')])
    const m = sinyalOzetMetni(s, '29 Ara')
    assert.match(m, /29 Ara taramasında/)
    assert.ok(!/bugün/i.test(m), m)
    assert.ok(!/bugün/i.test(sinyalOzetMetni(sinyalSatirlari(['GARAN'], [], [sonuc('GARAN')]), '29 Ara')))
  })
  it('liste: filtre boşken günü yazar, "bugün" yok', () => {
    const t = sinyalHtml(sinyalSatirlari(['GARAN'], [], [sonuc('GARAN')]), { filtre: 'akilli' })
    assert.match(t, /29 Ara taramasında bu türde gözlem yok/)
    assert.ok(!/bugün/i.test(t), t)
  })
  it('kaynak: "Bugünkü gözlemler" kalktı', () => {
    assert.ok(!/Bugünkü gözlemler|bugün kural/i.test(kod('components/new/portfoyum/SinyalTakipSekmesi.tsx')))
    assert.ok(!/[Bb]ugün kural|bugün bu türde/.test(kod('lib/portfoy-sekme.ts')))
  })
})

// ── D3: hacim kalıbı metni tanımla aynı ─────────────────────────────────────
describe('D3 hacim kalıbı metni', () => {
  it('birikim: fiyat 60 günde ±%15 içinde', () => {
    assert.match(sinyalAciklamasi(sonuc('A', { flags: ['accumulation'] }), 'hacim', null), /fiyat 60 günde ±%15 içinde/)
  })
  it('dağıtım: konum yanıtta yoksa %70 ifadesi yazılmaz; varsa yazılır', () => {
    const yok = sinyalAciklamasi(sonuc('A', { flags: ['distribution'] }), 'hacim', null)
    assert.ok(!/%70|tepe/.test(yok), yok)
    const r = { ...sonuc('A', { flags: ['distribution'] }), pos52: 0.82 }
    assert.match(sinyalAciklamasi(r, 'hacim', null), /üst bölümünde \(%70 üstü\)/)
    assert.ok(!/%70/.test(sinyalAciklamasi({ ...r, pos52: null }, 'hacim', null)))
  })
})

// ── D4 + V4: alarm metinleri ────────────────────────────────────────────────
describe('D4/V4 alarm koşulu ve kontrol notu', () => {
  it('koşul >= / <= ile aynı: "ve üzerinde" / "ve altında"', () => {
    assert.equal(alarmKosulu({ direction: 'above', target_price: 310 }), '310,00 ₺ ve üzerinde')
    assert.equal(alarmKosulu({ direction: 'below', target_price: 68.9 }), '68,90 ₺ ve altında')
  })
  it('kontrol notu cron ile tutarlı (hafta içi 10:00 UTC = 13:00 TSİ)', () => {
    const v = JSON.parse(oku('vercel.json')) as { crons: Array<{ path: string; schedule: string }> }
    assert.equal(v.crons.find((c) => c.path === '/api/cron/price-alerts')?.schedule, '0 10 * * 1-5')
    assert.match(ALARM_KONTROL_NOTU, /13:00'te bir kez, gecikmeli Yahoo fiyatıyla kontrol edilir; gün içi dokunup dönen fiyat yakalanmaz\./)
    const t = kod('components/new/portfoyum/AlarmlarSekmesi.tsx')
    assert.ok(t.includes('ALARM_KONTROL_NOTU'))
  })
  it('e-posta teslimi kesin dille vaat edilmez', () => {
    const t = kod('components/new/portfoyum/AlarmlarSekmesi.tsx')
    assert.ok(!/e-posta gönderilir/.test(t))
    assert.match(t, /e-posta göndermeye çalışırız/)
  })
  it('tetiklenen alarmın saati "kontrol saati" olarak etiketli', () => {
    const alarm = { id: 'a1', sembol: 'THYAO', target_price: 310, direction: 'above' as const, note: null, triggered: true, triggered_at: '2026-12-22T10:00:00Z', created_at: '2026-12-10T08:00:00Z' }
    const t = metin(renderToStaticMarkup(createElement(AlarmListesi, { durum: 'hazir', alarmlar: [alarm], silinen: null, onSil: () => {}, onYenile: () => {} })))
    assert.match(t, /kontrol saati 22 Ara 13:00/)
    assert.ok(t.includes('310,00 ₺ ve üzerinde'), t)
  })
})

// ── V1: özet sayımı satırdaki yuvarlamayla ─────────────────────────────────
describe('V1 takip özeti yuvarlanmış değerden', () => {
  it('±0,004 → değişmeyen (satırda %0,00 yazar)', () => {
    const o = takipOzeti([{ chg: 0.004, bayat: null }, { chg: -0.004, bayat: null }])
    assert.equal(o.yukselen, 0)
    assert.equal(o.dusen, 0)
    assert.equal(o.degismeyen, 2)
  })
  it('ortak yardımcı: yonIsareti; yonSinifi onu kullanır', () => {
    assert.equal(yonIsareti(0.004), 0)
    assert.equal(yonIsareti(0.005), 1)
    assert.equal(yonIsareti(-0.006), -1)
    assert.equal(yonIsareti(null), 0)
    assert.equal(yonSinifi(0.004), 'text-k2-t2')
    assert.match(kod('lib/hisse/bicim.ts'), /yonSinifi[\s\S]*yonIsareti\(/)
    assert.match(kod('lib/portfoy-sekme.ts'), /yonIsareti\(/)
  })
})

// ── V2: bayat satır ─────────────────────────────────────────────────────────
describe('V2 bayat satır', () => {
  const seriler = {
    THYAO: [{ tarih: '2026-12-28', kapanis: 300 }, { tarih: '2026-12-29', kapanis: 306 }],
    ESKI: [{ tarih: '2026-12-09', kapanis: 10 }, { tarih: '2026-12-10', kapanis: 11 }],
  }
  const alindi = '2026-12-30T07:00:00Z' // 30 Ara 10:00 TSİ: beklenen son işlem günü 29 Ara
  it('takipSatirlari bayat etiketini taşır (bayatEtiketi ile aynı)', () => {
    const s = takipSatirlari(['THYAO', 'ESKI'], seriler, alindi, 10)
    assert.equal(s.find((x) => x.sym === 'THYAO')!.bayat, null)
    assert.equal(s.find((x) => x.sym === 'ESKI')!.bayat, 'bayat · son fiyat 10 Ara')
  })
  it('özet: bayat satır yükselen sayılmaz; "bayat / veri yok" ayrı', () => {
    const s = takipSatirlari(['THYAO', 'ESKI', 'YOK'], seriler, alindi, 10)
    assert.deepEqual(takipOzeti(s), { yukselen: 1, dusen: 0, degismeyen: 0, bayatVeyaYok: 2 })
  })
  it('ortak not yalnız herkes için aynı bilgi; satıra özgü bilgi satırda', () => {
    const s = takipSatirlari(['THYAO', 'ESKI'], seriler, alindi, 10)
    const n = takipNotlari(s)
    assert.equal(n.ortak, 'kapanış 29 Ara')
    assert.equal(n.satir.get('ESKI'), 'bayat · son fiyat 10 Ara')
    assert.equal(n.satir.get('THYAO'), undefined)
    // taze satırlar farklı günü anlatıyorsa ortak not yok, her satır kendi gününü yazar
    const farkli = [
      { sym: 'A', fiyat: 1, chg: 1, spark: [], aciklama: 'kapanış 29 Ara', tarih: '2026-12-29', bayat: null },
      { sym: 'B', fiyat: 1, chg: 1, spark: [], aciklama: 'seans içi, gecikmeli', tarih: '2026-12-30', bayat: null },
    ]
    const n2 = takipNotlari(farkli)
    assert.equal(n2.ortak, null)
    assert.equal(n2.satir.get('A'), 'kapanış 29 Ara')
    assert.equal(n2.satir.get('B'), 'seans içi, gecikmeli')
  })
  it('Takip Listem: bayat satırda açıklama; notta bayatın günü yok', () => {
    const s = takipSatirlari(['THYAO', 'ESKI'], seriler, alindi, 10)
    const t = metin(renderToStaticMarkup(createElement(TakipListesi, { durum: 'hazir', satirlar: s, onYenile: () => {} })))
    assert.ok(t.includes('bayat · son fiyat 10 Ara'), t)
    assert.ok(!t.includes('kapanış 10 Ara'), t)
    assert.ok(t.includes('kapanış 29 Ara'), t)
  })
  it('Radarım: bayat satır açıklaması satır içinde görünür', () => {
    const s = takipSatirlari(['THYAO', 'ESKI'], seriler, alindi, 3).map((x) => ({ ...x, cip: null }))
    const t = metin(renderToStaticMarkup(createElement(Radarim, { durum: 'hazir', satirlar: s, toplam: 2, taramaGunu: null })))
    assert.ok(t.includes('bayat · son fiyat 10 Ara'), t)
    assert.ok(!t.includes('kapanış 10 Ara'), t)
  })
})

// ── V3: tarama anındaki seans içi değişim sütunu yok ───────────────────────
describe('V3 Sinyal Takip değişim sütunu', () => {
  it('scan_cache change_percent gösterilmez', () => {
    const t = sinyalHtml(sinyalSatirlari([], ['ASELS'], [sonuc('ASELS', { flags: ['smart_money_entered'], changePercent: -1.1 })]))
    assert.ok(!t.includes('%1,10'), t)
    assert.ok(!/taramadaki günlük değişim/.test(t), t)
    assert.ok(!/changePercent/.test(kod('components/new/portfoyum/SinyalTakipSekmesi.tsx')))
  })
})

// ── V5: tüm parçalar düşerse hata ──────────────────────────────────────────
describe('V5 toplu kapanış tamamen alınamadı', () => {
  it('hicAlinamadi: kanonik listenin hepsi alinamadi ise true', () => {
    assert.equal(hicAlinamadi({ alinamadi: ['GARAN', 'THYAO'] }, ['thyao.IS', 'GARAN', 'GARAN']), true)
    assert.equal(hicAlinamadi({ alinamadi: ['GARAN'] }, ['THYAO', 'GARAN']), false)
    assert.equal(hicAlinamadi({ alinamadi: [] }, []), false)
  })
  it('Takip Listem hata durumuna düşer ("Tekrar dene")', () => {
    const t = kod('components/new/portfoyum/TakipSekmesi.tsx')
    assert.match(t, /hicAlinamadi\(/)
  })
})

// ── V6: kanonik tekilleştirme ──────────────────────────────────────────────
describe('V6 takip satırları tekrarsız', () => {
  it('"thyao", "THYAO.IS" tek satır', () => {
    const s = takipSatirlari(['thyao', 'THYAO.IS', 'GARAN'], { THYAO: [{ tarih: '2026-12-29', kapanis: 1 }] }, '2026-12-30T07:00:00Z', 10)
    assert.deepEqual(s.map((x) => x.sym), ['THYAO', 'GARAN'])
  })
  it('adet tekilleştirmeden sonra uygulanır', () => {
    const s = takipSatirlari(['A', 'a', 'B', 'C'], {}, '2026-12-30T07:00:00Z', 3)
    assert.deepEqual(s.map((x) => x.sym), ['A', 'B', 'C'])
  })
})

// ── V7: tsiZaman ───────────────────────────────────────────────────────────
describe('V7 tsiZaman', () => {
  it('null / geçersiz → null; gün sınırı TSİ', () => {
    assert.equal(tsiZaman(null), null)
    assert.equal(tsiZaman(undefined), null)
    assert.equal(tsiZaman('geçersiz'), null)
    assert.equal(tsiZaman('2026-12-29T21:30:00Z'), '30 Ara 00:30')
  })
})

// ── A1: kişisel okuma tek modül ─────────────────────────────────────────────
describe('A1 kişisel okuma ortak modülü', () => {
  const sahte = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch
  it('401 → null; hata → fırlatır; dizi değilse fırlatır; sembol listesi', async () => {
    assert.equal(await kisiselOku('/x', sahte(401, {})), null)
    await assert.rejects(kisiselOku('/x', sahte(500, {})))
    assert.equal(await kisiselGetir('/x', sahte(401, {})), null)
    await assert.rejects(kisiselGetir('/x', sahte(200, { a: 1 })))
    assert.deepEqual(await kisiselGetir('/x', sahte(200, [{ sembol: 'A' }])), [{ sembol: 'A' }])
    assert.deepEqual(await kisiselSemboller('/x', sahte(200, [{ sembol: 'A' }, { sembol: 'B' }])), ['A', 'B'])
    assert.equal(await kisiselSemboller('/x', sahte(401, {})), null)
  })
  it('ekranlar yerel kopya tanımlamaz; sembol çevirmesi tek yerde', () => {
    assert.ok(existsSync(join(KOK, 'lib/kisisel-oku.ts')))
    for (const d of ['components/new/BugunScreen.tsx', 'components/new/portfoyum/sekmeOrtak.tsx', 'components/new/portfoyum/TakipSekmesi.tsx', 'components/new/portfoyum/SinyalTakipSekmesi.tsx']) {
      const t = kod(d)
      assert.ok(!/function kisiselOku|function kisiselGetir|const kisiselOku/.test(t), d)
      // uçtan gelen `{ sembol }` satırlarını listeye çevirme kisiselSemboller'de (pozisyon nesnesinden fiyat isteği değil)
      assert.ok(!/\.map\(\((x|v)\) => (x|v)\.sembol\)/.test(t), d)
    }
  })
})

// ── A2: çizgi yönü ortak yardımcıyla ───────────────────────────────────────
describe('A2 çizgi yönü', () => {
  it('ilkSonYuzde tek kaynak (bicim-cekirdek); TakipSekmesi yerel cizgiYonu tanımlamaz', () => {
    assert.equal(ilkSonYuzde([100, 110]), 10)
    assert.equal(ilkSonYuzde([0, 1]), null)
    const t = kod('components/new/portfoyum/TakipSekmesi.tsx')
    assert.ok(!/function cizgiYonu/.test(t))
    assert.match(t, /degisimYonu\(ilkSonYuzde\(/)
  })
})

// ── K3-C son tur: metinler motor koşullarıyla birebir ───────────────────────
describe('K3-C son tur: teknik/birikim metni ve tarama günü kenarları', () => {
  it('teknik kalıp: eşik ≥ 6 için RSI ≤ 40 + MACD + MA50 birlikte gerekli; hacim kimi zaman (technical-score.ts)', () => {
    assert.equal(
      sinyalAciklamasi(sonuc('A', { technical_score: 6 }), 'teknik', null),
      'Teknik kalıp: RSI düşük bölgede (40 ve altı), MACD yükseliş yönünde ve MA50 yukarı kesişim birlikte sağlandı; kimi zaman hacim artışı da.',
    )
    assert.ok(!/birkaçı/.test(kod('lib/portfoy-sekme.ts')))
  })
  it('birikim: RSI 55 altı + OBV yükselirken + fiyat 60 günde ±%15 (phase.ts)', () => {
    assert.equal(
      sinyalAciklamasi(sonuc('A', { flags: ['accumulation'] }), 'hacim', null),
      "Hacim kalıbı: RSI 55'in altında, OBV yükselirken fiyat 60 günde ±%15 içinde (birikim kalıbı, OHLCV).",
    )
  })
  it('not: teknik kalıbın yalnız yükseliş tarafını taradığı yazılır', () => {
    const t = sinyalHtml(sinyalSatirlari(['THYAO'], [], [sonuc('THYAO', { technical_score: 7 })]))
    assert.ok(t.includes('Teknik kalıp yalnız yükseliş tarafındaki koşulları tarar; düşüş tarafında karşılığı yok.'), t)
  })
  it('hafta sonu: Cumartesi + Cuma taraması taze, Perşembe taraması eski', () => {
    const cumartesi = new Date('2026-12-26T09:00:00Z') // 26 Ara Cmt 12:00 TSİ
    assert.deepEqual(sinyalTaramaGunu('2026-12-25T15:10:00Z', cumartesi), { gun: '25 Ara', eski: false })
    assert.deepEqual(sinyalTaramaGunu('2026-12-24T15:10:00Z', cumartesi), { gun: '24 Ara', eski: true })
  })
  it('tatil: 1 Oca (Cuma) sonrası Cumartesi, 31 Ara taraması taze', () => {
    assert.deepEqual(sinyalTaramaGunu('2026-12-31T15:10:00Z', new Date('2027-01-02T09:00:00Z')), { gun: '31 Ara', eski: false })
    assert.deepEqual(sinyalTaramaGunu('2026-12-30T15:10:00Z', new Date('2027-01-02T09:00:00Z')), { gun: '30 Ara', eski: true })
  })
  it('19:00 TSİ sınırı: 18:59 önceki gün yeter, 19:00 bugünün taraması beklenir', () => {
    assert.equal(sinyalTaramaGunu('2026-12-29T15:10:00Z', new Date('2026-12-30T15:59:00Z'))?.eski, false)
    assert.equal(sinyalTaramaGunu('2026-12-29T15:10:00Z', new Date('2026-12-30T16:00:00Z'))?.eski, true)
    assert.equal(sinyalTaramaGunu('2026-12-30T15:10:00Z', new Date('2026-12-30T16:00:00Z'))?.eski, false)
  })
})
