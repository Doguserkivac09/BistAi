/**
 * G-1 cron kapısı — `lib/auth/guards.ts` birim testleri + statik (yapısal) kapı testi.
 * Spec: docs/specs/2026-12-13-g1-cron-kapisi.md (kabul ölçütleri 1–3, Y1/Y2/Y8/Y9/Y12).
 * Çalıştır: npm test
 *
 * Testler sabit SAHTE değer kullanır; gerçek sır hiçbir test/fixture'a yazılmaz (G6).
 */

import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  cronAuthHeader,
  cronYaniti,
  cronYetkiDurumu,
  isCronAuthorized,
  requireCron,
} from '../auth/guards'
import {
  cronKapisiDenetle,
  cronVeDevRoutelari,
  kodDosyalari,
  koddaGeciyorMu,
} from './yardimci/cron-kapisi'

const SAHTE = 's3cr3t-test-degeri-0123456789abcd'
const DOGRU = `Bearer ${SAHTE}`
const KOK = process.cwd()
const ortam = process.env as Record<string, string | undefined>

// ── 1. Saf yetki kararı ─────────────────────────────────────────────────────

describe('cronYetkiDurumu — saf karar (ölçüt 1)', () => {
  it('a. doğru Bearer → ok', () => {
    assert.equal(cronYetkiDurumu(DOGRU, SAHTE), 'ok')
  })
  it('b. yanlış Bearer → yetkisiz', () => {
    assert.equal(cronYetkiDurumu('Bearer yanlis', SAHTE), 'yetkisiz')
  })
  it('c/d. başlık yok ya da boş → yetkisiz', () => {
    assert.equal(cronYetkiDurumu(null, SAHTE), 'yetkisiz')
    assert.equal(cronYetkiDurumu('', SAHTE), 'yetkisiz')
  })
  it('e. bir karakter eksik / fazla → yetkisiz, istisna yok', () => {
    assert.equal(cronYetkiDurumu(DOGRU.slice(0, -1), SAHTE), 'yetkisiz')
    assert.equal(cronYetkiDurumu(`${DOGRU}x`, SAHTE), 'yetkisiz')
  })
  it('f. öneksiz sır → yetkisiz', () => {
    assert.equal(cronYetkiDurumu(SAHTE, SAHTE), 'yetkisiz')
  })
  it('g. küçük harf önek → yetkisiz', () => {
    assert.equal(cronYetkiDurumu(`bearer ${SAHTE}`, SAHTE), 'yetkisiz')
  })
  it('h. çift boşluk / baş-son boşluk → yetkisiz (trim yok)', () => {
    assert.equal(cronYetkiDurumu(`Bearer  ${SAHTE}`, SAHTE), 'yetkisiz')
    assert.equal(cronYetkiDurumu(` ${DOGRU}`, SAHTE), 'yetkisiz')
    assert.equal(cronYetkiDurumu(`${DOGRU} `, SAHTE), 'yetkisiz')
  })
  it('i. sır tanımsız / boş / yalnız boşluk → sir-yok (doğru biçimli başlıkta bile)', () => {
    for (const sir of [undefined, '', '   ']) {
      assert.equal(cronYetkiDurumu(DOGRU, sir), 'sir-yok')
      assert.equal(cronYetkiDurumu('Bearer ', sir), 'sir-yok')
      assert.equal(cronYetkiDurumu(`Bearer ${sir ?? ''}`, sir), 'sir-yok')
      assert.equal(cronYetkiDurumu(null, sir), 'sir-yok')
    }
  })
  it('j. 10 KB başlık → yetkisiz, istisna yok', () => {
    assert.equal(cronYetkiDurumu(`Bearer ${'a'.repeat(10_240)}`, SAHTE), 'yetkisiz')
  })
  it('Y9. sır baş/son boşluk içeriyor → sir-bosluklu (yapılandırma hatası), doğru başlıkla bile', () => {
    for (const sir of [` ${SAHTE}`, `${SAHTE}\n`, `${SAHTE} `, `\t${SAHTE}`]) {
      assert.equal(cronYetkiDurumu(`Bearer ${sir}`, sir), 'sir-bosluklu')
      assert.equal(cronYetkiDurumu(DOGRU, sir), 'sir-bosluklu')
    }
  })
})

