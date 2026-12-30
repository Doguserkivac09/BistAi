/**
 * Logo toplayıcının ağ katmanı (spec "Güvenlik denetçisi DÜZELT" madde 7). Testsiz (ağ); kararlar saf.ts'te testli.
 *
 * SSRF: bağlantı `node:https` ile; `lookup` her çözümde TÜM adresleri denetler, biri bile engelliyse reddeder
 * ve bağlantıyı denetlenen adrese sabitler (DNS rebinding: ikinci çözüm yok). Bağlanınca soketin uzak adresi
 * yeniden denetlenir. Yönlendirme elle (en çok 3), her adımda şema/host/IP ve robots.txt yeniden denetlenir.
 * Yalnız https, 10 sn toplam zaman aşımı, boyut sınırında akış kesilir, sıkıştırma istenmez.
 * Not: spec undici `Agent` diyor; undici bu depoda bağımlılık değil (package.json değişmez), aynı güvence
 * `https.request({ lookup })` ile sağlanır.
 */

import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { request, type RequestOptions } from 'node:https'
import type { LookupFunction } from 'node:net'

import { UA, ipEngelliMi, urlDenetle } from './saf'

export const ZAMAN_ASIMI_MS = 10_000
export const EN_COK_YONLENDIRME = 3

export type GetirSonucu =
  | { tur: 'tamam'; durum: number; govde: Buffer; url: string; turIcerik: string }
  | { tur: 'durum'; durum: number; url: string }
  | { tur: 'hata'; neden: 'robots' | 'url' | 'ag' | 'boyut' | 'yonlendirme'; ayrinti: string; url: string }

/** Tüm adresleri denetleyen, ilk geçerli adrese sabitleyen lookup. */
export const guvenliLookup: LookupFunction = (host, secenek, geri) => {
  dnsLookup(host, { all: true, verbatim: true }, (hata, adresler: LookupAddress[]) => {
    if (hata) return geri(hata, '', 0)
    const engelli = adresler.find((a) => ipEngelliMi(a.address))
    if (adresler.length === 0 || engelli) {
      const e = Object.assign(new Error(`engelli adres: ${host} → ${engelli?.address ?? 'yok'}`), { code: 'EENGEL' })
      return geri(e, '', 0)
    }
    const secilen = adresler[0]!
    if ((secenek as { all?: boolean }).all) {
      ;(geri as unknown as (e: null, a: LookupAddress[]) => void)(null, [secilen])
    } else {
      geri(null, secilen.address, secilen.family)
    }
  })
}

function tekIstek(url: URL, enCokBayt: number, kabul: string, bitis: number): Promise<GetirSonucu> {
  return new Promise((coz) => {
    const kalan = bitis - Date.now()
    if (kalan <= 0) return coz({ tur: 'hata', neden: 'ag', ayrinti: 'zaman aşımı', url: url.href })
    const secenek: RequestOptions = {
      method: 'GET',
      hostname: url.hostname,
      path: `${url.pathname}${url.search}`,
      port: 443,
      lookup: guvenliLookup,
      headers: { 'user-agent': UA, accept: kabul, 'accept-encoding': 'identity' },
      timeout: kalan,
      agent: false,
    }
    let bitti = false
    const son = (s: GetirSonucu) => { if (!bitti) { bitti = true; clearTimeout(sayac); coz(s) } }
    const istek = request(secenek, (yanit) => {
      const uzak = yanit.socket.remoteAddress ?? ''
      if (ipEngelliMi(uzak.replace(/^::ffff:(?=\d+\.)/, ''))) {
        yanit.destroy()
        return son({ tur: 'hata', neden: 'ag', ayrinti: `engelli uzak adres ${uzak}`, url: url.href })
      }
      const durum = yanit.statusCode ?? 0
      if (durum >= 300 && durum < 400) {
        yanit.resume()
        const yer = yanit.headers.location
        return son({ tur: 'durum', durum, url: typeof yer === 'string' ? yer : '' })
      }
      if (durum !== 200) { yanit.resume(); return son({ tur: 'durum', durum, url: url.href }) }
      const beyan = Number(yanit.headers['content-length'] ?? 0)
      if (beyan > enCokBayt) { yanit.destroy(); return son({ tur: 'hata', neden: 'boyut', ayrinti: `${beyan}`, url: url.href }) }
      const parcalar: Buffer[] = []
      let toplam = 0
      yanit.on('data', (p: Buffer) => {
        toplam += p.length
        if (toplam > enCokBayt) {
          yanit.destroy()
          son({ tur: 'hata', neden: 'boyut', ayrinti: `> ${enCokBayt}`, url: url.href })
          return
        }
        parcalar.push(p)
      })
      yanit.on('end', () => son({ tur: 'tamam', durum, govde: Buffer.concat(parcalar), url: url.href, turIcerik: String(yanit.headers['content-type'] ?? '') }))
      yanit.on('error', (e) => son({ tur: 'hata', neden: 'ag', ayrinti: e.message, url: url.href }))
    })
    const sayac = setTimeout(() => { istek.destroy(new Error('zaman aşımı')) }, kalan)
    istek.on('timeout', () => istek.destroy(new Error('zaman aşımı')))
    istek.on('error', (e) => son({ tur: 'hata', neden: 'ag', ayrinti: e.message, url: url.href }))
    istek.end()
  })
}

