/**
 * Middleware — oturum kapısı (docs/specs/2026-12-20-sayfa-gecisi.md madde 4, kabul 5)
 *  - Yönlendirme davranışı aynen korunur (oturumsuz korumalı sayfa → /giris?redirect=,
 *    oturumlu /giris|/kayit|/ → /bugun, oturumsuz / → /giris)
 *  - getUser (ağ isteği) yerine getClaims (JWKS ES256, yerel imza doğrulaması); getSession yok
 *  - Güvenlik şartı (i): setAll yenilenen çerezleri yanıta yazar; YÖNLENDİRME yanıtlarına da kopyalanır
 *  - Güvenlik şartı (iii): app/api/** ve server action'larda getSession( geçmez; kullanıcı
 *    verisi dokunan uçlar kendi getUser kontrolünü korur
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NextResponse } from 'next/server'

import { KORUMALI_ONEKLER, cerezliYonlendirme, yonlendirmeHedefi } from '@/lib/auth/yonlendirme'
import { kodDosyalari } from './yardimci/cron-kapisi'

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
/** Yorumları at: yalnız kod satırları denetlenir. */
const kod = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

describe('yonlendirmeHedefi — mevcut davranış', () => {
  it('oturumlu: /giris, /kayit ve kök → /bugun', () => {
    for (const yol of ['/giris', '/kayit', '/', '/giris/x']) {
      assert.equal(yonlendirmeHedefi(yol, '', true), '/bugun', yol)
    }
  })

  it('oturumsuz: kök → /giris', () => {
    assert.equal(yonlendirmeHedefi('/', '', false), '/giris')
  })

  it('oturumsuz: korumalı sayfa → /giris?redirect=<yol+sorgu>', () => {
    assert.equal(yonlendirmeHedefi('/bugun', '', false), '/giris?redirect=%2Fbugun')
    assert.equal(yonlendirmeHedefi('/hisse/AKBNK', '?tab=teknik', false), '/giris?redirect=%2Fhisse%2FAKBNK%3Ftab%3Dteknik')
    for (const yol of [
      '/karsilama', '/dashboard', '/tarama', '/profil', '/portfolyo', '/viop',
      '/watchlist', '/backtesting', '/topluluk/x', '/karsilastir',
    ]) {
      const h = yonlendirmeHedefi(yol, '', false)
      assert.ok(h?.startsWith('/giris?redirect='), yol)
    }
  })

  it('oturumsuz: herkese açık sayfalar ve /giris yönlenmez', () => {
    for (const yol of ['/giris', '/kayit', '/makro', '/fonlar', '/yardim', '/sohbet', '/hisse']) {
      assert.equal(yonlendirmeHedefi(yol, '', false), null, yol)
    }
  })

  it('oturumlu: korumalı sayfalar yönlenmez', () => {
    for (const yol of ['/bugun', '/hisse/AKBNK', '/portfolyo', '/profil']) {
      assert.equal(yonlendirmeHedefi(yol, '', true), null, yol)
    }
  })
})

describe('cerezliYonlendirme — güvenlik şartı (i)', () => {
  it('yenilenen oturum çerezlerini yönlendirme yanıtına kopyalar', () => {
    const kaynak = NextResponse.next()
    kaynak.cookies.set('sb-x-auth-token', 'yeni', { path: '/', httpOnly: true, sameSite: 'lax' })
    kaynak.cookies.set('sb-x-auth-token.1', 'parca', { path: '/' })
    const y = cerezliYonlendirme(new URL('https://ornek.com/bugun'), kaynak)
    assert.equal(y.status, 307)
    assert.equal(y.headers.get('location'), 'https://ornek.com/bugun')
    assert.equal(y.cookies.get('sb-x-auth-token')?.value, 'yeni')
    assert.equal(y.cookies.get('sb-x-auth-token')?.httpOnly, true)
    assert.equal(y.cookies.get('sb-x-auth-token.1')?.value, 'parca')
  })

  it('silinen çerez (oturum kapandı) de kopyalanır', () => {
    const kaynak = NextResponse.next()
    kaynak.cookies.set('sb-x-auth-token', '', { path: '/', maxAge: 0 })
    const y = cerezliYonlendirme(new URL('https://ornek.com/giris'), kaynak)
    const setCookie = y.headers.getSetCookie().join('\n')
    assert.match(setCookie, /sb-x-auth-token=;/)
    assert.match(setCookie, /Max-Age=0/i)
  })

  it('çerez yoksa yalnız yönlendirir', () => {
    const y = cerezliYonlendirme(new URL('https://ornek.com/giris'), NextResponse.next())
    assert.equal(y.headers.getSetCookie().length, 0)
  })
})

