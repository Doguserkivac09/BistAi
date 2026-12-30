/**
 * AI Portföyleri gizleme — bayrak BAĞLANTISI testi (spec 2026-12-14-abd-portfoy-temizligi, PR-A, Kabul 6-7).
 *
 * Statik kaynak denetimi (TypeScript AST). Bayrağın DEĞERİNİ sınamaz: `aiPortfoyler: false`
 * yapılınca da bu test yeşil kalmalı. Sınadığı şey, her giriş noktasının bayrağa BAĞLI olması:
 *  - 3 okuma API'sinde GET'in ilk deyimi `isUnderMaintenance('aiPortfoyler')` kontrolü
 *    (Yahoo/Supabase çağrısı ondan sonra gelir) ve 503 + AI_PORTFOY_BAKIM_BODY döner.
 *  - Hub sayfası, 3 detay layout'u, AppShell ve eski NavbarClient bayrağa doğru (BugunScreen K1 Faz 2'den beri hiç bağlanmaz)
 *    YÖNDE bağlı: linkler/istekler/şerit metinleri/AiPortfoyleriScreen yalnız bayrak KAPALIYKEN,
 *    BakimEkrani ve 3 layout redirect'i yalnız bayrak AÇIKKEN erişilir (etkinDeger).
 *  - 5 AI portföy cron'u bayrağı OKUMAZ (1a: cron'lar sürer).
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

import { MAINTENANCE, MAINTENANCE_BODY, AI_PORTFOY_BAKIM_BODY } from '../maintenance'
import { dahaMenusu } from '../alt-menu'

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const ayristir = (yol: string) =>
  ts.createSourceFile(yol, oku(yol), ts.ScriptTarget.Latest, true, yol.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)

const BAYRAK = /aiPortfoyler/

/** `MAINTENANCE.aiPortfoyler` erişimi ya da `isUnderMaintenance('aiPortfoyler')` çağrısı mı? */
function bayrakIfadesi(e: ts.Expression): boolean {
  if (ts.isPropertyAccessExpression(e)) return e.name.text === 'aiPortfoyler' && e.expression.getText() === 'MAINTENANCE'
  if (ts.isCallExpression(e)) {
    const arg = e.arguments[0]
    return e.expression.getText() === 'isUnderMaintenance' && !!arg && ts.isStringLiteral(arg) && arg.text === 'aiPortfoyler'
  }
  return false
}

/**
 * `e` ifadesi `dogru` (truthy/falsy) değerlendiğinde bayrağın ZORUNLU değeri; çıkarılamıyorsa null.
 * Her `!` polariteyi çevirir; `a && b` doğruysa iki taraf da doğrudur, `a || b` yanlışsa ikisi de yanlıştır.
 */
function zorunluDeger(e: ts.Expression, dogru: boolean): boolean | null {
  if (ts.isParenthesizedExpression(e)) return zorunluDeger(e.expression, dogru)
  if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.ExclamationToken) return zorunluDeger(e.operand, !dogru)
  if (bayrakIfadesi(e)) return dogru
  if (ts.isBinaryExpression(e)) {
    const op = e.operatorToken.kind
    if (op === ts.SyntaxKind.AmpersandAmpersandToken && dogru) return zorunluDeger(e.left, true) ?? zorunluDeger(e.right, true)
    if (op === ts.SyntaxKind.BarBarToken && !dogru) return zorunluDeger(e.left, false) ?? zorunluDeger(e.right, false)
  }
  return null
}

/** Deyim her yolda çıkıyor mu (return/throw; blokta son deyim)? */
function cikar(st: ts.Statement): boolean {
  if (ts.isReturnStatement(st) || ts.isThrowStatement(st)) return true
  if (ts.isBlock(st)) return st.statements.length > 0 && cikar(st.statements[st.statements.length - 1])
  return false
}

/**
 * Düğüme yalnız bayrağın hangi değerinde erişilir? true = yalnız AÇIKKEN, false = yalnız KAPALIYKEN,
 * null = bayrağa bağlı değil, 'celiski' = iki yönlü koşul. Dallar: if-then (koşul) / else (tersi),
 * `?:` whenTrue / whenFalse, `&&` sağ taraf, `||` sağ taraf, ve `if (bayrak) return …` sonrası deyimler.
 */