/**
 * Güvenli GET: her adımda URL denetimi + `izinVar(url)` (robots.txt) + elle yönlendirme.
 * 200 dışındaki son durum `{ tur: 'durum' }` olarak döner; yeniden deneme yapılmaz.
 */
export async function guvenliGetir(
  hamUrl: string,
  secenek: { enCokBayt: number; kabul: string; izinVar: (url: URL) => Promise<boolean> },
): Promise<GetirSonucu> {
  const bitis = Date.now() + ZAMAN_ASIMI_MS
  let simdiki = hamUrl
  for (let adim = 0; adim <= EN_COK_YONLENDIRME; adim++) {
    const d = urlDenetle(simdiki)
    if (!d.ok) return { tur: 'hata', neden: 'url', ayrinti: d.neden, url: simdiki.slice(0, 300) }
    if (!(await secenek.izinVar(d.url))) return { tur: 'hata', neden: 'robots', ayrinti: 'robots.txt izin vermiyor', url: d.url.href }
    const s = await tekIstek(d.url, secenek.enCokBayt, secenek.kabul, bitis)
    if (s.tur === 'durum' && s.durum >= 300 && s.durum < 400) {
      if (!s.url) return { tur: 'hata', neden: 'yonlendirme', ayrinti: 'Location yok', url: d.url.href }
      const sonraki = urlDenetle(s.url, d.url.href)
      if (!sonraki.ok) return { tur: 'hata', neden: 'url', ayrinti: `yönlendirme: ${sonraki.neden}`, url: d.url.href }
      simdiki = sonraki.url.href
      continue
    }
    return s
  }
  return { tur: 'hata', neden: 'yonlendirme', ayrinti: `> ${EN_COK_YONLENDIRME} yönlendirme`, url: simdiki.slice(0, 300) }
}

/** robots.txt okuyucu (host başına önbellekli). 404/410 → her şey serbest; başka hata/engel → kapalı (temkinli). */
export function robotsOnbellegi(izinVerirMi: (robots: string, yol: string) => boolean) {
  const kayit = new Map<string, Promise<string | null>>()
  const oku = (host: string) => {
    let p = kayit.get(host)
    if (!p) {
      p = (async () => {
        const s = await guvenliGetir(`https://${host}/robots.txt`, { enCokBayt: 512 * 1024, kabul: 'text/plain', izinVar: async () => true })
        if (s.tur === 'tamam') return s.govde.toString('utf8')
        if (s.tur === 'durum' && (s.durum === 404 || s.durum === 410)) return ''
        return null
      })()
      kayit.set(host, p)
    }
    return p
  }
  const izinVar = async (url: URL): Promise<boolean> => {
    if (url.pathname === '/robots.txt') return true
    const metin = await oku(url.hostname)
    if (metin === null) return false
    return izinVerirMi(metin, `${url.pathname}${url.search}`)
  }
  /** robots.txt okunabildi mi (null = okunamadı/engel → o host için hiçbir şey indirilmez). */
  const okunabildiMi = async (host: string) => (await oku(host)) !== null
  return { izinVar, okunabildiMi }
}
