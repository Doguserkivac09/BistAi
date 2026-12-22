/**
 * Sahiplik yapısı kartı (eski "Yabancı Yatırımcı Analizi") — spec
 * docs/specs/2026-12-22-takas-verisi.md, A yolu (kabul 1-3; İ1, İ2, İ3, İ5).
 * Kart Yahoo kurumsal / içeriden payını nötr sayı olarak gösterir; takas verisi değildir.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { LISTE_DISI_METNI } from '../sembol-evreni'
import { TEMEL_VERI_ALINAMADI, type PanelDurumu } from '../panel-yaniti'
import type { YahooFundamentals } from '../yahoo-fundamentals'
import {
  SAHIPLIK_BASLIK,
  SAHIPLIK_NOTU,
  SAHIPLIK_VERI_YOK,
  SAHIPLIK_TARIH_YOK,
  sahiplikSatirlari,
} from '../sahiplik-yapisi'
import { SahiplikKartiGorunum } from '../../components/SahiplikKarti'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '')

function veri(inst: number | null, ins: number | null, short: number | null = 7.2): YahooFundamentals {
  return {
    institutionsPercentHeld: inst,
    insidersPercentHeld: ins,
    shortRatio: short,
  } as unknown as YahooFundamentals
}

const goster = (durum: PanelDurumu<YahooFundamentals>) =>
  metin(renderToStaticMarkup(createElement(SahiplikKartiGorunum, { durum })))

/** Kartta ve çevresinde bulunmaması gereken hüküm/yorum metinleri (İ1/İ5). */
const YASAK = [
  /bullish/i,
  /bearish/i,
  /Güçlü Kurumsal İlgi/i,
  /Orta Kurumsal İlgi/i,
  /Düşük Kurumsal İlgi/i,
  /açığa satış baskısı/i,
  /yönetim inancı/i,
  /Short Ratio/i,
  /Yabancı/,
  /yabancı ilgi/i,
  /Yorum kılavuzu/i,
]

describe('sahiplik yapısı — metinler (tek kaynak)', () => {
  it('başlık ve not', () => {
    assert.equal(SAHIPLIK_BASLIK, 'Sahiplik yapısı (Yahoo)')
    assert.match(SAHIPLIK_NOTU, /Takas verisi değildir/)
    assert.match(SAHIPLIK_NOTU, /Borsa İstanbul lisanslı ve ücretlidir/)
    assert.match(SAHIPLIK_NOTU, /Kurumsal pay yabancı payı anlamına gelmez/)
    assert.equal(SAHIPLIK_TARIH_YOK, 'tarih bilgisi yok — güncel olmayabilir')
    assert.match(SAHIPLIK_NOTU, /bildirimlerden derlediği/)
  })
})

describe('sahiplik yapısı — satırlar (saf)', () => {
  it('ikisi de null → null (veri yok)', () => {
    assert.equal(sahiplikSatirlari(veri(null, null)), null)
  })

  it('oranları yüzdeye çevirir, shortRatio taşımaz', () => {
    const s = sahiplikSatirlari(veri(0.4532, 0.051))
    assert.deepEqual(s, [
      { etiket: 'Kurumsal pay', deger: '%45,3' },
      { etiket: 'İçeriden pay', deger: '%5,1' },
    ])
  })

  it('biri null ise o satır "veri yok" yazar, 0 göstermez', () => {
    const s = sahiplikSatirlari(veri(0.2, null))
    assert.deepEqual(s, [
      { etiket: 'Kurumsal pay', deger: '%20,0' },
      { etiket: 'İçeriden pay', deger: 'veri yok' },
    ])
  })
})

describe('sahiplik yapısı — kart görünümü', () => {
  it('veri varken: başlık, not, sayılar, kaynak + tarih; hüküm yok', () => {
    const t = goster({ tur: 'tamam', veri: veri(0.62, 0.12, 9.1) })
    assert.match(t, /Sahiplik yapısı \(Yahoo\)/)
    assert.match(t, /Takas verisi değildir/)
    assert.match(t, /%62,0/)
    assert.match(t, /%12,0/)
    assert.match(t, /Kaynak: Yahoo Finance · tarih bilgisi yok — güncel olmayabilir/)
    assert.doesNotMatch(t, /9[.,]1/)
    for (const y of YASAK) assert.doesNotMatch(t, y, String(y))
  })

  it('ikisi de null → "veri yok" (gauge/0 yok)', () => {
    const t = goster({ tur: 'tamam', veri: veri(null, null) })
    assert.match(t, /Sahiplik yapısı \(Yahoo\)/)
    assert.match(t, new RegExp(SAHIPLIK_VERI_YOK))
    assert.doesNotMatch(t, /%0/)
  })

  it('alınamadı → TEMEL_VERI_ALINAMADI', () => {
    assert.match(goster({ tur: 'hata' }), new RegExp(TEMEL_VERI_ALINAMADI))
  })

  it('evren dışı → LISTE_DISI_METNI', () => {
    assert.ok(goster({ tur: 'evren_disi' }).includes(LISTE_DISI_METNI))
  })
})

describe('sahiplik yapısı — kaynak taraması', () => {
  it('kart dosyasında hüküm metni, eşik rengi ve shortRatio yok', () => {
    const src = oku('components/SahiplikKarti.tsx')
    for (const y of YASAK) assert.doesNotMatch(src, y, String(y))
    assert.doesNotMatch(src, /shortRatio/)
    assert.doesNotMatch(src, /emerald|red-400|orange-|amber-/)
  })

  it('Hisse Detay "Yabancı Yatırımcı Analizi" başlığını kullanmıyor', () => {
    const src = oku('app/hisse/[sembol]/HisseDetailClient.tsx')
    assert.doesNotMatch(src, /Yabancı Yatırımcı Analizi/)
    assert.doesNotMatch(src, /Yabancı Takas/)
  })
})
