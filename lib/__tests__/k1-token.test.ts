/**
 * K1 token'ları, fontlar ve K1 dosya kuralı (docs/specs/2026-12-27-tasarim-k1.md kabul 1, 2, 10).
 *  - Eski görünüm korunur: `:root`/`.dark` içindeki `--k1-` dışı değişkenler K1 öncesiyle
 *    birebir aynı; `up/down/ai` sabit hex; K1 öncesi Tailwind sınıfları hâlâ üretiliyor.
 *  - Yeni adlar kanal biçimli (`rgb(var(--k1-x) / <alpha-value>)`), açık + koyu tanımlı.
 *  - K1 dosyaları yalnız yeni token kullanır.
 * Taban: `fixtures/k1-taban.json` (Faz 1a'nın ilk commit'inde, değişiklikten önce üretildi).
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

import { degiskenBlogu, globalsCss, k1Disi, yalnizK1, kanal, tailwindDerle } from './yardimci/k1-css'
import { K1_DOSYALAR, K1_YASAK_KALIPLAR } from '../k1-dosyalar'

const require = createRequire(import.meta.url)
const TABAN = JSON.parse(readFileSync('lib/__tests__/fixtures/k1-taban.json', 'utf8')) as {
  root: Record<string, string>
  dark: Record<string, string>
  siniflar: string[]
  opaklik: Record<string, string>
}
const CSS = globalsCss()
const ROOT = degiskenBlogu(CSS, ':root')
const DARK = degiskenBlogu(CSS, '.dark')
const TW = require(join(process.cwd(), 'tailwind.config.js'))
const RENKLER = TW.theme.extend.colors as Record<string, string>

/** Spec "Tasarım token'ları" tablosu + kullanıcı kararı 3 (ton). */
const BEKLENEN: Record<string, [string, string]> = {
  zemin: ['#FFFFFF', '#0F1115'],
  ink: ['#14161A', '#ECEEF1'],
  govde: ['#3E434B', '#C9CDD3'],
  t2: ['#6B717B', '#9AA1AC'],
  cizgi: ['#EDEEF0', '#23262D'],
  fill: ['#F6F7F8', '#181B20'],
  iz: ['#F4F5F6', '#1F2228'],
  up: ['#0E9F6E', '#34C38F'],
  'up-metin': ['#087F57', '#34C38F'],
  down: ['#E0473B', '#FF6B5E'],
  'down-metin': ['#CC3D31', '#FF6B5E'],
  bilgi: ['#2F5BB7', '#8AA8F0'],
  'bilgi-zemin': ['#E8EEF9', '#1C2433'],
}

function hexKanal(hex: string): string {
  const h = hex.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ')
}

describe('K1 — eski görünüm korunur (kabul 1)', () => {
  it(':root içindeki eski değişkenler K1 öncesiyle birebir aynı', () => {
    assert.deepEqual(k1Disi(ROOT), TABAN.root)
  })
  it('.dark içindeki eski değişkenler K1 öncesiyle birebir aynı', () => {
    assert.deepEqual(k1Disi(DARK), TABAN.dark)
  })
  it('taban boş değil (ayrıştırıcı blokları buluyor)', () => {
    assert.ok(Object.keys(TABAN.root).length >= 15)
    assert.ok(Object.keys(TABAN.dark).length >= 10)
  })
  it('tailwind up/down/ai hâlâ sabit hex', () => {
    assert.equal(RENKLER.up, '#16a35b')
    assert.equal(RENKLER.down, '#e5484d')
    assert.equal(RENKLER.ai, '#6b6ff5')
  })
  it('K1 öncesi üretilen bütün sınıflar hâlâ üretiliyor; opaklık sınıflarının bildirimi aynı', async () => {
    const { siniflar, opaklik } = await tailwindDerle(TABAN.siniflar)
    const eksik = TABAN.siniflar.filter((s) => !siniflar.has(s))
    assert.deepEqual(eksik, [])
    assert.ok(Object.keys(TABAN.opaklik).includes('bg-down/15'))
    for (const [ad, bildirim] of Object.entries(TABAN.opaklik)) assert.equal(opaklik[ad], bildirim, ad)
  })
})

