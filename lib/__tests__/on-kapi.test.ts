/**
 * Ön kapı dürüstlüğü (D-1, docs/specs/2026-12-13-d1-landing-durustluk.md)
 *  - Eski landing ve tek tüketicisi /api/ticker kaldırıldı; kök yalnız /giris'e yönlendirir
 *  - Giriş/Kayıt vaatleri tek kaynaktan (lib/on-kapi-metinleri.ts), kanıtlanabilir metin
 *    (İ2, İ6 — gerçek zamanlı / AI sinyal / model portföy yok)
 *  - Karşılama: getiri rakamı yok (İ4, İ5); seçimin ekranları değiştirdiği vaadi yok (İ6)
 *  - Metadata/manifest "AI destekli sinyal analizi" demez (İ6)
 *  - Sitemap/robots canlı alan adını gösterir, 307 dönen kökü listelemez
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import sitemap from '@/app/sitemap'
import { taraKararEtiketi, taraYasakKelime } from '@/lib/ilkeler/tarama'

const kok = process.cwd()
const oku = (yol: string) => readFileSync(join(kok, yol), 'utf8')
// tr küçük harf (D17) + ı→i: 'AI' tr'de 'aı' olur; karşılaştırma iki tarafta da aynı normalize edilir
const kucuk = (s: string) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i')

const EKRANLAR = ['components/new/GirisScreen.tsx', 'components/new/KayitScreen.tsx']
const KARSILAMA = 'components/new/KarsilamaScreen.tsx'
const VAAT_MODULU = 'lib/on-kapi-metinleri.ts'

// Ön kapıda hiç geçmemesi gereken (kanıtlanamayan) ifadeler
const YASAK_VAATLER = [
  'gerçek zamanlı',
  'kişiselleştirilmiş ai sinyal',
  'model portföy',
  'anlık',
  'canlı',
  '15 dk',
]

// Rakam ile % yan yana: "%14", "% 14", "14%", "14 %" (getiri rakamı yasağı, İ4/İ5)
const YUZDE_RAKAM = /%\s*\d|\d\s*%/

describe('D-1 — eski landing kaldırıldı', () => {
  it('LandingPage bileşeni ve /api/ticker yok', () => {
    assert.equal(existsSync(join(kok, 'components/LandingPage.tsx')), false)
    assert.equal(existsSync(join(kok, 'app/api/ticker/route.ts')), false)
  })

  it('app/page.tsx yalnız /giris yönlendirmesi yapar, metadata dışa aktarmaz', () => {
    const src = oku('app/page.tsx')
    assert.match(src, /redirect\(\s*['"`]\/giris['"`]\s*\)/)
    assert.doesNotMatch(src, /LandingPage/)
    assert.doesNotMatch(src, /export\s+const\s+metadata/)
    assert.doesNotMatch(kucuk(src), /ai destekli/)
  })
})

describe('D-1 kapsam 8 — giriş/kayıt vaatleri tek kaynakta', () => {
  it('ON_KAPI_VAATLERI yasak kalıp ve kanıtlanamayan vaat taşımaz', async () => {
    const { ON_KAPI_VAATLERI } = await import('@/lib/on-kapi-metinleri')
    assert.ok(ON_KAPI_VAATLERI.length > 0)
    const metin = ON_KAPI_VAATLERI.map((v) => v.metin).join('\n')
    for (const yasak of YASAK_VAATLER) {
      assert.equal(kucuk(metin).includes(kucuk(yasak)), false, `vaatlerde "${yasak}" geçiyor`)
    }
    assert.doesNotMatch(metin, YUZDE_RAKAM)
    const src = oku(VAAT_MODULU)
    assert.deepEqual(taraYasakKelime(src, VAAT_MODULU), [])
    assert.deepEqual(taraKararEtiketi(src, VAAT_MODULU), [])
  })

  it('ON_KAPI_VAATLERI "kural tabanlı" ve "gecikmeli" ifadelerini taşır', async () => {
    const { ON_KAPI_VAATLERI } = await import('@/lib/on-kapi-metinleri')
    const metin = kucuk(ON_KAPI_VAATLERI.map((v) => v.metin).join('\n'))
    assert.ok(metin.includes(kucuk('kural tabanlı')), '"kural tabanlı" yok')
    assert.ok(metin.includes(kucuk('gecikmeli')), '"gecikmeli" yok')
    assert.ok(metin.includes(kucuk('TEFAS/BES')), 'fon analizi kapsamı (TEFAS/BES) yok')
  })

  for (const dosya of EKRANLAR) {
    it(`${dosya} vaatleri ON_KAPI_VAATLERI'nden render eder, eski kopyayı taşımaz`, () => {
      const src = oku(dosya)
      assert.match(src, /import\s*\{[^}]*\bON_KAPI_VAATLERI\b[^}]*\}\s*from\s*['"]@\/lib\/on-kapi-metinleri['"]/)
      assert.match(src, /ON_KAPI_VAATLERI\.map\(/)
      for (const eski of [
        'Kural tabanlı tarama, yapay zekâ ile sade açıklama',
        'Gecikmeli BIST verisi',
        'Fon ve portföy takibi',
      ]) {
        assert.equal(src.includes(eski), false, `${dosya} içinde eski kopya "${eski}" duruyor`)
      }
    })

    it(`${dosya} kanıtlanamayan vaat ve getiri rakamı içermez`, () => {
      const src = oku(dosya)
      for (const yasak of YASAK_VAATLER) {
        assert.equal(kucuk(src).includes(kucuk(yasak)), false, `${dosya} içinde "${yasak}" geçiyor`)
      }
      assert.doesNotMatch(src, YUZDE_RAKAM)
    })
  }
})

describe('D-1 kapsam 9 — karşılama', () => {
  it('getiri rakamı kalıbı her yazımı yakalar', () => {
    for (const ornek of ['~%14/yıl', 'yılda %14', '% 14', '14%', '14 %']) {
      assert.match(ornek, YUZDE_RAKAM, `yakalanmadı: ${ornek}`)
    }
    assert.doesNotMatch('min-h-[100dvh] w-full', YUZDE_RAKAM)
  })

  it('getiri rakamı ve "yüksek getiri" ifadesi yok', () => {
    const src = oku(KARSILAMA)
    assert.doesNotMatch(src, YUZDE_RAKAM)
    assert.doesNotMatch(kucuk(src), /yüksek getiri/)
  })

  it('seçimin ekranları değiştirdiği vaadi ve "geçici" kayıp ifadesi yok', () => {
    const src = kucuk(oku(KARSILAMA))
    for (const yasak of ['kişiselleştir', 'önceliklendir', 'yönlendirecek', 'geçici']) {
      assert.equal(src.includes(yasak), false, `${KARSILAMA} içinde "${yasak}" geçiyor`)
    }
  })

  it('app/karsilama/layout.tsx "kişiselleştir" vaadi taşımaz', () => {
    assert.equal(kucuk(oku('app/karsilama/layout.tsx')).includes('kişiselleştir'), false)
  })

  it('risk profili Profil ekranında gerçek kayıttan gösterilir, sabit "Dengeli" yazılmaz', async () => {
    const { riskProfilEtiketi } = await import('@/lib/on-kapi-metinleri')
    assert.equal(riskProfilEtiketi('temkinli'), 'Temkinli')
    assert.equal(riskProfilEtiketi('dengeli'), 'Dengeli')
    assert.equal(riskProfilEtiketi('atilgan'), 'Atılgan')
    assert.equal(riskProfilEtiketi(undefined), 'Seçilmedi')
    assert.equal(riskProfilEtiketi('bilinmeyen'), 'Seçilmedi')
    assert.equal(riskProfilEtiketi(42), 'Seçilmedi')
    const profil = oku('components/new/ProfilScreen.tsx')
    assert.doesNotMatch(profil, /label="Risk profili"\s+value="Dengeli"/)
    assert.match(profil, /riskProfilEtiketi\(/)
  })

  it('"ekranlar buna göre değişmez" iddiası korunur: risk_profile/interests yalnız Karşılama (yazma), Profil ve etiket yardımcısı (gösterim) dosyalarında geçer', () => {
    const izinli = new Set([KARSILAMA, 'components/new/ProfilScreen.tsx', VAAT_MODULU])
    const gez = (dizin: string): string[] =>
      readdirSync(join(kok, dizin)).flatMap((ad) => {
        const yol = `${dizin}/${ad}`
        if (ad === 'node_modules' || ad === '__tests__' || ad.startsWith('.')) return []
        return statSync(join(kok, yol)).isDirectory() ? gez(yol) : /\.(t|j)sx?$/.test(ad) ? [yol] : []
      })
    const ihlal = ['app', 'lib', 'components']
      .flatMap(gez)
      .filter((f) => !izinli.has(f) && /\b(risk_profile|interests)\b/.test(oku(f)))
    assert.deepEqual(ihlal, [], 'Seçim başka bir yerde okunuyorsa Karşılama metni ("şimdilik ekranlar buna göre değişmez") güncellenmeli')
  })

  it('Yardım, düzenlenemeyen risk profilini "nasıl değiştiririm" diye göstermez', () => {
    assert.doesNotMatch(oku('components/new/YardimScreen.tsx'), /Risk profilimi nasıl değiştiririm/)
  })

  it('profil kaydı alanları (risk_profile, interests, onboarded) duruyor', () => {
    const src = oku(KARSILAMA)
    for (const alan of ['risk_profile', 'interests', 'onboarded']) {
      assert.match(src, new RegExp(`\\b${alan}\\b`), `${alan} alanı yok`)
    }
  })
})

describe('D-1 kapsam 10 — metadata ve manifest (İ6)', () => {
  for (const dosya of ['app/layout.tsx', 'app/kayit/layout.tsx', 'public/manifest.json']) {
    it(`${dosya} "sinyal analizi" ya da "AI destekli" demez`, () => {
      const src = kucuk(oku(dosya))
      assert.doesNotMatch(src, /sinyal analiz/)
      assert.doesNotMatch(src, /ai destekli/)
    })
  }

  it('app/giris/layout.tsx "sinyal" demez', () => {
    assert.doesNotMatch(oku('app/giris/layout.tsx'), /sinyal/i)
  })

  it('kök layout tüm sayfalara yönlendirme yapan "/" canonical\'ını dayatmaz', () => {
    assert.doesNotMatch(oku('app/layout.tsx'), /canonical:\s*['"`]\/['"`]/)
  })
})

describe('D-1 madde 12 — sitemap ve robots', () => {
  function envIle<T>(deger: string | undefined, fn: () => T): T {
    const onceki = process.env.NEXT_PUBLIC_SITE_URL
    if (deger === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
    else process.env.NEXT_PUBLIC_SITE_URL = deger
    try {
      return fn()
    } finally {
      if (onceki === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
      else process.env.NEXT_PUBLIC_SITE_URL = onceki
    }
  }

  it('sitemap canlı alan adını kullanır ve 307 dönen kökü listelemez', () => {
    const urls = envIle(undefined, () => sitemap().map((g) => g.url))
    assert.ok(urls.length > 0)
    for (const u of urls) {
      assert.ok(u.startsWith('https://bistai.vercel.app/'), `beklenmeyen alan adı: ${u}`)
      assert.notEqual(u, 'https://bistai.vercel.app/')
    }
    assert.ok(urls.includes('https://bistai.vercel.app/giris'))
  })

  it('NEXT_PUBLIC_SITE_URL sonunda "/" olsa da çift eğik çizgi üretmez', () => {
    const urls = envIle('https://x.com/', () => sitemap().map((g) => g.url))
    assert.ok(urls.includes('https://x.com/giris'))
    for (const u of urls) {
      assert.doesNotMatch(u.replace(/^https:\/\//, ''), /\/\//, `çift eğik çizgi: ${u}`)
    }
  })

  it('kök layout BASE_URL sonundaki "/" işaretini kırpar', () => {
    assert.match(oku('app/layout.tsx'), /NEXT_PUBLIC_SITE_URL[^\n]*\.replace\(\/\\\/\$\/,\s*['"`]{2}\)/)
  })

  it('robots.txt sitemap satırı canlı alan adını gösterir', () => {
    const src = oku('public/robots.txt')
    assert.match(src, /^Sitemap: https:\/\/bistai\.vercel\.app\/sitemap\.xml$/m)
    assert.doesNotMatch(src, /investableedge/)
  })
})