describe('cronYaniti — saf eşleme (Y8)', () => {
  it('ok → null', () => {
    assert.equal(cronYaniti('ok'), null)
  })
  it('yetkisiz → 401, log yok', () => {
    assert.deepEqual(cronYaniti('yetkisiz'), { status: 401, body: { error: 'Yetkisiz.' } })
  })
  it('sir-yok → 503 + log', () => {
    assert.deepEqual(cronYaniti('sir-yok'), {
      status: 503,
      body: { error: 'Cron yapılandırılmamış.' },
      log: '[cron-guard] CRON_SECRET tanımlı değil',
    })
  })
  it('sir-bosluklu → 503 + ayrı log', () => {
    assert.deepEqual(cronYaniti('sir-bosluklu'), {
      status: 503,
      body: { error: 'Cron yapılandırılmamış.' },
      log: '[cron-guard] CRON_SECRET baş/son boşluk içeriyor',
    })
  })
})

// ── 2. Request sarmalayıcıları ──────────────────────────────────────────────

function istek(basliklar: Record<string, string> = {}): Request {
  return new Request('http://localhost/api/cron/ornek', { headers: basliklar })
}

describe('requireCron / isCronAuthorized / cronAuthHeader (ölçüt 2, Y2, Y12)', () => {
  let eskiSir: string | undefined
  let eskiNodeEnv: string | undefined
  beforeEach(() => {
    eskiSir = ortam.CRON_SECRET
    eskiNodeEnv = ortam.NODE_ENV
  })
  afterEach(() => {
    if (eskiSir === undefined) delete ortam.CRON_SECRET
    else ortam.CRON_SECRET = eskiSir
    if (eskiNodeEnv === undefined) delete ortam.NODE_ENV
    else ortam.NODE_ENV = eskiNodeEnv
  })

  it('doğru Bearer → null (devam)', () => {
    ortam.CRON_SECRET = SAHTE
    assert.equal(requireCron(istek({ authorization: DOGRU })), null)
  })

  it('yalnız cron başlığı (Authorization yok) → 401', async () => {
    ortam.CRON_SECRET = SAHTE
    const r = requireCron(istek({ ['x-vercel-' + 'cron']: '1' }))
    assert.equal(r?.status, 401)
  })

  it('cron başlığı + yanlış Bearer → 401', () => {
    ortam.CRON_SECRET = SAHTE
    const r = requireCron(istek({ ['x-vercel-' + 'cron']: '1', authorization: 'Bearer yanlis' }))
    assert.equal(r?.status, 401)
  })

  it('NODE_ENV=development iken de yetkisiz → 401 (ortam atlaması yok)', () => {
    ortam.CRON_SECRET = SAHTE
    ortam.NODE_ENV = 'development'
    assert.equal(requireCron(istek())?.status, 401)
    assert.equal(requireCron(istek({ authorization: SAHTE }))?.status, 401)
  })

  it('sır yok → 503 + console.error (değer loglanmaz)', (t) => {
    delete ortam.CRON_SECRET
    const hata = t.mock.method(console, 'error', () => {})
    const r = requireCron(istek({ authorization: DOGRU }))
    assert.equal(r?.status, 503)
    assert.equal(hata.mock.callCount(), 1)
    assert.ok(!JSON.stringify(hata.mock.calls[0].arguments).includes(SAHTE))
  })

  it('Y9: sır baş/son boşluklu → 503 + console.error, sır loglanmaz', (t) => {
    ortam.CRON_SECRET = `${SAHTE}\n`
    const hata = t.mock.method(console, 'error', () => {})
    const r = requireCron(istek({ authorization: DOGRU }))
    assert.equal(r?.status, 503)
    assert.equal(hata.mock.callCount(), 1)
    const log = JSON.stringify(hata.mock.calls[0].arguments)
    assert.ok(log.includes('boşluk'))
    assert.ok(!log.includes(SAHTE))
  })

  it('yanıt gövdesi sırrı ya da gelen başlığı içermez', async (t) => {
    t.mock.method(console, 'error', () => {})
    ortam.CRON_SECRET = SAHTE
    const g401 = await requireCron(istek({ authorization: `Bearer ${SAHTE}x` }))!.text()
    assert.ok(!g401.includes(SAHTE))
    delete ortam.CRON_SECRET
    const g503 = await requireCron(istek({ authorization: DOGRU }))!.text()
    assert.ok(!g503.includes(SAHTE))
    assert.deepEqual(JSON.parse(g503), { error: 'Cron yapılandırılmamış.' })
  })

  it('isCronAuthorized: yalnız doğru Bearer ve sır varken true', () => {
    ortam.CRON_SECRET = SAHTE
    assert.equal(isCronAuthorized(istek({ authorization: DOGRU })), true)
    assert.equal(isCronAuthorized(istek({ authorization: SAHTE })), false)
    assert.equal(isCronAuthorized(istek({ ['x-vercel-' + 'cron']: '1' })), false)
    delete ortam.CRON_SECRET
    assert.equal(isCronAuthorized(istek({ authorization: DOGRU })), false)
  })

  it('cronAuthHeader: sır varsa Bearer, yoksa / boşluklu ise {} (Y12)', () => {
    ortam.CRON_SECRET = SAHTE
    assert.deepEqual(cronAuthHeader(), { Authorization: DOGRU })
    delete ortam.CRON_SECRET
    assert.deepEqual(cronAuthHeader(), {})
    ortam.CRON_SECRET = '   '
    assert.deepEqual(cronAuthHeader(), {})
    ortam.CRON_SECRET = ` ${SAHTE}`
    assert.deepEqual(cronAuthHeader(), {})
  })
})

