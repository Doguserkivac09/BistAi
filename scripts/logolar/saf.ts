/**
 * Logo toplayıcının saf parçaları (ağ yok, testli: lib/__tests__/logolar-saf.test.ts).
 * Spec: docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A0 + "Güvenlik denetçisi DÜZELT" (madde 6–7).
 */

import { isIP } from 'node:net'
import { HOST_KALIBI } from './dogrula.mjs'


/** Genel, dürüst User-Agent; kişisel bilgi/e-posta yok. */
export const UA = 'BistAi-logo-toplayici/1.0'
const UA_BELIRTEC = 'bistai-logo-toplayici'
export const URL_SINIRI = 300
export const KARE_ORAN_SINIRI = 1.25

// ── IP sınıflandırma ────────────────────────────────────────────────────────

/** [ağ, önek] — IPv4 engelli aralıkları (spec madde 7 + çok noktaya yayın/ayrılmış). */
const V4_ENGELLI: readonly [string, number][] = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.168.0.0', 16], ['168.63.129.16', 32], ['192.0.0.0', 24], ['198.18.0.0', 15],
  ['224.0.0.0', 4], ['240.0.0.0', 4],
]

function v4Sayi(ip: string): number | null {
  const p = ip.split('.')
  if (p.length !== 4) return null
  let n = 0
  for (const s of p) {
    if (!/^\d{1,3}$/.test(s)) return null
    const v = Number(s)
    if (v > 255) return null
    n = n * 256 + v
  }
  return n
}

function v4Engelli(ip: string): boolean {
  const n = v4Sayi(ip)
  if (n === null) return true
  return V4_ENGELLI.some(([ag, onek]) => {
    const boyut = 2 ** (32 - onek)
    const taban = v4Sayi(ag)!
    return n >= taban && n < taban + boyut
  })
}

