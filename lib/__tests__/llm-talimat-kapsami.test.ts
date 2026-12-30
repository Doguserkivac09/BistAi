/**
 * İ6 kapsam testi: her LLM çağrısının `system:` argümanı `ilkeliSistem` sarmalayıcısından gelir
 * (docs/specs/2026-12-30-ai-asistan-talimati.md, test planı 5, kabul 8).
 *
 * Henüz taşınmamış dosyalar `fixtures/llm-ilke-disi.json` izin listesindedir. Liste YALNIZ KÜÇÜLÜR:
 * listede olup artık uyan (ya da silinen / LLM çağrısı kalmayan) dosya testi kırar → listeden çıkar.
 * Yöntem metin aramasıdır (AST değil), yorumlar silindikten sonra: `system:` sayısı `messages.create|stream`
 * sayısından az olamaz; her `system:` sonrası ifade ya `ilkeliSistem(` çağrısıdır ya da aynı dosyada
 * `ilkeliSistem(` / bilinen bir builder ile tanımlanmış ve yeniden atanmayan bir tanımlayıcıdır. Builder'lar
 * ayrıca çalışma anında çağrılıp çıktının LLM_ILKE_BLOGU ile başladığı doğrulanır.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { LLM_ILKE_BLOGU } from '../ilkeler/llm-kurallari'
import { sohbetTalimati } from '../sohbet/talimat'

const KOK = process.cwd()
const LLM_CAGRISI = /messages\.create|messages\.stream|new Anthropic\b/
const CAGRI = /\bmessages\.(?:create|stream)\s*\(/g

/**
 * Yalnız `ilkeliSistem` döndüren builder'lar → tanımlandığı dosya + çalışma anı örneği. Buraya eklenen her
 * builder için "çalışma anında LLM_ILKE_BLOGU ile başlar" testi otomatik koşar (metin araması tek başına yetmez).
 */
const BUILDERLAR: Record<string, { dosya: string; calistir: () => string }> = {
  sohbetTalimati: { dosya: 'lib/sohbet/talimat.ts', calistir: () => sohbetTalimati({}) },
}

const izinListesi: string[] = JSON.parse(readFileSync(join(KOK, 'lib/__tests__/fixtures/llm-ilke-disi.json'), 'utf8')).dosyalar

/** Blok ve satır yorumlarını siler; `https://` gibi `:` sonrası `//` satır yorumu sayılmaz. */
function yorumsuz(kod: string): string {
  return kod.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '')
}

function topla(dizin: string, acc: string[] = []): string[] {
  if (!existsSync(dizin)) return acc
  for (const ad of readdirSync(dizin)) {
    if (ad === 'node_modules' || ad === '.next' || ad === '__tests__') continue
    const yol = join(dizin, ad)
    if (statSync(yol).isDirectory()) topla(yol, acc)
    else if (/\.tsx?$/.test(ad) && !ad.endsWith('.d.ts')) acc.push(relative(KOK, yol).split(sep).join('/'))
  }
  return acc
}

