/**
 * Dünya Gündemi — metin yardımcıları (spec: docs/specs/2026-12-20-dunya-gundemi.md).
 * Saf fonksiyonlar; ağ ve veritabanı yok.
 */
import { createHash } from 'node:crypto'

/** Karşılaştırma için normal biçim: tr küçük harf (D17), aksan katlama, noktalama → boşluk, boşluk sadeleştirme. */
export function normalizeMetin(metin: string): string {
  return metin
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const ADLI_VARLIKLAR: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
}

function varlikCoz(metin: string): string {
  return metin.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (tam, govde: string) => {
    if (govde[0] === '#') {
      const kod = govde[1] === 'x' || govde[1] === 'X' ? parseInt(govde.slice(2), 16) : parseInt(govde.slice(1), 10)
      if (!Number.isFinite(kod) || kod <= 0 || kod > 0x10ffff) return ' '
      return String.fromCodePoint(kod)
    }
    return ADLI_VARLIKLAR[govde.toLowerCase()] ?? tam
  })
}

export const BASLIK_TAVANI = 300

/**
 * Saklamadan önce başlık temizliği (süzgeç adım 5, XSS): varlıklar çözülür, etiketler (kaçışlı olanlar dahil)
 * silinir, kontrol karakterleri atılır, boşluk sadeleşir, ≤300 karakter.
 */
export function htmlTemizle(metin: string): string {
  const temiz = varlikCoz(metin)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  // Kod noktasıyla kes (vekil çifti bölünmez; Postgres char_length da kod noktası sayar).
  return Array.from(temiz).slice(0, BASLIK_TAVANI).join('')
}

/** Normalize başlığın sha256'sı (aynı ajans metni tespiti; UNIQUE değil). */
export function baslikHash(baslik: string): string {
  return createHash('sha256').update(normalizeMetin(baslik), 'utf8').digest('hex')
}

/** Yalnız http/https URL; host küçük harf, fragman ve utm_* parametreleri atılır. Geçersizse null. */
export function urlNormalize(ham: string): string | null {
  let u: URL
  try {
    u = new URL(ham.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  u.hash = ''
  for (const anahtar of [...u.searchParams.keys()]) {
    if (/^utm_/i.test(anahtar)) u.searchParams.delete(anahtar)
  }
  return u.toString()
}

/** URL'nin host'u (küçük harf, sondaki nokta yok); geçersizse null. */
export function hostAl(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/\.$/, '')
  } catch {
    return null
  }
}
