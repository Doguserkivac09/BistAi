/**
 * Sayfa geçişi "Edge çizgisi" — saf mantık (docs/specs/2026-12-20-sayfa-gecisi.md madde 3)
 *  - Tıklama filtresi: yalnız aynı kökenli, sol tık, değiştirici tuşsuz, target'sız, farklı yola giden <a>
 *  - Kontrolcü: tıklama → ilerliyor; yol değişince (yükleme ekranı yoksa) biter;
 *    yükleme ekranı (loading.tsx) bağlıyken sürer; 8 sn'de yanıt yoksa kendiliğinden söner (kabul 3)
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  GECIS_ZAMAN_ASIMI_MS,
  SONME_MS,
  gecisKontrolcusu,
  gecisTiklamasiMi,
  type GecisEvresi,
  type Zamanlayici,
} from '../sayfa-gecisi'

const KONUM = 'https://bistai.vercel.app/bugun'
const sade = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false }

describe('gecisTiklamasiMi', () => {
  it('aynı kökenli, farklı yola sol tık → geçiş', () => {
    assert.equal(gecisTiklamasiMi(sade, { href: '/makro' }, KONUM), true)
    assert.equal(gecisTiklamasiMi(sade, { href: 'https://bistai.vercel.app/fonlar/AAK' }, KONUM), true)
  })

  it('sol tık dışı (orta/sağ) → geçiş değil', () => {
    assert.equal(gecisTiklamasiMi({ ...sade, button: 1 }, { href: '/makro' }, KONUM), false)
    assert.equal(gecisTiklamasiMi({ ...sade, button: 2 }, { href: '/makro' }, KONUM), false)
  })

  it('meta/ctrl/shift/alt ile tıklama (yeni sekme/pencere) → geçiş değil', () => {
    for (const tus of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey'] as const) {
      assert.equal(gecisTiklamasiMi({ ...sade, [tus]: true }, { href: '/makro' }, KONUM), false, tus)
    }
  })

  it('önceden engellenmiş olay → geçiş değil', () => {
    assert.equal(gecisTiklamasiMi({ ...sade, defaultPrevented: true }, { href: '/makro' }, KONUM), false)
  })

  it('target taşıyan bağlantı → geçiş değil; _self → geçiş', () => {
    assert.equal(gecisTiklamasiMi(sade, { href: '/makro', target: '_blank' }, KONUM), false)
    assert.equal(gecisTiklamasiMi(sade, { href: '/makro', target: 'diger' }, KONUM), false)
    assert.equal(gecisTiklamasiMi(sade, { href: '/makro', target: '_self' }, KONUM), true)
    assert.equal(gecisTiklamasiMi(sade, { href: '/makro', target: '' }, KONUM), true)
  })

  it('download bağlantısı → geçiş değil', () => {
    assert.equal(gecisTiklamasiMi(sade, { href: '/rapor.csv', download: true }, KONUM), false)
  })

  it('başka köken ve http dışı şema → geçiş değil', () => {
    assert.equal(gecisTiklamasiMi(sade, { href: 'https://ornek.com/makro' }, KONUM), false)
    assert.equal(gecisTiklamasiMi(sade, { href: 'mailto:destek@ornek.com' }, KONUM), false)
    assert.equal(gecisTiklamasiMi(sade, { href: 'tel:+900000000' }, KONUM), false)
  })

  it('aynı yol (yalnız hash ya da sorgu farkı) → geçiş değil', () => {
    assert.equal(gecisTiklamasiMi(sade, { href: '#bolum' }, KONUM), false)
    assert.equal(gecisTiklamasiMi(sade, { href: '/bugun#ust' }, KONUM), false)
    assert.equal(gecisTiklamasiMi(sade, { href: '/bugun?tab=x' }, KONUM), false)
    assert.equal(gecisTiklamasiMi(sade, { href: '/makro?tab=emtia' }, 'https://bistai.vercel.app/makro'), false)
  })

  it('bozuk href → geçiş değil (fırlatmaz)', () => {
    assert.equal(gecisTiklamasiMi(sade, { href: 'http://[' }, KONUM), false)
  })
})

/** Elle ilerletilen sahte zamanlayıcı (gerçek süre beklenmez). */
function sahteZaman() {
  let simdi = 0
  let sira = 0
  const bekleyen = new Map<number, { zaman: number; fn: () => void }>()
  const z: Zamanlayici = {
    setTimeout: (fn, ms) => {
      const id = ++sira
      bekleyen.set(id, { zaman: simdi + ms, fn })
      return id
    },
    clearTimeout: (id) => {
      bekleyen.delete(id as number)
    },
  }
  function ilerlet(ms: number) {
    const hedef = simdi + ms
    for (;;) {
      const sonraki = [...bekleyen.entries()]
        .filter(([, b]) => b.zaman <= hedef)
        .sort((a, b) => a[1].zaman - b[1].zaman)[0]
      if (!sonraki) break
      bekleyen.delete(sonraki[0])
      simdi = sonraki[1].zaman
      sonraki[1].fn()
    }
    simdi = hedef
  }
  return { z, ilerlet, bekleyenSayisi: () => bekleyen.size }
}