/** Builder dosyasının (yorumsuz) içeriği: `export function <ad>` var ve gövdede `ilkeliSistem(` çağrılıyor. */
function builderIcerikIlkeli(ad: string, icerik: string): boolean {
  const kod = yorumsuz(icerik)
  return new RegExp(`export function ${ad}\\b`).test(kod) && /\bilkeliSistem\(/.test(kod)
}

function builderIlkeli(ad: string): boolean {
  const dosya = BUILDERLAR[ad]?.dosya
  if (!dosya || !existsSync(join(KOK, dosya))) return false
  return builderIcerikIlkeli(ad, readFileSync(join(KOK, dosya), 'utf8'))
}

/** `ad` `let` ile tanımlanmış ve tanım dışında bir kez daha atanıyorsa true. */
function yenidenAtanir(ad: string, kod: string): boolean {
  const tanim = kod.match(new RegExp(`\\blet\\s+${ad}\\b[^=\\n]*=`))
  if (!tanim) return false
  const kalan = kod.slice(0, tanim.index) + kod.slice(tanim.index! + tanim[0].length)
  return new RegExp(`(?<![\\w.$])${ad}\\s*(?:[-+*/?|&]{1,2})?=(?![=>])`).test(kalan)
}

function ifadeIlkeli(ifade: string, icerik: string): boolean {
  const kod = yorumsuz(icerik)
  const e = ifade.trim()
  if (/^ilkeliSistem\(/.test(e)) return true
  const cagri = e.match(/^(\w+)\(/)
  if (cagri) return builderIlkeli(cagri[1]!)
  const ad = e.match(/^(\w+)$/)?.[1]
  if (!ad) return false
  const tanim = kod.match(new RegExp(`(?:const|let)\\s+${ad}(?:\\s*:\\s*[\\w<>\\[\\]]+)?\\s*=\\s*(\\w+)\\(`))
  if (!tanim) return false
  if (yenidenAtanir(ad, kod)) return false
  return tanim[1] === 'ilkeliSistem' || builderIlkeli(tanim[1]!)
}

/**
 * İçerikteki (yorumlar silinmiş) her `system:` argümanı ilkeli mi ve en az çağrı sayısı kadar `system:` var mı?
 * `system:` hiç yoksa (talimatsız çağrı) uymaz.
 */
function icerikUyuyor(icerik: string): boolean {
  const kod = yorumsuz(icerik)
  const ifadeler = [...kod.matchAll(/\bsystem\s*:\s*([^,\n}]+)/g)].map((m) => m[1]!)
  const cagriSayisi = [...kod.matchAll(CAGRI)].length
  return ifadeler.length > 0 && ifadeler.length >= cagriSayisi && ifadeler.every((i) => ifadeIlkeli(i, kod))
}

function dosyaUyuyor(dosya: string): boolean {
  return icerikUyuyor(readFileSync(join(KOK, dosya), 'utf8'))
}

const llmDosyalari = [...topla(join(KOK, 'app')), ...topla(join(KOK, 'lib'))]
  .filter((d) => LLM_CAGRISI.test(readFileSync(join(KOK, d), 'utf8')))

describe('Kapsam yönteminin bozma senaryoları (PR-1a DÜZELT, mimari 9)', () => {
  it('B: system\'siz ikinci çağrı uymaz (system: sayısı < çağrı sayısı)', () => {
    const kod = "client.messages.create({ system: ilkeliSistem('x'), messages })\nclient.messages.stream({ messages })"
    assert.equal(icerikUyuyor(kod), false)
  })
  it('C: let ile tanımlanıp yeniden atanan talimat uymaz', () => {
    const kod = "let s = ilkeliSistem('x')\ns = 'Sen bir analistsin'\nclient.messages.create({ system: s, messages })"
    assert.equal(icerikUyuyor(kod), false)
    assert.equal(icerikUyuyor("let s = ilkeliSistem('x')\nclient.messages.create({ system: s, messages })"), true)
  })
  it('D: yorumdaki ilkeliSistem( sayılmaz (çağrı dosyasında ve builder dosyasında)', () => {
    assert.equal(icerikUyuyor("/* system: ilkeliSistem('x') */\nclient.messages.create({ messages })"), false)
    assert.equal(icerikUyuyor("// system: ilkeliSistem('x')\nclient.messages.create({ messages })"), false)
    assert.equal(builderIcerikIlkeli('sohbetTalimati', "export function sohbetTalimati() {\n  // ilkeliSistem( kaldırıldı\n  return 'x'\n}"), false)
    assert.equal(builderIcerikIlkeli('sohbetTalimati', "export function sohbetTalimati() {\n  return ilkeliSistem('x')\n}"), true)
  })
  it('yorum silme URL\'deki // işaretine dokunmaz', () => {
    assert.equal(icerikUyuyor("client.messages.create({ system: ilkeliSistem('bkz. https://x.y'), messages })"), true)
  })
})

describe('Builder\'lar çalışma anında ilke bloğuyla başlar (mimari 9.4)', () => {
  for (const [ad, { calistir }] of Object.entries(BUILDERLAR)) {
    it(`${ad}(...) çıktısı LLM_ILKE_BLOGU ile başlar`, () => {
      assert.ok(calistir().startsWith(LLM_ILKE_BLOGU), ad)
    })
  }
})

describe('İ6 — LLM talimat kapsamı', () => {
  it('izin listesi dışındaki her LLM çağrısı ilkeliSistem\'den geçer', () => {
    const uymayan = llmDosyalari.filter((d) => !izinListesi.includes(d) && !dosyaUyuyor(d))
    assert.deepEqual(uymayan, [], 'system: argümanını ilkeliSistem(...) ile üret (lib/ilkeler/llm-kurallari.ts)')
  })

  it('izin listesi yalnız küçülür: listedeki her dosya hâlâ var, LLM çağırıyor ve henüz uymuyor', () => {
    for (const d of izinListesi) {
      assert.ok(llmDosyalari.includes(d), `${d} artık LLM çağırmıyor ya da silindi → izin listesinden çıkar`)
      assert.ok(!dosyaUyuyor(d), `${d} artık ilkeliSistem kullanıyor → izin listesinden çıkar`)
    }
  })

  it('PR-1a tabanı: 15 dosya, /api/chat listede değil ve uyuyor', () => {
    assert.equal(izinListesi.length, 15)
    assert.equal(new Set(izinListesi).size, izinListesi.length)
    assert.ok(!izinListesi.includes('app/api/chat/route.ts'))
    assert.ok(llmDosyalari.includes('app/api/chat/route.ts'))
    assert.ok(dosyaUyuyor('app/api/chat/route.ts'))
  })

  it('yöntemin kendisi: düz metin talimat uymaz, sarmalayıcı ve builder uyar', () => {
    assert.equal(ifadeIlkeli("'Sen bir analistsin'", ''), false)
    assert.equal(ifadeIlkeli('SYSTEM', "const SYSTEM = 'x'"), false)
    assert.equal(ifadeIlkeli('SYSTEM', "const SYSTEM = ilkeliSistem('x')"), true)
    assert.equal(ifadeIlkeli("ilkeliSistem('x')", ''), true)
    assert.equal(ifadeIlkeli('systemPrompt', 'const systemPrompt = sohbetTalimati({})'), true)
  })
})
