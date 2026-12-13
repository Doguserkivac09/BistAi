/**
 * Ön kapı dürüstlüğü (D-1, docs/specs/2026-12-13-d1-landing-durustluk.md)
 *  - Eski landing ve tek tüketicisi /api/ticker kaldırıldı; kök yalnız /giris'e yönlendirir
 *  - Giriş/Kayıt vaatleri kanıtlanabilir metin (İ2, İ6 — gerçek zamanlı / AI sinyal / model portföy yok)
 *  - Karşılama risk adımında getiri rakamı yok (İ4, İ5)
 *  - Kök metadata "AI Destekli Sinyal Analizi" demez (İ6)
 *  - Sitemap/robots canlı alan adını gösterir, 307 dönen kökü listelemez
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import sitemap from '@/app/sitemap'

const kok = process.cwd()
const oku = (yol: string) => readFileSync(join(kok, yol), 'utf8')
// tr küçük harf (D17) + ı→i: 'AI' tr'de 'aı' olur; karşılaştırma iki tarafta da aynı normalize edilir
const kucuk = (s: string) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i')

describe('D-1 — eski landing kaldırıldı', () => {
  it('LandingPage bileşeni ve /api/ticker yok', () => {
    assert.equal(existsSync(join(kok, 'components/LandingPage.tsx')), false)
    assert.equal(existsSync(join(kok, 'app/api/ticker/route.ts')), false)
  })

  it('app/page.tsx yalnız /giris yönlendirmesi yapar, metadata taşımaz', () => {
    const src = oku('app/page.tsx')
    assert.match(src, /redirect\(\s*'\/giris'\s*\)/)
    assert.doesNotMatch(src, /LandingPage/)
    assert.doesNotMatch(src, /metadata/)
    assert.doesNotMatch(kucuk(src), /ai destekli/)
  })
})

describe('D-1 kapsam 8 — giriş/kayıt vaatleri', () => {
  for (const dosya of ['components/new/GirisScreen.tsx', 'components/new/KayitScreen.tsx']) {
    it(`${dosya} kanıtlanamayan vaat içermez`, () => {
      const src = kucuk(oku(dosya))
      for (const yasak of [
        'gerçek zamanlı',
        'kişiselleştirilmiş ai sinyal',
        'model portföy',
        'anlık',
        'canlı',
        '15 dk',
      ]) {
        assert.equal(src.includes(kucuk(yasak)), false, `${dosya} içinde "${yasak}" geçiyor`)
      }
    })

    it(`${dosya} kural tabanlı tarama + gecikmeli veri vaadini taşır`, () => {
      const src = oku(dosya)
      assert.match(src, /Kural tabanlı tarama, yapay zekâ ile sade açıklama/)
      assert.match(src, /Gecikmeli BIST verisi \(Yahoo\); tarama hafta içi günde 3 kez/)
      assert.match(src, /Fon ve portföy takibi/)
    })
  }
})

describe('D-1 kapsam 9 — karşılama risk adımı', () => {
  it('getiri rakamı ve "yüksek getiri" ifadesi yok', () => {
    const src = oku('components/new/KarsilamaScreen.tsx')
    assert.doesNotMatch(src, /%\s*\d+.*yıl/)
    assert.doesNotMatch(kucuk(src), /yüksek getiri/)
  })

  it('risk_profile kaydı aynen duruyor', () => {
    const src = oku('components/new/KarsilamaScreen.tsx')
    assert.match(src, /risk_profile: risk, interests, onboarded: true/)
  })
})

describe('D-1 kapsam 10 — metadata (İ6)', () => {
  for (const dosya of ['app/layout.tsx', 'app/kayit/layout.tsx']) {
    it(`${dosya} "AI destekli sinyal analizi" demez`, () => {
      assert.doesNotMatch(kucuk(oku(dosya)), /ai destekli sinyal analiz/)
    })
  }

  it('kök layout tüm sayfalara yönlendirme yapan "/" canonical\'ını dayatmaz', () => {
    assert.doesNotMatch(oku('app/layout.tsx'), /canonical:\s*'\/'/)
  })
})

describe('D-1 madde 12 — sitemap ve robots', () => {
  it('sitemap canlı alan adını kullanır ve 307 dönen kökü listelemez', () => {
    const onceki = process.env.NEXT_PUBLIC_SITE_URL
    delete process.env.NEXT_PUBLIC_SITE_URL
    try {
      const urls = sitemap().map((g) => g.url)
      assert.ok(urls.length > 0)
      for (const u of urls) {
        assert.ok(u.startsWith('https://bistai.vercel.app/'), `beklenmeyen alan adı: ${u}`)
        assert.notEqual(u, 'https://bistai.vercel.app/')
      }
      assert.ok(urls.includes('https://bistai.vercel.app/giris'))
    } finally {
      if (onceki !== undefined) process.env.NEXT_PUBLIC_SITE_URL = onceki
    }
  })

  it('robots.txt sitemap satırı canlı alan adını gösterir', () => {
    const src = oku('public/robots.txt')
    assert.match(src, /^Sitemap: https:\/\/bistai\.vercel\.app\/sitemap\.xml$/m)
    assert.doesNotMatch(src, /investableedge/)
  })
})
