/**
 * K3 Faz C — Portföy hub'ının Takip Listem, Alarmlar ve Sinyal Takip sekmeleri K2'de
 * (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "Faz C"; dürüstlük envanteri 46-47).
 * Saf sekme hesapları (lib/portfoy-sekme.ts), sunum bileşenlerinin durum metinleri ve kaynak korumaları.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  AKILLI_PARA_ETIKETI, SINYAL_TURU_ETIKETI, sinyalTuru, sinyalAciklamasi, sinyalSatirlari, turSayilari, sinyalOzetMetni,
  takipOzeti, alarmKosulu,
} from '../portfoy-sekme'
import type { SmartSignalResult } from '../smart-signal/types'
import { K2_DOSYALAR, K2_YASAK_KALIPLAR } from '../k2'
import { TakipListesi } from '../../components/new/portfoyum/TakipSekmesi'
import { AlarmListesi } from '../../components/new/portfoyum/AlarmlarSekmesi'
import { SinyalListesi } from '../../components/new/portfoyum/SinyalTakipSekmesi'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

const SEKME_DOSYALARI = [
  'components/new/PortfolyoHubScreen.tsx',
  'components/new/portfoyum/TakipSekmesi.tsx',
  'components/new/portfoyum/AlarmlarSekmesi.tsx',
  'components/new/portfoyum/SinyalTakipSekmesi.tsx',
  'components/new/portfoyum/sekmeOrtak.tsx',
]

function sonuc(symbol: string, o: Partial<SmartSignalResult> = {}): SmartSignalResult {
  return {
    symbol, status: 'NEUTRAL', technical_score: 2, smart_money_score: 3, total_score: 5, risk: 'MEDIUM', action: 'Watch',
    summary: 'şablon özet', flags: [], smart_money_source: 'ohlcv-proxy', price: 100, changePercent: 1.2, ...o,
  }
}

// ── Sinyal türü: verdict (status/action) türü yok (İ1, envanter 47) ─────────
describe('sinyal türü (hüküm türü yok)', () => {
  it('akıllı para bayrağı → akilli; teknik puan ≥ 6 → teknik; birikim/dağıtım → hacim', () => {
    assert.equal(sinyalTuru(sonuc('A', { flags: ['smart_money_entered'] })), 'akilli')
    assert.equal(sinyalTuru(sonuc('A', { technical_score: 6 })), 'teknik')
    assert.equal(sinyalTuru(sonuc('A', { flags: ['accumulation'] })), 'hacim')
    assert.equal(sinyalTuru(sonuc('A', { flags: ['distribution'] })), 'hacim')
  })
  it('yalnız status STRONG / action "Strong Watch" bir tür üretmez', () => {
    assert.equal(sinyalTuru(sonuc('A', { status: 'STRONG', action: 'Strong Watch', total_score: 15 })), null)
  })
  it('etiketler: akıllı para tahmini ve OHLCV kaynağını yazar; "Verdict" yok', () => {
    assert.equal(AKILLI_PARA_ETIKETI, 'Akıllı para (tahmini, OHLCV)')
    assert.equal(SINYAL_TURU_ETIKETI.akilli, AKILLI_PARA_ETIKETI)
    assert.deepEqual(Object.keys(SINYAL_TURU_ETIKETI).sort(), ['akilli', 'hacim', 'teknik'])
    for (const e of Object.values(SINYAL_TURU_ETIKETI)) assert.ok(!/verdict|güçlü|izle|uzak dur|değerlendir/i.test(e), e)
  })
})

describe('sinyal açıklaması (kural tanımı, LLM özeti değil)', () => {
  it('summary (şablon/AI karışık) gösterilmez; kuralın ölçtüğü olgu yazılır', () => {
    const a = sinyalAciklamasi(sonuc('A', { flags: ['smart_money_entered'], summary: 'Akıllı para girişi başladı' }), 'akilli', null)
    assert.ok(!a.includes('Akıllı para girişi başladı'))
    assert.match(a, /satıştan alıma/)
    // DÜZELT D1: teknik puan ve "/7" yazılmaz (yalnız yükseliş koşullarını sayar, sicili yok); kalıbın yönü yazılır
    assert.match(sinyalAciklamasi(sonuc('A', { technical_score: 6 }), 'teknik', null), /yükseliş yönünde/)
    assert.match(sinyalAciklamasi(sonuc('A', { flags: ['accumulation'] }), 'hacim', null), /birikim/i)
    assert.match(sinyalAciklamasi(sonuc('A', { flags: ['distribution'] }), 'hacim', null), /dağıtım/i)
  })
  it('tür yoksa: kural eşiğini geçen gözlem yok; tarama sonucu yoksa: veri bulunamadı', () => {
    assert.match(sinyalAciklamasi(sonuc('A'), null, '22 Ara'), /eşiğini geçen gözlem yok/)
    assert.match(sinyalAciklamasi(null, null, null), /veri bulunamadı/)
  })
})

describe('sinyal satırları (kullanıcının kendi evreni)', () => {
  const sonuclar = [sonuc('THYAO', { technical_score: 6 }), sonuc('ASELS', { flags: ['smart_money_entered'] }), sonuc('GARAN')]
  it('portföy + takip birleşir, tekrar yok, kanonik sembol (".IS", küçük harf)', () => {
    const s = sinyalSatirlari(['thyao.IS', 'GARAN'], ['GARAN', 'ASELS', 'KCHOL'], sonuclar)
    assert.deepEqual(s.map((x) => x.sym).sort(), ['ASELS', 'GARAN', 'KCHOL', 'THYAO'])
    assert.equal(s.find((x) => x.sym === 'THYAO')!.portfoyde, true)
    assert.equal(s.find((x) => x.sym === 'ASELS')!.portfoyde, false)
    assert.equal(s.find((x) => x.sym === 'KCHOL')!.r, null)
  })
  it('türü olan önce, sonra alfabetik (skora göre sıralama yok: sicilsiz puan sıra ima etmez)', () => {
    const s = sinyalSatirlari(['THYAO', 'GARAN'], ['ASELS', 'KCHOL'], sonuclar)
    assert.deepEqual(s.map((x) => x.sym), ['ASELS', 'THYAO', 'GARAN', 'KCHOL'])
  })
  it('tür sayıları ve özet metni (hüküm/değerlendirme yok)', () => {
    const s = sinyalSatirlari(['THYAO', 'GARAN'], ['ASELS'], sonuclar)
    assert.deepEqual(turSayilari(s), { akilli: 1, teknik: 1, hacim: 0 })
    const m = sinyalOzetMetni(s, '22 Ara')
    assert.match(m, /3 hisse/)
    assert.match(m, /2/)
    assert.ok(!/verdict|sakin gün|güçlü/i.test(m), m)
    assert.match(sinyalOzetMetni(sinyalSatirlari(['GARAN'], [], sonuclar), '22 Ara'), /hiçbirinde/)
    assert.match(sinyalOzetMetni([], null), /izlediğin hisse yok/i)
  })
})

describe('takip özeti ve alarm koşulu', () => {
  it('verisi olmayan sembol ne yükselen ne düşen sayılır', () => {
    // DÜZELT V2: bayat satır da yön sayımına girmez; ikisi tek "bayat / veri yok" sayımı
    const o = takipOzeti([{ chg: 1 }, { chg: 0 }, { chg: -2 }, { chg: null }])
    assert.deepEqual(o, { yukselen: 1, dusen: 1, degismeyen: 1, bayatVeyaYok: 1 })
  })
  it('alarm koşulu metni (DÜZELT V4: cron >= / <= ile karşılaştırır)', () => {
    assert.equal(alarmKosulu({ direction: 'above', target_price: 310 }), '310,00 ₺ ve üzerinde')
    assert.equal(alarmKosulu({ direction: 'below', target_price: 68.9 }), '68,90 ₺ ve altında')
  })
})

// ── Sunum bileşenleri: hata ≠ boş, giriş, dolu (M4, İ3) ─────────────────────
describe('Takip Listem görünümü', () => {
  const satir = { sym: 'THYAO', fiyat: 312.5, chg: 2.39, spark: [300, 305, 312.5], aciklama: 'kapanış 22 Ara', tarih: '2026-12-22', bayat: null }
  it('hata, giriş, boş ayrı metinler', () => {
    assert.match(metin(renderToStaticMarkup(createElement(TakipListesi, { durum: 'hata', satirlar: [], onYenile: () => {} }))), /şu an alınamadı/)
    assert.match(metin(renderToStaticMarkup(createElement(TakipListesi, { durum: 'giris', satirlar: [], onYenile: () => {} }))), /giriş yap/i)
    const bos = metin(renderToStaticMarkup(createElement(TakipListesi, { durum: 'hazir', satirlar: [], onYenile: () => {} })))
    assert.match(bos, /Takip listen boş/)
    assert.ok(!bos.includes('★'))
  })
  it('dolu: sembol, fiyat, değişim, kaynak ve tarih notu; hüküm sütunu yok', () => {
    const t = metin(renderToStaticMarkup(createElement(TakipListesi, { durum: 'hazir', satirlar: [satir], onYenile: () => {} })))
    assert.ok(t.includes('THYAO'), t)
    assert.ok(t.includes('312,50'), t)
    assert.ok(t.includes('+%2,39'), t)
    assert.ok(t.includes('kapanış 22 Ara'), t)
    assert.match(t, /Yahoo Finance/)
    assert.ok(!/Verdict|Güçlü İzle|Değerlendir|Uzak Dur|Bekliyor/.test(t), t)
  })
})

describe('Alarmlar görünümü', () => {
  const alarm = { id: 'a1', sembol: 'THYAO', target_price: 310, direction: 'above' as const, note: null, triggered: true, triggered_at: '2026-12-22T11:20:00Z', created_at: '2026-12-10T08:00:00Z' }
  it('hata, giriş, boş ayrı metinler', () => {
    const ortak = { alarmlar: [], silinen: null, onSil: () => {}, onYenile: () => {} }
    assert.match(metin(renderToStaticMarkup(createElement(AlarmListesi, { durum: 'hata', ...ortak }))), /şu an alınamadı/)
    assert.match(metin(renderToStaticMarkup(createElement(AlarmListesi, { durum: 'giris', ...ortak }))), /giriş yap/i)
    assert.match(metin(renderToStaticMarkup(createElement(AlarmListesi, { durum: 'hazir', ...ortak }))), /Henüz alarm kurmadın/)
  })
  it('dolu: koşul, durum ve tetiklenme saati (TSİ)', () => {
    const t = metin(renderToStaticMarkup(createElement(AlarmListesi, { durum: 'hazir', alarmlar: [alarm], silinen: null, onSil: () => {}, onYenile: () => {} })))
    assert.ok(t.includes('310,00 ₺ ve üzerinde'), t)
    assert.match(t, /Tetiklendi/)
    assert.match(t, /22 Ara 14:20/)
    assert.match(t, /Sil/)
  })
})

describe('Sinyal Takip görünümü', () => {
  const sonuclar = [sonuc('ASELS', { flags: ['smart_money_entered'], summary: 'AI yazdı', changePercent: -1.1 })]
  const satirlar = sinyalSatirlari(['THYAO'], ['ASELS'], sonuclar)
  it('hata, giriş, boş, tarama yok ayrı metinler', () => {
    const r = (durum: 'hata' | 'giris' | 'hazir' | 'tarama-yok', s = satirlar) =>
      metin(renderToStaticMarkup(createElement(SinyalListesi, { durum, satirlar: s, gun: '22 Ara', filtre: 'all', onFiltre: () => {}, onYenile: () => {} })))
    assert.match(r('hata'), /şu an alınamadı/)
    assert.match(r('giris'), /giriş yap/i)
    assert.match(r('hazir', []), /Portföyün ve takip listen boş/)
    assert.match(r('tarama-yok'), /veri bulunamadı/)
  })
  it('dolu: akıllı para etiketi, LLM özeti yok, "✦" yok, hüküm etiketi yok', () => {
    const t = metin(renderToStaticMarkup(createElement(SinyalListesi, { durum: 'hazir', satirlar, gun: '22 Ara', filtre: 'all', onFiltre: () => {}, onYenile: () => {} })))
    assert.ok(t.includes(AKILLI_PARA_ETIKETI), t)
    assert.ok(!t.includes('AI yazdı'), t)
    assert.ok(!t.includes('✦'), t)
    assert.ok(!/Verdict|Güçlü İzle|Değerlendir|Uzak Dur/.test(t), t)
    // DÜZELT V3: tarama anındaki (seans içi) değişim sütunu kaldırıldı
    assert.ok(!t.includes('-%1,10'), t)
  })
})

// ── Kaynak korumaları ───────────────────────────────────────────────────────
describe('K2 kapsamı ve kaynak korumaları (Faz C)', () => {
  it('hub ve sekme dosyaları K2 listesinde; yasak kalıp yok; ≤ 400 satır; EskiSekmeler silindi', () => {
    for (const d of SEKME_DOSYALARI) {
      assert.ok(K2_DOSYALAR.includes(d), d)
      const t = oku(d)
      t.split('\n').forEach((s, i) => { for (const k of K2_YASAK_KALIPLAR) assert.ok(!k.test(s), `${d}:${i + 1} ${k}`) })
      assert.ok(t.split('\n').length <= 400, d)
    }
    assert.ok(!existsSync(join(KOK, 'components/new/portfoyum/EskiSekmeler.tsx')))
  })
  it('hüküm etiketi, verdict sayımı ve şablona "✦" yok (envanter 46-47)', () => {
    for (const d of SEKME_DOSYALARI) {
      const t = kod(d)
      assert.ok(!/Güçlü İzle|Değerlendir|Uzak Dur|Verdict|Strong Watch|'Consider'|'Avoid'|\.action\b|✦/.test(t), d)
    }
    assert.ok(!/✦/.test(kod('lib/portfoy-sekme.ts')))
  })
  it('bakımdaki Fırsatlar sayfasına yönlendirme yok', () => {
    for (const d of SEKME_DOSYALARI) assert.ok(!/Fırsatlar|\/firsatlar/.test(kod(d)), d)
  })
  it('sessiz hata yok: boş catch / .catch(() => {}) yok; silme r.ok kontrol eder', () => {
    for (const d of SEKME_DOSYALARI) {
      const t = kod(d)
      assert.ok(!/\.catch\(\(\) => \{\s*\}\)/.test(t), d)
      assert.ok(!/catch\s*(\(\w*\))?\s*\{\s*\}/.test(t), d)
    }
    const a = kod('components/new/portfoyum/AlarmlarSekmesi.tsx')
    assert.match(a, /method: 'DELETE'/)
    assert.match(a, /!r\.ok/)
  })
  it('Özet: pozisyon silme yanıtı kontrol edilir (Faz B notu: !r.ok sessizdi)', () => {
    const t = kod('components/new/PortfoyumScreen.tsx')
    const sil = t.slice(t.indexOf('async function remove('), t.indexOf('function downloadCSV'))
    assert.match(sil, /if \(!r\.ok\)/)
    assert.match(sil, /setSilHata\(true\)/)
    assert.match(t, /silHata && .*Pozisyon silinemedi/)
  })
  it('hub: her sekme kendi modülünden yalnız seçilince yüklenir; eski dark/ie kapsamı yok', () => {
    const h = kod('components/new/PortfolyoHubScreen.tsx')
    for (const m of ['TakipSekmesi', 'AlarmlarSekmesi', 'SinyalTakipSekmesi']) {
      assert.match(h, new RegExp(`dynamic\\(\\(\\) => import\\('@/components/new/portfoyum/${m}'\\)`), m)
    }
    assert.ok(!/className="dark\b/.test(h))
    assert.ok(!/EskiSekmeler/.test(h))
  })
  it('Sinyal Takip: akıllı para tahmini ve OHLCV; geçmiş başarısı ölçülmedi notu; yasal feragat', () => {
    const t = kod('components/new/portfoyum/SinyalTakipSekmesi.tsx')
    assert.match(t, /AKILLI_PARA_ETIKETI|SINYAL_TURU_ETIKETI/)
    assert.match(t, /geçmiş başarısı ölçülmedi/)
    assert.match(t, /<YasalFeragat gorunum="k2"/)
  })
  it('Alarmlar sekmesi bugunTetiklenenSayisi kullanır (Ana Sayfa zili ile aynı TR günü)', () => {
    const t = kod('components/new/portfoyum/AlarmlarSekmesi.tsx')
    assert.match(t, /bugunTetiklenenSayisi\(/)
    assert.ok(!/toDateString/.test(t))
  })
  it('Takip Listem toplu kapanış ucunu ve Bugün ile aynı satır türetimini kullanır', () => {
    const t = kod('components/new/portfoyum/TakipSekmesi.tsx')
    assert.ok(t.includes('topluKapanisGetir'))
    assert.ok(t.includes('takipSatirlari'))
    assert.ok(!t.includes('/api/ohlcv?symbol'))
    assert.ok(!t.includes('/api/smart-signal'), 'Takip Listem tarama (verdict) verisine bağlı değil')
  })
})
