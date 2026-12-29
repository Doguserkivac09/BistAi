/**
 * K2 Hisse Detay — son küçük tur (denetçi NOT'ları).
 *  1. Kâr olgu cümleleri ayrı kalıplarla (bozuk "… göre iki dönemde de zarar" yok); sıfır sınır durumları.
 *  2. Haberler: KAP okunamadı ≠ KAP boş.
 *  3. Tarama puanı nötr renk; puan yoksa "—".
 *  4. Hasılat yıllık değişimi aynı çeyrek geçen yıl (sıra numarası değil yıl+çeyrek eşleşmesi); taban ≤ 0 ya da
 *     |değişim| > %500 → null (D40).
 * Örnek değerler yalnız testtir.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { hisseOzeti } from '../hisse/ozet'
import { karDegisimi, karOlguCumlesi, type KarOlgusu } from '../hisse/ceyrek-kar'
import { computeEarningsQuality } from '../earnings-quality-engine'
import { hasilatYoYGosterim } from '../hisse/finansal'
import type { IsyQuarter } from '../isyatirim-financials'
import { HaberlerGorunum, KAP_NOTU } from '../../components/new/hisse/HaberlerSekmesi'

;(globalThis as { React?: typeof React }).React = React
const oku = (y: string) => readFileSync(join(process.cwd(), y), 'utf8')
const metin = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim()

describe('1 — kâr olgu cümleleri', () => {
  const k = (oran: number | null, olgu: KarOlgusu | null) => ({ etiket: '2026/3. çeyrek', yillik: { oran, olgu, tabanEtiket: '2025/3. çeyrek' } })
  it('yıllık kalıplar', () => {
    assert.equal(hisseOzeti({ kar: k(null, 'iki-donem-zarar') })[0], '2026/3. çeyrekte ve geçen yılın aynı çeyreğinde net zarar var.')
    assert.equal(hisseOzeti({ kar: k(null, 'zarardan-kara') })[0], '2026/3. çeyrekte net kâr, geçen yılın aynı çeyreğindeki zarardan kâra döndü.')
    assert.equal(hisseOzeti({ kar: k(null, 'kardan-zarara') })[0], '2026/3. çeyrekte net kâr, geçen yılın aynı çeyreğindeki kârdan zarara döndü.')
  })
  it('çeyreklik kalıplar "önceki çeyrek"', () => {
    assert.equal(karOlguCumlesi('zarardan-kara', '2026/3. çeyrek', 'ceyreklik'), '2026/3. çeyrekte net kâr, önceki çeyrekteki zarardan kâra döndü.')
    assert.equal(karOlguCumlesi('iki-donem-zarar', '2026/3. çeyrek', 'ceyreklik'), '2026/3. çeyrekte ve önceki çeyrekte net zarar var.')
  })
  it('sıfır sınırları olguya düşer', () => {
    assert.equal(karDegisimi(0, -5, 'x')!.olgu, 'zarar-sifirlandi')
    assert.equal(karDegisimi(-5, 0, 'x')!.olgu, 'sifirdan-zarara')
    assert.equal(karOlguCumlesi('sifirdan-zarara', '2026/3. çeyrek'), '2026/3. çeyrekte net zarar var; geçen yılın aynı çeyreğinde net kâr sıfırdı.')
    assert.equal(karDegisimi(-5, -3, 'x')!.olgu, 'iki-donem-zarar')
  })
})

describe('2 — KAP: kaynak hatayı 200+[] olarak yuttuğu için boş liste "yok" sayılmaz', () => {
  const haber = { durum: 'tamam' as const, liste: [] }
  it('hata da boş da → "şu an alınamıyor"; "bulunamadı" hiç yazılmaz (lib/kap.ts hata ≠ boş ayırana kadar)', () => {
    for (const durum of ['hata', 'tamam'] as const) {
      const h = metin(renderToStaticMarkup(createElement(HaberlerGorunum, { sembol: 'THYAO', haber, kap: { durum, liste: [] } })))
      assert.ok(h.includes(KAP_NOTU), durum)
      assert.ok(!/KAP duyurusu bulunamad/.test(h), durum)
    }
  })
})

describe('3 — Tarama puanı nötr', () => {
  it('puan/bar ai rengi taşımaz; puan yoksa "—"', () => {
    const src = oku('components/new/TaramaScreen.tsx')
    assert.doesNotMatch(src, /text-ai|bg-ai/)
    assert.match(src, /confluenceScore == null/)
  })
})

describe('4 — hasılat yıllık değişimi aynı çeyrekten (D40)', () => {
  const q = (year: number, quarter: 1 | 2 | 3 | 4, revenue: number): IsyQuarter =>
    ({ year, quarter, label: `${year}Q${quarter}`, fields: { revenue, operatingProfit: 10, netIncome: 6 }, ebitda: 10 })
  it('arada eksik çeyrek varsa sıra numarası yanlış çeyreği alırdı; eşleşme doğru çeyreği alır', () => {
    // 2025Q2 eksik: sondan 5. eleman 2024Q4 olurdu.
    const qs = [q(2024, 3, 90), q(2024, 4, 999), q(2025, 1, 95), q(2025, 3, 100), q(2025, 4, 100), q(2026, 1, 100), q(2026, 2, 100), q(2026, 3, 110)]
    assert.ok(Math.abs(computeEarningsQuality(qs).revenueYoY! - 0.1) < 1e-9)
  })
  it('geçen yılın çeyreği yoksa null; taban ≤ 0 → null', () => {
    assert.equal(computeEarningsQuality([q(2025, 4, 100), q(2026, 1, 100), q(2026, 2, 100), q(2026, 3, 110)]).revenueYoY, null)
    assert.equal(computeEarningsQuality([q(2025, 3, -5), q(2025, 4, 100), q(2026, 1, 100), q(2026, 2, 100), q(2026, 3, 100)]).revenueYoY, null)
  })
  it('%500 sınırı yalnız gösterimde: motor ham değeri korur (bayrak/skor girdisi), ekran yazmaz', () => {
    // 10 → 100: +%900. Motor bayraklar için ham değeri tutmalı; sınır motora kaçarsa alacak/stok uyarıları kaybolur.
    const ham = computeEarningsQuality([q(2025, 3, 10), q(2025, 4, 100), q(2026, 1, 100), q(2026, 2, 100), q(2026, 3, 100)]).revenueYoY
    assert.ok(ham != null && Math.abs(ham - 9) < 1e-9)
    assert.equal(hasilatYoYGosterim(ham), null)
    assert.equal(hasilatYoYGosterim(5), 5)
    assert.equal(hasilatYoYGosterim(-0.2), -0.2)
    assert.equal(hasilatYoYGosterim(null), null)
  })
})