/** IPv6 → 8 adet 16 bitlik grup (gömülü IPv4 dahil); geçersizse null. */
function v6Gruplar(ip: string): number[] | null {
  let s = ip.toLowerCase()
  const yuzde = s.indexOf('%')
  if (yuzde >= 0) s = s.slice(0, yuzde)
  let kuyruk: number[] = []
  const v4m = s.match(/^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/)
  if (v4m) {
    const n = v4Sayi(v4m[2]!)
    if (n === null) return null
    kuyruk = [Math.floor(n / 65536), n % 65536]
    s = v4m[1]!.endsWith('::') ? v4m[1]! : v4m[1]!.slice(0, -1)
  }
  const ikiNokta = s.split('::')
  if (ikiNokta.length > 2) return null
  const parcala = (x: string) => (x === '' ? [] : x.split(':'))
  const bas = parcala(ikiNokta[0]!)
  const son = ikiNokta.length === 2 ? parcala(ikiNokta[1]!) : []
  const hepsi = [...bas, ...son]
  if (hepsi.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null
  const eksik = 8 - kuyruk.length - hepsi.length
  if (ikiNokta.length === 1 ? eksik !== 0 : eksik < 1) return null
  const dolgu = ikiNokta.length === 2 ? new Array<number>(eksik).fill(0) : []
  return [...bas.map((g) => parseInt(g, 16)), ...dolgu, ...son.map((g) => parseInt(g, 16)), ...kuyruk]
}

function v6Engelli(ip: string): boolean {
  const g = v6Gruplar(ip)
  if (!g) return true
  const sifir = (a: number, b: number) => g.slice(a, b).every((x) => x === 0)
  if (sifir(0, 8)) return true // ::
  if (sifir(0, 7) && g[7] === 1) return true // ::1
  if (sifir(0, 5) && g[5] === 0xffff) return true // ::ffff:0:0/96 eşlemeli (gerçek AAAA kaydında olmaz)
  if (sifir(0, 6)) return true // ::/96 IPv4 uyumlu (eski)
  if (g[0] === 0x64 && g[1] === 0xff9b && sifir(2, 6)) return true // 64:ff9b::/96 NAT64
  if ((g[0]! & 0xfe00) === 0xfc00) return true // fc00::/7
  if ((g[0]! & 0xffc0) === 0xfe80) return true // fe80::/10
  if ((g[0]! & 0xff00) === 0xff00) return true // ff00::/8 çok noktaya yayın
  return false
}

/** Bağlanılacak adres engelli mi? Çözümlenemeyen girdi engellidir. */
export function ipEngelliMi(ip: string): boolean {
  const tur = isIP(ip)
  if (tur === 4) return v4Engelli(ip)
  if (tur === 6) return v6Engelli(ip)
  return true
}

// ── URL ─────────────────────────────────────────────────────────────────────

export type UrlSonucu = { ok: true; url: URL } | { ok: false; neden: string }


/** https, port/userinfo yok, IP-literal yok, noktalı geçerli host, ≤ 300 karakter. */
export function urlDenetle(girdi: string, taban?: string): UrlSonucu {
  let url: URL
  try {
    url = taban ? new URL(girdi, taban) : new URL(girdi)
  } catch (e) {
    return { ok: false, neden: `ayrıştırılamadı: ${(e as Error).message}` }
  }
  if (url.protocol !== 'https:') return { ok: false, neden: 'https değil' }
  if (url.username || url.password) return { ok: false, neden: 'userinfo' }
  if (url.port) return { ok: false, neden: 'port' }
  const host = url.hostname
  if (host.startsWith('[') || isIP(host)) return { ok: false, neden: 'IP-literal host' }
  if (!HOST_KALIBI.test(host)) return { ok: false, neden: 'geçersiz host' }
  if (url.href.length > URL_SINIRI) return { ok: false, neden: 'uzun URL' }
  url.hash = ''
  return { ok: true, url }
}

/** Yahoo `assetProfile.website` → yalnız hostname (küçük harf); geçersizse null. */
export function alanAdiIndirge(website: unknown): string | null {
  if (typeof website !== 'string') return null
  const ham = website.trim()
  if (!ham) return null
  const tam = /^[a-z][a-z0-9+.-]*:\/\//i.test(ham) ? ham.replace(/^http:\/\//i, 'https://') : `https://${ham}`
  const r = urlDenetle(tam)
  return r.ok ? r.url.hostname : null
}

// ── robots.txt ──────────────────────────────────────────────────────────────

interface RobotsKurali { izin: boolean; kalip: string }

function kalipEslesir(kalip: string, yol: string): boolean {
  const capali = kalip.endsWith('$')
  // Ardışık `*` tek jokere iner: `.*.*.*` geri izleme patlaması olmasın (güvenlik denetimi NOT 4).
  const govde = (capali ? kalip.slice(0, -1) : kalip).replace(/\*+/g, '*')
  const kacisli = govde.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')
  return new RegExp(`^${kacisli}${capali ? '$' : ''}`).test(yol)
}

/** Basit robots.txt yorumu: bize özel grup varsa o, yoksa `*`; en uzun eşleşme, eşitlikte Allow. */
export function robotsIzinVerirMi(robots: string, ua: string, yol: string): boolean {
  const gruplar: { ajanlar: string[]; kurallar: RobotsKurali[] }[] = []
  let son: { ajanlar: string[]; kurallar: RobotsKurali[] } | null = null
  let ajanSirasi = false
  for (const hamSatir of robots.split(/\r?\n/)) {
    const satir = hamSatir.replace(/#.*$/, '').trim()
    const m = satir.match(/^([A-Za-z-]+)\s*:\s*(.*)$/)
    if (!m) continue
    const alan = m[1]!.toLowerCase()
    const deger = m[2]!.trim()
    if (alan === 'user-agent') {
      if (!ajanSirasi || !son) { son = { ajanlar: [], kurallar: [] }; gruplar.push(son) }
      son.ajanlar.push(deger.toLowerCase())
      ajanSirasi = true
    } else if ((alan === 'allow' || alan === 'disallow') && son) {
      ajanSirasi = false
      if (deger) son.kurallar.push({ izin: alan === 'allow', kalip: deger })
    } else {
      ajanSirasi = false
    }
  }
  const belirtec = ua.toLowerCase().split('/')[0] === UA_BELIRTEC ? UA_BELIRTEC : ua.toLowerCase()
  const ozel = gruplar.filter((g) => g.ajanlar.some((a) => a !== '*' && belirtec.includes(a)))
  const secili = ozel.length > 0 ? ozel : gruplar.filter((g) => g.ajanlar.includes('*'))
  let enIyi: RobotsKurali | null = null
  for (const k of secili.flatMap((g) => g.kurallar)) {
    if (!kalipEslesir(k.kalip, yol)) continue
    const uzunluk = k.kalip.replace(/\$$/, '').length
    const enIyiUzunluk = enIyi ? enIyi.kalip.replace(/\$$/, '').length : -1
    if (uzunluk > enIyiUzunluk || (uzunluk === enIyiUzunluk && k.izin)) enIyi = k
  }
  return enIyi ? enIyi.izin : true
}

// ── HTML aday seçimi ────────────────────────────────────────────────────────

export type Yontem = 'svg' | 'apple-touch-icon' | 'icon'
export interface Aday { url: string; yontem: Yontem; boyut: number | null }

function nitelikler(etiket: string): Record<string, string> {
  const sonuc: Record<string, string> = {}
  for (const m of etiket.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    const deger = (m[2] ?? m[3] ?? m[4] ?? '').replace(/&amp;/gi, '&').trim()
    sonuc[m[1]!.toLowerCase()] = deger
  }
  return sonuc
}

function enBuyukBoyut(sizes: string | undefined): number | null {
  if (!sizes) return null
  let enb: number | null = null
  for (const m of sizes.matchAll(/(\d+)\s*x\s*(\d+)/gi)) enb = Math.max(enb ?? 0, Math.min(Number(m[1]), Number(m[2])))
  return enb
}

/** Ana sayfa HTML'inden aday görseller: SVG logo → apple-touch-icon → ≥128 px ikon. og:image ve .ico yok (R1). */
export function adayGorseller(html: string, sayfaUrl: string): Aday[] {
  const svg: Aday[] = []
  const apple: Aday[] = []
  const ikon: Aday[] = []
  const coz = (href: string | undefined) => {
    if (!href) return null
    const r = urlDenetle(href, sayfaUrl)
    if (!r.ok || r.url.pathname.toLowerCase().endsWith('.ico')) return null
    return r.url
  }
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const n = nitelikler(m[0])
    const rel = (n.rel ?? '').toLowerCase().split(/\s+/)
    const url = coz(n.href)
    if (!url) continue
    if (rel.includes('apple-touch-icon') || rel.includes('apple-touch-icon-precomposed')) {
      apple.push({ url: url.href, yontem: 'apple-touch-icon', boyut: enBuyukBoyut(n.sizes) ?? 180 })
    } else if (rel.includes('icon')) {
      const vektor = (n.type ?? '').toLowerCase() === 'image/svg+xml' || url.pathname.toLowerCase().endsWith('.svg')
      const boyut = enBuyukBoyut(n.sizes)
      if (vektor) ikon.push({ url: url.href, yontem: 'icon', boyut: null })
      else if (boyut !== null && boyut >= 128) ikon.push({ url: url.href, yontem: 'icon', boyut })
    }
  }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const n = nitelikler(m[0])
    const url = coz(n.src)
    if (!url || !url.pathname.toLowerCase().endsWith('.svg')) continue
    const ipucu = [n.class, n.id, n.alt, url.pathname].join(' ').toLowerCase()
    if (ipucu.includes('logo') && svg.length < 2) svg.push({ url: url.href, yontem: 'svg', boyut: null })
  }
  apple.sort((a, b) => (b.boyut ?? 0) - (a.boyut ?? 0))
  ikon.sort((a, b) => (a.boyut === null ? -1 : b.boyut === null ? 1 : b.boyut - a.boyut))
  const gorulen = new Set<string>()
  return [...svg, ...apple, ...ikon].filter((a) => !gorulen.has(a.url) && gorulen.add(a.url)).slice(0, 6)
}

