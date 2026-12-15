/**
 * G-1 cron kapısı — yapısal (AST) denetleyici. Yalnız testler kullanır
 * (`lib/__tests__/cron-guard.test.ts`, `lib/__tests__/ilkeler.test.ts`).
 *
 * Neden AST: metin araması yorumdaki, `await`'ten sonraki ya da sonucu yok sayılan
 * bir `requireCron(` çağrısını "var" sayar. Burada her dışa aktarılan HTTP handler'ının
 * İLK İKİ DEYİMİ birebir şu kalıp olmalı:
 *
 *   const <v> = requireCron(<handler'ın ilk parametresi>);
 *   if (<v>) return <v>;
 *
 * Tanınmayan export biçimi (sarmalayıcı, yeniden dışa aktarma, default, class…) kırmızıdır:
 * doğrulayamadığımız handler'ı korunmuş saymayız.
 *
 * Bu dosya `__tests__` altında: ilke taraması bu dizini atlar (cron başlığı literal'i
 * yalnız burada, negatif örnek olarak geçer).
 */

import ts from 'typescript'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export const HTTP_METOTLARI = new Set(['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'])

/** Next route segment config dışa aktarımları (handler değil, izinli). */
const SEGMENT_AYARLARI = new Set([
  'dynamic',
  'dynamicParams',
  'revalidate',
  'fetchCache',
  'runtime',
  'preferredRegion',
  'maxDuration',
])

const GUARD_MODULU = '@/lib/auth/guards'
const GUARD_ADI = 'requireCron'

/** Vercel'in yetki sayılmaması gereken cron başlığı (`-schedule` yönlendirme başlığı hariç). */
const CRON_BASLIGI = /x-vercel-cron(?!-schedule)/gi

/** Ham metindeki cron başlığı geçişleri — yorumlar DAHİL (Y5: kodda yorum dahil hiç geçmez). */
export function cronBasligiSay(icerik: string): number {
  return [...icerik.matchAll(CRON_BASLIGI)].length
}

export interface KapiSonucu {
  /** Bulunan HTTP handler adları (GET, POST…). */
  handlerlar: string[]
  /** Boşsa dosya kapıdan geçer. */
  hatalar: string[]
}

type Fonksiyon = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction

function disaAktarilmis(n: ts.Node): boolean {
  return (
    ts.canHaveModifiers(n) &&
    (ts.getModifiers(n) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
  )
}

function varsayilanMi(n: ts.Node): boolean {
  return (
    ts.canHaveModifiers(n) &&
    (ts.getModifiers(n) ?? []).some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)
  )
}

function tanimlayiciMi(n: ts.Node | undefined, ad: string): boolean {
  return !!n && ts.isIdentifier(n) && n.text === ad
}

/** `return <v>;` mi? */
function donusMu(n: ts.Statement, v: string): boolean {
  return ts.isReturnStatement(n) && tanimlayiciMi(n.expression, v)
}

/** Handler gövdesinin ilk iki deyimi kapı kalıbı mı? Hata metni ya da null. */
function govdeHatasi(fn: Fonksiyon, ad: string): string | null {
  const ilkParam = fn.parameters[0]
  if (!ilkParam || !ts.isIdentifier(ilkParam.name)) {
    return `${ad}: istek parametresi yok (requireCron(req) çağrılamaz)`
  }
  const p = ilkParam.name.text
  if (!fn.body || !ts.isBlock(fn.body)) return `${ad}: gövde blok değil (ifade gövdeli ok fonksiyonu)`

  const [s0, s1] = fn.body.statements
  const kalip = `const <v> = ${GUARD_ADI}(${p}); if (<v>) return <v>;`
  if (!s0 || !ts.isVariableStatement(s0)) return `${ad}: ilk deyim kapı değil — beklenen: ${kalip}`
  const liste = s0.declarationList
  if (!(liste.flags & ts.NodeFlags.Const) || liste.declarations.length !== 1) {
    return `${ad}: ilk deyim tek bir const bildirimi değil — beklenen: ${kalip}`
  }
  const bildirim = liste.declarations[0]
  const ilk = bildirim.initializer
  if (
    !ts.isIdentifier(bildirim.name) ||
    !ilk ||
    !ts.isCallExpression(ilk) ||
    ilk.questionDotToken ||
    !tanimlayiciMi(ilk.expression, GUARD_ADI) ||
    ilk.arguments.length !== 1 ||
    !tanimlayiciMi(ilk.arguments[0], p)
  ) {
    return `${ad}: ilk deyim kapı değil — beklenen: ${kalip}`
  }
  const v = bildirim.name.text
  const sonucKullanildi =
    !!s1 &&
    ts.isIfStatement(s1) &&
    !s1.elseStatement &&
    tanimlayiciMi(s1.expression, v) &&
    (donusMu(s1.thenStatement, v) ||
      (ts.isBlock(s1.thenStatement) &&
        s1.thenStatement.statements.length === 1 &&
        donusMu(s1.thenStatement.statements[0], v)))
  if (!sonucKullanildi) return `${ad}: kapı sonucu hemen dönülmüyor — beklenen: if (${v}) return ${v};`
  return null
}

