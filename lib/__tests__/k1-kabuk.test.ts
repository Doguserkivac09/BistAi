/**
 * K1 kabuğu — Faz 1b (docs/specs/2026-12-27-tasarim-k1.md "AltMenu", "Daha penceresi",
 * "Masaüstü", kabul 2, 5, 10).
 *  - AltMenu: 5 sekme, etkin sekme `altMenuEtkin`'den; "Daha Fazla" pencere açar. Etiketler K2'de referanstaki
 *    gibi (docs/specs/2026-12-29-k2-hisse-detay.md "G"): Ana Sayfa · Piyasalar · Keşfet · Portföy · Daha Fazla;
 *    AI Asistan Daha Fazla penceresinde, hisse tarama Keşfet sekmesinde. Hisse rotasında ikonlu K2 görünüm.
 *  - DahaPenceresi: kutusuz gruplu liste; bakım bayraklarına uyar; portal kullanmaz
 *    (K1 font değişkenleri `app/(uygulama)/layout.tsx` sarmalayıcısında kalsın).
 *  - Kenar çubuğu: korunur (e2e `aside nav`), etkin öğe işaretli; AI Portföyleri gizli.
 *  - AppShell: ≤ 349 satır; eski "Diğer" penceresi kalktı; bağlanma sayacı duruyor.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { AltMenu } from '../../components/new/k1/AltMenu'
import { DahaPenceresi } from '../../components/new/k1/DahaPenceresi'
import { KenarCubugu } from '../../components/new/k1/KenarCubugu'
import { dahaMenusu } from '../alt-menu'
import { K1_DOSYALAR } from '../k1-dosyalar'

// tsx klasik JSX dönüşümü kullanır (tsconfig jsx: preserve); bileşenler global React bekler.
;(globalThis as { React?: typeof React }).React = React

const metin = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const alt = (pathname: string, dahaAcik = false) =>
  renderToStaticMarkup(createElement(AltMenu, { pathname, dahaAcik, onDaha: () => {} }))

/** `aria-current="page"` taşıyan bağlantıların görünen adları. */
function gecerliBaglantilar(html: string): string[] {
  return [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => metin(m[1]))
}

describe('AltMenu (kabul 5)', () => {
  it('beş sekme sırayla: Ana Sayfa, Piyasalar, Keşfet, Portföy, Daha Fazla', () => {
    const t = metin(alt('/bugun'))
    assert.equal(t, 'Ana Sayfa Piyasalar Keşfet Portföy Daha Fazla')
  })
  it('bağlantı adresleri lib/alt-menu.ts ile aynı; Daha Fazla bir düğme (pencere açar)', () => {
    const html = alt('/bugun')
    for (const h of ['/bugun', '/makro', '/tarama', '/portfolyo']) assert.ok(html.includes(`href="${h}"`), h)
    assert.match(html, /<button[^>]*aria-haspopup="dialog"[^>]*>[\s\S]*?Daha/)
    assert.match(html, /aria-label="Ana gezinme"/)
  })
  it('/hisse/THYAO → Piyasalar etkin (yalnız o)', () => {
    assert.deepEqual(gecerliBaglantilar(alt('/hisse/THYAO')), ['Piyasalar'])
  })
  it('/sektorler/banka → Piyasalar, /makro → Piyasalar, /bugun → Ana Sayfa, /tarama → Keşfet', () => {
    assert.deepEqual(gecerliBaglantilar(alt('/sektorler/banka')), ['Piyasalar'])
    assert.deepEqual(gecerliBaglantilar(alt('/makro')), ['Piyasalar'])
    assert.deepEqual(gecerliBaglantilar(alt('/bugun')), ['Ana Sayfa'])
    assert.deepEqual(gecerliBaglantilar(alt('/tarama')), ['Keşfet'])
  })
  it('/fonlar/IPB, /profil ve /sohbet → Daha Fazla etkin, hiçbir bağlantı geçerli değil', () => {
    for (const y of ['/fonlar/IPB', '/profil', '/sohbet']) {
      const html = alt(y)
      assert.deepEqual(gecerliBaglantilar(html), [], y)
      assert.match(html, /<button[^>]*data-etkin="true"/, y)
    }
  })
  it('pencere açıkken Daha etkin ve aria-expanded=true; alttaki sayfa vurgulanmaz', () => {
    const html = alt('/bugun', true)
    assert.match(html, /<button[^>]*aria-expanded="true"[^>]*data-etkin="true"/)
    assert.ok(!/<a [^>]*data-etkin="true"/.test(html))
  })
  it('etkin sekme renk dışında kalınlıkla da ayrılır (renk tek başına anlam taşımaz)', () => {
    const html = alt('/makro')
    const piyasa = html.match(/<a [^>]*href="\/makro"[^>]*>/)?.[0] ?? ''
    const bugun = html.match(/<a [^>]*href="\/bugun"[^>]*>/)?.[0] ?? ''
    assert.match(piyasa, /font-semibold/)
    assert.ok(!/font-semibold/.test(bugun))
  })
})

