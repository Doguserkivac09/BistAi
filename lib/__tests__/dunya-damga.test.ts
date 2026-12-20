/**
 * Dünya Gündemi — GKG dosya damgaları, watermark ve deneme kuralı (spec "1. topla", kabul 1 ve 9).
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  adayDamgalar, damgaGecerli, damgaKaydir, denemeSonrasi, gkgUrl, lastupdateAyristir, pencere, watermark,
  type DosyaKaydi,
} from '../dunya-gundemi/damga'

const FIXTURE = readFileSync(join(process.cwd(), 'lib/__tests__/fixtures/dunya-gkg/lastupdate.txt'), 'utf8')

describe('lastupdateAyristir (kabul 1)', () => {
  it('gerçek fixture\'dan damga, boyut ve MD5 okunur', () => {
    assert.deepEqual(lastupdateAyristir(FIXTURE), {
      damga: '20261220141500',
      boyut: 2633409,
      md5: '4e27ab422ce68daa76b60a1f300a6048',
    })
  })
  it('URL veriden alınmaz: farklı host da olsa yalnız damga kullanılır', () => {
    const r = lastupdateAyristir('10 0123456789abcdef0123456789abcdef http://kotu.example/gdeltv2/20261220141500.gkg.csv.zip\n')
    assert.equal(r?.damga, '20261220141500')
    assert.equal(gkgUrl(r!.damga), 'https://data.gdeltproject.org/gdeltv2/20261220141500.gkg.csv.zip')
  })
  it('damga regex\'e uymazsa null (koşu basarisiz)', () => {
    assert.equal(lastupdateAyristir('1 0123456789abcdef0123456789abcdef http://x/2026122014150.gkg.csv.zip'), null)
    assert.equal(lastupdateAyristir('1 0123456789abcdef0123456789abcdef http://x/20261220141700.gkg.csv.zip'), null)
    assert.equal(lastupdateAyristir('abc 0123 http://x/20261220141500.gkg.csv.zip'), null)
    assert.equal(lastupdateAyristir(''), null)
    assert.equal(lastupdateAyristir('<html>hata</html>'), null)
  })
})

describe('damga yardımcıları', () => {
  it('geçerlilik: 14 hane, dakika 00/15/30/45, saniye 00, gerçek tarih', () => {
    assert.equal(damgaGecerli('20261220141500'), true)
    assert.equal(damgaGecerli('20261220141501'), false)
    assert.equal(damgaGecerli('20261220141000'), false)
    assert.equal(damgaGecerli('20261320141500'), false)
    assert.equal(damgaGecerli('2026122014150a'), false)
  })
  it('gkgUrl sabit host ve https; geçersiz damgada hata', () => {
    assert.throws(() => gkgUrl('../../etc'))
  })
  it('kaydırma 15 dk adımlı, gün/yıl sınırını geçer', () => {
    assert.equal(damgaKaydir('20270101000000', -1), '20261231234500')
    assert.equal(damgaKaydir('20261220141500', 2), '20261220144500')
  })
  it('pencere: L dahil 96 damga, eskiden yeniye', () => {
    const p = pencere('20261220141500')
    assert.equal(p.length, 96)
    assert.equal(p[95], '20261220141500')
    assert.equal(p[0], '20261219143000')
  })
})

const L = '20261220141500'
function kayitlar(girdi: Record<string, Partial<DosyaKaydi>>): Map<string, DosyaKaydi> {
  return new Map(Object.entries(girdi).map(([d, k]) => [d, { damga: d, durum: 'bekliyor', deneme: 0, ...k }]))
}

describe('watermark (kabul 9)', () => {
  it('hiç kayıt yoksa null', () => {
    assert.equal(watermark(L, new Map()), null)
  })
  it('yalnız islendi/kacirilan ardışık damgalar üzerinden ilerler; boşlukta durur', () => {
    const p = pencere(L)
    const k = kayitlar({ [p[0]]: { durum: 'islendi' }, [p[1]]: { durum: 'kacirilan' }, [p[3]]: { durum: 'islendi' } })
    assert.equal(watermark(L, k), p[1])
  })
  it('bekliyor durumundaki dosya watermark\'ı durdurur', () => {
    const p = pencere(L)
    const k = kayitlar({ [p[0]]: { durum: 'islendi' }, [p[1]]: { durum: 'bekliyor', deneme: 2 }, [p[2]]: { durum: 'islendi' } })
    assert.equal(watermark(L, k), p[0])
  })
})

describe('adayDamgalar (kabul 9)', () => {
  it('ilk koşu: en eski önce, en çok 48', () => {
    const { adaylar } = adayDamgalar(L, new Map(), [])
    assert.equal(adaylar.length, 48)
    assert.equal(adaylar[0], pencere(L)[0])
    assert.ok(adaylar.every((d, i) => i === 0 || d > adaylar[i - 1]))
  })
  it('işlenmiş ve kaçırılan damgalar atlanır; bekleyen yeniden denenir', () => {
    const p = pencere(L)
    const girdi: Record<string, Partial<DosyaKaydi>> = {}
    for (const d of p.slice(0, 90)) girdi[d] = { durum: 'islendi' }
    girdi[p[10]] = { durum: 'bekliyor', deneme: 1 }
    girdi[p[11]] = { durum: 'kacirilan', deneme: 3 }
    const { adaylar } = adayDamgalar(L, kayitlar(girdi), [])
    assert.deepEqual(adaylar, [p[10], ...p.slice(90)])
  })
  it('L − 24 saatten eski ve işlenmemiş damga kacirilan olur', () => {
    const eski = damgaKaydir(pencere(L)[0], -1)
    const cokEski = damgaKaydir(pencere(L)[0], -40)
    const { kacirilacak } = adayDamgalar(L, new Map(), [eski, cokEski])
    assert.deepEqual(kacirilacak.sort(), [cokEski, eski].sort())
  })
  it('tavan parametresi uygulanır', () => {
    assert.equal(adayDamgalar(L, new Map(), [], 5).adaylar.length, 5)
  })
  it('hiç denenmemiş damgalar pencereden düşünce kacirilan olur: 3 koşu kaçtı, 32 saatlik boşluk (V2)', () => {
    const ilk = pencere(L)[0]
    const son = damgaKaydir(L, -128) // L − 32 saat: son işlenen damga
    const { kacirilacak } = adayDamgalar(L, new Map(), [], 48, son)
    assert.equal(kacirilacak.length, 32)
    assert.equal(kacirilacak[0], damgaKaydir(son, 1))
    assert.equal(kacirilacak.at(-1), damgaKaydir(ilk, -1))
    assert.ok(!kacirilacak.includes(son) && !kacirilacak.includes(ilk))
  })
  it('boşluk + pencere öncesi bekleyen birlikte, tekrarsız; son damga pencereye bitişikse boşluk yok', () => {
    const ilk = pencere(L)[0]
    const bekleyen = damgaKaydir(ilk, -200)
    const r = adayDamgalar(L, new Map(), [bekleyen], 48, damgaKaydir(ilk, -3))
    assert.deepEqual(r.kacirilacak, [bekleyen, damgaKaydir(ilk, -2), damgaKaydir(ilk, -1)])
    assert.deepEqual(adayDamgalar(L, new Map(), [], 48, damgaKaydir(ilk, -1)).kacirilacak, [])
    assert.deepEqual(adayDamgalar(L, new Map(), [], 48, null).kacirilacak, [])
  })
  it('boşluk üretimi 30 günle sınırlı (saklama süresi)', () => {
    const { kacirilacak } = adayDamgalar(L, new Map(), [], 48, damgaKaydir(L, -96 * 400))
    assert.equal(kacirilacak.length, 30 * 96)
    assert.equal(kacirilacak.at(-1), damgaKaydir(pencere(L)[0], -1))
  })
})

describe('denemeSonrasi — 404 × 3 kuralı (kabul 9)', () => {
  it('ilk iki hata bekliyor, üçüncüsü kacirilan', () => {
    assert.deepEqual(denemeSonrasi(0), { durum: 'bekliyor', deneme: 1 })
    assert.deepEqual(denemeSonrasi(1), { durum: 'bekliyor', deneme: 2 })
    assert.deepEqual(denemeSonrasi(2), { durum: 'kacirilan', deneme: 3 })
  })
})
