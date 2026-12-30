/**
 * K2 Hisse Detay — token'lar, dosya kuralı, İ1 kaldırmaları ve bileşen durumları
 * (docs/specs/2026-12-29-k2-hisse-detay.md). Saf hesaplar: hisse-k2.test.ts.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { degiskenBlogu, globalsCss } from './yardimci/k1-css'
import { K2_DOSYALAR, K2_YASAK_KALIPLAR, k2EkraniMi } from '../k2'
import { OZET_DIPNOT, OZET_YOK, yasakIfade } from '../hisse/ozet'
import { OzetKarti } from '../../components/new/hisse/OzetKarti'
import { TakasSekmesi, TAKAS_METNI } from '../../components/new/hisse/TakasSekmesi'
import { IstatistikKutusu } from '../../components/new/hisse/IstatistikKutusu'
import { FiyatGrafigi } from '../../components/new/hisse/FiyatGrafigi'
import { HisseSekmeleri } from '../../components/new/hisse/HisseSekmeleri'
import { AltMenu } from '../../components/new/k1/AltMenu'

;(globalThis as { React?: typeof React }).React = React

const require = createRequire(import.meta.url)
const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const ciz = (el: React.ReactElement) => renderToStaticMarkup(el)

const CSS = globalsCss()
const K2 = degiskenBlogu(CSS, '.k2')
const TOKENLAR = ['zemin', 'isik', 'kart', 'kenar', 'cizgi', 'ink', 't2', 't3', 'vurgu', 'vurgu-acik', 'hap', 'hap-kenar', 'aralik', 'yesil', 'camgobegi', 'kirmizi', 'balon', 'mor', 'mor-koyu', 'mor-kenar', 'yildiz', 'logo']

function kanal(ad: string): [number, number, number] {
  const v = K2[`--k2-${ad}`]
  assert.ok(v, ad)
  const p = v.split(/\s+/).map(Number)
  return [p[0]!, p[1]!, p[2]!]
}
function parlaklik([r, g, b]: [number, number, number]): number {
  const f = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
function kontrast(a: string, b: string): number {
  const [x, y] = [parlaklik(kanal(a)), parlaklik(kanal(b))]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

describe('K2 token\'ları', () => {
  it('her token `.k2` kapsamında, kanal biçiminde; :root ve .dark K2 adı taşımaz', () => {
    for (const t of TOKENLAR) assert.match(K2[`--k2-${t}`] ?? '', /^\d{1,3} \d{1,3} \d{1,3}$/, t)
    assert.ok(!Object.keys(degiskenBlogu(CSS, ':root')).some((k) => k.startsWith('--k2-')))
    assert.ok(!Object.keys(degiskenBlogu(CSS, '.dark')).some((k) => k.startsWith('--k2-')))
  })
  it('tailwind her token için rgb(var(--k2-x) / <alpha-value>)', () => {
    const renk = require(join(KOK, 'tailwind.config.js')).theme.extend.colors as Record<string, string>
    for (const t of TOKENLAR) assert.equal(renk[`k2-${t}`], `rgb(var(--k2-${t}) / <alpha-value>)`, t)
  })
  it('metin kontrastı ≥ 4,5 (kart ve zemin üstünde)', () => {
    for (const zemin of ['kart', 'zemin', 'balon', 'mor-koyu']) {
      for (const yazi of ['ink', 't2', 't3', 'yesil', 'kirmizi']) {
        assert.ok(kontrast(yazi, zemin) >= 4.5, `${yazi}/${zemin}: ${kontrast(yazi, zemin).toFixed(2)}`)
      }
    }
    assert.ok(kontrast('ink', 'mor') >= 4.5)
    assert.ok(kontrast('t2', 'mor') >= 4.5)
    assert.ok(kontrast('vurgu-acik', 'zemin') >= 4.5)
    assert.ok(kontrast('ink', 'aralik') >= 4.5 && kontrast('ink', 'logo') >= 4.5)
  })
})

describe('K2 dosya kuralı', () => {
  it('liste boş değil, her dosya var ve ≤ 400 satır', () => {
    assert.ok(K2_DOSYALAR.length > 5)
    for (const d of K2_DOSYALAR) {
      assert.ok(existsSync(d), d)
      assert.ok(oku(d).split('\n').length <= 400, `${d} 400 satırı aşıyor`)
    }
  })
  it('components/new/hisse altındaki her dosya listede', () => {
    for (const ad of readdirSync('components/new/hisse')) assert.ok(K2_DOSYALAR.includes(`components/new/hisse/${ad}`), ad)
  })
  it('yasak kalıp: sabit hex, ie-glass, font-mono, eski renk adları, k1-* adları', () => {
    const ihlal: string[] = []
    for (const d of K2_DOSYALAR) {
      oku(d).split('\n').forEach((s, i) => { for (const k of K2_YASAK_KALIPLAR) if (k.test(s)) ihlal.push(`${d}:${i + 1} ${k}`) })
    }
    assert.deepEqual(ihlal, [])
  })
  // K3 Faz A (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md kabul 1): /bugun da K2; Faz B'de /portfolyo da.
  it('K2 adresleri: hisse detay, Ana Sayfa (/bugun) ve Portföy (/portfolyo)', () => {
    assert.equal(k2EkraniMi('/hisse/THYAO'), true)
    assert.equal(k2EkraniMi('/hisse/THYAO?x=1'), true)
    assert.equal(k2EkraniMi('/hisse'), false)
    assert.equal(k2EkraniMi('/makro'), false)
    assert.equal(k2EkraniMi('/bugun'), true)
    assert.equal(k2EkraniMi('/bugunx'), false)
    assert.equal(k2EkraniMi('/portfolyo'), true)
    assert.equal(k2EkraniMi('/portfolyox'), false)
  })
})

describe('İ1 — kaldırılan hüküm yüzeyleri (dürüstlük envanteri Hisse Detay satırları)', () => {
  const YASAK_KOD = [
    /Pozitif|Zayıf|Riskli|Güçlü Pozitif/, /Güven\b/, /Hedef\b/, /En güvenilir sinyal/, /ÇOK GÜÇLÜ|★/,
    /alıcı|satıcı/, /ucuz|pahalı/, /\/api\/signal-stats/, /\/api\/investment-score/, /computeStockScore/, /detectAllSignals/,
    /ratingLabel|decisionTr|priceTargets|confidence/,
  ]
  it('K2 dosyalarının kodunda yok', () => {
    for (const d of K2_DOSYALAR) {
      const k = kod(d)
      for (const r of YASAK_KOD) assert.ok(!r.test(k), `${d}: ${r}`)
    }
  })
  it('Haberler sekmesinde KAP notu; Takas lisans metni', () => {
    // DÜZELT 11: Haberler bölümü kendi dosyasında; KAP notu orada (yalnız KAP verisi yokken).
    assert.match(oku('components/new/hisse/HaberlerSekmesi.tsx'), /KAP açıklamaları şu an alınamıyor/)
    assert.equal(TAKAS_METNI, 'Takas ve kurum verisi lisanslı; şimdilik gösterilemiyor.')
    assert.match(metin(ciz(createElement(TakasSekmesi))), /Takas ve kurum verisi lisanslı; şimdilik gösterilemiyor\./)
  })
})

describe('Özet kartı', () => {
  it('başlık, cümleler, dipnot ve › düğmesi', () => {
    const html = ciz(createElement(OzetKarti, { cumleler: ['Son açıklanan çeyrekte net kâr, geçen yılın aynı çeyreğine göre %38 arttı.'] }))
    const t = metin(html)
    assert.match(t, /BISTAI Hisse Özeti/)
    assert.match(t, /%38 arttı/)
    assert.ok(t.includes(OZET_DIPNOT))
    assert.match(html, /aria-expanded="false"/)
    assert.equal(yasakIfade(t.replace(OZET_DIPNOT, '')), null)
  })
  it('cümle yoksa "Özet için yeterli veri bulunamadı." ve düğme yok', () => {
    const html = ciz(createElement(OzetKarti, { cumleler: [] }))
    assert.ok(metin(html).includes(OZET_YOK))
    assert.ok(!/<button/.test(html))
  })
})

describe('İstatistik kutusu', () => {
  it('üç sütun; işlem adedi "veri yok"; hacim yaklaşık', () => {
    const t = metin(ciz(createElement(IstatistikKutusu, { tlHacim: 6.8e9, hacimKati5: 1.8, piyasaDegeri: 432.1e9, seansSuruyor: false })))
    assert.match(t, /Hacim ≈6,8 Mr ₺ 5 g\. ort\. ×1,8/)
    assert.match(t, /İşlem Adedi veri yok/)
    // DÜZELT 1: piyasa değerinin altında günlük değişim yazılmaz.
    assert.match(t, /Piyasa Değeri 432,1 Mr ₺$/)
  })
  it('veri yokken her sütun "veri yok"', () => {
    const t = metin(ciz(createElement(IstatistikKutusu, { tlHacim: null, hacimKati5: null, piyasaDegeri: null, seansSuruyor: false })))
    assert.equal((t.match(/veri yok/g) ?? []).length, 3)
  })
})

describe('Fiyat grafiği', () => {
  const temel = { aralik: '1G' as const, onAralik: () => {}, etiket: 'THYAO fiyatı' }
  it('eksen, balon (fiyat + zaman) ve altı aralık hapı', () => {
    const html = ciz(createElement(FiyatGrafigi, { ...temel, durum: 'tamam', seri: { degerler: [303.2, 309.9, 313.8, 312.5], sonZamanMetni: '29 Ara 16:00' } }))
    const t = metin(html)
    for (const e of ['302', '306', '310', '314']) assert.ok(t.includes(e), e)
    assert.match(t, /312,50 ₺ 29 Ara 16:00/)
    assert.deepEqual([...html.matchAll(/aria-pressed="(true|false)"[^>]*>([^<]+)</g)].map((m) => m[2]), ['1G', '1H', '1A', '3A', '1Y', 'Tümü'])
  })
  it('hata ≠ boş', () => {
    assert.match(metin(ciz(createElement(FiyatGrafigi, { ...temel, durum: 'hata', seri: { degerler: [], sonZamanMetni: null } }))), /Grafik verisi şu an alınamadı\./)
    assert.match(metin(ciz(createElement(FiyatGrafigi, { ...temel, durum: 'tamam', seri: { degerler: [1], sonZamanMetni: null } }))), /Grafik için veri yok\./)
  })
})

describe('Sekmeler ve alt menü', () => {
  it('hap sekmeler referans sırasıyla', () => {
    const t = metin(ciz(createElement(HisseSekmeleri, { etkin: 'genel', onSec: () => {} })))
    assert.equal(t, 'Genel Finansal Takas Teknik Haberler')
  })
  it('hisse rotasında alt menü ikonlu K2 görünüm; diğer rotalarda K1 düz yazı', () => {
    const k2 = ciz(createElement(AltMenu, { pathname: '/hisse/THYAO', dahaAcik: false, onDaha: () => {}, k2: true }))
    assert.match(k2, /class="k2 /)
    assert.equal((k2.match(/<svg/g) ?? []).length, 5)
    assert.match(k2, /aria-current="page"[^>]*class="[^"]*text-k2-vurgu-acik/)
    const k1 = ciz(createElement(AltMenu, { pathname: '/makro', dahaAcik: false, onDaha: () => {} }))
    assert.ok(!/<svg/.test(k1) && !/k2-/.test(k1))
  })
  it('kabuk yalnız hisse rotasında K2: mobil üst bar gizli, zemin ve alt menü K2', () => {
    const k = oku('components/new/AppShell.tsx')
    assert.match(k, /const k2 = k2EkraniMi\(yol\)/)
    assert.match(k, /<AltMenu [^>]*k2=\{k2\}/)
    assert.match(k, /<EskiEkranZemini [^>]*k2=\{k2\}/)
  })
})
