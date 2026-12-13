/**
 * BistAi ajan dosyaları — biçim testi (.claude/agents/bistai-*.md)
 * Spec: docs/specs/2026-12-13-ajanli-gelistirme-design.md §6
 *  - frontmatter: name = dosya adı, description (ne zaman çağrılır), tools
 *  - denetçi ve müdürler salt okur: Edit / Write / NotebookEdit yok
 *  - zorunlu gövde başlıkları + çıktı biçimleri
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DIZIN = join(process.cwd(), '.claude/agents')

const BEKLENEN = [
  'bistai-spec',
  'bistai-gelistirici',
  'bistai-dogrulayici',
  'bistai-durustluk-denetcisi',
  'bistai-veri-denetcisi',
  'bistai-istatistik-denetcisi',
  'bistai-mimari-denetcisi',
  'bistai-guvenlik-denetcisi',
  'bistai-borsa-muduru',
  'bistai-yazilim-muduru',
].sort()

const BASLIKLAR = [
  '## Rol',
  '## Ne zaman çağrılır',
  '## Zorunlu okuma',
  '## Adımlar',
  '## Çıktı biçimi',
  '## Yapmayacakların',
]

interface Ajan {
  ad: string
  on: Record<string, string>
  govde: string
}

/** Basit YAML frontmatter ayrıştırıcı: `anahtar: değer` satırları (tek satırlık değerler). */
function ayristir(ad: string, icerik: string): Ajan {
  const m = icerik.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  assert.ok(m, `${ad}: '---' ile başlayan frontmatter yok`)
  const on: Record<string, string> = {}
  for (const satir of m[1].split('\n')) {
    const k = satir.match(/^([a-zA-Z_]+):\s*(.*)$/)
    if (k) on[k[1]] = k[2].trim()
  }
  return { ad, on, govde: m[2] }
}

const ajanlar: Ajan[] = readdirSync(DIZIN)
  .filter((f) => f.startsWith('bistai-') && f.endsWith('.md'))
  .map((f) => ayristir(f.replace(/\.md$/, ''), readFileSync(join(DIZIN, f), 'utf8')))

const araclar = (a: Ajan) => a.on.tools.split(',').map((t) => t.trim())

describe('bistai ajanları', () => {
  it('beklenen ajan kümesi tam', () => {
    assert.deepEqual(ajanlar.map((a) => a.ad).sort(), BEKLENEN)
  })

  for (const a of ajanlar) {
    describe(a.ad, () => {
      it('name dosya adıyla aynı', () => assert.equal(a.on.name, a.ad))

      it('description ne zaman çağrıldığını söylüyor', () => {
        assert.ok((a.on.description ?? '').length >= 40, 'description kısa')
        assert.match(a.on.description, /çağır|kullan/i)
      })

      it('tools dolu', () => assert.ok(araclar(a).length > 0 && araclar(a)[0] !== ''))

      it('zorunlu başlıklar var', () => {
        for (const b of BASLIKLAR) assert.ok(a.govde.includes(b), `eksik başlık: ${b}`)
      })

      if (/-(denetcisi|muduru)$/.test(a.ad)) {
        it('salt okur: Edit/Write/NotebookEdit yok', () => {
          for (const yasak of ['Edit', 'Write', 'NotebookEdit']) {
            assert.ok(!araclar(a).includes(yasak), `${yasak} aracı verilmiş`)
          }
        })
      }

      if (a.ad.endsWith('-denetcisi')) {
        it('denetçi çıktı biçimi', () => {
          assert.ok(a.govde.includes('SONUÇ: TEMİZ | DÜZELTME GEREKLİ | ENGELLEYİCİ'))
          assert.ok(a.govde.includes('BAKILAN:'))
          assert.ok(a.govde.includes('git status --porcelain'))
        })
      }

      if (/-(denetcisi|muduru)$/.test(a.ad)) {
        // Deneme koşusunda (Görev 8) "çıktı boş değilse GEÇERSİZ" kuralı, işe başlamadan
        // önce var olan izlenmeyen dosyada yanlış alarm verdi: kural başta/sonda karşılaştırma olmalı.
        it('GEÇERSİZ kuralı başlangıç ve bitiş çıktısını karşılaştırır', () => {
          assert.ok(a.govde.includes('İşe başlarken `git status --porcelain`'), 'başlangıç kaydı yok')
          assert.ok(!a.govde.includes('çıktısı boş değilse'), 'eski "boş değilse" kuralı duruyor')
        })
      }

      if (a.ad.endsWith('-muduru')) {
        it('müdür çıktı biçimi', () => {
          assert.ok(a.govde.includes('KARAR: ONAY | DÜZELT | RED'))
          assert.ok(a.govde.includes('ALINAN RAPORLAR:'))
        })
      }
    })
  }
})