describe('DahaPenceresi (kabul 5, spec "Daha penceresi")', () => {
  const ac = (gruplar?: ReturnType<typeof dahaMenusu>) =>
    renderToStaticMarkup(createElement(DahaPenceresi, { open: true, onClose: () => {}, gruplar }))

  it('kapalıyken hiçbir şey çizmez', () => {
    assert.equal(renderToStaticMarkup(createElement(DahaPenceresi, { open: false, onClose: () => {} })), '')
  })
  it('modal pencere; gruplar Analiz, Kişisel, Bakımda (bugünkü bayraklar)', () => {
    const html = ac()
    assert.match(html, /role="dialog"/)
    assert.match(html, /aria-modal="true"/)
    const basliklar = [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1])
    assert.deepEqual(basliklar, ['Analiz', 'Kişisel', 'Bakımda'])
  })
  it('satırlar ve adresler: AI Asistan, Fonlar, Bilanço kalitesi · Alarmlar, Profil, Yardım · Fırsatlar, VIOP', () => {
    const html = ac()
    const satirlar = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1].replace(/&amp;/g, '&'), metin(m[2])])
    assert.deepEqual(satirlar, [
      ['/sohbet', 'AI Asistan'],
      ['/fonlar', 'Fonlar'],
      ['/bilanco-tarama', 'Bilanço kalitesi'],
      ['/portfolyo?tab=alarmlar', 'Alarmlar'],
      ['/profil', 'Profil'],
      ['/yardim', 'Yardım'],
      ['/firsatlar', 'Fırsatlar bakımda'],
      ['/viop', 'VIOP bakımda'],
    ])
  })
  it('AI Portföyleri bakımdayken satırı yok', () => {
    assert.ok(!ac().includes('/ai-portfoyler'))
  })
  it('viop=false → VIOP satırında "bakımda" yok ve Analiz grubunda', () => {
    const html = ac(dahaMenusu({ viop: false, firsatlar: true, aiPortfoyler: true }))
    const viop = html.match(/<a [^>]*href="\/viop"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? ''
    assert.equal(metin(viop), 'VIOP')
  })
  it('bakımdaki satır gri yazılır (k1-t2), diğerleri k1-ink', () => {
    const html = ac()
    const viop = html.match(/<a [^>]*href="\/viop"[^>]*>/)?.[0] ?? ''
    const fon = html.match(/<a [^>]*href="\/fonlar"[^>]*>/)?.[0] ?? ''
    assert.match(viop, /text-k1-t2/)
    assert.match(fon, /text-k1-ink/)
  })
  it('kapatma düğmesi erişilebilir adla', () => {
    assert.match(ac(), /<button[^>]*aria-label="Kapat"/)
  })
  it('portal kullanmaz (K1 font değişkenleri sarmalayıcı içinde kalır)', () => {
    const k = readFileSync('components/new/k1/DahaPenceresi.tsx', 'utf8')
    assert.ok(!/createPortal|react-dom/.test(k))
  })
})