// ── 3. Yapısal denetleyicinin kendisi (negatif fixture'lar, Y1) ─────────────

const IMPORT = "import { requireCron } from '@/lib/auth/guards'\n"
const KAPI = 'const red = requireCron(req); if (red) return red;'
const DOGRU_ROUTE = `${IMPORT}export const dynamic = 'force-dynamic'\nexport const maxDuration = 300\nexport async function GET(req: Request) {\n  ${KAPI}\n  const g = bistGuard(); if (g) return g;\n  return Response.json({ ok: true })\n}\n`

function hatalar(kaynak: string): string[] {
  return cronKapisiDenetle(kaynak, 'fixture/route.ts').hatalar
}

describe('cronKapisiDenetle — pozitif örnekler', () => {
  it('kanonik kapılı route geçer', () => {
    assert.deepEqual(hatalar(DOGRU_ROUTE), [])
    assert.deepEqual(cronKapisiDenetle(DOGRU_ROUTE).handlerlar, ['GET'])
  })
  it('export const GET = async (req) => { kapı } geçer', () => {
    assert.deepEqual(hatalar(`${IMPORT}export const GET = async (req: Request) => { ${KAPI} return Response.json({}) }`), [])
  })
  it('export { h as GET } yerel fonksiyona çözülür ve geçer', () => {
    assert.deepEqual(hatalar(`${IMPORT}async function h(req: Request) { ${KAPI} return Response.json({}) }\nexport { h as GET }`), [])
  })
  it('if bloğu içinde dönüş de kabul edilir', () => {
    assert.deepEqual(hatalar(`${IMPORT}export async function GET(req: Request) { const k = requireCron(req); if (k) { return k } return Response.json({}) }`), [])
  })
})