function etkinDeger(node: ts.Node): boolean | null | 'celiski' {
  const kisit: boolean[] = []
  const ekle = (v: boolean | null) => {
    if (v !== null) kisit.push(v)
  }
  let cocuk: ts.Node = node
  let ata: ts.Node | undefined = node.parent
  while (ata) {
    if (ts.isIfStatement(ata)) {
      if (cocuk === ata.thenStatement) ekle(zorunluDeger(ata.expression, true))
      else if (cocuk === ata.elseStatement) ekle(zorunluDeger(ata.expression, false))
    } else if (ts.isConditionalExpression(ata)) {
      if (cocuk === ata.whenTrue) ekle(zorunluDeger(ata.condition, true))
      else if (cocuk === ata.whenFalse) ekle(zorunluDeger(ata.condition, false))
    } else if (ts.isBinaryExpression(ata) && cocuk === ata.right) {
      if (ata.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) ekle(zorunluDeger(ata.left, true))
      if (ata.operatorToken.kind === ts.SyntaxKind.BarBarToken) ekle(zorunluDeger(ata.left, false))
    } else if (ts.isBlock(ata) || ts.isSourceFile(ata)) {
      // Erken çıkış: `if (k) return …` (else'siz) sonrasındaki deyimlere yalnız k yanlışken ulaşılır.
      for (const st of ata.statements) {
        if (st === cocuk) break
        if (ts.isIfStatement(st) && !st.elseStatement && cikar(st.thenStatement)) ekle(zorunluDeger(st.expression, false))
      }
    }
    cocuk = ata
    ata = ata.parent
  }
  if (kisit.length === 0) return null
  return kisit.every((v) => v === kisit[0]) ? kisit[0] : 'celiski'
}

const KAPALIYKEN = false // yalnız bayrak kapalıyken (bölüm açık) erişilmeli
const ACIKKEN = true // yalnız bayrak açıkken (bakımda) erişilmeli

function beklenen(sf: ts.SourceFile, d: ts.Node, deger: boolean) {
  const { line } = sf.getLineAndCharacterOfPosition(d.getStart())
  const gercek = etkinDeger(d)
  assert.equal(
    gercek,
    deger,
    `${sf.fileName}:${line + 1} "${d.getText().trim().slice(0, 60)}" yalnız bayrak ${deger ? 'AÇIKKEN' : 'KAPALIYKEN'} erişilmeli (bulunan: ${String(gercek)})`,
  )
}

/** Verilen adlı JSX öğeleri (<Ad/> ya da <Ad>…</Ad>). */
function jsxBul(sf: ts.SourceFile, ad: string): ts.Node[] {
  const out: ts.Node[] = []
  const gez = (n: ts.Node) => {
    if (ts.isJsxSelfClosingElement(n) && n.tagName.getText() === ad) out.push(n)
    else if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === ad) out.push(n)
    ts.forEachChild(n, gez)
  }
  gez(sf)
  return out
}

/** Dosyada verilen metni içeren tüm string literal / JSX metin düğümleri. */
function dugumBul(sf: ts.SourceFile, esles: (metin: string) => boolean): ts.Node[] {
  const out: ts.Node[] = []
  const gez = (n: ts.Node) => {
    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && esles(n.text)) out.push(n)
    else if (ts.isJsxText(n) && esles(n.getText())) out.push(n)
    else if (ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer) && esles(n.initializer.text)) {
      out.push(n.initializer)
      return
    }
    ts.forEachChild(n, gez)
  }
  gez(sf)
  return out
}

function getGovdesi(sf: ts.SourceFile): ts.Block {
  let govde: ts.Block | undefined
  sf.forEachChild((n) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === 'GET' && n.body) govde = n.body
  })
  assert.ok(govde, `${sf.fileName}: export async function GET bulunamadı`)
  return govde
}

const API_ROUTE = [
  'app/api/weekly-picks/route.ts',
  'app/api/ai-portfolio/route.ts',
  'app/api/apex-portfolio/route.ts',
]

const DETAY_LAYOUT = [
  'app/apex-portfoyu/layout.tsx',
  'app/yapay-zeka-portfoyu/layout.tsx',
  'app/haftalik-secimler/layout.tsx',
]

const AI_CRON = [
  'app/api/cron/weekly-picks/route.ts',
  'app/api/cron/weekly-picks-close/route.ts',
  'app/api/cron/ai-portfolio/route.ts',
  'app/api/cron/apex-portfolio/route.ts',
  'app/api/cron/portfolio-alerts/route.ts',
]