/** Tek bir route kaynağını denetler. `dosya` yalnız ayrıştırma türü ve hata metni için. */
export function cronKapisiDenetle(kaynak: string, dosya = 'route.ts'): KapiSonucu {
  const tur = /\.[jt]sx$/.test(dosya) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = ts.createSourceFile(dosya, kaynak, ts.ScriptTarget.Latest, true, tur)
  const hatalar: string[] = []
  const handlerlar: string[] = []

  if (cronBasligiSay(kaynak) > 0) hatalar.push('cron başlığı okunuyor/geçiyor (yetki değildir; yalnız Bearer)')

  // Yerel fonksiyonlar (`export { h as GET }` çözümü için)
  const yereller = new Map<string, Fonksiyon>()
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) yereller.set(st.name.text, st)
    if (ts.isVariableStatement(st) && st.declarationList.flags & ts.NodeFlags.Const) {
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) {
          yereller.set(d.name.text, d.initializer)
        }
      }
    }
  }

  const handlerEkle = (ad: string, fn: Fonksiyon | undefined) => {
    handlerlar.push(ad)
    if (!fn) {
      hatalar.push(`${ad}: handler çözümlenemedi (tanınmayan export biçimi)`)
      return
    }
    const h = govdeHatasi(fn, ad)
    if (h) hatalar.push(h)
  }

  for (const st of sf.statements) {
    if (ts.isExportAssignment(st) || varsayilanMi(st)) {
      hatalar.push('export default tanınmayan export biçimi')
      continue
    }
    if (ts.isExportDeclaration(st)) {
      if (st.isTypeOnly) continue
      if (st.moduleSpecifier || !st.exportClause || !ts.isNamedExports(st.exportClause)) {
        hatalar.push('yeniden dışa aktarma (export … from / export *) tanınmayan export biçimi')
        continue
      }
      for (const el of st.exportClause.elements) {
        const disAd = el.name.text
        const yerelAd = el.propertyName?.text ?? disAd
        if (HTTP_METOTLARI.has(disAd)) handlerEkle(disAd, yereller.get(yerelAd))
        else if (!SEGMENT_AYARLARI.has(disAd)) hatalar.push(`tanınmayan export: ${disAd}`)
      }
      continue
    }
    if (!disaAktarilmis(st)) continue
    if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) continue

    if (ts.isFunctionDeclaration(st)) {
      const ad = st.name?.text ?? '(adsız)'
      if (HTTP_METOTLARI.has(ad)) handlerEkle(ad, st)
      else hatalar.push(`tanınmayan export: function ${ad}`)
      continue
    }
    if (ts.isVariableStatement(st)) {
      const sabit = !!(st.declarationList.flags & ts.NodeFlags.Const)
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) {
          hatalar.push('yapı bozumlu export tanınmayan export biçimi')
          continue
        }
        const ad = d.name.text
        if (!sabit) {
          hatalar.push(`${ad}: export let/var tanınmayan export biçimi`)
          continue
        }
        if (HTTP_METOTLARI.has(ad)) {
          const ilk = d.initializer
          const fn = ilk && (ts.isArrowFunction(ilk) || ts.isFunctionExpression(ilk)) ? ilk : undefined
          handlerEkle(ad, fn)
        } else if (!SEGMENT_AYARLARI.has(ad)) {
          hatalar.push(`tanınmayan export: const ${ad}`)
        }
      }
      continue
    }
    hatalar.push(`tanınmayan export biçimi: ${ts.SyntaxKind[st.kind]}`)
  }

  if (handlerlar.length === 0) hatalar.push('HTTP handler export edilmiyor')

  // Kapı adı tam olarak bir kez, doğru modülden ve takma adsız içe aktarılmalı; gölgelenmemeli.
  let dogruImport = false
  let bildirimSayisi = 0
  const gez = (n: ts.Node) => {
    const adDugumu = (n as { name?: ts.Node }).name
    const bildirimTuru =
      ts.isVariableDeclaration(n) ||
      ts.isFunctionDeclaration(n) ||
      ts.isFunctionExpression(n) ||
      ts.isParameter(n) ||
      ts.isClassDeclaration(n) ||
      ts.isBindingElement(n) ||
      ts.isImportSpecifier(n) ||
      ts.isImportClause(n) ||
      ts.isNamespaceImport(n) ||
      ts.isImportEqualsDeclaration(n)
    if (bildirimTuru && tanimlayiciMi(adDugumu, GUARD_ADI)) {
      bildirimSayisi++
      if (
        ts.isImportSpecifier(n) &&
        !n.propertyName &&
        !n.isTypeOnly &&
        ts.isImportDeclaration(n.parent.parent.parent) &&
        !n.parent.parent.isTypeOnly &&
        ts.isStringLiteral(n.parent.parent.parent.moduleSpecifier) &&
        n.parent.parent.parent.moduleSpecifier.text === GUARD_MODULU
      ) {
        dogruImport = true
      }
    }
    ts.forEachChild(n, gez)
  }
  gez(sf)
  if (!dogruImport) hatalar.push(`${GUARD_ADI} '${GUARD_MODULU}'tan takma adsız içe aktarılmıyor`)
  if (bildirimSayisi > 1) hatalar.push(`${GUARD_ADI} adı dosyada yeniden tanımlanıyor (gölgeleme)`)

  return { handlerlar, hatalar }
}