describe('K1 — yeni token adları', () => {
  it('her --k1- token açık ve koyu temada tanımlı, kanal biçiminde', () => {
    const acik = yalnizK1(ROOT)
    const koyu = yalnizK1(DARK)
    assert.deepEqual(Object.keys(acik).sort(), Object.keys(koyu).sort())
    assert.deepEqual(Object.keys(acik).sort(), Object.keys(BEKLENEN).map((k) => `--k1-${k}`).sort())
    for (const [k, v] of [...Object.entries(acik), ...Object.entries(koyu)]) assert.ok(kanal(v), `${k}: ${v}`)
  })
  it('değerler spec tablosu ve kullanıcı kararı 3 ile aynı', () => {
    for (const [ad, [a, k]] of Object.entries(BEKLENEN)) {
      assert.equal(ROOT[`--k1-${ad}`], hexKanal(a), `açık ${ad}`)
      assert.equal(DARK[`--k1-${ad}`], hexKanal(k), `koyu ${ad}`)
    }
  })
  it('tailwind her token için rgb(var(--k1-x) / <alpha-value>) tanımlar', () => {
    for (const ad of Object.keys(BEKLENEN)) {
      assert.equal(RENKLER[`k1-${ad}`], `rgb(var(--k1-${ad}) / <alpha-value>)`, ad)
    }
  })
  it('opaklık sınıfı yeni adlarda da üretilir (bg-k1-up/[.07])', async () => {
    const { siniflar, opaklik } = await tailwindDerle(['bg-k1-up/[.07]', 'text-k1-ink', 'border-k1-cizgi'])
    assert.ok(siniflar.has('text-k1-ink'))
    assert.match(opaklik['bg-k1-up/[.07]'] ?? '', /rgb\(var\(--k1-up\) \/ \.07\)/)
  })
  it('font sınıfları: font-k1-rakam, font-k1-baslik, font-k1-serif', () => {
    const f = TW.theme.extend.fontFamily as Record<string, string[]>
    assert.equal(f['k1-rakam'][0], 'var(--font-inter)')
    assert.equal(f['k1-baslik'][0], 'var(--font-k1-display)')
    assert.equal(f['k1-serif'][0], 'var(--font-k1-serif)')
  })
})

describe('K1 — fontlar (Font yükleme, kabul 10)', () => {
  const UYG = readFileSync('app/(uygulama)/layout.tsx', 'utf8')
  const KOK = readFileSync('app/layout.tsx', 'utf8')
  const DOSYA = { display: 'app/fonts/inter-display-700.woff2', serif: 'app/fonts/fraunces-400.woff2' }

  it('dosyalar woff2 ve boyut sınırları içinde (≤45 KB, ≤70 KB, toplam ≤115 KB)', () => {
    for (const d of Object.values(DOSYA)) {
      assert.ok(existsSync(d), d)
      assert.equal(readFileSync(d).subarray(0, 4).toString('latin1'), 'wOF2', d)
    }
    const a = statSync(DOSYA.display).size
    const b = statSync(DOSYA.serif).size
    assert.ok(a <= 45 * 1024, `inter-display ${a}`)
    assert.ok(b <= 70 * 1024, `fraunces ${b}`)
    assert.ok(a + b <= 115 * 1024)
  })
  it('(uygulama) düzeni next/font/local ile yükler; önyükleme Inter Display evet, Fraunces hayır', () => {
    assert.ok(UYG.includes("from 'next/font/local'"))
    assert.match(UYG, /inter-display-700\.woff2[\s\S]*?preload: true/)
    assert.match(UYG, /fraunces-400\.woff2[\s\S]*?preload: false/)
    assert.ok(UYG.includes("'--font-k1-display'") && UYG.includes("'--font-k1-serif'"))
    assert.equal((UYG.match(/display: 'swap'/g) ?? []).length, 2)
  })
  it('kök düzen K1 fontlarını yüklemez (giriş ekranları indirmez)', () => {
    assert.ok(!KOK.includes('inter-display') && !KOK.includes('fraunces'))
  })
  it('OFL telif satırları: Inter ve Fraunces', () => {
    const ofl = readFileSync('app/fonts/OFL.txt', 'utf8')
    assert.ok(ofl.includes('The Inter Project Authors'))
    assert.ok(ofl.includes('The Fraunces Project Authors'))
  })
})

