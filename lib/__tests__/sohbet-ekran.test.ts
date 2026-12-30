/**
 * /sohbet ekran metinleri (docs/specs/2026-12-30-ai-asistan-talimati.md PR-1a madde 7; kabul 9). Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { K1_METINLERI } from '../k1-metinleri'

const oku = (yol: string) => readFileSync(join(process.cwd(), yol), 'utf8')

describe('/sohbet ekran metinleri', () => {
  const ekran = oku('components/new/AiAsistanScreen.tsx')
  const sayfa = oku('app/(uygulama)/sohbet/page.tsx')
  it('kabul 9: "canlı piyasa verisine bağlı" / "Canlı veriye bağlı" yazmaz', () => {
    for (const m of [ekran, sayfa]) assert.ok(!/canlı (piyasa )?veri/i.test(m))
  })
  it('kabul 9: öneri çipleri K1_METINLERI.asistan.oneriler\'den; yerel liste yok', () => {
    assert.ok(ekran.includes('K1_METINLERI.asistan.oneriler'))
    assert.ok(!ekran.includes('SUGGESTIONS'))
    for (const s of ['Bugün hangi hisselere dikkat etmeliyim?', 'Hangi sektörler güçlü?']) assert.ok(!ekran.includes(s), s)
    assert.ok(K1_METINLERI.asistan.oneriler.length > 0)
  })
  it('kabul 9: YasalFeragat görünür; istemci bağlam alanı göndermez', () => {
    assert.match(ekran, /<YasalFeragat\b/)
    assert.ok(!/portfolyoOzet|makroOzet|sinyalOzet/.test(ekran))
  })
})

describe('/yardim → AI Asistan girişleri (PR-1a DÜZELT, dürüstlük 1-2)', () => {
  const yardim = oku('components/new/YardimScreen.tsx')
  it('"canlı piyasa verisine bağlı" yazmaz; asistanın kapsamını ve gecikmeli veriyi söyler', () => {
    assert.ok(!/canlı (piyasa )?veri/i.test(yardim))
    assert.ok(yardim.includes('Kavramları ve son makro kayıtlarını sade dille açıklar · gecikmeli veri'))
  })
  it('kısayol alt başlığı bağlamda olmayan "Sinyal & skorlar" değil "Kavramlar ve makro"', () => {
    assert.ok(!yardim.includes('Sinyal & skorlar'))
    assert.match(yardim, /label: 'AI Asistan', sub: 'Kavramlar ve makro'/)
  })
})