describe('AI Portföyleri — bayrak tanımı', () => {
  it('MAINTENANCE.aiPortfoyler bir boolean anahtar', () => {
    assert.equal(typeof (MAINTENANCE as Record<string, unknown>).aiPortfoyler, 'boolean')
  })

  it('AI_PORTFOY_BAKIM_BODY: 503 gövdesi gerekli metni taşır, söz/tarih vermez', () => {
    assert.equal(AI_PORTFOY_BAKIM_BODY.maintenance, true)
    assert.equal(AI_PORTFOY_BAKIM_BODY.available, false)
    const metin = `${AI_PORTFOY_BAKIM_BODY.title} ${AI_PORTFOY_BAKIM_BODY.message}`
    assert.match(metin, /Kanıtlanmadan yeniden gösterilmeyecek/)
    assert.match(metin, /çıkış\/stop bilgisi verilmeyecek/)
    for (const yasak of [/kısa süre içinde/i, /yakında/i, /güncellenmiyor/i, /kayıt tut/i, /\d{4}/]) {
      assert.doesNotMatch(metin, yasak, `bakım gövdesinde olmamalı: ${yasak}`)
    }
  })

  it('ortak MAINTENANCE_BODY (viop/firsatlar) değişmedi', () => {
    assert.deepEqual(MAINTENANCE_BODY, {
      available: false,
      maintenance: true,
      message: 'Bu bölüm geçici olarak bakımda. Kısa süre içinde geri gelecek.',
    })
  })
})

describe('AI Portföyleri — 3 okuma API: GET ilk deyimi bakım kontrolü', () => {
  for (const yol of API_ROUTE) {
    it(yol, () => {
      const sf = ayristir(yol)
      const ilk = getGovdesi(sf).statements[0]
      assert.ok(ilk && ts.isIfStatement(ilk), `${yol}: GET'in ilk deyimi if olmalı`)
      assert.equal(ilk.expression.getText().replace(/\s/g, ''), "isUnderMaintenance('aiPortfoyler')")
      const dal = ilk.thenStatement.getText()
      assert.match(dal, /AI_PORTFOY_BAKIM_BODY/)
      assert.match(dal, /status:\s*503/)
      assert.match(dal, /return/)
      assert.doesNotMatch(dal, /isInternalCronRequest/, 'cron istisnası yok (spec PR-A)')
    })
  }
})

describe('AI Portföyleri — sayfalar bayrağa doğru YÖNDE bağlı', () => {
  it('hub: BakimEkrani yalnız açıkken, AiPortfoyleriScreen ve eski metadata yalnız kapalıyken', () => {
    const yol = 'app/(uygulama)/ai-portfoyler/page.tsx' // kalıcı kabuk grubuna taşındı (2026-12-20)
    const sf = ayristir(yol)
    const src = sf.getFullText()
    assert.match(src, /AI_PORTFOY_BAKIM_BODY\.title/, 'sayfa ve API aynı başlığı kullanmalı')
    assert.match(src, /AI_PORTFOY_BAKIM_BODY\.message/, 'sayfa ve API aynı açıklamayı kullanmalı')
    const bakim = jsxBul(sf, 'BakimEkrani')
    const ekran = jsxBul(sf, 'AiPortfoyleriScreen')
    assert.ok(bakim.length > 0 && ekran.length > 0, 'BakimEkrani ve AiPortfoyleriScreen ikisi de olmalı')
    for (const d of bakim) beklenen(sf, d, ACIKKEN)
    for (const d of ekran) beklenen(sf, d, KAPALIYKEN)
    const meta = dugumBul(sf, (t) => /Haftanın Seçimleri, Aegis, APEX/.test(t))
    assert.ok(meta.length > 0, 'eski metadata açıklaması (bayrak kapalıyken) duruyor olmalı')
    for (const d of meta) beklenen(sf, d, KAPALIYKEN)
  })

  for (const yol of DETAY_LAYOUT) {
    it(`${yol}: redirect('/ai-portfoyler') yalnız açıkken`, () => {
      const sf = ayristir(yol)
      assert.match(sf.getFullText(), /from 'next\/navigation'/)
      const hedef = dugumBul(sf, (t) => t === '/ai-portfoyler')
      assert.ok(hedef.length > 0, "redirect('/ai-portfoyler') yok")
      for (const d of hedef) {
        const cagri = d.parent
        assert.ok(ts.isCallExpression(cagri) && cagri.expression.getText() === 'redirect')
        beklenen(sf, d, ACIKKEN)
      }
    })
  }
})

