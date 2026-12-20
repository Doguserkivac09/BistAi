/**
 * Dünya Gündemi — zip güvenliği (spec "GKG indirme ve zip güvenliği", kabul 15).
 * Zip'ler testte elle kurulur; gerçek GDELT dosyalarının biçimi Faz 1a sondasında ölçüldü
 * (92/92 dosya: tek giriş, yöntem 8, bayrak 0, ZIP64 yok — koşu 50635460587).
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'

import { akisOku, crc32, crc32Tablo, zipAc, ZipRed, ZIP_ACIK_TAVAN } from '../dunya-gundemi/zip'

interface Giris { ad?: string; veri: Buffer; yontem?: 0 | 8; bayrak?: number; crc?: number; bildirilenAcik?: number; yerelOfset?: number; sikisikBoyut?: number }

/** Tek ya da çok girişli zip kurar; alanlar elle bozulabilir. */
function zipYap(girisler: Giris[], { zip64Isareti = false }: { zip64Isareti?: boolean } = {}): Buffer {
  const yereller: Buffer[] = []
  const merkez: Buffer[] = []
  let ofset = 0
  for (const g of girisler) {
    const ad = Buffer.from(g.ad ?? 'a.csv')
    const yontem = g.yontem ?? 8
    const veri = yontem === 8 ? deflateRawSync(g.veri) : g.veri
    const crc = g.crc ?? crc32Tablo(g.veri)
    const acik = g.bildirilenAcik ?? g.veri.length
    const sikisik = g.sikisikBoyut ?? veri.length
    const y = Buffer.alloc(30)
    y.writeUInt32LE(0x04034b50, 0); y.writeUInt16LE(20, 4); y.writeUInt16LE(g.bayrak ?? 0, 6); y.writeUInt16LE(yontem, 8)
    y.writeUInt32LE(crc, 14); y.writeUInt32LE(sikisik, 18); y.writeUInt32LE(acik, 22); y.writeUInt16LE(ad.length, 26); y.writeUInt16LE(0, 28)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(g.bayrak ?? 0, 8); c.writeUInt16LE(yontem, 10)
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(sikisik, 20); c.writeUInt32LE(acik, 24); c.writeUInt16LE(ad.length, 28)
    c.writeUInt32LE(g.yerelOfset ?? ofset, 42)
    yereller.push(y, ad, veri)
    merkez.push(c, ad)
    ofset += 30 + ad.length + veri.length
  }
  const cd = Buffer.concat(merkez)
  const e = Buffer.alloc(22)
  e.writeUInt32LE(0x06054b50, 0)
  e.writeUInt16LE(zip64Isareti ? 0xffff : girisler.length, 8)
  e.writeUInt16LE(zip64Isareti ? 0xffff : girisler.length, 10)
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(ofset, 16)
  return Buffer.concat([...yereller, cd, e])
}

const METIN = Buffer.from('20261220120000-0\t20261220120000\t1\tthehindu.com\thttps://www.thehindu.com/x\n'.repeat(50))

function redKodu(fn: () => unknown): string {
  try {
    fn()
  } catch (e) {
    assert.ok(e instanceof ZipRed, `ZipRed bekleniyordu: ${String(e)}`)
    return e.kod
  }
  assert.fail('red bekleniyordu')
}

describe('crc32', () => {
  it('tablo tabanlı saf fonksiyon bilinen değeri verir ve zlib ile aynı', () => {
    assert.equal(crc32Tablo(Buffer.from('123456789')), 0xcbf43926)
    assert.equal(crc32(METIN), crc32Tablo(METIN))
  })
})

describe('zipAc — kabul', () => {
  it('geçerli tek girişli deflate zip açılır ve CRC tutar', () => {
    assert.deepEqual(zipAc(zipYap([{ veri: METIN }])), METIN)
  })
  it('stored (yöntem 0) açılır', () => {
    assert.deepEqual(zipAc(zipYap([{ veri: METIN, yontem: 0 }])), METIN)
  })
})

describe('zipAc — red (kabul 15)', () => {
  it('boyut yalanı: bildirilen 1 MB, açılım >40 MB → maxOutputLength ile red', () => {
    const buyuk = Buffer.alloc(ZIP_ACIK_TAVAN + 1024 * 1024)
    const zip = zipYap([{ veri: buyuk, bildirilenAcik: 1024 * 1024, crc: 0 }])
    assert.equal(redKodu(() => zipAc(zip)), 'boyut_yalani')
  })
  it('bildirilen açılmış boyut tavanın, bildirilenden küçük açılım da reddedilir', () => {
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN, bildirilenAcik: ZIP_ACIK_TAVAN + 1 }]))), 'boyut_tavani')
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN, bildirilenAcik: METIN.length + 5 }]))), 'boyut_yalani')
  })
  it('CRC uyuşmazlığı → red', () => {
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN, crc: 12345 }]))), 'crc')
  })
  it('kesik dosya → red', () => {
    const zip = zipYap([{ veri: METIN }])
    redKodu(() => zipAc(zip.subarray(0, zip.length - 30)))
    redKodu(() => zipAc(zip.subarray(0, 10)))
    redKodu(() => zipAc(Buffer.alloc(0)))
  })
  it('ofset taşması → red', () => {
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN, yerelOfset: 0x7fffffff }]))), 'tasma')
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN, sikisikBoyut: 0x7ffffff0 }]))), 'tasma')
  })
  it('çok girişli → red', () => {
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN }, { veri: METIN, ad: 'b.csv' }]))), 'cok_giris')
  })
  it('şifreli (bit 0) → red', () => {
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN, bayrak: 1 }]))), 'sifreli')
  })
  it('bit 3 (veri tanımlayıcı) → red', () => {
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN, bayrak: 8 }]))), 'veri_tanimlayici')
  })
  it('ZIP64 → red', () => {
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN }], { zip64Isareti: true }))), 'zip64')
    assert.equal(redKodu(() => zipAc(zipYap([{ veri: METIN, bildirilenAcik: 0xffffffff }]))), 'zip64')
  })
  it('desteklenmeyen sıkıştırma yöntemi → red', () => {
    const zip = zipYap([{ veri: METIN }])
    const cd = zip.length - 22 - 46 - 5
    zip.writeUInt16LE(14, cd + 10)
    assert.equal(redKodu(() => zipAc(zip)), 'yontem')
  })
})

function akis(parcalar: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(c) {
      for (const p of parcalar) c.enqueue(p)
      c.close()
    },
  })
}

describe('akisOku — 10 MB akış kesmesi', () => {
  it('tavanın altındaki akış birleşir', async () => {
    const b = await akisOku(akis([Buffer.from('ab'), Buffer.from('cd')]), 10)
    assert.equal(b.toString(), 'abcd')
  })
  it('tavanı aşan akış okunurken kesilir (Content-Length\'e güvenilmez)', async () => {
    let okunan = 0
    const s = new ReadableStream<Uint8Array>({
      pull(c) {
        okunan++
        c.enqueue(new Uint8Array(1024 * 1024))
        if (okunan > 100) c.close()
      },
    })
    await assert.rejects(akisOku(s, 10 * 1024 * 1024), (e: unknown) => e instanceof ZipRed && e.kod === 'indirme_tavani')
    assert.ok(okunan < 20, `akış erken kesilmeliydi, okunan parça: ${okunan}`)
  })
  it('gövde yoksa red', async () => {
    await assert.rejects(akisOku(null, 10), (e: unknown) => e instanceof ZipRed && e.kod === 'govde_yok')
  })
})
