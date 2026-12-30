/**
 * K3 Faz A0-a — statik korumalar (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md):
 * A0-1/A0-6 `public/logolar/` kuralları (dizin yoksa ya da boşsa geçer), `lib/logolar.ts` ↔ dosyalar,
 * A0-2 `SembolLogosu`, A0-3 üçüncü taraf logo servisi yok, A0-8 iş akışı (güvenlik DÜZELT maddeleri 1–9),
 * betik bağımlılıkları (yeni paket yok).
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { BIST_SYMBOLS } from '../../types'
import { LOGOLU_SEMBOLLER } from '../logolar'
import { MARKA_NOTU } from '../marka-notu'
import { K2_DOSYALAR } from '../k2'
import { SembolLogosu, logoGosterilsinMi } from '../../components/new/k2/SembolLogosu'
import { logolarTsUret } from '../../scripts/logolar/dogrula.mjs'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const yorumsuz = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const LOGO_DIZINI = join(KOK, 'public/logolar')
const logoDosyalari = (): string[] => (existsSync(LOGO_DIZINI) ? readdirSync(LOGO_DIZINI).sort() : [])

function dosyalar(dizin: string, uzantilar: RegExp): string[] {
  const sonuc: string[] = []
  const gez = (d: string) => {
    for (const ad of readdirSync(d)) {
      const yol = join(d, ad)
      const st = statSync(yol)
      if (st.isDirectory()) { if (ad !== 'node_modules' && ad !== '__tests__') gez(yol) }
      else if (uzantilar.test(ad)) sonuc.push(yol)
    }
  }
  gez(join(KOK, dizin))
  return sonuc
}

describe('public/logolar (A0-1, A0-6)', () => {
  it('yalnız <SEMBOL>.webp; RIFF....WEBP imzası; tek dosya ≤ 20 KB, toplam ≤ 6 MB', () => {
    let toplam = 0
    for (const ad of logoDosyalari()) {
      assert.match(ad, /^[A-Z0-9]{1,10}\.webp$/, ad)
      const b = readFileSync(join(LOGO_DIZINI, ad))
      assert.equal(b.subarray(0, 4).toString('latin1'), 'RIFF', ad)
      assert.equal(b.subarray(8, 12).toString('latin1'), 'WEBP', ad)
      assert.ok(b.length <= 20 * 1024, `${ad}: ${b.length} bayt`)
      toplam += b.length
    }
    assert.ok(toplam <= 6 * 1024 * 1024, `toplam ${toplam}`)
  })
  it('lib/logolar.ts listesi dosyalarla birebir aynı, sıralı ve her sembol BIST_SYMBOLS içinde', () => {
    const dosyaSembolleri = logoDosyalari().map((a) => a.replace(/\.webp$/, ''))
    const liste = [...LOGOLU_SEMBOLLER]
    assert.deepEqual(liste, dosyaSembolleri)
    assert.deepEqual(liste, [...liste].sort())
    const bist = new Set<string>(BIST_SYMBOLS)
    for (const s of liste) assert.ok(bist.has(s), s)
  })
  it('lib/logolar.ts üretilmiş dosyadır (dogrula.mjs çıktısıyla birebir)', () => {
    assert.equal(oku('lib/logolar.ts'), logolarTsUret([...LOGOLU_SEMBOLLER]))
  })
  it('logo varsa rapor.json kaynağı ve onay.json "onay" kaydı vardır', () => {
    const semboller = [...LOGOLU_SEMBOLLER]
    if (semboller.length === 0) return
    const rapor = JSON.parse(oku('scripts/logolar/rapor.json')) as { satirlar: { sembol: string; kaynakUrl?: string; yontem: string }[] }
    const onay = JSON.parse(oku('scripts/logolar/onay.json')) as Record<string, { durum: string }>
    for (const s of semboller) {
      const satir = rapor.satirlar.find((x) => x.sembol === s)
      assert.ok(satir?.kaynakUrl && satir.yontem !== 'yok', `${s} rapor`)
      assert.equal(onay[s]?.durum, 'onay', `${s} onay`)
    }
  })
})

describe('SembolLogosu (A0-2)', () => {
  const ortak = { kutuSinifi: 'h-[44px] w-[44px] rounded-full', harfSinifi: 'bg-k2-logo text-k2-ink', boyut: 44 }
  it('liste dışı sembolde <img> yok, harf dairesi var', () => {
    const html = renderToStaticMarkup(React.createElement(SembolLogosu, { sembol: 'THYAO', ...ortak }))
    assert.ok(!html.includes('<img'))
    assert.match(html, />TH</)
    assert.ok(html.includes('bg-k2-logo'))
  })
  it('listedeki sembolde yalnız /logolar/<SEMBOL>.webp; sabit boyut, lazy, async, alt=""', () => {
    const html = renderToStaticMarkup(React.createElement(SembolLogosu, { sembol: 'THYAO', liste: new Set(['THYAO']), ...ortak }))
    assert.match(html, /<img[^>]*src="\/logolar\/THYAO\.webp"/)
    for (const a of ['width="44"', 'height="44"', 'loading="lazy"', 'decoding="async"', 'alt=""']) assert.ok(html.includes(a), a)
    assert.ok(html.includes('h-[44px] w-[44px] rounded-full'), 'logolu ve logosuz aynı kutu')
    assert.ok(!html.includes('bg-k2-logo'), 'logoda harf zemini yok')
  })
  it('kalıba uymayan sembolde listede olsa bile <img> yok', () => {
    for (const s of ['thyao', '../x', 'TH YA', 'A/B', '']) {
      const html = renderToStaticMarkup(React.createElement(SembolLogosu, { sembol: s, liste: new Set([s]), ...ortak }))
      assert.ok(!html.includes('<img'), s)
    }
  })
  it('onError sonrası (hatalı sembol) harf dairesine düşer', () => {
    const liste = new Set(['THYAO'])
    assert.equal(logoGosterilsinMi('THYAO', liste, null), true)
    assert.equal(logoGosterilsinMi('THYAO', liste, 'THYAO'), false)
    assert.equal(logoGosterilsinMi('AKBNK', liste, null), false)
    assert.match(yorumsuz(oku('components/new/k2/SembolLogosu.tsx')), /onError=\{/)
  })
  it('bileşende dış adres ve next/image yok; K2 dosya listesinde', () => {
    const kod = yorumsuz(oku('components/new/k2/SembolLogosu.tsx'))
    assert.ok(!/https?:\/\//.test(kod))
    assert.ok(!kod.includes('next/image'))
    assert.ok(K2_DOSYALAR.includes('components/new/k2/SembolLogosu.tsx'))
  })
  it('Hisse Detay başlığındaki harf dairesi SembolLogosu üzerinden', () => {
    assert.match(oku('components/new/HisseDetayScreen.tsx'), /<SembolLogosu\b/)
  })
})

describe('A0-3: üçüncü taraf logo servisi yok', () => {
  const YASAK = [/logo\.dev/i, /img\.logo\.dev/i, /brandfetch/i, /clearbit/i, /google\.com\/s2/i, /gstatic\.com\/favicon/i, /duckduckgo/i, /icon\.horse/i]
  it('app/, components/, lib/ (testler hariç) taramasında geçmez', () => {
    const bulunan: string[] = []
    for (const d of ['app', 'components', 'lib']) {
      for (const yol of dosyalar(d, /\.(tsx?|jsx?|mjs|css|json)$/)) {
        const icerik = readFileSync(yol, 'utf8')
        for (const k of YASAK) if (k.test(icerik)) bulunan.push(`${relative(KOK, yol)}: ${k}`)
      }
    }
    assert.deepEqual(bulunan, [])
  })
})

describe('Marka notu (tek kaynak)', () => {
  it('lib/marka-notu.ts sabiti tanımlama amacını ve marka haklarını söyler', () => {
    assert.match(MARKA_NOTU, /yalnız tanımlama amaçlıdır/)
    assert.match(MARKA_NOTU, /ilişkili değildir/)
    assert.match(MARKA_NOTU, /marka hakları sahiplerine aittir/)
  })
})

describe('Betik bağımlılıkları (yeni paket yok)', () => {
  const izinli = new Set(['sharp', 'yahoo-finance2'])
  it('scripts/logolar yalnız Node yerleşikleri, sharp, yahoo-finance2 ve kendi dosyalarını içe aktarır', () => {
    for (const yol of dosyalar('scripts/logolar', /\.(ts|mjs)$/)) {
      const kod = yorumsuz(readFileSync(yol, 'utf8'))
      for (const m of kod.matchAll(/(?:from\s+|import\s*\(\s*|require\(\s*)['"]([^'"]+)['"]/g)) {
        const ad = m[1]!
        assert.ok(ad.startsWith('node:') || ad.startsWith('.') || izinli.has(ad), `${relative(KOK, yol)}: ${ad}`)
      }
    }
  })
  it('dogrula.mjs (J2) yalnız node: yerleşiklerini kullanır', () => {
    const kod = yorumsuz(oku('scripts/logolar/dogrula.mjs'))
    const ice = [...kod.matchAll(/(?:from\s+|import\s*\(\s*|require\(\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]!)
    assert.ok(ice.length > 0)
    for (const ad of ice) assert.ok(ad.startsWith('node:'), ad)
  })
  it('kullanılan paketler package.json içinde zaten var', () => {
    const pkg = JSON.parse(oku('package.json')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> }
    for (const ad of izinli) assert.ok(pkg.dependencies[ad] || pkg.devDependencies[ad], ad)
  })
})

// ── A0-8: .github/workflows/logolar.yml ──────────────────────────────────────
const IS_AKISI = '.github/workflows/logolar.yml'
const yamlYorumsuz = (s: string) => s.split('\n').map((l) => l.replace(/(^|\s)#.*$/, '$1')).join('\n')
function isler(yaml: string): Record<string, string> {
  const sonuc: Record<string, string> = {}
  const govde = yaml.slice(yaml.search(/^jobs:\s*$/m))
  const parcalar = govde.split(/^ {2}(?=[A-Za-z_][\w-]*:\s*$)/m).slice(1)
  for (const p of parcalar) sonuc[p.slice(0, p.indexOf(':'))] = p
  return sonuc
}
function adimlar(is: string): string[] {
  return is.split(/^ {6}- /m).slice(1)
}

describe('A0-8: logolar iş akışı', () => {
  const ham = existsSync(join(KOK, IS_AKISI)) ? oku(IS_AKISI) : ''
  const yaml = yamlYorumsuz(ham)
  const j = isler(yaml)
  it('dosya var; tetik yalnız workflow_dispatch, input yok', () => {
    assert.ok(ham.length > 0)
    const on = yaml.match(/^on:\s*\n((?: {2}.*\n)+)/m)
    assert.ok(on, 'on: bloğu')
    assert.equal(on[1]!.trim(), 'workflow_dispatch:')
    assert.ok(!/\binputs\s*:/.test(yaml))
  })
  it('üst düzey permissions: {}; concurrency var; secrets. geçmez', () => {
    assert.match(yaml, /^permissions:\s*\{\}\s*$/m)
    assert.match(yaml, /^concurrency:/m)
    assert.ok(!ham.includes('secrets.'))
  })
  it('iki job: indir (contents: read) ve yayinla (needs: indir, contents: write)', () => {
    assert.deepEqual(Object.keys(j).sort(), ['indir', 'yayinla'])
    assert.match(j.indir!, /permissions:\s*\n\s+contents:\s*read\b/)
    assert.match(j.yayinla!, /permissions:\s*\n\s+contents:\s*write\b/)
    assert.match(j.yayinla!, /needs:\s*indir\b/)
    assert.equal((yaml.match(/contents:\s*write/g) ?? []).length, 1)
  })
  it('her iki job yalnız main\'de çalışır; timeout tanımlı (indir 60 dk)', () => {
    for (const ad of ['indir', 'yayinla']) assert.match(j[ad]!, /if:\s*github\.ref\s*==\s*'refs\/heads\/main'/, ad)
    assert.match(j.indir!, /timeout-minutes:\s*60\b/)
    assert.match(j.yayinla!, /timeout-minutes:\s*\d+/)
  })
  it('action izin listesi, commit SHA\'sına sabit; setup-node yalnız indir\'de, önbelleksiz', () => {
    const izinli = new Set(['actions/checkout', 'actions/setup-node', 'actions/upload-artifact', 'actions/download-artifact'])
    const kullanimlar = [...yaml.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]!)
    assert.ok(kullanimlar.length >= 5)
    for (const u of kullanimlar) {
      const [ad, ref] = u.split('@')
      assert.ok(izinli.has(ad!), u)
      assert.match(ref ?? '', /^[0-9a-f]{40}$/, u)
    }
    assert.ok(!j.yayinla!.includes('actions/setup-node'))
    assert.ok(!/^\s*cache:/m.test(j.indir!))
  })
  it('her checkout persist-credentials: false', () => {
    for (const ad of ['indir', 'yayinla']) {
      for (const a of adimlar(j[ad]!).filter((x) => x.includes('actions/checkout'))) assert.match(a, /persist-credentials:\s*false/, ad)
    }
  })
  it('indir: npm ci + indir.ts + upload-artifact (retention-days: 1)', () => {
    assert.match(j.indir!, /npm ci/)
    assert.match(j.indir!, /npx tsx scripts\/logolar\/indir\.ts/)
    assert.match(j.indir!, /actions\/upload-artifact@/)
    assert.match(j.indir!, /retention-days:\s*1\b/)
  })
  it('yayinla: npm/npx/node_modules/sharp/tsx yok; yalnız dogrula.mjs çalışır', () => {
    for (const k of [/\bnpm\b/, /\bnpx\b/, /node_modules/, /\bsharp\b/, /\btsx\b/]) assert.ok(!k.test(j.yayinla!), String(k))
    assert.match(j.yayinla!, /node kaynak\/scripts\/logolar\/dogrula\.mjs/)
    assert.match(j.yayinla!, /actions\/download-artifact@/)
  })
  it('push sabit refspec ile yalnız logolar/aday; token yalnız push adımında', () => {
    const push = [...yaml.matchAll(/git[^\n]*\bpush\b[^\n]*/g)].map((m) => m[0])
    assert.equal(push.length, 1, push.join('\n'))
    assert.match(push[0]!, /push --force origin HEAD:refs\/heads\/logolar\/aday\s*$/)
    const tokenli = adimlar(j.yayinla!).filter((a) => a.includes('github.token'))
    assert.equal(tokenli.length, 1)
    assert.match(tokenli[0]!, /git[^\n]*\bpush\b/)
    assert.ok(!j.indir!.includes('github.token'))
  })
  it('token git komut satırı argümanına girmez; GIT_CONFIG_* ortam değişkeniyle verilir', () => {
    assert.ok(!/git\s+-c\s+http/i.test(yaml))
    assert.ok(!/extraheader=/i.test(yaml))
    const pushAdimi = adimlar(j.yayinla!).find((a) => a.includes('github.token'))!
    for (const k of [/GIT_CONFIG_COUNT=1/, /GIT_CONFIG_KEY_0=http\.https:\/\/github\.com\/\.extraheader/, /GIT_CONFIG_VALUE_0=/]) assert.match(pushAdimi, k)
  })
})