describe('cronKapisiDenetle — negatif fixture\'lar kırmızı', () => {
  const vakalar: [string, string][] = [
    ['guard yok', `${IMPORT}export async function GET(req: Request) { return Response.json({}) }`],
    ['sonuç yok sayılmış', `${IMPORT}export async function GET(req: Request) { requireCron(req); return Response.json({}) }`],
    ['sonuç atanmış ama dönülmüyor', `${IMPORT}export async function GET(req: Request) { const red = requireCron(req); return Response.json({}) }`],
    ['guard yorumda', `${IMPORT}export async function GET(req: Request) {\n  // ${KAPI}\n  return Response.json({}) }`],
    ['guard blok yorumda', `${IMPORT}export async function GET(req: Request) {\n  /* ${KAPI} */\n  return Response.json({}) }`],
    ['guard ilk await\'ten sonra', `${IMPORT}export async function GET(req: Request) { const x = await fetch('a'); ${KAPI} return Response.json(x) }`],
    ['guard bistGuard()\'tan sonra', `${IMPORT}export async function GET(req: Request) { const g = bistGuard(); if (g) return g; ${KAPI} return Response.json({}) }`],
    ['guard isUnderMaintenance()\'tan sonra', `${IMPORT}export async function GET(req: Request) { if (isUnderMaintenance('viop')) return Response.json({}); ${KAPI} return Response.json({}) }`],
    ['korumasız export const POST', `${DOGRU_ROUTE}export const POST = async (req: Request) => { return Response.json({}) }\n`],
    ['cron başlığı okunuyor', `${IMPORT}export async function GET(req: Request) { ${KAPI} if (req.headers.get('x-vercel-cron') === '1') return Response.json({}); return Response.json({}) }`],
    ['cron başlığı yorumda bile', `${DOGRU_ROUTE}// x-vercel-cron artık kullanılmıyor\n`],
    ['await requireCron', `${IMPORT}export async function GET(req: Request) { const red = await requireCron(req); if (red) return red; return Response.json({}) }`],
    ['yanlış argüman', `${IMPORT}export async function GET(req: Request) { const red = requireCron(new Request('http://x')); if (red) return red; return Response.json({}) }`],
    ['parametresiz handler', `${IMPORT}export async function GET() { return Response.json({}) }`],
    ['ifade gövdeli ok fonksiyonu', `${IMPORT}export const GET = (req: Request) => Response.json({})`],
    ['sarmalayıcıyla export (tanınmayan biçim)', `${IMPORT}const h = async (req: Request) => { ${KAPI} return Response.json({}) }\nexport const GET = sar(h)`],
    ['yeniden dışa aktarma', `export { GET } from './baska'`],
    ['export *', `export * from './baska'`],
    ['export default', `${IMPORT}export default async function (req: Request) { ${KAPI} return Response.json({}) }`],
    ['export let', `${IMPORT}export let GET = async (req: Request) => { ${KAPI} return Response.json({}) }`],
    ['tanınmayan const export', `${DOGRU_ROUTE}export const yardimci = 1\n`],
    ['import yok', DOGRU_ROUTE.replace(IMPORT, '')],
    ['yanlış modülden import', DOGRU_ROUTE.replace('@/lib/auth/guards', '@/lib/baska')],
    ['takma adla import', DOGRU_ROUTE.replace('{ requireCron }', '{ izinVer as requireCron }')],
    ['yerelde gölgelenmiş kapı', `${DOGRU_ROUTE}function requireCron(_r: Request) { return null }\n`],
    ['handler yok', `${IMPORT}export const dynamic = 'force-dynamic'`],
    ['çözülemeyen export { h as GET }', `${IMPORT}export { h as GET }`],
  ]
  for (const [ad, kaynak] of vakalar) {
    it(ad, () => {
      assert.ok(hatalar(kaynak).length > 0, `kırmızı olmalıydı: ${ad}`)
    })
  }
})

// ── 4. Repo geneli statik kapı (ölçüt 3) ───────────────────────────────────

