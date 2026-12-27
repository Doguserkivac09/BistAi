/**
 * Piyasa özet cümlesi (docs/specs/2026-12-27-tasarim-k1.md "İ5 ve İ6", kabul 6).
 * Kural tabanlı şablon; LLM yok, "AI" etiketi yok, geçmiş zaman, yön/fırsat dili yok.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { piyasaOzetCumlesi, type PiyasaOzetGirdisi } from '../ozet-cumlesi/piyasa'
import { taraKararEtiketi, taraYasakKelime } from '../ilkeler/tarama'
import { K1_METINLERI } from '../k1-metinleri'
import { kapanisDurumu, sonIslemGunu } from '../portfoy-ozet'

const TEMEL: PiyasaOzetGirdisi = {
  bist100: 11098,
  chg: 0.8,
  kapanis: 'kapali',
  asOfDate: '2026-12-22',
  sonIslemGunu: '2026-12-22',
  usdtry: 51.44,
  brent: 88.76,
  kurZamani: '09:00',
}
const KURSUZ = { usdtry: null, brent: null }

/** İlke tarayıcısı kaynak dosya bekler: metni JSX gibi sararak kullanıcı metni olarak tarat. */
function ilkeTemiz(metin: string): boolean {
  const kod = `<p>${metin}</p>`
  return taraYasakKelime(kod, 'ozet.tsx').length === 0 && taraKararEtiketi(`const s = '${metin}'`, 'ozet.ts').length === 0
}

/** Gerçek saatten girdi: kapanış durumu ve son işlem günü lib/portfoy-ozet.ts'ten. */
function andan(iso: string): Pick<PiyasaOzetGirdisi, 'kapanis' | 'sonIslemGunu'> {
  const an = new Date(iso)
  return { kapanis: kapanisDurumu(an), sonIslemGunu: sonIslemGunu(an) }
}

describe('piyasaOzetCumlesi', () => {
  it('kapanış kesin (kapali) ve son mum son işlem gününe ait → tarihli "kapattı"', () => {
    assert.equal(
      piyasaOzetCumlesi(TEMEL),
      'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde, %0,8 artışla kapattı. Dolar 51,44 TL, Brent 88,8 dolar (son kayıt 09:00).',
    )
  })
  it('19:00 (kapanış oturdu) → "kapattı"', () => {
    const g = { ...TEMEL, ...KURSUZ, ...andan('2026-12-22T19:00:00+03:00') }
    assert.equal(g.kapanis, 'kapali')
    assert.equal(piyasaOzetCumlesi(g), 'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde, %0,8 artışla kapattı.')
  })
  it('18:20 (seans sonu) → "kapanış henüz kesinleşmedi", "kapattı" yok', () => {
    const g = { ...TEMEL, ...KURSUZ, ...andan('2026-12-22T18:20:00+03:00') }
    assert.equal(g.kapanis, 'seans_sonu')
    const c = piyasaOzetCumlesi(g)
    assert.equal(c, 'BIST 100 seans sonunda 11.098 seviyesinde (%0,8 artış); kapanış henüz kesinleşmedi.')
    assert.ok(!c.includes('kapattı'))
  })
  it('seans içi (14:00) → gecikmeli, "kapattı" yok', () => {
    const g = { ...TEMEL, ...KURSUZ, ...andan('2026-12-22T14:00:00+03:00') }
    assert.equal(g.kapanis, 'seans')
    assert.equal(piyasaOzetCumlesi(g), 'BIST 100 seans içinde 11.098 seviyesine geldi (%0,8 artış; gecikmeli veri).')
  })
  it('son mum son işlem gününe ait değilse "son kayıt 19 Ara" der, "kapattı" demez', () => {
    const c = piyasaOzetCumlesi({ ...TEMEL, ...KURSUZ, asOfDate: '2026-12-19' })
    assert.equal(c, 'BIST 100: 11.098 (son kayıt 19 Ara; günlük değişim %0,8 artış).')
  })
  it('geçersiz ya da biçimsiz tarih fırlatmaz → "son kayıt tarihi bilinmiyor"', () => {
    for (const asOfDate of ['2026-12-22T15:00:00Z', '2026-13-45', '2026-02-30', '', null]) {
      const c = piyasaOzetCumlesi({ ...TEMEL, ...KURSUZ, asOfDate })
      assert.equal(c, 'BIST 100: 11.098 (son kayıt tarihi bilinmiyor; günlük değişim %0,8 artış).', String(asOfDate))
    }
  })
  it('son işlem günü bilinmiyorsa "kapattı" demez', () => {
    assert.ok(!piyasaOzetCumlesi({ ...TEMEL, sonIslemGunu: null }).includes('kapattı'))
  })
  it('bist100 null → endeks parçası yok', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: null }), 'Dolar 51,44 TL, Brent 88,8 dolar (son kayıt 09:00).')
  })
  it('kur zamanı bilinmiyorsa Dolar/Brent cümleye girmez (farklı saatten gelebilir)', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, kurZamani: null }), 'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde, %0,8 artışla kapattı.')
  })
  it('düşüş, değişimsiz, değişim yok', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, ...KURSUZ, chg: -1.24 }), 'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde, %1,2 düşüşle kapattı.')
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, ...KURSUZ, chg: 0.04 }), 'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde, değişimsiz kapattı.')
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, ...KURSUZ, chg: null }), 'BIST 100, 22 Ara işlem gününü 11.098 seviyesinde kapattı.')
    assert.equal(
      piyasaOzetCumlesi({ ...TEMEL, ...KURSUZ, chg: -0.3, kapanis: 'seans' }),
      'BIST 100 seans içinde 11.098 seviyesine geldi (%0,3 düşüş; gecikmeli veri).',
    )
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, ...KURSUZ, chg: null, kapanis: 'seans_sonu' }), 'BIST 100 seans sonunda 11.098 seviyesinde; kapanış henüz kesinleşmedi.')
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, ...KURSUZ, chg: 0, asOfDate: '2026-12-19' }), 'BIST 100: 11.098 (son kayıt 19 Ara; günlük değişim yok).')
  })
  it('tek döviz/emtia, hiçbiri yoksa boş', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: null, brent: null }), 'Dolar 51,44 TL (son kayıt 09:00).')
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: null, usdtry: null }), 'Brent 88,8 dolar (son kayıt 09:00).')
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: null, ...KURSUZ }), '')
  })
  it('sonlu olmayan sayı eksik sayılır', () => {
    assert.equal(piyasaOzetCumlesi({ ...TEMEL, bist100: Number.NaN, brent: Number.POSITIVE_INFINITY }), 'Dolar 51,44 TL (son kayıt 09:00).')
  })
  it('hiçbir çıktı yasak kalıba / İ1 etiketine takılmaz; "AI" yok', () => {
    const girdiler: PiyasaOzetGirdisi[] = []
    for (const kapanis of ['seans', 'seans_sonu', 'kapali'] as const) {
      for (const chg of [2.5, -2.5, 0, null]) {
        for (const asOfDate of ['2026-12-22', '2026-12-19', 'bozuk']) girdiler.push({ ...TEMEL, kapanis, chg, asOfDate })
      }
    }
    for (const g of girdiler) {
      const c = piyasaOzetCumlesi(g)
      assert.ok(ilkeTemiz(c), c)
      assert.ok(!/\bAI\b|yapay zek/i.test(c), c)
    }
  })
})