function kur() {
  const zaman = sahteZaman()
  const evreler: GecisEvresi[] = []
  const k = gecisKontrolcusu((e) => evreler.push(e), zaman.z)
  return { k, zaman, evreler }
}

describe('gecisKontrolcusu', () => {
  it('sabitler: zaman aşımı 8 sn, sönme kısa', () => {
    assert.equal(GECIS_ZAMAN_ASIMI_MS, 8000)
    assert.ok(SONME_MS > 0 && SONME_MS <= 400)
  })

  it('başlangıçta boş', () => {
    const { k } = kur()
    assert.equal(k.evre(), 'bos')
  })

  it('basla → ilerliyor; yol değişince biter ve söner', () => {
    const { k, zaman, evreler } = kur()
    k.basla()
    assert.equal(k.evre(), 'ilerliyor')
    k.yolDegisti()
    assert.equal(k.evre(), 'bitiyor')
    zaman.ilerlet(SONME_MS)
    assert.equal(k.evre(), 'bos')
    assert.deepEqual(evreler, ['ilerliyor', 'bitiyor', 'bos'])
  })

  it('8 sn içinde yanıt yoksa kendiliğinden söner', () => {
    const { k, zaman } = kur()
    k.basla()
    zaman.ilerlet(GECIS_ZAMAN_ASIMI_MS - 1)
    assert.equal(k.evre(), 'ilerliyor')
    zaman.ilerlet(1)
    assert.equal(k.evre(), 'bitiyor')
    zaman.ilerlet(SONME_MS)
    assert.equal(k.evre(), 'bos')
    assert.equal(zaman.bekleyenSayisi(), 0)
  })

  it('yükleme ekranı bağlıyken yol değişse de sürer; yükleme bitince biter', () => {
    const { k, zaman } = kur()
    k.basla()
    k.yuklemeBasladi() // loading.tsx, yol değişikliğiyle aynı commit'te (çocuk efekti önce)
    k.yolDegisti()
    assert.equal(k.evre(), 'ilerliyor')
    zaman.ilerlet(1000)
    k.yuklemeBitti()
    assert.equal(k.evre(), 'bitiyor')
  })

  it('yükleme ekranı yol değişmeden önce biterse çizgi yolu bekler', () => {
    const { k } = kur()
    k.basla()
    k.yuklemeBasladi()
    k.yuklemeBitti()
    assert.equal(k.evre(), 'ilerliyor')
    k.yolDegisti()
    assert.equal(k.evre(), 'bitiyor')
  })

  it('tıklamasız yükleme (geri tuşu) da çizgiyi başlatır ve bitirir', () => {
    const { k } = kur()
    k.yuklemeBasladi()
    assert.equal(k.evre(), 'ilerliyor')
    k.yuklemeBitti()
    assert.equal(k.evre(), 'bitiyor')
  })

  it('tıklamasız yol değişikliği boşken bir şey yapmaz', () => {
    const { k, evreler } = kur()
    k.yolDegisti()
    assert.equal(k.evre(), 'bos')
    assert.deepEqual(evreler, [])
  })

  it('zaman aşımından sonra gelen yükleme bitişi sayacı bozmaz', () => {
    const { k, zaman } = kur()
    k.basla()
    k.yuklemeBasladi()
    k.yolDegisti()
    zaman.ilerlet(GECIS_ZAMAN_ASIMI_MS + SONME_MS)
    assert.equal(k.evre(), 'bos')
    k.yuklemeBitti()
    k.yuklemeBitti() // fazladan bitiş negatife düşürmez
    assert.equal(k.evre(), 'bos')
    k.basla()
    k.yolDegisti()
    assert.equal(k.evre(), 'bitiyor', 'sayaç sıfırda kalmalı')
  })

  it('sönerken yeni tıklama → yeniden ilerliyor, eski sönme zamanlayıcısı iptal', () => {
    const { k, zaman } = kur()
    k.basla()
    k.yolDegisti()
    k.basla()
    assert.equal(k.evre(), 'ilerliyor')
    zaman.ilerlet(SONME_MS)
    assert.equal(k.evre(), 'ilerliyor')
  })

  it('temizle bekleyen zamanlayıcıları siler', () => {
    const { k, zaman } = kur()
    k.basla()
    k.temizle()
    assert.equal(zaman.bekleyenSayisi(), 0)
  })
})
