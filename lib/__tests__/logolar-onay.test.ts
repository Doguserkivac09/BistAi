/**
 * K3 Faz A0-b — onaylı logo seti (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md, Faz A0 + "A0-b uygulama notları").
 * Onay kuralları (saf), kontrast ölçümü (saf), `onay.json` ↔ `public/logolar` ↔ `lib/logolar.ts` birebirliği,
 * elle reddedilen semboller, holding logosu iştiraka verilmez ve marka notu (A0-7).
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { BIST_SYMBOLS } from '../../types'
import { LOGOLU_SEMBOLLER } from '../logolar'
import { MARKA_NOTU } from '../marka-notu'
import YasalFeragat from '../../components/new/YasalFeragat'
import { SembolLogosu } from '../../components/new/k2/SembolLogosu'
import { onayKurallariUygula, ONAY_KURALLARI, type OnayGirdiSatiri } from '../../scripts/logolar/onay-kurallari'
import { kontrastOlc, LISTE_ZEMINI, KONTRAST_ESIGI, benzerGruplar, YAKIN_GORSEL_ESIGI } from '../../scripts/logolar/kontrast-saf'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const LOGO_DIZINI = join(KOK, 'public/logolar')
const kaynakDosyalari = (kokler: string[]): string[] =>
  kokler.flatMap((k) =>
    (readdirSync(join(KOK, k), { recursive: true }) as string[]).filter((a) => /\.tsx?$/.test(a)).map((a) => join(k, a)),
  )
const dosyaSembolleri = () => (existsSync(LOGO_DIZINI) ? readdirSync(LOGO_DIZINI) : []).map((a) => a.replace(/\.webp$/, '')).sort()

type OnayKaydi = { durum: 'onay' | 'red' | 'yok'; kural: string; neden?: string; kaynakUrl?: string; alanAdi?: string; tarih: string }

// ── Saf kurallar ────────────────────────────────────────────────────────────
const satir = (s: Partial<OnayGirdiSatiri> & { sembol: string }): OnayGirdiSatiri => ({
  yontem: 'apple-touch-icon', kaynakUrl: `https://x.com.tr/${s.sembol}.png`, alanAdi: 'x.com.tr', sirket: `${s.sembol} A.S.`, supheli: [], ...s,
})

describe('onayKurallariUygula (saf)', () => {
  const ortak = { elleRed: { BAD: 'bayi markası' }, esik: 0.06, tarih: '2026-12-30' }
  const sonuc = onayKurallariUygula({
    ...ortak,
    satirlar: [
      satir({ sembol: 'IYI' }),
      satir({ sembol: 'YOKK', yontem: 'yok', kaynakUrl: undefined, neden: 'engel' }),
      satir({ sembol: 'BAD' }),
      satir({ sembol: 'UYUM', supheli: ['alan-adi-uyumsuz'] }),
      satir({ sembol: 'UNVN', supheli: ['unvan-farkli'] }),
      satir({ sembol: 'KARE', supheli: ['kare-degil'] }),
      satir({ sembol: 'HOLA', sirket: 'Grup Holding A.S.' }),
      satir({ sembol: 'HOLB', sirket: 'Grup Iplik A.S.' }),
      satir({ sembol: 'PAYA', sirket: 'Banka A.S.' }),
      satir({ sembol: 'PAYB', sirket: 'Banka A.S.' }),
      satir({ sembol: 'SOLUK' }),
    ],
    hashler: new Map([['HOLA', 'h1'], ['HOLB', 'h1'], ['PAYA', 'h2'], ['PAYB', 'h2'], ['IYI', 'h3'], ['SOLUK', 'h4'], ['KARE', 'h5']]),
    kontrast: new Map([['IYI', 0.5], ['SOLUK', 0.01], ['PAYA', 0.4], ['PAYB', 0.4], ['KARE', 0.5]]),
  })
  const durum = (s: string) => `${sonuc[s]?.durum}:${sonuc[s]?.kural}`
  it('logosu olmayan "yok", temiz ve görünür kare ikon "onay"', () => {
    assert.equal(durum('YOKK'), 'yok:logo-yok')
    assert.equal(durum('IYI'), 'onay:onay')
    assert.equal(sonuc.IYI?.kaynakUrl, 'https://x.com.tr/IYI.png')
    assert.equal(sonuc.IYI?.tarih, '2026-12-30')
  })
  it('elle red, alan adı/unvan uyumsuzluğu, kare olmayan, soluk → red', () => {
    assert.equal(durum('BAD'), 'red:elle-red')
    assert.equal(sonuc.BAD?.neden, 'bayi markası')
    assert.equal(durum('UYUM'), 'red:alan-adi-uyumsuz')
    assert.equal(durum('UNVN'), 'red:unvan-farkli')
    assert.equal(durum('KARE'), 'red:kare-degil')
    assert.equal(durum('SOLUK'), 'red:kontrast')
  })
  it('aynı görsel: farklı şirketler red (holding logosu iştiraka verilmez), aynı şirketin pay sınıfları kalır', () => {
    assert.equal(durum('HOLA'), 'red:ayni-gorsel')
    assert.equal(durum('HOLB'), 'red:ayni-gorsel')
    assert.equal(durum('PAYA'), 'onay:onay')
    assert.equal(durum('PAYB'), 'onay:onay')
  })
  it('kontrast ölçümü olmayan logolu satır onay almaz', () => {
    const r = onayKurallariUygula({ ...ortak, satirlar: [satir({ sembol: 'OLCUMSUZ' })], hashler: new Map([['OLCUMSUZ', 'h9']]), kontrast: new Map() })
    assert.equal(r.OLCUMSUZ?.durum, 'red')
  })
  it('kural adları sabit listeden', () => {
    for (const k of Object.values(sonuc)) assert.ok(ONAY_KURALLARI.includes(k.kural as (typeof ONAY_KURALLARI)[number]), k.kural)
  })
})

// ── Saf kontrast ölçümü ─────────────────────────────────────────────────────
function tuval(boyut: number, ciz: (x: number, y: number) => [number, number, number, number]): Uint8Array {
  const b = new Uint8Array(boyut * boyut * 4)
  for (let y = 0; y < boyut; y++) for (let x = 0; x < boyut; x++) b.set(ciz(x, y), (y * boyut + x) * 4)
  return b
}
const kare = (x: number, y: number) => x >= 32 && x < 96 && y >= 32 && y < 96

describe('kontrastOlc (saf)', () => {
  it('liste zemini K2 bg-k2-ink (#EEF1F8; globals.css ile aynı)', () => {
    assert.deepEqual(LISTE_ZEMINI, [238, 241, 248])
    assert.match(oku('app/globals.css'), /--k2-ink: 238 241 248;/)
  })
  it('SembolLogosu her kullanımda logoyu ölçülen zeminde çizer (logoSinifi verilmez ya da "bg-k2-ink"; tüm dosyalar taranır)', () => {
    const dosyalar = kaynakDosyalari(['app', 'components']).filter((y) => /<SembolLogosu\b/.test(oku(y)))
    for (const beklenen of ['components/new/k2/ListeLogosu.tsx', 'components/new/HisseDetayScreen.tsx']) assert.ok(dosyalar.includes(beklenen), beklenen)
    for (const yol of dosyalar) {
      const kullanimlar = oku(yol).match(/<SembolLogosu\b[\s\S]*?\/>/g) ?? []
      assert.ok(kullanimlar.length > 0, yol)
      for (const k of kullanimlar) if (/logoSinifi=/.test(k)) assert.match(k, /logoSinifi="bg-k2-ink"/, yol)
    }
  })
  it('SembolLogosu logoSinifi varsayılanı ölçülen zemin (bg-k2-ink)', () => {
    const html = renderToStaticMarkup(
      React.createElement(SembolLogosu, { sembol: 'THYAO', liste: new Set(['THYAO']), boyut: 36, kutuSinifi: 'h-9 w-9', harfSinifi: 'bg-k2-logo' }),
    )
    assert.ok(html.includes('<img'))
    assert.match(html, /class="[^"]*\bbg-k2-ink\b[^"]*"/)
  })
  it('şeffaf zeminde siyah şekil görünür; beyaz şekil görünmez', () => {
    const siyah = kontrastOlc(tuval(128, (x, y) => (kare(x, y) ? [0, 0, 0, 255] : [0, 0, 0, 0])), 128, 128, LISTE_ZEMINI)
    const beyaz = kontrastOlc(tuval(128, (x, y) => (kare(x, y) ? [255, 255, 255, 255] : [0, 0, 0, 0])), 128, 128, LISTE_ZEMINI)
    assert.ok(Math.abs(siyah - 0.25) < 0.001, String(siyah))
    assert.equal(beyaz, 0)
    assert.ok(siyah >= KONTRAST_ESIGI && beyaz < KONTRAST_ESIGI)
  })
  it('opak beyaz karo üstündeki koyu işaret sayılır, karo sayılmaz', () => {
    const v = kontrastOlc(tuval(128, (x, y) => (x < 16 && y < 16 ? [20, 20, 20, 255] : [255, 255, 255, 255])), 128, 128, LISTE_ZEMINI)
    assert.ok(Math.abs(v - 256 / 16384) < 0.001, String(v))
  })
  it('doygun renk (açık zeminde parlaklık farkı küçük olsa da) görünür sayılır', () => {
    const v = kontrastOlc(tuval(128, (x, y) => (kare(x, y) ? [250, 200, 0, 255] : [0, 0, 0, 0])), 128, 128, LISTE_ZEMINI)
    assert.ok(v > 0.2, String(v))
  })
  it('yarı saydam pikseller zemine karışmış rengiyle ölçülür', () => {
    const v = kontrastOlc(tuval(128, (x, y) => (kare(x, y) ? [0, 0, 0, 10] : [0, 0, 0, 0])), 128, 128, LISTE_ZEMINI)
    assert.equal(v, 0)
  })
})

describe('benzerGruplar (saf; neredeyse aynı görsel = aynı grup)', () => {
  it('ortalama piksel farkı eşiğin altındaki logolar tek grupta; geçişli; farklı logo ayrı', () => {
    const a = Array.from({ length: 768 }, (_, i) => i % 256)
    const b = a.map((x) => Math.min(255, x + 1))
    const c = b.map((x) => Math.min(255, x + 1))
    const d = a.map((x) => 255 - x)
    const g = benzerGruplar(new Map([['A', a], ['B', b], ['C', c], ['D', d]]), YAKIN_GORSEL_ESIGI)
    assert.equal(g.get('A'), g.get('B'))
    assert.equal(g.get('B'), g.get('C'))
    assert.notEqual(g.get('A'), g.get('D'))
  })
  it('eşik küçük: yeniden kodlama farkını yakalar, benzer renkli farklı logoları birleştirmez', () => {
    assert.ok(YAKIN_GORSEL_ESIGI > 0 && YAKIN_GORSEL_ESIGI <= 3)
  })
})

// ── Depodaki onaylı set ─────────────────────────────────────────────────────
const onay = JSON.parse(oku('scripts/logolar/onay.json')) as Record<string, OnayKaydi>
const rapor = JSON.parse(oku('scripts/logolar/rapor.json')) as { satirlar: { sembol: string; sirket?: string; supheli?: string[] }[] }

describe('onay.json ↔ public/logolar ↔ lib/logolar.ts (A0-1, A0-4)', () => {
  it('onay.json 619 sembolün her birini kapsar; fazla anahtar yok', () => {
    assert.deepEqual(Object.keys(onay).sort(), [...BIST_SYMBOLS].sort())
  })
  it('her kayıt durum + kural + tarih taşır; red kaydında neden yazılı', () => {
    for (const [s, k] of Object.entries(onay)) {
      assert.ok(['onay', 'red', 'yok'].includes(k.durum), s)
      assert.ok(ONAY_KURALLARI.includes(k.kural as (typeof ONAY_KURALLARI)[number]), `${s}: ${k.kural}`)
      assert.match(k.tarih, /^\d{4}-\d{2}-\d{2}$/, s)
      if (k.durum === 'red') assert.ok(k.neden && k.neden.length > 0, `${s} red nedeni`)
    }
  })
  it('"onay" alan semboller = public/logolar dosyaları = LOGOLU_SEMBOLLER (fazla/eksik dosya yok)', () => {
    const onayli = Object.entries(onay).filter(([, k]) => k.durum === 'onay').map(([s]) => s).sort()
    assert.ok(onayli.length > 0)
    assert.deepEqual(dosyaSembolleri(), onayli)
    assert.deepEqual([...LOGOLU_SEMBOLLER], onayli)
  })
  it('public/logolar içinde yalnız <SEMBOL>.webp (alt dizin, başka uzantı yok)', () => {
    for (const ad of readdirSync(LOGO_DIZINI)) {
      assert.match(ad, /^[A-Z0-9]{1,10}\.webp$/, ad)
      assert.ok(statSync(join(LOGO_DIZINI, ad)).isFile(), ad)
    }
  })
  it('elle reddedilen semboller (yanlış şirket markası, kurum mührü, rozet, kırpık/okunmayan) listede yok', () => {
    const ELLE_RED = ['DESPC', 'INDES', 'DGATE', 'KENT', 'SNPAM', 'SONME', 'MRGYO',
      'IDGYO', 'ORGE', 'ISGYO', 'LMKDC', 'VKGYO', 'TDGYO', 'UMPAS', 'INGRM', 'AKSGY']
    for (const s of ELLE_RED) {
      assert.ok(!LOGOLU_SEMBOLLER.has(s), s)
      assert.ok(!existsSync(join(LOGO_DIZINI, `${s}.webp`)), s)
      assert.equal(onay[s]?.durum, 'red', s)
      assert.equal(onay[s]?.kural, 'elle-red', s)
    }
  })
  it('onaylı set A0-b tur 2 sonrası 99 logo (106 − 7 elle red)', () => {
    assert.equal(LOGOLU_SEMBOLLER.size, 99)
  })
  it('onaylı sembolün rapor satırında alan-adi-uyumsuz, unvan-farkli ya da kare-degil şüphesi yok', () => {
    const satirlar = new Map(rapor.satirlar.map((x) => [x.sembol, x]))
    for (const s of LOGOLU_SEMBOLLER) {
      const sup = satirlar.get(s)?.supheli ?? []
      for (const yasak of ['alan-adi-uyumsuz', 'unvan-farkli', 'kare-degil']) assert.ok(!sup.includes(yasak), `${s}: ${yasak}`)
    }
  })
  it('aynı dosya özetini taşıyan onaylı semboller aynı şirkettir (holding logosu iştirakta yok)', () => {
    const sirket = new Map(rapor.satirlar.map((x) => [x.sembol, x.sirket ?? '']))
    const gruplar = new Map<string, string[]>()
    for (const s of LOGOLU_SEMBOLLER) {
      const h = createHash('sha256').update(readFileSync(join(LOGO_DIZINI, `${s}.webp`))).digest('hex')
      gruplar.set(h, [...(gruplar.get(h) ?? []), s])
    }
    for (const g of gruplar.values()) if (g.length > 1) assert.equal(new Set(g.map((s) => sirket.get(s))).size, 1, g.join(','))
  })
  it('neredeyse aynı görsel taşıyan grup logoları (İhlas: IHLAS/IHGZT/IHYAY) listede yok', () => {
    for (const s of ['IHLAS', 'IHGZT', 'IHYAY']) assert.equal(onay[s]?.kural, 'ayni-gorsel', s)
  })
  it('toplam boyut repo şişirmez (≤ 1 MB; spec sınırı 6 MB, tek dosya ≤ 20 KB ayrı testte)', () => {
    const toplam = readdirSync(LOGO_DIZINI).reduce((t, a) => t + statSync(join(LOGO_DIZINI, a)).size, 0)
    assert.ok(toplam <= 1024 * 1024, `toplam ${toplam}`)
  })
})

describe('Marka notu görünür (A0-7)', () => {
  it('kaynağı (şirketlerin kendi siteleri) söyler', () => assert.match(MARKA_NOTU, /kendi internet sitelerinden/))
  it('logonun varlığı/yokluğu hisse hakkında değerlendirme değildir (son cümle)', () =>
    assert.match(MARKA_NOTU, /Logonun olup olmaması hisse hakkında bir değerlendirme değildir\.$/))
  it('changelog 0.7.2 logosuz hisse için "harf dairesi" der ve onaylı sayıyı yazar', () => {
    const giris = (JSON.parse(oku('changelog.json')) as { entries?: unknown[] } | unknown[])
    const metin = JSON.stringify(giris)
    assert.ok(!metin.includes('harf kutusu'))
    assert.ok(metin.includes(`${LOGOLU_SEMBOLLER.size} şirketin logosu`))
  })
  it('YasalFeragat her görünümde MARKA_NOTU sabitini çizer', () => {
    for (const gorunum of [undefined, 'k1', 'k2'] as const) {
      const html = renderToStaticMarkup(React.createElement(YasalFeragat, gorunum ? { gorunum } : {}))
      assert.ok(html.includes(MARKA_NOTU), String(gorunum))
    }
    assert.match(oku('components/new/YasalFeragat.tsx'), /import \{ MARKA_NOTU \} from '@\/lib\/marka-notu'/)
  })
  it('Yardım ekranı MARKA_NOTU sabitini çizer (metin kopyası yok)', () => {
    const kod = oku('components/new/YardimScreen.tsx')
    assert.match(kod, /import \{ MARKA_NOTU \} from '@\/lib\/marka-notu'/)
    assert.match(kod, /\{MARKA_NOTU\}/)
  })
})

describe('gözle kontrol kapısı (A0-b tur 2)', () => {
  it('depodaki onay.json\'da gozKontrolu işaretli kayıt kalamaz: işaretli logo gözle bakılıp alan silinmeden CI geçmez', () => {
    const onay = JSON.parse(readFileSync(join(process.cwd(), 'scripts/logolar/onay.json'), 'utf8')) as Record<string, { gozKontrolu?: string }>
    const isaretli = Object.entries(onay).filter(([, k]) => k.gozKontrolu !== undefined).map(([s]) => s)
    assert.deepEqual(isaretli, [])
  })
  it('tur 2 elle redleri listede yok', () => {
    for (const s of ['KARTN', 'PKENT', 'BESLR', 'SAMAT', 'VSNMD', 'DUNYH', 'NUGYO']) assert.ok(!LOGOLU_SEMBOLLER.has(s), s)
  })
})
