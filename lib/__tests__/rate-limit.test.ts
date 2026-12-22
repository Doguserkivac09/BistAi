/**
 * Hız sınırı IP kaynağı + 429 yanıtı (spec docs/specs/2026-12-22-hiz-siniri-g5.md kabul 1-2).
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { getClientIP, hizSiniriYaniti, checkRateLimit } from '../rate-limit'

const h = (o: Record<string, string>) => new Headers(o)

describe('getClientIP — başlık sırası (kabul 1)', () => {
  it('cf-connecting-ip okunmaz; x-vercel-forwarded-for önce gelir', () => {
    assert.equal(getClientIP(h({ 'cf-connecting-ip': '1.1.1.1', 'x-vercel-forwarded-for': '2.2.2.2' })), '2.2.2.2')
  })
  it('yalnız cf-connecting-ip → bilinmeyen', () => {
    assert.equal(getClientIP(h({ 'cf-connecting-ip': '1.1.1.1' })), 'bilinmeyen')
  })
  it('başlık yok → bilinmeyen', () => {
    assert.equal(getClientIP(h({})), 'bilinmeyen')
  })
  it('x-vercel-forwarded-for, x-real-ip ve x-forwarded-for\'dan önce', () => {
    assert.equal(
      getClientIP(h({ 'x-vercel-forwarded-for': '5.5.5.5, 6.6.6.6', 'x-real-ip': '7.7.7.7', 'x-forwarded-for': '8.8.8.8' })),
      '5.5.5.5',
    )
  })
  it('x-real-ip, x-forwarded-for\'dan önce (eski testlerin kova ayrımı korunur)', () => {
    assert.equal(getClientIP(h({ 'x-real-ip': '10.9.0.1', 'x-forwarded-for': '8.8.8.8' })), '10.9.0.1')
  })
  it('x-forwarded-for listesinin ilk değeri', () => {
    assert.equal(getClientIP(h({ 'x-forwarded-for': '3.3.3.3, 4.4.4.4' })), '3.3.3.3')
  })
  it('geçersiz değer → bilinmeyen', () => {
    assert.equal(getClientIP(h({ 'x-real-ip': 'merhaba' })), 'bilinmeyen')
    assert.equal(getClientIP(h({ 'x-real-ip': '999.1.1.1' })), 'bilinmeyen')
    assert.equal(getClientIP(h({ 'x-real-ip': '1:2:3' })), 'bilinmeyen')
    assert.equal(getClientIP(h({ 'x-real-ip': '1::2::3' })), 'bilinmeyen')
  })
})

describe('getClientIP — IPv6 /64 (kabul 2)', () => {
  it('aynı /64 aynı kova, farklı /64 ayrı kova', () => {
    const a = getClientIP(h({ 'x-vercel-forwarded-for': '2001:db8:1:2:aaaa::1' }))
    const b = getClientIP(h({ 'x-vercel-forwarded-for': '2001:db8:1:2:bbbb::9' }))
    const c = getClientIP(h({ 'x-vercel-forwarded-for': '2001:db8:1:3::1' }))
    assert.equal(a, '2001:db8:1:2::/64')
    assert.equal(a, b)
    assert.notEqual(a, c)
  })
  it('büyük harf / baştaki sıfırlar aynı kovaya iner', () => {
    assert.equal(getClientIP(h({ 'x-real-ip': '2001:0DB8:0001:0002::5' })), '2001:db8:1:2::/64')
  })
  it('::ffff:a.b.c.d IPv4 sayılır', () => {
    assert.equal(getClientIP(h({ 'x-vercel-forwarded-for': '::ffff:9.9.9.9' })), '9.9.9.9')
  })
  it('IPv6 kullanıcıları artık tek kovaya (127.0.0.1) düşmez', () => {
    assert.notEqual(getClientIP(h({ 'x-real-ip': '2001:db8::1' })), '127.0.0.1')
  })
})

describe('hizSiniriYaniti', () => {
  it('429 + no-store + Retry-After (saniye, yukarı yuvarlanır) + gövde', async () => {
    const r = hizSiniriYaniti({ allowed: false, remaining: 0, resetMs: 1_200 })
    assert.equal(r.status, 429)
    assert.equal(r.headers.get('cache-control'), 'no-store')
    assert.equal(r.headers.get('retry-after'), '2')
    assert.deepEqual(await r.json(), { error: 'Çok fazla istek.' })
  })
  it('checkRateLimit sonucu ile birlikte çalışır', () => {
    const k = `test:${Math.random()}`
    checkRateLimit(k, 1, 60_000)
    const rl = checkRateLimit(k, 1, 60_000)
    assert.equal(rl.allowed, false)
    const r = hizSiniriYaniti(rl)
    assert.ok(Number(r.headers.get('retry-after')) >= 1)
  })
})