describe('K1 sabit metinleri', () => {
  it('Asistan başlığı kaynak ve "yorum değil" vaadi taşımaz; alt satır hata ve tavsiye uyarısı', () => {
    assert.equal(K1_METINLERI.asistan.baslik, 'Sor, elimizdeki verilerle anlatmaya çalışalım')
    assert.equal(K1_METINLERI.asistan.altSatir, 'Yanıtlar hata içerebilir; yatırım tavsiyesi değildir.')
    assert.ok(!/kaynak|yorum değil/i.test(JSON.stringify(K1_METINLERI.asistan)))
  })
  it('öneri soruları /api/chat verisiyle karşılanabilenler (bugün/Fed/sektör dağılımı yok)', () => {
    assert.deepEqual(K1_METINLERI.asistan.oneriler, [
      'F/K nedir?',
      'Portföyümdeki hisselerin maliyete göre ağırlıkları',
      'Dolar kuru ve TCMB faizi kaç?',
      'Volatilite ne demek?',
    ])
    for (const s of K1_METINLERI.asistan.oneriler) {
      assert.ok(!/dikkat etmeli|almalı|satmalı|hangi hisse|bugün ne oldu|fed|sektör dağılımı/i.test(s), s)
    }
  })
  it('Fonlar metni pencereyi fonun yanında yazan "son N işlem günü"ne bağlar; dönem vaadi yok', () => {
    assert.equal(K1_METINLERI.fonlar.ozet, 'Getiri ve en sert düşüş, her fonun yanında yazan son N işlem günü için hesaplanır.')
    const m = JSON.stringify(K1_METINLERI.fonlar)
    assert.ok(!/bu yıl|1 yıl|yılbaşından beri|en çok değer kazanan/i.test(m), m)
  })
  it('bütün sabit metinler ilke taramasından geçer', () => {
    const hepsi = JSON.stringify(K1_METINLERI).match(/"([^"]+)"/g)?.map((s) => s.slice(1, -1)) ?? []
    for (const m of hepsi) assert.ok(ilkeTemiz(m), m)
  })
})
