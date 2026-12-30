/**
 * İ6 kapsam testi: her LLM çağrısının `system:` argümanı `ilkeliSistem` sarmalayıcısından gelir
 * (docs/specs/2026-12-30-ai-asistan-talimati.md, test planı 5, kabul 8).
 *
 * Henüz taşınmamış dosyalar `fixtures/llm-ilke-disi.json` izin listesindedir. Liste YALNIZ KÜÇÜLÜR:
 * listede olup artık uyan (ya da silinen / LLM çağrısı kalmayan) dosya testi kırar → listeden çıkar.
 * Yöntem metin aramasıdır (AST değil): `system:` sonrası ifade ya `ilkeliSistem(` çağrısıdır ya da
 * aynı dosyada `ilkeliSistem(` / bilinen bir builder ile tanımlanmış bir tanımlayıcıdır.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const KOK = process.cwd()
const LLM_CAGRISI = /messages\.create|messages\.stream|new Anthropic\b/
/** Yalnız `ilkeliSistem` döndüren builder'lar → tanımlandığı dosya (o dosya da `ilkeliSistem(` çağırmalı). */
const BUILDERLAR: Record<string, string> = { sohbetTalimati: 'lib/sohbet/talimat.ts' }

const izinListesi: string[] = JSON.parse(readFileSync(join(KOK, 'lib/__tests__/fixtures/llm-ilke-disi.json'), 'utf8')).dosyalar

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

function builderIlkeli(ad: string): boolean {
  const dosya = BUILDERLAR[ad]
  if (!dosya || !existsSync(join(KOK, dosya))) return false
  const icerik = readFileSync(join(KOK, dosya), 'utf8')
  return new RegExp(`export function ${ad}\\b`).test(icerik) && /\bilkeliSistem\(/.test(icerik)
}

function ifadeIlkeli(ifade: string, icerik: string): boolean {
  const e = ifade.trim()
  if (/^ilkeliSistem\(/.test(e)) return true
  const cagri = e.match(/^(\w+)\(/)
  if (cagri) return builderIlkeli(cagri[1]!)
  const ad = e.match(/^(\w+)$/)?.[1]
  if (!ad) return false
  const tanim = icerik.match(new RegExp(`(?:const|let)\\s+${ad}(?:\\s*:\\s*[\\w<>\\[\\]]+)?\\s*=\\s*(\\w+)\\(`))
  if (!tanim) return false
  return tanim[1] === 'ilkeliSistem' || builderIlkeli(tanim[1]!)
}

/** Dosyadaki her `system:` argümanı ilkeli mi? `system:` hiç yoksa (talimatsız çağrı) uymaz. */
function dosyaUyuyor(dosya: string): boolean {
  const icerik = readFileSync(join(KOK, dosya), 'utf8')
  const ifadeler = [...icerik.matchAll(/\bsystem\s*:\s*([^,\n}]+)/g)].map((m) => m[1]!)
  return ifadeler.length > 0 && ifadeler.every((i) => ifadeIlkeli(i, icerik))
}

const llmDosyalari = [...topla(join(KOK, 'app')), ...topla(join(KOK, 'lib'))]
  .filter((d) => LLM_CAGRISI.test(readFileSync(join(KOK, d), 'utf8')))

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