describe('middleware.ts — yapı', () => {
  const src = kod(oku('middleware.ts'))

  it('getClaims kullanır; getUser ve getSession çağırmaz', () => {
    assert.match(src, /\.auth\.getClaims\(/)
    assert.doesNotMatch(src, /getUser\(/)
    assert.doesNotMatch(src, /getSession\(/)
  })

  it('setAll yenilenen çerezleri yanıta yazar (response.cookies.set)', () => {
    assert.match(src, /setAll\s*\(/)
    assert.match(src, /response\.cookies\.set\(/)
  })

  it('yönlendirmeler çerezli yardımcıdan geçer; çıplak NextResponse.redirect yok', () => {
    assert.match(src, /cerezliYonlendirme\(/)
    assert.doesNotMatch(src, /NextResponse\.redirect\(/)
  })

  it('karar tek kaynaktan (yonlendirmeHedefi)', () => {
    assert.match(src, /yonlendirmeHedefi\(/)
  })

  it('her korumalı önek matcher tarafından karşılanır (unutulan yol sessizce korumasız kalmaz)', () => {
    const blok = src.match(/matcher:\s*\[([^\]]*)\]/)
    assert.ok(blok, 'matcher dizisi bulunamadı')
    const yollar = [...blok[1].matchAll(/'([^']+)'/g)].map((m) => m[1].replace(/\/:path\*$/, ''))
    for (const onek of KORUMALI_ONEKLER) {
      const yol = onek.replace(/\/$/, '')
      assert.ok(yollar.includes(yol), `${onek} matcher'da yok`)
    }
  })
})

describe('güvenlik şartı (iii) — sayfa/API kontrolleri değişmez', () => {
  it('app/api/** ve server action dosyalarında getSession( yok', () => {
    // kodDosyalari kökten göreli, '/' ayraçlı yol döner
    const dosyalar = kodDosyalari(KOK, ['app']).filter(
      (d) => d.startsWith('app/api/') || /^\s*['"]use server['"]/m.test(oku(d)),
    )
    assert.ok(dosyalar.length > 50, `beklenenden az dosya tarandı (${dosyalar.length})`)
    assert.ok(dosyalar.includes('app/hisse/[sembol]/actions.ts'), 'server action dosyası taranmıyor')
    const ihlal = dosyalar.filter((d) => /getSession\(/.test(kod(oku(d))))
    assert.deepEqual(ihlal, [])
  })

  it('kullanıcı verisi dokunan uçlar ve sayfalar kendi getUser kontrolünü yapar', () => {
    for (const yol of [
      'app/api/portfolyo/route.ts',
      'app/api/watchlist/route.ts',
      'app/api/profile/route.ts',
      'app/api/profile/avatar/route.ts',
      'app/api/price-alerts/route.ts',
      'app/hisse/[sembol]/actions.ts',
      'app/hisse/[sembol]/signal-actions.ts',
      'app/dashboard/actions.ts',
      'app/(uygulama)/hisse/[sembol]/page.tsx',
      'app/dashboard/page.tsx',
    ]) {
      assert.match(kod(oku(yol)), /\.auth\.getUser\(/, yol)
    }
  })
})
