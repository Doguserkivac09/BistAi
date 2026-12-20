/**
 * evaluate-engine market filtresi — spec docs/specs/2026-12-14-abd-portfoy-temizligi.md (PR-B, Kabul 13).
 *
 * ABD dalı silindikten sonra `signal_performance`'taki eski `market='US'` satırları, filtre olmazsa
 * `.IS` ekli BIST fetcher'ına gider (D2). Asıl değerlendirme sorgusu BIST market filtresini çağırmalı.
 * Ağ yok: Supabase istemcisi zincirleme/thenable sahte nesneyle enjekte edilir.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { SupabaseClient } from '@supabase/supabase-js'

import { runEvaluateEngine } from '../evaluate-engine'

interface Cagri {
  metot: string
  args: unknown[]
}

/** Her `.from()` için çağrı zincirini kaydeden, `await` edilince boş sonuç dönen sahte istemci. */
function sahteIstemci() {
  const zincirler: { tablo: string; cagrilar: Cagri[] }[] = []
  const istemci = {
    from(tablo: string) {
      const kayit = { tablo, cagrilar: [] as Cagri[] }
      zincirler.push(kayit)
      const builder: Record<string, unknown> = {}
      for (const metot of ['select', 'update', 'eq', 'lt', 'lte', 'gt', 'gte', 'or', 'order', 'limit', 'in', 'is']) {
        builder[metot] = (...args: unknown[]) => {
          kayit.cagrilar.push({ metot, args })
          return builder
        }
      }
      builder.then = (coz: (v: unknown) => unknown, red?: (e: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null, count: 0 }).then(coz, red)
      return builder
    },
  }
  return { istemci: istemci as unknown as SupabaseClient, zincirler }
}

describe('evaluate-engine — signal_performance market filtresi', () => {
  it("signal_performance sorgusu .or('market.eq.BIST,market.is.null') çağırır", async () => {
    const { istemci, zincirler } = sahteIstemci()
    const sonuc = await runEvaluateEngine({ supabase: istemci })

    assert.equal(sonuc.error, undefined, `beklenmeyen hata: ${sonuc.error}`)

    // Asıl sorgu: sembol imleçli, sıralı ve limitli okuma (değerlendirilecek kayıtlar)
    const asil = zincirler.find(
      (z) =>
        z.tablo === 'signal_performance' &&
        z.cagrilar.some((c) => c.metot === 'select' && String(c.args[0]).includes('sembol')) &&
        z.cagrilar.some((c) => c.metot === 'limit'),
    )
    assert.ok(asil, 'asıl signal_performance okuma sorgusu bulunamadı')
    const orCagrisi = asil.cagrilar.find((c) => c.metot === 'or')
    assert.ok(orCagrisi, 'asıl sorguda .or(...) market filtresi yok')
    assert.equal(orCagrisi.args[0], 'market.eq.BIST,market.is.null')
  })

  it("kalan backlog sayımı (head:true) da .or('market.eq.BIST,market.is.null') çağırır", async () => {
    const { istemci, zincirler } = sahteIstemci()
    await runEvaluateEngine({ supabase: istemci })

    const sayim = zincirler.find(
      (z) =>
        z.tablo === 'signal_performance' &&
        z.cagrilar.some(
          (c) => c.metot === 'select' && (c.args[1] as { head?: boolean } | undefined)?.head === true,
        ),
    )
    assert.ok(sayim, 'head:true sayım sorgusu bulunamadı')
    const orCagrisi = sayim.cagrilar.find((c) => c.metot === 'or')
    assert.ok(orCagrisi, 'sayım sorgusunda .or(...) market filtresi yok')
    assert.equal(orCagrisi.args[0], 'market.eq.BIST,market.is.null')
  })

  it('istemci verilmezse ve env eksikse hata try içinde yakalanır ({ error } döner, fırlatmaz)', async () => {
    const ortam = process.env as Record<string, string | undefined>
    const eskiUrl = ortam.NEXT_PUBLIC_SUPABASE_URL
    const eskiKey = ortam.SUPABASE_SERVICE_ROLE_KEY
    delete ortam.NEXT_PUBLIC_SUPABASE_URL
    delete ortam.SUPABASE_SERVICE_ROLE_KEY
    try {
      const sonuc = await runEvaluateEngine()
      assert.equal(sonuc.updated, 0)
      assert.match(sonuc.error ?? '', /env/i)
    } finally {
      if (eskiUrl !== undefined) ortam.NEXT_PUBLIC_SUPABASE_URL = eskiUrl
      if (eskiKey !== undefined) ortam.SUPABASE_SERVICE_ROLE_KEY = eskiKey
    }
  })
})
