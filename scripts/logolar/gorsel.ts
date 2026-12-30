/**
 * Logo görüntü işleme (spec Faz A0 + "Güvenlik denetçisi DÜZELT" madde 6). Mevcut devDependency `sharp`.
 * Girdi her zaman Buffer (dosya yolu değil); SVG önce izin modelinden geçer (saf.ts `svgDenetle`), ham SVG
 * hiçbir yere yazılmaz. Çıktı 128×128 WebP, `fit: contain`, şeffaf zemin; kırpma ve renk değişikliği yok.
 */

import sharp from 'sharp'

import { bicimAlgila, svgDenetle, type Bicim } from './saf'

sharp.cache(false)
sharp.concurrency(1)

export const CIKTI_PX = 128
export const PIKSEL_SINIRI = 4096 * 4096
export const SVG_YOGUNLUK = 96
export const WEBP_BAYT_SINIRI = 20 * 1024

export type DonusumSonucu =
  | { ok: true; webp: Buffer; en: number; boy: number; bicim: Bicim }
  | { ok: false; neden: string }

const girdiSecenekleri = (svg: boolean): sharp.SharpOptions => ({
  limitInputPixels: PIKSEL_SINIRI,
  failOn: 'error',
  ...(svg ? { density: SVG_YOGUNLUK } : {}),
})

/** Ham görsel → 128 px WebP. Kabul edilen biçimler: PNG, JPEG, WebP, (denetlenmiş) SVG. */
export async function webpeDonustur(ham: Buffer): Promise<DonusumSonucu> {
  const bicim = bicimAlgila(ham)
  if (bicim === 'ico' || bicim === 'gzip' || bicim === 'bilinmiyor') return { ok: false, neden: `biçim: ${bicim}` }
  const svg = bicim === 'svg'
  if (svg) {
    const d = svgDenetle(ham.toString('utf8'))
    if (!d.ok) return { ok: false, neden: `svg: ${d.neden}` }
  }
  try {
    const meta = await sharp(ham, girdiSecenekleri(svg)).metadata()
    const en = meta.width ?? 0
    const boy = meta.height ?? 0
    if (!en || !boy) return { ok: false, neden: 'boyut okunamadı' }
    if (!svg && Math.min(en, boy) < 64) return { ok: false, neden: `küçük (${en}×${boy})` }
    for (const kalite of [85, 70, 55]) {
      const webp = await sharp(ham, girdiSecenekleri(svg))
        .resize(CIKTI_PX, CIKTI_PX, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: kalite, alphaQuality: 90, effort: 4 })
        .timeout({ seconds: 10 })
        .toBuffer()
      if (webp.length <= WEBP_BAYT_SINIRI) return { ok: true, webp, en, boy, bicim }
    }
    return { ok: false, neden: 'WebP 20 KB sınırını aşıyor' }
  } catch (e) {
    return { ok: false, neden: `sharp: ${(e as Error).message.slice(0, 120)}` }
  }
}

const kac = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * Kontak sayfası (R2): her hücrede logo K2 koyu zemin ve açık zemin üstünde + sembol. Şüpheli hücre kırmızı çerçeveli.
 * Metin yalnız sembol ([A-Z0-9]) ve kısaltılmış alan adı; yine de kaçışlı.
 */
export async function kontakSayfasi(hucreler: readonly { sembol: string; alanAdi: string; webp: Buffer; supheli: boolean }[]): Promise<Buffer> {
  const SUTUN = 10
  const HE = 150
  const HB = 112
  const LOGO = 56
  const satir = Math.max(1, Math.ceil(hucreler.length / SUTUN))
  const en = SUTUN * HE
  const boy = satir * HB
  const parcalar: string[] = []
  hucreler.forEach((h, i) => {
    const x = (i % SUTUN) * HE
    const y = Math.floor(i / SUTUN) * HB
    parcalar.push(
      `<rect x="${x + 4}" y="${y + 4}" width="${LOGO + 8}" height="${LOGO + 8}" fill="#0b1020"/>`,
      `<rect x="${x + LOGO + 16}" y="${y + 4}" width="${LOGO + 8}" height="${LOGO + 8}" fill="#ffffff" stroke="#dddddd"/>`,
      `<text x="${x + 6}" y="${y + LOGO + 30}" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="bold" fill="#111111">${kac(h.sembol)}</text>`,
      `<text x="${x + 6}" y="${y + LOGO + 46}" font-family="DejaVu Sans, sans-serif" font-size="10" fill="#555555">${kac(h.alanAdi.slice(0, 24))}</text>`,
      h.supheli ? `<rect x="${x + 1}" y="${y + 1}" width="${HE - 2}" height="${HB - 2}" fill="none" stroke="#d00000" stroke-width="2"/>` : '',
    )
  })
  const zemin = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${en}" height="${boy}"><rect width="100%" height="100%" fill="#f4f4f4"/>${parcalar.join('')}</svg>`)
  const kucukler = await Promise.all(hucreler.map((h) => sharp(h.webp).resize(LOGO, LOGO, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()))
  const katmanlar: sharp.OverlayOptions[] = []
  hucreler.forEach((_, i) => {
    const x = (i % SUTUN) * HE
    const y = Math.floor(i / SUTUN) * HB
    katmanlar.push({ input: kucukler[i]!, left: x + 8, top: y + 8 }, { input: kucukler[i]!, left: x + LOGO + 20, top: y + 8 })
  })
  return sharp(zemin, { density: 72 }).composite(katmanlar).png({ compressionLevel: 9, palette: true }).toBuffer()
}
