/**
 * Ortak LLM ilke bloğu ve tek sarmalayıcı (docs/specs/2026-12-30-ai-asistan-talimati.md, test planı 6, kabul 10).
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { LLM_ILKE_BLOGU, ILKE_BLOGU_SURUMU, ilkeliSistem } from '../ilkeler/llm-kurallari'
import { SICIL_DEFTERI } from '../sicil'
import { taraKararEtiketi, taraYasakKelime } from '../ilkeler/tarama'

describe('LLM_ILKE_BLOGU', () => {
  it('ilkeliSistem bloğu başa koyar, yüzeye özgü kısım arkadan gelir', () => {
    const s = ilkeliSistem('x')
    assert.ok(s.startsWith(LLM_ILKE_BLOGU), 'blok başta olmalı')
    assert.ok(s.endsWith('x'))
    assert.ok(s.indexOf(LLM_ILKE_BLOGU) < s.lastIndexOf('x'))
  })

  it('sürüm etiketi var; PR-1a DÜZELT turunda 2', () => {
    assert.match(ILKE_BLOGU_SURUMU, /^\d+$/)
    assert.equal(ILKE_BLOGU_SURUMU, '2')
  })

  it('İ1–İ7 maddelerini taşır (hüküm/seviye yasağı, kaynak-tarih, yedek veri, risk dengesi, dil, neye bakmalı, AI)', () => {
    for (const parca of [
      'Hüküm yok.',
      'Hedef fiyat, giriş fiyatı',
      'zarar-kes (stop) seviyesi',
      '"çekildi" saati verinin dönemi değildir',
      'doğrulanmamış, kaynağı bu sohbette yok',
      '"güncel veri alınamadı"',
      'Risk aynı açıklıkta.',
      '"Ne yapmalısın" değil "neye bakmalısın".',
      'Yapay zekâsın; yanıtın hata içerebilir.',
      // PR-1a DÜZELT (dürüstlük 3): dolaylı hüküm kapıları
      'ucuz, pahalı, cazip ya da fırsat diye nitelendirme',
      '"ben olsam", "mantıklı olur" gibi dolaylı tercih bildirme',
      'destek/direnç seviyesini hedef gibi sunma',
    ]) {
      assert.ok(LLM_ILKE_BLOGU.includes(parca), parca)
    }
  })

  it('kendisi ilke taramasından geçer (yasak kelime ve karar etiketi yok)', () => {
    const kod = LLM_ILKE_BLOGU.split('\n').map((s) => `<p>${s}</p>`).join('\n')
    assert.deepEqual(taraYasakKelime(kod, 'blok.tsx'), [])
    assert.deepEqual(taraKararEtiketi(`const s = \`${LLM_ILKE_BLOGU}\``, 'blok.ts'), [])
  })
})

describe('Sicil bağlantısı (madde 1 "ölçülmüş al-sat kuralı bugün yok")', () => {
  it('SICIL_DEFTERI\'nde risk-uyarisi dışı (karar) kayıt yok', () => {
    // SICIL_DEFTERI'ne bir 'karar' kaydı yalnız sicilDurumu === 'gecerli' çıktıktan sonra eklenir (lib/sicil.ts).
    // Böyle bir kayıt eklendiği gün blok madde 1'deki cümle yanlış olur.
    const karar = SICIL_DEFTERI.filter((k) => k.tur !== 'risk-uyarisi')
    assert.equal(karar.length, 0, `LLM_ILKE_BLOGU madde 1 güncellenmeli (sicilli karar kaydı: ${karar.map((k) => k.id).join(', ')})`)
    assert.ok(LLM_ILKE_BLOGU.includes('ileriye dönük ölçülmüş bir al-sat kuralı bugün yok'))
  })
})
