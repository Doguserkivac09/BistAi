/**
 * Dünya Gündemi ekranı — resmi açıklama listesi ve "Nasıl çalışır" (kabul 17'nin Faz 1a parçası). Sunucu tarafı
 * statik render; tarayıcı yok.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { ResmiAciklamalar } from '../../components/new/dunya/ResmiAciklamalar'
import { NasilCalisir } from '../../components/new/dunya/NasilCalisir'

// tsx klasik JSX dönüşümü kullanır (tsconfig jsx: preserve); bileşenler global React bekler.
;(globalThis as { React?: typeof React }).React = React

describe('ResmiAciklamalar', () => {
  it('resmi başlık tırnak içinde ve "resmi açıklama · EN" etiketiyle; https link rel korumalı', () => {
    const html = renderToStaticMarkup(createElement(ResmiAciklamalar, { liste: [{ id: 'a', kaynak: 'Fed', url: 'https://www.federalreserve.gov/a.htm', baslik: 'Federal Reserve Board announces X', zaman: '2026-12-17T20:30:00.000Z' }] }))
    assert.match(html, /“Federal Reserve Board announces X”/)
    assert.match(html, /resmi açıklama · EN/)
    assert.match(html, /rel="noopener noreferrer nofollow"/)
  })
  it('URL\'si güvenli olmayan öğe linksiz gösterilir; metin kaçışlanır', () => {
    const html = renderToStaticMarkup(createElement(ResmiAciklamalar, { liste: [{ id: 'a', kaynak: 'ECB', url: null, baslik: '<img src=x onerror=alert(1)>', zaman: '2026-12-17T20:30:00.000Z' }] }))
    assert.ok(!html.includes('<a '))
    assert.ok(!html.includes('<img'))
    assert.ok(html.includes('&lt;img'))
  })
  it('liste boşsa "veri yok" der (İ3)', () => {
    assert.match(renderToStaticMarkup(createElement(ResmiAciklamalar, { liste: [] })), /veri yok/)
  })
})

describe('NasilCalisir', () => {
  it('B11 notu ilk cümle; sayaçlar, şartı okunmamış ve kullanılmayan yayıncılar listelenir; veri yoksa —', () => {
    const html = renderToStaticMarkup(createElement(NasilCalisir, { sayaclar: { islenenGdelt: 1500, yasakli: 20, taninmis: 9, kuyrugaAlinan: 9, bayat: 3, kacirilanDosya: 0, kuyruk: 4, adayKume7g: 1 } }))
    assert.match(html, /<p>Bu sayfa yalnız dünya gündemini izler/)
    assert.match(html, /Son 24 saatte işlenen GDELT haberi: <span[^>]*>1500<\/span>/)
    assert.match(html, /Middle East Eye/)
    assert.match(html, /aa\.com\.tr/)
    assert.match(renderToStaticMarkup(createElement(NasilCalisir, { sayaclar: null })), />—</)
  })
})
