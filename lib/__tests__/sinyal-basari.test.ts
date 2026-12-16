/**
 * Sinyal başarısı — birim testleri (D1: çift çevirme yok).
 *
 * `signal_performance.return_*` evaluate-engine'de (`calcReturn`) zaten yön-düzeltmeli
 * yazılır: asagi sinyalinde fiyat düştüyse return pozitiftir. Okurken yön tekrar
 * çevrilirse düşüş sinyallerinin başarısı ters görünür. Başarı = return_7d > 0,
 * yönden bağımsız.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { sinyalBasariliMi } from '../sinyal-basari';

describe('sinyalBasariliMi — yön-düzeltmeli return_7d', () => {
  it('yukari + pozitif getiri → başarılı', () => {
    assert.equal(sinyalBasariliMi({ direction: 'yukari', return_7d: 0.03 }), true);
  });

  it('yukari + negatif getiri → başarısız', () => {
    assert.equal(sinyalBasariliMi({ direction: 'yukari', return_7d: -0.02 }), false);
  });

  it('asagi + pozitif (yön-düzeltmeli: fiyat düştü) → başarılı', () => {
    assert.equal(sinyalBasariliMi({ direction: 'asagi', return_7d: 0.04 }), true);
  });

  it('asagi + negatif (yön-düzeltmeli: fiyat yükseldi) → başarısız', () => {
    assert.equal(sinyalBasariliMi({ direction: 'asagi', return_7d: -0.01 }), false);
  });

  it('sıfır getiri başarı sayılmaz', () => {
    assert.equal(sinyalBasariliMi({ direction: 'yukari', return_7d: 0 }), false);
    assert.equal(sinyalBasariliMi({ direction: 'asagi', return_7d: 0 }), false);
  });

  it('return_7d yok (null/undefined/NaN) → değerlendirilemez (null)', () => {
    assert.equal(sinyalBasariliMi({ direction: 'yukari', return_7d: null }), null);
    assert.equal(sinyalBasariliMi({ direction: 'asagi', return_7d: null }), null);
    assert.equal(sinyalBasariliMi({ direction: 'asagi', return_7d: undefined }), null);
    assert.equal(sinyalBasariliMi({ direction: 'yukari', return_7d: Number.NaN }), null);
  });
});
