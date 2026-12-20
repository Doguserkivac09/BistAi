/**
 * Kalıcı kabuk — `app/(uygulama)/` route grubu ↔ `lib/new-design-routes.ts` eşleşmesi
 * (docs/specs/2026-12-20-sayfa-gecisi.md madde 1, kabul 1 ve 8)
 *  - Listedeki her yeni-tasarım yolu grupta; gruptaki her sayfa listede
 *  - Grup dışındaki sayfalar eski kabukla (ChromeGate Navbar'ı gösterir) — iki kabuk aynı anda yok
 *  - `<AppShell>` yalnız grubun layout'unda sarılır (sayfalar kabuğu kendileri sarmaz)
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import {
  NEW_DESIGN_CHILD_ONLY,
  NEW_DESIGN_EXACT,
  NEW_DESIGN_ROUTES,
  isNewDesignRoute,
} from '@/lib/new-design-routes'

const KOK = process.cwd()
const APP = join(KOK, 'app')
const GRUP = join(APP, '(uygulama)')

/**
 * Yeni tasarımda olup kendi tam ekran kabuğunu taşıyan (AppShell'siz) ön kapı ekranları:
 * giriş/kayıt/karşılama. Bunlar grupta olmaz; ChromeGate yalnız eski Navbar'ı gizler.
 */
const KABUKSUZ_YENI = ['/giris', '/kayit', '/karsilama']

function dosyalar(dizin: string): string[] {
  const sonuc: string[] = []
  for (const ad of readdirSync(dizin)) {
    const yol = join(dizin, ad)
    if (statSync(yol).isDirectory()) sonuc.push(...dosyalar(yol))
    else sonuc.push(yol)
  }
  return sonuc
}

/** `app/(uygulama)/fonlar/[kod]/page.tsx` → `/fonlar/[kod]` (route grupları URL'ye girmez). */
function urlYolu(sayfa: string): string {
  const parcalar = relative(APP, sayfa)
    .split(sep)
    .slice(0, -1)
    .filter((p) => !(p.startsWith('(') && p.endsWith(')')))
  return '/' + parcalar.join('/')
}

/** Dinamik segmentleri örnek değerle doldur: `/fonlar/[kod]` → `/fonlar/x`. */
const ornekYol = (url: string) => url.replace(/\[\.{0,3}[^\]]+\]/g, 'x')

const tumSayfalar = dosyalar(APP).filter((d) => /[\\/]page\.tsx$/.test(d) && !d.includes(`${sep}api${sep}`))
const grupSayfalari = tumSayfalar.filter((d) => d.startsWith(GRUP + sep))
const disSayfalar = tumSayfalar.filter((d) => !d.startsWith(GRUP + sep))
const grupUrl = grupSayfalari.map(urlYolu)

describe('(uygulama) route grubu', () => {
  it('grup var; layout, loading ve error dosyaları mevcut', () => {
    for (const ad of ['layout.tsx', 'loading.tsx', 'error.tsx']) {
      assert.ok(existsSync(join(GRUP, ad)), `app/(uygulama)/${ad} yok`)
    }
  })

  it('gruptaki her sayfa yeni tasarım listesinde', () => {
    assert.ok(grupSayfalari.length > 0, 'grupta sayfa yok')
    const disarida = grupUrl.filter((u) => !isNewDesignRoute(ornekYol(u)))
    assert.deepEqual(disarida, [], 'grupta olup new-design-routes listesinde olmayan sayfa')
  })

  it('NEW_DESIGN_ROUTES içindeki her yol (ön kapı hariç) grupta en az bir sayfa taşır', () => {
    const eksik = NEW_DESIGN_ROUTES.filter((r) => !KABUKSUZ_YENI.includes(r)).filter(
      (r) => !grupUrl.some((u) => u === r || u.startsWith(r + '/')),
    )
    assert.deepEqual(eksik, [])
  })

  it('NEW_DESIGN_EXACT: yalnız tam yol grupta, alt sayfaları dışarıda', () => {
    for (const r of NEW_DESIGN_EXACT) {
      assert.ok(grupUrl.includes(r), `${r} grupta değil`)
      assert.deepEqual(grupUrl.filter((u) => u.startsWith(r + '/')), [], `${r} alt sayfası grupta`)
    }
  })

  it('NEW_DESIGN_CHILD_ONLY: yalnız alt yollar grupta, kökün kendisi dışarıda', () => {
    for (const r of NEW_DESIGN_CHILD_ONLY) {
      assert.ok(grupUrl.some((u) => u.startsWith(r + '/')), `${r}/* grupta değil`)
      assert.equal(grupUrl.includes(r), false, `${r} kökü grupta`)
    }
  })

  it('grup dışındaki sayfalar yeni tasarım yolu değil (ön kapı hariç) — iki kabuk aynı anda görünmez', () => {
    const cakisan = disSayfalar
      .map(urlYolu)
      .filter((u) => !KABUKSUZ_YENI.some((k) => u === k || u.startsWith(k + '/')))
      .filter((u) => isNewDesignRoute(ornekYol(u)))
    assert.deepEqual(cakisan, [])
  })

  it('yardım alt sayfaları ve /sektorler listesi eski kabukla yerinde', () => {
    const dis = disSayfalar.map(urlYolu)
    for (const u of ['/sektorler', '/yardim/sinyaller', '/yardim/formasyonlar/[id]', '/yardim/nasil-kullanilir', '/yardim/risk-yonetimi']) {
      assert.ok(dis.includes(u), `${u} grup dışında olmalı`)
    }
  })

  it('<AppShell> yalnız grubun layout dosyasında kullanılır', () => {
    const izinli = join(GRUP, 'layout.tsx')
    const kullananlar = [...dosyalar(APP), ...dosyalar(join(KOK, 'components'))]
      .filter((d) => /\.tsx?$/.test(d))
      .filter((d) => d !== join(KOK, 'components', 'new', 'AppShell.tsx'))
      .filter((d) => /from ['"]@\/components\/new\/AppShell['"]/.test(readFileSync(d, 'utf8')))
      .map((d) => relative(KOK, d))
    assert.deepEqual(kullananlar, [relative(KOK, izinli)])
  })
})
