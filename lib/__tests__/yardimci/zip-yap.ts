/** Testler için elle zip kurucu (Dünya Gündemi zip güvenliği testleri). Alanlar elle bozulabilir. */
import { deflateRawSync } from 'node:zlib'

import { crc32Tablo } from '../../dunya-gundemi/zip'

export interface Giris { ad?: string; veri: Buffer; yontem?: 0 | 8; bayrak?: number; crc?: number; bildirilenAcik?: number; yerelOfset?: number; sikisikBoyut?: number }

/** Tek ya da çok girişli zip kurar; alanlar elle bozulabilir. */
export function zipYap(girisler: Giris[], { zip64Isareti = false }: { zip64Isareti?: boolean } = {}): Buffer {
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