describe('AI Portföyleri — nav ve Bugün girişleri yalnız bayrak KAPALIYKEN', () => {
  const kontrol = (yol: string, esles: (t: string) => boolean, enAz: number) => {
    const sf = ayristir(yol)
    assert.match(sf.getFullText(), /MAINTENANCE/, `${yol}: bayrak okunmuyor`)
    const dugumler = dugumBul(sf, esles)
    assert.ok(dugumler.length >= enAz, `${yol}: beklenen ≥${enAz} giriş, bulunan ${dugumler.length}`)
    for (const d of dugumler) beklenen(sf, d, KAPALIYKEN)
  }

  // K1 Faz 1b: kabuğun menüleri ayrı dosyalara indi. Masaüstü kenar çubuğu bayrağı burada okur;
  // mobil "Daha" listesi lib/alt-menu.ts `dahaMenusu(bakim)` (bayrak parametreyle gelir; iki yönü
  // alt-menu.test.ts ve k1-kabuk.test.ts davranışsal olarak sınar). AppShell'de link kalmadı.
  it('Kenar çubuğu: /ai-portfoyler linki; AppShell ve Daha listesinde bayraksız link yok', () => {
    kontrol('components/new/k1/KenarCubugu.tsx', (t) => t === '/ai-portfoyler', 1)
    assert.ok(!oku('components/new/AppShell.tsx').includes('/ai-portfoyler'))
    assert.ok(!oku('components/new/k1/DahaPenceresi.tsx').includes('/ai-portfoyler'))
    const satirlar = (b: boolean) =>
      dahaMenusu({ viop: true, firsatlar: true, aiPortfoyler: b }).flatMap((g) => g.satirlar).map((s) => s.href)
    assert.ok(!satirlar(true).includes('/ai-portfoyler'))
    assert.ok(satirlar(false).includes('/ai-portfoyler'))
  })

  it('eski NavbarClient: /ai-portfoyler ve /haftalik-secimler linkleri', () => {
    kontrol('components/NavbarClient.tsx', (t) => t === '/ai-portfoyler' || t === '/haftalik-secimler', 2)
  })

  // K1 Faz 2 (kullanıcı kararı 2, C seçeneği): Bugün'ün AI Portföyleri şeridi kalktı. Bugün bu
  // bölüme hiç bağlanmaz (bayrak açılsa da) — bayrağa bağlı giriş yerine hiç giriş yok (daha sıkı).
  it('BugunScreen ve bölümleri: AI Portföyleri isteği, metni ya da linki yok', () => {
    for (const yol of [
      'components/new/BugunScreen.tsx',
      'components/new/bugun/PortfoyBolumu.tsx',
      // K3 Faz A: "Takip listen" → Radarım; yeni bölümler de taranır.
      'components/new/bugun/Radarim.tsx',
      'components/new/bugun/AnaBaslik.tsx',
      'components/new/bugun/HeroKart.tsx',
      'components/new/bugun/EndeksKutulari.tsx',
      'components/new/bugun/PiyasadaBugun.tsx',
      'components/new/bugun/GozlemBolumleri.tsx',
    ]) {
      const d = dugumBul(ayristir(yol), (t) =>
        ['/api/weekly-picks', '/api/ai-portfolio', '/api/apex-portfolio', '/ai-portfoyler'].includes(t) ||
        /Haftanın seçimleri|AI Portföyleri|BIST'i geçti/.test(t))
      assert.equal(d.length, 0, yol)
    }
  })
})

describe('AI Portföyleri — yön yardımcısı (etkinDeger) kendi testi', () => {
  const dene = (kod: string, hedef: string) => {
    const sf = ts.createSourceFile('x.tsx', kod, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const d = dugumBul(sf, (t) => t === hedef)
    assert.equal(d.length, 1)
    return etkinDeger(d[0])
  }
  it('if / else / ! / ?: / && / erken çıkış', () => {
    assert.equal(dene("if (isUnderMaintenance('aiPortfoyler')) f('h')", 'h'), true)
    assert.equal(dene("if (!isUnderMaintenance('aiPortfoyler')) f('h')", 'h'), false)
    assert.equal(dene("if (MAINTENANCE.aiPortfoyler) {} else { f('h') }", 'h'), false)
    assert.equal(dene("const a = MAINTENANCE.aiPortfoyler ? [] : ['h']", 'h'), false)
    assert.equal(dene("const a = MAINTENANCE.aiPortfoyler ? ['h'] : []", 'h'), true)
    assert.equal(dene("const a = !!MAINTENANCE.aiPortfoyler && x && 'h'", 'h'), true)
    assert.equal(dene("const a = !MAINTENANCE.aiPortfoyler && x && 'h'", 'h'), false)
    assert.equal(dene("function f() { if (isUnderMaintenance('aiPortfoyler')) { return 1 } return 'h' }", 'h'), false)
    assert.equal(dene("const a = MAINTENANCE.viop ? 'h' : 1", 'h'), null)
    assert.equal(dene("const a = MAINTENANCE.aiPortfoyler ? (!MAINTENANCE.aiPortfoyler && 'h') : 1", 'h'), 'celiski')
  })
})

describe('AI Portföyleri — cron\'lar bayrağı okumaz (1a: ölçüm sürer)', () => {
  for (const yol of AI_CRON) {
    it(yol, () => {
      assert.ok(existsSync(join(KOK, yol)), `${yol} yok`)
      assert.doesNotMatch(oku(yol), BAYRAK)
    })
  }
})
