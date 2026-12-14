/**
 * ABD izi testi — Bu bir kapsam kararı testidir (2026-12 ABD kaldırma). Yeni ABD spec'i bu testi kaldırır.
 * `\/tema\/` yasağı ileride bir BIST tema sayfasını da engeller; bilinçlidir.
 *
 * Spec: docs/specs/2026-12-14-abd-portfoy-temizligi.md (PR-B, Kabul 12).
 * Kapsam: app, components, lib, middleware.ts, next.config.mjs, vercel.json (`__tests__` hariç).
 * ABD makro göstergeleri (FRED, US10Y, VIX, DXY, ekonomik takvim) bu testin konusu değildir;
 * `'US'` literali yalnız izin listesindeki iki takvim dosyasında geçebilir.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const KOK = process.cwd()
const KAPSAM = ['app', 'components', 'lib', 'middleware.ts', 'next.config.mjs', 'vercel.json']
const UZANTI = /\.(m?[jt]sx?|json)$/

const ABD_DESENI =
  /us-symbols|yahoo-us|us-market-guard|isUSSymbol|fetchOHLCVUS|fetchQuoteUS|US_SYMBOL|ENABLE_US|getUSMarketStatus|abdTatilMi|ABD_TATILLERI|apex[-_]us|aegis[-_]us|scan-us|firsatlar-us|swing[-_](sicil|setup)|news-priced-in|tema-(performans|haberleri)|theme-descriptions|market=US|\^GSPC|\/temalar|\/tema\//i

const US_LITERALI = /'US'/
const US_IZINLI = new Set(['lib/ekonomi-takvimi.ts', 'app/haberler/TabTakvim.tsx'])

function taranacakDosyalar(): string[] {
  const acc: string[] = []
  const gez = (yol: string) => {
    if (!existsSync(yol)) return
    if (statSync(yol).isDirectory()) {
      for (const ad of readdirSync(yol)) {
        if (ad === 'node_modules' || ad === '.next' || ad === '__tests__') continue
        gez(join(yol, ad))
      }
    } else if (UZANTI.test(yol) && !yol.endsWith('.d.ts')) {
      acc.push(relative(KOK, yol).split(sep).join('/'))
    }
  }
  for (const y of KAPSAM) gez(join(KOK, y))
  return acc.sort()
}

function eslesenSatirlar(desen: RegExp, izinli: Set<string> = new Set()): string[] {
  const bulgu: string[] = []
  for (const dosya of taranacakDosyalar()) {
    if (izinli.has(dosya)) continue
    const satirlar = readFileSync(join(KOK, dosya), 'utf8').split('\n')
    satirlar.forEach((s, i) => {
      if (desen.test(s)) bulgu.push(`${dosya}:${i + 1}: ${s.trim().slice(0, 120)}`)
    })
  }
  return bulgu
}

describe('ABD izi — kapsam kararı (2026-12)', () => {
  it('taranan dosya sayısı > 0 (kapsam boş değil)', () => {
    const dosyalar = taranacakDosyalar()
    assert.ok(dosyalar.length > 0, 'taranacak dosya bulunamadı')
    assert.ok(dosyalar.includes('vercel.json'), 'vercel.json taranmıyor')
    assert.ok(dosyalar.includes('middleware.ts'), 'middleware.ts taranmıyor')
    assert.ok(dosyalar.some((d) => d.startsWith('lib/')), 'lib/ taranmıyor')
  })

  it('ABD hisse evreni deseni hiçbir dosyada geçmiyor', () => {
    const bulgu = eslesenSatirlar(ABD_DESENI)
    assert.deepEqual(bulgu, [], `ABD izi kaldı:\n${bulgu.join('\n')}`)
  })

  it('lib/yahoo-fundamentals.ts ABD yolu içermiyor (fetchFundamentals/Batch, bist:false)', () => {
    const icerik = readFileSync(join(KOK, 'lib/yahoo-fundamentals.ts'), 'utf8')
    assert.doesNotMatch(icerik, /export async function fetchFundamentals\(/)
    assert.doesNotMatch(icerik, /export async function fetchFundamentalsBatch\(/)
    assert.doesNotMatch(icerik, /bist:\s*false/)
  })

  it("'US' literali yalnız izin listesindeki takvim dosyalarında", () => {
    const bulgu = eslesenSatirlar(US_LITERALI, US_IZINLI)
    assert.deepEqual(bulgu, [], `'US' literali izin listesi dışında:\n${bulgu.join('\n')}`)
  })
})