// ── Biçim ve SVG ────────────────────────────────────────────────────────────

export type Bicim = 'png' | 'jpeg' | 'webp' | 'svg' | 'gzip' | 'ico' | 'bilinmiyor'

/** Biçim uzantıdan değil, ilk baytlardan anlaşılır. */
export function bicimAlgila(b: Uint8Array): Bicim {
  const es = (dizi: number[], ofset = 0) => dizi.every((v, i) => b[ofset + i] === v)
  if (es([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png'
  if (es([0xff, 0xd8, 0xff])) return 'jpeg'
  if (es([0x52, 0x49, 0x46, 0x46]) && es([0x57, 0x45, 0x42, 0x50], 8)) return 'webp'
  if (es([0x1f, 0x8b])) return 'gzip'
  if (es([0, 0, 1, 0])) return 'ico'
  const bas = new TextDecoder('utf-8', { fatal: false }).decode(b.subarray(0, 2048)).replace(/^\ufeff/, '').trimStart()
  if (bas.startsWith('<') && /<svg[\s>/]/i.test(bas) && !/<html[\s>]/i.test(bas)) return 'svg'
  return 'bilinmiyor'
}

/** SVG izin modeli (spec güvenlik madde 6). Yalnız `#` ile başlayan yerel referanslar geçer. */
export function svgDenetle(metin: string): { ok: true } | { ok: false; neden: string } {
  const s = metin
  if (s.includes('<!')) return { ok: false, neden: '<! (DOCTYPE/ENTITY/yorum/CDATA)' }
  if (/<script/i.test(s)) return { ok: false, neden: '<script' }
  if (/<foreignobject/i.test(s)) return { ok: false, neden: '<foreignObject' }
  if (/<image/i.test(s)) return { ok: false, neden: '<image' }
  if (/@import/i.test(s)) return { ok: false, neden: '@import' }
  if (/(?:^|[\s"'/<])on[a-z]+\s*=/i.test(s)) return { ok: false, neden: 'olay niteliği' }
  if (/url\(\s*(?!['"]?#)/i.test(s)) return { ok: false, neden: 'harici url(' }
  const hrefSayisi = (s.match(/\bhref\s*=/gi) ?? []).length
  const tirnakli = [...s.matchAll(/\bhref\s*=\s*(["'])(.*?)\1/gi)]
  if (tirnakli.length !== hrefSayisi) return { ok: false, neden: 'tırnaksız href' }
  if (tirnakli.some((m) => !m[2]!.trim().startsWith('#'))) return { ok: false, neden: 'yerel olmayan href' }
  return { ok: true }
}

/** 403/429/503 ya da challenge sayfası = engel; yeniden deneme yok, aşılmaz (D19). */
export function engelSayfasiMi(durum: number, govde: string): boolean {
  if (durum === 403 || durum === 429 || durum === 503) return true
  return /cdn-cgi\/challenge-platform|just a moment\.\.\.|cf-chl|g-recaptcha|h-captcha|hcaptcha\.com|captcha-delivery|_incapsula_|px-captcha|attention required/i.test(govde)
}

// ── Şüphe kuralları ─────────────────────────────────────────────────────────

export function kareDegilMi(en: number, boy: number): boolean {
  if (!(en > 0 && boy > 0)) return true
  return Math.max(en, boy) / Math.min(en, boy) > KARE_ORAN_SINIRI
}

const GENEL_SOZCUKLER = new Set([
  'anonim', 'sirketi', 'sirket', 'ortakligi', 'sanayi', 'ticaret', 'san', 'tic', 'ltd', 'inc', 'holding', 'bankasi',
  'turk', 'turkiye', 'tr', 'yatirim', 'ortakl', 've', 'the', 'group', 'grubu', 'gayrimenkul', 'enerji', 'elektrik',
  'elektronik', 'insaat', 'otomotiv', 'gida', 'tekstil', 'madencilik', 'metal', 'com', 'www', 'net', 'org', 'gen',
])

function ascii(s: string): string {
  return s.toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/i̇/g, 'i')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').normalize('NFKD').replace(/[^\x00-\x7f]/g, '')
}

function belirtecler(ad: string): string[] {
  return ascii(ad).split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !GENEL_SOZCUKLER.has(t))
}

/** Basit belirteç karşılaştırması: host etiketleri şirket adı/sembol/baş harflerle hiç uyuşmuyorsa true. */
export function alanAdiUyumsuzMu(host: string, sirketAdi: string | null, sembol: string): boolean {
  const etiketler = host.toLowerCase().split('.').filter((e) => e.length >= 2 && !GENEL_SOZCUKLER.has(e) && !/^(com|net|org|tr|gov|edu|biz|info)$/.test(e))
  const sem = sembol.toLowerCase()
  const adTokenleri = sirketAdi ? belirtecler(sirketAdi) : []
  const tumKelimeler = sirketAdi ? ascii(sirketAdi).split(/[^a-z0-9]+/).filter(Boolean) : []
  const basHarf = tumKelimeler.map((k) => k[0]).join('')
  for (const e of etiketler) {
    if (e.includes(sem) || (e.length >= 3 && sem.startsWith(e))) return false
    if (adTokenleri.some((t) => e.includes(t) || (e.length >= 4 && t.includes(e)))) return false
    if (e.length >= 3 && basHarf.startsWith(e)) return false
  }
  return true
}

/** Yahoo kısa ve uzun adı ortak belirteç taşımıyorsa (unvan değişmiş olabilir) true. */
export function unvanFarkliMi(kisa: string | null | undefined, uzun: string | null | undefined): boolean {
  if (!kisa || !uzun) return false
  const a = new Set(belirtecler(kisa))
  const b = belirtecler(uzun)
  if (a.size === 0 || b.length === 0) return false
  return !b.some((t) => a.has(t))
}

/** Aynı görsel özetini taşıyan semboller: sembol → diğer semboller (sıralı). */
export function hashCakismalari(satirlar: readonly { sembol: string; hash: string }[]): Map<string, string[]> {
  const grup = new Map<string, string[]>()
  for (const s of satirlar) grup.set(s.hash, [...(grup.get(s.hash) ?? []), s.sembol])
  const sonuc = new Map<string, string[]>()
  for (const uyeler of grup.values()) {
    if (uyeler.length < 2) continue
    for (const u of uyeler) sonuc.set(u, uyeler.filter((x) => x !== u).sort())
  }
  return sonuc
}

/** Şirket adının ayırt edici belirteçleri (genel sözcükler atılmış, ASCII, ≥ 3 harf). */
export function adBelirtecleri(ad: string): string[] {
  return belirtecler(ad)
}