describe('KenarCubugu (masaüstü; spec "Masaüstü")', () => {
  const kenar = (pathname: string) => renderToStaticMarkup(createElement(KenarCubugu, { pathname }))

  it('aside içinde nav (e2e/05-sayfa-gecisi `aside nav` seçicisi)', () => {
    assert.match(kenar('/makro'), /<aside[^>]*>[\s\S]*<nav[\s\S]*<\/nav>[\s\S]*<\/aside>/)
  })
  it('menü: Bugün, Fırsatlar, Portföyüm, Piyasa, VIOP, Fonlar, AI Asistan; AI Portföyleri yok', () => {
    const html = kenar('/makro')
    const nav = html.match(/<nav[\s\S]*<\/nav>/)?.[0] ?? ''
    const adlar = [...nav.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map((m) => metin(m[1]))
    assert.deepEqual(adlar, ['Bugün', 'Fırsatlar bakımda', 'Portföyüm', 'Piyasa', 'VIOP bakımda', 'Fonlar', 'AI Asistan'])
    assert.ok(!html.includes('/ai-portfoyler'))
  })
  it('etkin öğe aria-current ve solda 2px k1-up çizgi', () => {
    const html = kenar('/fonlar/IPB')
    assert.deepEqual(gecerliBaglantilar(html), ['Fonlar'])
    const fon = html.match(/<a [^>]*aria-current="page"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? ''
    assert.match(fon, /w-\[2px\][^"]*bg-k1-up|bg-k1-up[^"]*w-\[2px\]/)
  })
  it('profil bağlantısı duruyor', () => {
    assert.match(kenar('/bugun'), /href="\/profil"/)
  })
})

describe('AppShell (kabul 5, 10)', () => {
  const k = readFileSync('components/new/AppShell.tsx', 'utf8')

  it('≤ 349 satır', () => {
    assert.ok(k.split('\n').length <= 349, `${k.split('\n').length} satır`)
  })
  it('K1 parçalarını kullanır; eski "Diğer" penceresi ve cam sınıfları yok', () => {
    for (const p of ["from '@/components/new/k1/AltMenu'", "from '@/components/new/k1/DahaPenceresi'", "from '@/components/new/k1/KenarCubugu'"]) {
      assert.ok(k.includes(p), p)
    }
    assert.ok(!/DigerPenceresi|DIGER_GRUPLAR|ie-glass|ie-sheet/.test(k))
  })
  it('kalıcı kabuk korunur: app-shell test kimliği, data-baglanma, SayfaGecisiSaglayici', () => {
    assert.ok(k.includes('data-testid="app-shell"'))
    assert.ok(k.includes('data-baglanma={baglanma}'))
    assert.ok(k.includes('<SayfaGecisiSaglayici>'))
  })
})

describe('EskiEkranZemini yalnız kabukta (geçiş dönemi)', () => {
  const ICE_AKTARIR = /from ['"][^'"]*EskiEkranZemini['"]/
  it('AppShell içe aktarır', () => {
    assert.match(readFileSync('components/new/AppShell.tsx', 'utf8'), ICE_AKTARIR)
  })
  it('K1_DOSYALAR\'daki başka hiçbir dosya içe aktarmaz', () => {
    const aktaran = K1_DOSYALAR.filter((d) => d !== 'components/new/AppShell.tsx' && ICE_AKTARIR.test(readFileSync(d, 'utf8')))
    assert.deepEqual(aktaran, [])
  })
  it('components/ ve app/ altında AppShell dışında içe aktaran yok', () => {
    const tara = (dizin: string): string[] =>
      readdirSync(dizin, { withFileTypes: true }).flatMap((e) => {
        const yol = `${dizin}/${e.name}`
        if (e.isDirectory()) return tara(yol)
        return /\.tsx?$/.test(e.name) && ICE_AKTARIR.test(readFileSync(yol, 'utf8')) ? [yol] : []
      })
    assert.deepEqual([...tara('components'), ...tara('app')], ['components/new/AppShell.tsx'])
  })
})

describe('K1 dosya listesi (kabul 2)', () => {
  it('Faz 1b dosyaları listede', () => {
    for (const d of [
      'components/new/AppShell.tsx',
      'components/new/k1/AltMenu.tsx',
      'components/new/k1/DahaPenceresi.tsx',
      'components/new/k1/KenarCubugu.tsx',
      'components/new/k1/BorsaDurumu.tsx',
    ]) {
      assert.ok(K1_DOSYALAR.includes(d), d)
    }
  })
})
