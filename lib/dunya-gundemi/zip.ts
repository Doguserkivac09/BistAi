/**
 * GDELT GKG zip'i için dar ve savunmacı açıcı (spec "GKG indirme ve zip güvenliği", kabul 15).
 *
 * Yalnız tek girişli, yöntemi 0 (stored) ya da 8 (deflate) olan zip kabul edilir. Şifreli, ZIP64 ve bit 3 (veri
 * tanımlayıcı) bayraklı giriş reddedilir; tüm ofset/uzunluklar arabellek sınırına karşı denetlenir; bildirilen açılmış
 * boyut ≤ 40 MB; inflate `maxOutputLength` ile sınırlı; çıktı bildirilen boyuta eşit olmalı; CRC32 doğrulanır.
 * Faz 1a sondası (koşu 50635460587): 92/92 gerçek dosya tek giriş, yöntem 8, bayrak 0, ZIP64 yok.
 */
import * as zlib from 'node:zlib'

export const ZIP_ACIK_TAVAN = 40 * 1024 * 1024
export const INDIRME_TAVANI = 10 * 1024 * 1024

export type ZipRedKodu =
  | 'eocd_yok' | 'zip64' | 'cok_giris' | 'imza' | 'tasma' | 'sifreli' | 'veri_tanimlayici' | 'yontem'
  | 'boyut_tavani' | 'boyut_yalani' | 'crc' | 'indirme_tavani' | 'govde_yok'

export class ZipRed extends Error {
  constructor(public readonly kod: ZipRedKodu) {
    super(`zip reddedildi: ${kod}`)
    this.name = 'ZipRed'
  }
}

const SIG_EOCD = 0x06054b50
const SIG_ZIP64_LOCATOR = 0x07064b50
const SIG_CD = 0x02014b50
const SIG_YEREL = 0x04034b50
const U16_TAVAN = 0xffff
const U32_TAVAN = 0xffffffff

let tablo: Uint32Array | null = null
function crcTablosu(): Uint32Array {
  if (tablo) return tablo
  tablo = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    tablo[n] = c >>> 0
  }
  return tablo
}