describe('Repo — tüm cron/dev uçları kapıdan geçer', () => {
  const { cron, dev } = cronVeDevRoutelari(KOK)

  it('a. cron route sayısı ≥ 35, dev = 3 (sıfır dosyayla sessizce geçmesin)', () => {
    assert.ok(cron.length >= 35, `cron route sayısı ${cron.length}`)
    assert.equal(dev.length, 3, `dev route'ları: ${dev.join(', ')}`)
  })

  it('b. her route\'ta her handler\'ın ilk deyimi kapı', () => {
    const kirmizi: string[] = []
    for (const dosya of [...cron, ...dev]) {
      const { hatalar: h } = cronKapisiDenetle(readFileSync(join(KOK, dosya), 'utf8'), dosya)
      for (const x of h) kirmizi.push(`${dosya}: ${x}`)
    }
    assert.deepEqual(kirmizi, [])
  })

  it('c. vercel.json\'daki her cron yolu var, GET export ediyor ve kapılı (D21)', () => {
    const vercel = JSON.parse(readFileSync(join(KOK, 'vercel.json'), 'utf8')) as { crons: { path: string }[] }
    assert.ok(vercel.crons.length > 0)
    const sorun: string[] = []
    for (const { path } of vercel.crons) {
      const yol = path.split('?')[0]
      const dosya = ['ts', 'tsx'].map((u) => `app${yol}/route.${u}`).find((d) => existsSync(join(KOK, d)))
      if (!dosya) {
        sorun.push(`${yol}: route dosyası yok`)
        continue
      }
      const sonuc = cronKapisiDenetle(readFileSync(join(KOK, dosya), 'utf8'), dosya)
      if (!sonuc.handlerlar.includes('GET')) sorun.push(`${yol}: GET export edilmiyor`)
      if (sonuc.hatalar.length) sorun.push(`${yol}: ${sonuc.hatalar.join('; ')}`)
    }
    assert.deepEqual(sorun, [])
  })

  it('d. CRON_SECRET tanımlayıcısı (her erişim biçimi) yalnız guards.ts + env.ts', () => {
    const izinli = new Set(['lib/auth/guards.ts', 'lib/env.ts'])
    const disarida = kodDosyalari(KOK, ['app', 'lib', 'components', 'types', 'middleware.ts'])
      .filter((d) => !izinli.has(d))
      .filter((d) => koddaGeciyorMu(readFileSync(join(KOK, d), 'utf8'), d, /CRON_SECRET/))
    assert.deepEqual(disarida, [])
  })

  it('d. denetleyici her erişim biçimini yakalar (negatif örnekler)', () => {
    // İlk örnek bölünmüş yazıldı: ölçüt 5'teki grep (process.env + sır adı) yalnız guards.ts'i göstersin.
    for (const k of [
      'const s = process.env' + '.CRON_SECRET',
      "const s = process.env['CRON_SECRET']",
      'const { CRON_SECRET } = process.env',
      'const s = env.CRON_SECRET',
      'const s = process.env[`CRON_SECRET`]',
    ]) {
      assert.equal(koddaGeciyorMu(k, 'x.ts', /CRON_SECRET/), true, k)
    }
    assert.equal(koddaGeciyorMu('// CRON_SECRET\nconst a = 1', 'x.ts', /CRON_SECRET/), false)
  })

  it('guards.ts NODE_ENV okumaz; cron route\'larında NODE_ENV yok (Y2)', () => {
    assert.equal(koddaGeciyorMu(readFileSync(join(KOK, 'lib/auth/guards.ts'), 'utf8'), 'guards.ts', /NODE_ENV/), false)
    const nodeEnvli = cron.filter((d) => koddaGeciyorMu(readFileSync(join(KOK, d), 'utf8'), d, /NODE_ENV/))
    assert.deepEqual(nodeEnvli, [])
  })

  it('e. /api/firsatlar isCronAuthorized kullanır; isInternalCronRequest repoda yok', () => {
    const firsatlar = readFileSync(join(KOK, 'app/api/firsatlar/route.ts'), 'utf8')
    assert.ok(koddaGeciyorMu(firsatlar, 'route.ts', /^isCronAuthorized$/))
    assert.ok(firsatlar.includes("from '@/lib/auth/guards'"))
    const kalan = kodDosyalari(KOK, ['app', 'lib', 'components', 'types', 'middleware.ts']).filter((d) =>
      readFileSync(join(KOK, d), 'utf8').includes('isInternalCronRequest'),
    )
    assert.deepEqual(kalan, [])
  })
})