/** Kod düğümlerindeki tanımlayıcı ve literal metinleri — yorumlar hariç, her erişim biçimi dahil. */
export function koddaGeciyorMu(kaynak: string, dosya: string, aranan: RegExp): boolean {
  const tur = /\.[jt]sx$/.test(dosya) ? ts.ScriptKind.TSX : /\.m?js$/.test(dosya) ? ts.ScriptKind.JS : ts.ScriptKind.TS
  const sf = ts.createSourceFile(dosya, kaynak, ts.ScriptTarget.Latest, true, tur)
  let bulundu = false
  const gez = (n: ts.Node) => {
    if (bulundu) return
    if (
      (ts.isIdentifier(n) ||
        ts.isPrivateIdentifier(n) ||
        ts.isStringLiteral(n) ||
        ts.isNoSubstitutionTemplateLiteral(n) ||
        ts.isTemplateHead(n) ||
        ts.isTemplateMiddle(n) ||
        ts.isTemplateTail(n) ||
        ts.isRegularExpressionLiteral(n) ||
        ts.isJsxText(n)) &&
      aranan.test(n.text)
    ) {
      bulundu = true
      return
    }
    ts.forEachChild(n, gez)
  }
  gez(sf)
  return bulundu
}

/** Kod dosyaları (.ts/.tsx/.js/.jsx/.mjs), kökten göreli `/` ayraçlı. `__tests__`, node_modules, .next atlanır. */
export function kodDosyalari(kok: string, yollar: string[]): string[] {
  const acc: string[] = []
  const gez = (yol: string) => {
    if (!existsSync(yol)) return
    if (statSync(yol).isDirectory()) {
      for (const ad of readdirSync(yol)) {
        if (ad === 'node_modules' || ad === '.next' || ad === '__tests__') continue
        gez(join(yol, ad))
      }
    } else if (/\.(m?[jt]sx?)$/.test(yol) && !yol.endsWith('.d.ts')) {
      acc.push(relative(kok, yol).split(sep).join('/'))
    }
  }
  for (const y of yollar) gez(join(kok, y))
  return acc.sort()
}

/** `app/api/{cron,dev}/**\/route.*` (özyinelemeli). */
export function cronVeDevRoutelari(kok: string): { cron: string[]; dev: string[] } {
  const routelar = kodDosyalari(kok, ['app/api/cron', 'app/api/dev']).filter((d) =>
    /\/route\.(m?[jt]sx?)$/.test(d),
  )
  return {
    cron: routelar.filter((d) => d.startsWith('app/api/cron/')),
    dev: routelar.filter((d) => d.startsWith('app/api/dev/')),
  }
}
