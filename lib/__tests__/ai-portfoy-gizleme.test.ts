/**
 * AI Portföyleri gizleme — bayrak BAĞLANTISI testi (spec 2026-12-14-abd-portfoy-temizligi, PR-A, Kabul 6-7).
 *
 * Statik kaynak denetimi (TypeScript AST). Bayrağın DEĞERİNİ sınamaz: `aiPortfoyler: false`
 * yapılınca da bu test yeşil kalmalı. Sınadığı şey, her giriş noktasının bayrağa BAĞLI olması:
 *  - 3 okuma API'sinde GET'in ilk deyimi `isUnderMaintenance('aiPortfoyler')` kontrolü
 *    (Yahoo/Supabase çağrısı ondan sonra gelir) ve 503 + AI_PORTFOY_BAKIM_BODY döner.
 *  - Hub sayfası, 3 detay layout'u, AppShell, eski NavbarClient ve BugunScreen bayrağı okuyor;
 *    AI portföy linkleri/istekleri/şerit metinleri yalnız bayrağa bağlı bir dalın içinde.
 *  - 5 AI portföy cron'u bayrağı OKUMAZ (1a: cron'lar sürer).
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

import { MAINTENANCE, MAINTENANCE_BODY, AI_PORTFOY_BAKIM_BODY } from '../maintenance'

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const ayristir = (yol: string) =>
  ts.createSourceFile(yol, oku(yol), ts.ScriptTarget.Latest, true, yol.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)

const BAYRAK = /aiPortfoyler/

/** Düğüm, koşulunda `aiPortfoyler` geçen bir dalın İÇİNDE mi? (if/then-else, ?:, &&) */
function bayragaBagli(node: ts.Node): boolean {
  let cocuk: ts.Node = node
  let ata: ts.Node | undefined = node.parent
  while (ata) {
    if (ts.isIfStatement(ata) && cocuk !== ata.expression && BAYRAK.test(ata.expression.getText())) return true
    if (ts.isConditionalExpression(ata) && cocuk !== ata.condition && BAYRAK.test(ata.condition.getText())) return true
    if (
      ts.isBinaryExpression(ata) &&
      ata.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
      cocuk === ata.right &&
      BAYRAK.test(ata.left.getText())
    )
      return true
    cocuk = ata
    ata = ata.parent
  }
  return false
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

describe('AI Portföyleri — sayfalar bayrağa bağlı', () => {
  it('hub: bakım ekranı bayrağa bağlı, AiPortfoyleriScreen yalnız bayrak kapalıyken', () => {
    const yol = 'app/ai-portfoyler/page.tsx'
    const sf = ayristir(yol)
    const src = sf.getFullText()
    assert.match(src, /isUnderMaintenance\('aiPortfoyler'\)/)
    assert.match(src, /AI_PORTFOY_BAKIM_BODY\.title/, 'sayfa ve API aynı başlığı kullanmalı')
    assert.match(src, /AI_PORTFOY_BAKIM_BODY\.message/, 'sayfa ve API aynı açıklamayı kullanmalı')
    // Metadata açıklaması bayrağa bağlı (ternary)
    const meta = dugumBul(sf, (t) => /Haftanın Seçimleri, Aegis, APEX/.test(t))
    assert.ok(meta.length > 0, 'eski metadata açıklaması (bayrak kapalıyken) duruyor olmalı')
    for (const d of meta) assert.ok(bayragaBagli(d), 'metadata açıklaması bayrağa bağlı olmalı')
  })

  for (const yol of DETAY_LAYOUT) {
    it(`${yol}: bayrak açıkken hub'a redirect`, () => {
      const sf = ayristir(yol)
      const src = sf.getFullText()
      assert.match(src, /from 'next\/navigation'/)
      const hedef = dugumBul(sf, (t) => t === '/ai-portfoyler')
      assert.ok(hedef.length > 0, "redirect('/ai-portfoyler') yok")
      for (const d of hedef) {
        assert.ok(bayragaBagli(d), 'redirect bayrağa bağlı olmalı')
        const cagri = d.parent
        assert.ok(ts.isCallExpression(cagri) && cagri.expression.getText() === 'redirect')
      }
    })
  }
})

describe('AI Portföyleri — nav ve Bugün girişleri bayrağa bağlı', () => {
  const kontrol = (yol: string, esles: (t: string) => boolean, enAz: number) => {
    const sf = ayristir(yol)
    assert.match(sf.getFullText(), /MAINTENANCE/, `${yol}: bayrak okunmuyor`)
    const dugumler = dugumBul(sf, esles)
    assert.ok(dugumler.length >= enAz, `${yol}: beklenen ≥${enAz} giriş, bulunan ${dugumler.length}`)
    for (const d of dugumler) {
      const { line } = sf.getLineAndCharacterOfPosition(d.getStart())
      assert.ok(bayragaBagli(d), `${yol}:${line + 1} "${d.getText().trim()}" bayrağa bağlı değil`)
    }
  }

  it('AppShell: sidebar ve Diğer penceresindeki /ai-portfoyler linkleri', () => {
    kontrol('components/new/AppShell.tsx', (t) => t === '/ai-portfoyler', 2)
  })

  it('eski NavbarClient: /ai-portfoyler ve /haftalik-secimler linkleri', () => {
    kontrol('components/NavbarClient.tsx', (t) => t === '/ai-portfoyler' || t === '/haftalik-secimler', 2)
  })

  it('BugunScreen: 3 istek, şerit metinleri ve "Detay →" linki', () => {
    kontrol(
      'components/new/BugunScreen.tsx',
      (t) =>
        ['/api/weekly-picks', '/api/ai-portfolio', '/api/apex-portfolio', '/ai-portfoyler'].includes(t) ||
        /Haftanın seçimleri|AI Portföyleri|BIST'i geçti/.test(t),
      6,
    )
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
