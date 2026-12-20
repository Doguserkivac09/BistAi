/**
 * Yazı tipleri depodan (next/font/local) — derleme Google Fonts'a bağlı değil.
 * Kök neden (2026-12-20): Google Fonts uzantısız dosya adresi döndürünce next/font/google
 * `loader.js:112` null[1] ile çöktü; CI ve Vercel derlemeleri aralıklı kırmızı oldu.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'

const LAYOUT = readFileSync('app/layout.tsx', 'utf8')
const DOSYALAR = ['app/fonts/inter-var.woff2', 'app/fonts/manrope-var.woff2', 'app/fonts/jetbrains-mono-var.woff2']

describe('yazı tipleri yerel', () => {
  it('layout next/font/google kullanmaz', () => {
    assert.ok(!LAYOUT.includes('next/font/google'))
  })
  it('layout next/font/local kullanır ve üç dosyayı gösterir', () => {
    assert.ok(LAYOUT.includes("from 'next/font/local'"))
    for (const d of DOSYALAR) assert.ok(LAYOUT.includes(`./fonts/${d.split('/').pop()}`), d)
  })
  it('font dosyaları var ve woff2 (wOF2 imzası)', () => {
    for (const d of DOSYALAR) {
      assert.ok(existsSync(d) && statSync(d).size > 10_000, d)
      assert.equal(readFileSync(d).subarray(0, 4).toString('latin1'), 'wOF2', d)
    }
  })
  it('OFL lisans metni fontların yanında', () => {
    assert.ok(readFileSync('app/fonts/OFL.txt', 'utf8').includes('SIL OPEN FONT LICENSE'))
  })
  it('CSS değişken adları korunur', () => {
    for (const v of ['--font-inter', '--font-manrope', '--font-jetbrains']) assert.ok(LAYOUT.includes(`'${v}'`), v)
  })
})