describe('K1 dosyaları yalnız yeni token kullanır (kabul 2)', () => {
  it('liste boş değil ve her dosya var', () => {
    assert.ok(K1_DOSYALAR.length > 0)
    for (const d of K1_DOSYALAR) assert.ok(existsSync(d), d)
  })
  it('components/new/k1 altındaki her dosya listede', () => {
    const dizin = 'components/new/k1'
    for (const ad of readdirSync(dizin)) assert.ok(K1_DOSYALAR.includes(`${dizin}/${ad}`), ad)
  })
  it('yasak kalıp: sabit hex, ie-glass, ie-ambient, font-mono, eski renk adları', () => {
    const ihlal: string[] = []
    for (const d of K1_DOSYALAR) {
      const satirlar = readFileSync(d, 'utf8').split('\n')
      satirlar.forEach((s, i) => {
        for (const k of K1_YASAK_KALIPLAR) if (k.test(s)) ihlal.push(`${d}:${i + 1} ${k}`)
      })
    }
    assert.deepEqual(ihlal, [])
  })
  it('serif (font-k1-serif) yalnız BuyukRakam ve GozlemMaddesi\'nde (spec "Tipografi")', () => {
    const izinli = ['components/new/k1/BuyukRakam.tsx', 'components/new/k1/GozlemMaddesi.tsx']
    const kullanan = K1_DOSYALAR.filter((d) => readFileSync(d, 'utf8').includes('font-k1-serif'))
    assert.deepEqual(kullanan.sort(), izinli)
  })
  it('yön→renk eşlemesi tek kaynakta (k1/yon-renk.ts); bileşenler kendi eşlemesini tutmaz', () => {
    for (const ad of ['Sparkline', 'AlanGrafik', 'Degisim', 'CubukSatir', 'SatirListe']) {
      const k = readFileSync(`components/new/k1/${ad}.tsx`, 'utf8')
      if (ad !== 'SatirListe') assert.ok(k.includes("from './yon-renk'"), ad) // SatirListe rengi Degisim/Sparkline'a bırakır
      assert.ok(!/text-k1-(up|down)(-metin)?\b|bg-k1-(up|down)\b/.test(k), `${ad} renk sınıfını doğrudan yazıyor`)
    }
  })
  it('renk varsayılan değil: `renkli` varsayılanı true olamaz; CubukSatir `tur` zorunlu', () => {
    for (const ad of ['Degisim', 'SatirListe', 'BuyukRakam']) {
      const k = readFileSync(`components/new/k1/${ad}.tsx`, 'utf8')
      assert.ok(!/renkli\s*=\s*true/.test(k), ad)
    }
    const c = readFileSync('components/new/k1/CubukSatir.tsx', 'utf8')
    assert.ok(/tur: CubukTuru;/.test(c) && !/tur\s*=\s*'/.test(c))
  })
  it('yasak kalıplar örnekleri yakalar, k1 adlarını yakalamaz', () => {
    const yakala = (s: string) => K1_YASAK_KALIPLAR.some((k) => k.test(s))
    for (const s of ['text-up', 'bg-panel', 'border-hairline', 'text-t2', 'bg-down/15', '#16a35b', 'ie-glass', 'font-mono', 'text-ink']) {
      assert.ok(yakala(`className="${s}"`), s)
    }
    for (const s of ['text-k1-up', 'bg-k1-fill', 'border-k1-cizgi', 'text-k1-t2', 'bg-k1-down/[.1]', 'text-k1-ink', 'font-k1-rakam']) {
      assert.ok(!yakala(`className="${s}"`), s)
    }
  })
})
