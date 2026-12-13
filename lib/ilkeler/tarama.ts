/**
 * Ürün ilkeleri tarayıcısı — İ1 (karar etiketi) ve İ5 (manipülatif dil).
 * Saf metin işleme; tam AST yerine bilinçli basitlik (yanlış pozitif → istisna listesi).
 * Kullanım: lib/__tests__/ilkeler.test.ts
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { YASAK_KALIPLAR, ISTISNA_KALIPLAR, OLUMSUZLAMA } from './yasak-kelimeler'

export type IlkeKodu = 'I1' | 'I5'

export interface Ihlal {
  kural: IlkeKodu
  dosya: string
  satir: number
  eslesme: string
}

/** İ1'den muaf dosyalar (sicil defterinden okuyan / etiketi yetkilendiren). */
const I1_MUAF = new Set(['lib/sicil.ts'])

const KARAR_ETIKETI_KELIME = 'GÜÇLÜ AL|GÜÇLÜ SAT|AL|SAT|TUT|Güçlü Al|Güçlü Sat|Al|Sat|Tut'
const KARAR_ETIKETI = new RegExp(`['"\`](${KARAR_ETIKETI_KELIME})['"\`]|>\\s*(${KARAR_ETIKETI_KELIME})\\s*<`, 'g')

/** Blok yorumları satır sayısını koruyarak boşaltır. */
function blokYorumlariSil(icerik: string): string {
  return icerik.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
}

/** Satır sonu `//` yorumunu atar; `https://` gibi `:` ile başlayanlara dokunmaz. */
function satirYorumunuSil(satir: string): string {
  if (satir.trimStart().startsWith('//')) return ''
  return satir.replace(/(^|[^:\\'"`])\/\/.*$/, '$1')
}

/** Yorum ve import satırları dışındaki satırlar (1 tabanlı satır numarasıyla). */
export function kullaniciMetinSatirlari(icerik: string): { satir: number; metin: string }[] {
  const sonuc: { satir: number; metin: string }[] = []
  blokYorumlariSil(icerik)
    .split('\n')
    .forEach((ham, i) => {
      if (/^\s*import\s/.test(ham)) return
      const metin = satirYorumunuSil(ham)
      if (metin.trim()) sonuc.push({ satir: i + 1, metin })
    })
  return sonuc
}

function istisnaKapsiyor(satir: string, bas: number, son: number): boolean {
  return ISTISNA_KALIPLAR.some((re) => {
    for (const m of satir.matchAll(new RegExp(re.source, 'g'))) {
      const mb = m.index ?? 0
      if (mb < son && bas < mb + m[0].length) return true
    }
    return false
  })
}

export function taraYasakKelime(icerik: string, dosya: string): Ihlal[] {
  const ihlaller: Ihlal[] = []
  const satirlar = kullaniciMetinSatirlari(icerik)
  satirlar.forEach(({ satir, metin }, i) => {
    const kucuk = metin.toLocaleLowerCase('tr')
    const sonraki = satirlar[i + 1]?.satir === satir + 1 ? satirlar[i + 1].metin.toLocaleLowerCase('tr') : ''
    for (const { kalip, neden } of YASAK_KALIPLAR) {
      for (const m of kucuk.matchAll(new RegExp(kalip.source, 'g'))) {
        const bas = m.index ?? 0
        if (istisnaKapsiyor(kucuk, bas, bas + m[0].length)) continue
        if (neden === 'kesinlik' && (OLUMSUZLAMA.test(kucuk.slice(bas)) || OLUMSUZLAMA.test(sonraki))) continue
        ihlaller.push({ kural: 'I5', dosya, satir, eslesme: m[0] })
      }
    }
  })
  return ihlaller
}

export function taraKararEtiketi(icerik: string, dosya: string): Ihlal[] {
  if (I1_MUAF.has(dosya)) return []
  const ihlaller: Ihlal[] = []
  for (const { satir, metin } of kullaniciMetinSatirlari(icerik)) {
    for (const m of metin.matchAll(KARAR_ETIKETI)) {
      ihlaller.push({ kural: 'I1', dosya, satir, eslesme: m[0] })
    }
  }
  return ihlaller
}

const ATLANAN_DIZINLER = new Set(['node_modules', '.next', '__tests__'])

function dosyalariTopla(dizin: string, kok: string, acc: string[]): string[] {
  if (!existsSync(dizin)) return acc
  for (const ad of readdirSync(dizin)) {
    if (ATLANAN_DIZINLER.has(ad)) continue
    const yol = join(dizin, ad)
    if (statSync(yol).isDirectory()) dosyalariTopla(yol, kok, acc)
    else if (/\.tsx?$/.test(ad) && !ad.endsWith('.d.ts')) acc.push(relative(kok, yol).split(sep).join('/'))
  }
  return acc
}

/** app/ + components/: İ5 ve İ1 · lib/ + types/: yalnız İ1. */
export function repoTara(kok: string): Ihlal[] {
  const ihlaller: Ihlal[] = []
  for (const ust of ['app', 'components', 'lib', 'types']) {
    for (const dosya of dosyalariTopla(join(kok, ust), kok, [])) {
      const icerik = readFileSync(join(kok, dosya), 'utf8')
      if (ust === 'app' || ust === 'components') ihlaller.push(...taraYasakKelime(icerik, dosya))
      ihlaller.push(...taraKararEtiketi(icerik, dosya))
    }
  }
  return ihlaller
}

/** Kural → dosya → adet (anahtarlar sıralı, taban dosyasıyla kararlı karşılaştırma için). */
export function ozetle(ihlaller: Ihlal[]): Record<IlkeKodu, Record<string, number>> {
  const ozet: Record<IlkeKodu, Record<string, number>> = { I1: {}, I5: {} }
  for (const i of [...ihlaller].sort((a, b) => a.dosya.localeCompare(b.dosya))) {
    ozet[i.kural][i.dosya] = (ozet[i.kural][i.dosya] ?? 0) + 1
  }
  return ozet
}