/** Tablo tabanlı saf CRC32 (zlib.crc32 olmayan Node sürümleri için). */
export function crc32Tablo(veri: Uint8Array): number {
  const t = crcTablosu()
  let c = 0xffffffff
  for (let i = 0; i < veri.length; i++) c = t[(c ^ veri[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

type Crc32Fn = (veri: Uint8Array) => number
const zlibCrc = (zlib as unknown as { crc32?: Crc32Fn }).crc32

/** CRC32: Node ≥ 22.2'de `zlib.crc32`, yoksa tablo tabanlı. */
export function crc32(veri: Uint8Array): number {
  return typeof zlibCrc === 'function' ? zlibCrc(veri) >>> 0 : crc32Tablo(veri)
}

function aralikta(buf: Buffer, bas: number, uzunluk: number): boolean {
  return Number.isSafeInteger(bas) && bas >= 0 && uzunluk >= 0 && bas + uzunluk <= buf.length
}

function eocdBul(buf: Buffer): number {
  if (buf.length < 22) throw new ZipRed('eocd_yok')
  const alt = Math.max(0, buf.length - 22 - 0xffff)
  for (let i = buf.length - 22; i >= alt; i--) {
    if (buf.readUInt32LE(i) === SIG_EOCD) return i
  }
  throw new ZipRed('eocd_yok')
}

/** Tek girişli zip'i açar; her kural ihlali `ZipRed` fırlatır. */
export function zipAc(buf: Buffer, tavan: number = ZIP_ACIK_TAVAN): Buffer {
  const eocd = eocdBul(buf)
  const diskNo = buf.readUInt16LE(eocd + 4)
  const cdDisk = buf.readUInt16LE(eocd + 6)
  const diskGiris = buf.readUInt16LE(eocd + 8)
  const toplamGiris = buf.readUInt16LE(eocd + 10)
  const cdBoyut = buf.readUInt32LE(eocd + 12)
  const cdOfset = buf.readUInt32LE(eocd + 16)
  if (
    diskGiris === U16_TAVAN || toplamGiris === U16_TAVAN || cdBoyut === U32_TAVAN || cdOfset === U32_TAVAN ||
    (eocd >= 20 && buf.readUInt32LE(eocd - 20) === SIG_ZIP64_LOCATOR)
  ) {
    throw new ZipRed('zip64')
  }
  if (diskNo !== 0 || cdDisk !== 0 || diskGiris !== 1 || toplamGiris !== 1) throw new ZipRed('cok_giris')
  if (!aralikta(buf, cdOfset, 46) || cdOfset + cdBoyut > eocd) throw new ZipRed('tasma')
  if (buf.readUInt32LE(cdOfset) !== SIG_CD) throw new ZipRed('imza')

  const bayrak = buf.readUInt16LE(cdOfset + 8)
  const yontem = buf.readUInt16LE(cdOfset + 10)
  const crcBek = buf.readUInt32LE(cdOfset + 16)
  const sikisik = buf.readUInt32LE(cdOfset + 20)
  const acik = buf.readUInt32LE(cdOfset + 24)
  const adUz = buf.readUInt16LE(cdOfset + 28)
  const ekUz = buf.readUInt16LE(cdOfset + 30)
  const yorumUz = buf.readUInt16LE(cdOfset + 32)
  const yerel = buf.readUInt32LE(cdOfset + 42)
  if (sikisik === U32_TAVAN || acik === U32_TAVAN || yerel === U32_TAVAN) throw new ZipRed('zip64')
  if (cdOfset + 46 + adUz + ekUz + yorumUz > eocd) throw new ZipRed('tasma')
  if (bayrak & 0x1) throw new ZipRed('sifreli')
  if (bayrak & 0x8) throw new ZipRed('veri_tanimlayici')
  if (yontem !== 0 && yontem !== 8) throw new ZipRed('yontem')
  if (acik > tavan) throw new ZipRed('boyut_tavani')

  if (!aralikta(buf, yerel, 30)) throw new ZipRed('tasma')
  if (buf.readUInt32LE(yerel) !== SIG_YEREL) throw new ZipRed('imza')
  const yBayrak = buf.readUInt16LE(yerel + 6)
  if (yBayrak & 0x1) throw new ZipRed('sifreli')
  if (yBayrak & 0x8) throw new ZipRed('veri_tanimlayici')
  if (buf.readUInt16LE(yerel + 8) !== yontem) throw new ZipRed('yontem')
  const veriBas = yerel + 30 + buf.readUInt16LE(yerel + 26) + buf.readUInt16LE(yerel + 28)
  if (!aralikta(buf, veriBas, sikisik) || veriBas + sikisik > cdOfset) throw new ZipRed('tasma')
  const veri = buf.subarray(veriBas, veriBas + sikisik)

  let cikti: Buffer
  if (yontem === 0) {
    cikti = Buffer.from(veri)
  } else {
    try {
      cikti = zlib.inflateRawSync(veri, { maxOutputLength: tavan })
    } catch (e) {
      const kod = (e as { code?: string }).code
      if (kod === 'ERR_BUFFER_TOO_LARGE' || e instanceof RangeError) throw new ZipRed('boyut_yalani')
      throw new ZipRed('crc')
    }
  }
  if (cikti.length !== acik) throw new ZipRed('boyut_yalani')
  if (crc32(cikti) !== crcBek) throw new ZipRed('crc')
  return cikti
}

/**
 * Yanıt gövdesini akışla okur, bayt sayar ve tavanda keser (Content-Length'e güvenilmez).
 */
export async function akisOku(govde: ReadableStream<Uint8Array> | null, tavan: number = INDIRME_TAVANI): Promise<Buffer> {
  if (!govde) throw new ZipRed('govde_yok')
  const okuyucu = govde.getReader()
  const parcalar: Uint8Array[] = []
  let toplam = 0
  for (;;) {
    const { done, value } = await okuyucu.read()
    if (done) break
    toplam += value.byteLength
    if (toplam > tavan) {
      await okuyucu.cancel().catch((e: unknown) => console.error('[dunya-gundemi] akış iptali başarısız', e instanceof Error ? e.name : 'bilinmeyen'))
      throw new ZipRed('indirme_tavani')
    }
    parcalar.push(value)
  }
  return Buffer.concat(parcalar)
}
