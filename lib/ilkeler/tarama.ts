/**
 * Ürün ilkeleri tarayıcısı — İ1 (karar etiketi) ve İ5 (manipülatif dil).
 * Saf metin işleme; tam AST yerine bilinçli basitlik (yanlış pozitif → istisna listesi).
 * Kullanım: lib/__tests__/ilkeler.test.ts
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import { YASAK_KALIPLAR, ISTISNA_KALIPLAR, OLUMSUZLAMA, NOTR_OLUMSUZLAMA } from './yasak-kelimeler'

export type IlkeKodu = 'I1' | 'I5'

export interface Ihlal {
  kural: IlkeKodu
  dosya: string
  satir: number
  eslesme: string
}

/** İ1'den muaf dosyalar (sicil defterinden okuyan / etiketi yetkilendiren / tarayıcının kendisi). */
const I1_MUAF = new Set(['lib/sicil.ts', 'lib/ilkeler/tarama.ts'])

/**
 * Karar etiketi: içeriği (Türkçe küçültülmüş, kırpılmış) tam olarak bir etiket olan
 * string literal veya JSX metni; ya da "güçlü al…", "al sinyali…" ile başlayan bileşik metin.
 * İngilizce karşılıklar (ABD ekranları) de etikettir.
 */
const ETIKET_TAM = /^(güçlü al|güçlü sat|kısmı al|kısmı sat|kismi al|kismi sat|al|sat|tut|buy|sell|strong[_ ]buy|strong[_ ]sell)$/
const ETIKET_ON_EK = /^(güçlü al|güçlü sat|al sinyali|sat sinyali)(\s|$)/
/** Tek satırlık string literal · JSX metni (satırlara bölünebilir; `{…}` ifadesi içermez). */
const ADAY = /(['"`])([^'"`\n]{1,80})\1|>(\s*[^<>{}\n]{1,40}?\s*)</g

function etiketMi(ham: string): boolean {
  const icerik = ham.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ')
  // Tümü küçük Türkçe "al"/"sat" ekranda etiket değil; LLM talimatındaki yasak ("al" veya "sat" verme)
  if (icerik === ham.trim().replace(/\s+/g, ' ') && /^(güçlü |kısmı |kismi )?(al|sat|tut)(\s|$)/.test(icerik)) return false
  return ETIKET_TAM.test(icerik) || ETIKET_ON_EK.test(icerik)
}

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

/** Vaadi olumsuzlayan bir ek var mı? Feragat ve "riski yoktur" gibi kalıplar sayılmaz. */
function olumsuzlanmis(satirKalani: string, sonraki: string): boolean {
  const temizle = (t: string) => NOTR_OLUMSUZLAMA.reduce((acc, re) => acc.replace(new RegExp(re.source, 'g'), ' '), t)
  return OLUMSUZLAMA.test(temizle(satirKalani)) || OLUMSUZLAMA.test(temizle(sonraki))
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
        if (neden === 'kesinlik' && olumsuzlanmis(kucuk.slice(bas), sonraki)) continue
        ihlaller.push({ kural: 'I5', dosya, satir, eslesme: m[0] })
      }
    }
  })
  return ihlaller
}

export function taraKararEtiketi(icerik: string, dosya: string): Ihlal[] {
  if (I1_MUAF.has(dosya)) return []
  // Satır numarasını koruyan, yorum ve import'u boşaltılmış tam metin (JSX satıra bölünebilir)
  const satirlar = blokYorumlariSil(icerik).split('\n')
  const temiz = satirlar.map((s) => (/^\s*import\s/.test(s) ? '' : satirYorumunuSil(s))).join('\n')
  const ihlaller: Ihlal[] = []
  for (const m of temiz.matchAll(ADAY)) {
    const aday = m[2] ?? m[3] ?? ''
    if (!etiketMi(aday)) continue
    const satir = temiz.slice(0, m.index ?? 0).split('\n').length
    ihlaller.push({ kural: 'I1', dosya, satir, eslesme: m[0].replace(/\s+/g, ' ') })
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
