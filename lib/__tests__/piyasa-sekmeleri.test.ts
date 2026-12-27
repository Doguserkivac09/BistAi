/**
 * Piyasa Faz 1b — sekme satırı, URL'den türetilen sekme ve sektör niyetli bağlantılar
 * (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md "Teknik tasarım (Faz 1b)" B1, kabul 1–2).
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { PIYASA_SEKMELERI, piyasaSekmesiCoz } from '../piyasa-sekmeleri'
import { dahaMenusu } from '../alt-menu'
import { PiyasaSekmeleri } from '../../components/new/PiyasaSekmeleri'

;(globalThis as { React?: typeof React }).React = React

const KOK = join(__dirname, '..', '..')
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '')

describe('piyasaSekmesiCoz (kabul 1, D1)', () => {
  it('bilinmeyen, boş ve eksik değer → buyuk; dizi ise ilk eleman', () => {
    assert.equal(piyasaSekmesiCoz(undefined), 'buyuk')
    assert.equal(piyasaSekmesiCoz('xyz'), 'buyuk')
    assert.equal(piyasaSekmesiCoz('dunya'), 'buyuk')
    assert.equal(piyasaSekmesiCoz(['emtia', 'x']), 'emtia')
    assert.equal(piyasaSekmesiCoz([]), 'buyuk')
    assert.equal(piyasaSekmesiCoz(null), 'buyuk')
    assert.equal(piyasaSekmesiCoz(''), 'buyuk')
  })
  it('geçerli kimlikler kendisine çözülür', () => {
    for (const k of ['buyuk', 'emtia', 'sektorler', 'gundem'] as const) assert.equal(piyasaSekmesiCoz(k), k)
  })
  it('sıra ve etiketler: Büyük resim · Emtia & Döviz · Sektörler · Gündem', () => {
    assert.deepEqual(PIYASA_SEKMELERI.map((s) => s.label), ['Büyük resim', 'Emtia & Döviz', 'Sektörler', 'Gündem'])
    assert.deepEqual(PIYASA_SEKMELERI.map((s) => s.key), ['buyuk', 'emtia', 'sektorler', 'gundem'])
  })
})

describe('sekme satırı render (kabul 1)', () => {
  it('hub: dört düğme + Dünya bağlantısı, sıra Büyük resim · Emtia & Döviz · Sektörler · Gündem · Dünya', () => {
    const html = renderToStaticMarkup(createElement(PiyasaSekmeleri, { aktif: 'buyuk', onSec: () => {} }))
    assert.equal((html.match(/<button/g) ?? []).length, 4)
    const t = metin(html)
    const sira = ['Büyük resim', 'Emtia &amp; Döviz', 'Sektörler', 'Gündem', 'Dünya'].map((x) => t.indexOf(x))
    assert.ok(sira.every((i) => i >= 0), String(sira))
    assert.deepEqual([...sira].sort((a, b) => a - b), sira)
  })
  it('Dünya sayfasında: dört sekme /makro?tab=… bağlantısı, Dünya etkin', () => {
    const html = renderToStaticMarkup(createElement(PiyasaSekmeleri, { aktif: 'dunya' }))
    for (const k of ['buyuk', 'emtia', 'sektorler', 'gundem']) assert.ok(html.includes(`href="/makro?tab=${k}"`), k)
    assert.match(html, /aria-current="page"[^>]*>Dünya</)
  })
  it('PiyasaSekmeleri.tsx kendi listesini tanımlamaz; lib/piyasa-sekmeleri kullanılır', () => {
    const k = oku('components/new/PiyasaSekmeleri.tsx')
    assert.ok(k.includes("from '@/lib/piyasa-sekmeleri'"))
    assert.ok(!/label:\s*'/.test(k))
    assert.ok(!/export type PiyasaSekme\b/.test(k))
  })
})

describe('PiyasaScreen sekmeyi URL\'den türetir (D1)', () => {
  const k = oku('components/new/PiyasaScreen.tsx')
  it('useSearchParams + piyasaSekmesiCoz; yerel sekme durumu ve mount-once okuma yok', () => {
    assert.ok(k.includes('useSearchParams'))
    assert.ok(k.includes('piyasaSekmesiCoz('))
    assert.ok(!/useState<PiyasaSekme>/.test(k))
    assert.ok(!/useState<PiyasaTab>/.test(k))
    assert.ok(!k.includes('window.location.search'))
  })
  it('sekme tıklanınca adres ?tab=<k> olur (replaceState)', () => {
    assert.ok(/history\.replaceState\(null, '', `\?tab=\$\{/.test(k))
  })
  it('makro sayfası Suspense sarmalı (useSearchParams statik kabukta)', () => {
    const p = oku('app/(uygulama)/makro/page.tsx')
    assert.ok(p.includes('<Suspense'))
    assert.ok(p.includes('fallback='))
  })
})

describe('sektör niyetli bağlantılar (kabul 2)', () => {
  // K1 Faz 2: Bugün'ün sektör bağlantısı "Piyasada bugün" bölümünde tek "Tüm sektörler →" oldu
  // (eski iki bağlantılı iki sütunlu düzen kalktı); niyet aynı: Piyasa'nın Sektörler sekmesi.
  it('Bugün: sektör bağlantısı ?tab=sektorler, çıplak /makro yok', () => {
    const k = oku('components/new/bugun/PiyasadaBugun.tsx')
    assert.ok(k.includes('<TumuBaglantisi href="/makro?tab=sektorler">Tüm sektörler</TumuBaglantisi>'))
    for (const yol of ['components/new/BugunScreen.tsx', 'components/new/bugun/PiyasadaBugun.tsx']) {
      assert.ok(!/href="\/makro"/.test(oku(yol)), yol)
    }
  })
  // K1 Faz 1b: eski "Diğer" penceresi (Sektör Analizi düğmesi) kalktı; spec'teki "Daha" listesinde
  // sektör girişi yok (Piyasa sekmesinden erişilir). Kenar çubuğu da sektöre ayrı bağlantı vermez.
  it('Daha listesinde ve kenar çubuğunda sektör girişi yok; Sektör detayı Geri → ?tab=sektorler', () => {
    const satirlar = dahaMenusu({ viop: false, firsatlar: false, aiPortfoyler: false }).flatMap((g) => g.satirlar)
    assert.deepEqual(satirlar.filter((s) => /sektör/i.test(s.label) || s.href.includes('sektor')), [])
    assert.ok(!/sektor/i.test(oku('components/new/k1/KenarCubugu.tsx').replace(/\/\/.*$/gm, '')))
    assert.ok(/<Link href="\/makro\?tab=sektorler" aria-label="Geri"/.test(oku('components/new/SektorDetayScreen.tsx')))
  })
  it('genel "Piyasa" notu: büyük resim · emtia · sektör · gündem', () => {
    for (const yol of ['app/(uygulama)/firsatlar/page.tsx', 'app/(uygulama)/viop/page.tsx', 'app/(uygulama)/ai-portfoyler/page.tsx']) {
      const k = oku(yol)
      assert.ok(k.includes("not: 'büyük resim · emtia · sektör · gündem'"), yol)
      assert.ok(!k.includes('sektör · emtia · gündem'), yol)
    }
  })
})
