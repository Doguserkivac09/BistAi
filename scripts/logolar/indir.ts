/**
 * Şirket logosu adayı toplayıcı — K3 Faz A0 (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md, Faz A0 +
 * "Güvenlik denetçisi DÜZELT"). Yeniden çalıştırılabilir; bir kez koşar, sonuç gözle onaylanır (R2).
 *
 *   npx tsx scripts/logolar/indir.ts <bos-cikti-dizini> [--yalniz=THYAO,AKBNK]
 *
 * Akış (sembol başına): Yahoo `assetProfile.website` → yalnız hostname → robots.txt → ana sayfa (≤ 2 MB) →
 * adaylar: sitedeki SVG logo, apple-touch-icon, ≥ 128 px ikon (og:image YOK, R1) → görsel (≤ 1 MB, magic byte,
 * SVG izin modeli) → 128 px WebP. Sitede yoksa yalnız `PD-textlogo` kategorili Wikimedia Commons dosyası.
 * 403/429/503/challenge = "yok"; yeniden deneme yok, bot koruması aşılmaz (D19). Semboller arası 1–2 sn bekleme.
 *
 * Çıktı (J2 `dogrula.mjs` denetler): rapor.json · logolar/<SEMBOL>.webp · kontak/kontak-<n>.png
 * `lib/logolar.ts` ve `kontrol.html` burada ÜRETİLMEZ (J2 doğrulanmış listeden üretir).
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import YahooFinance from 'yahoo-finance2'

import { BIST_SYMBOLS } from '../../types'
import { guvenliGetir, robotsOnbellegi } from './ag'
import { kontakSayfasi, webpeDonustur } from './gorsel'
import { raporDogrula } from './dogrula.mjs'
import {
  UA, adBelirtecleri, adayGorseller, alanAdiIndirge, alanAdiUyumsuzMu, engelSayfasiMi, hashCakismalari,
  kareDegilMi, robotsIzinVerirMi, unvanFarkliMi, urlDenetle,
} from './saf'

const HTML_SINIRI = 2 * 1024 * 1024
const GORSEL_SINIRI = 1024 * 1024
const SURE_SINIRI_MS = 55 * 60 * 1000 // iş akışı 60 dk; kalan süre çıktı yazmaya
const YAHOO_ART_ARDA_HATA = 25
const WIKI_HOSTLARI = new Set(['commons.wikimedia.org', 'upload.wikimedia.org'])

type Yontem = 'svg' | 'apple-touch-icon' | 'icon' | 'wikimedia' | 'yok'
interface Satir {
  sembol: string; alanAdi?: string; sirket?: string; kaynakUrl?: string; yontem: Yontem
  boyut?: { en: number; boy: number; bayt: number }; tarih: string; supheli?: string[]; neden?: string
}
interface Bulunan { satir: Satir; webp?: Buffer; hash?: string }

const yahoo = new YahooFinance({ suppressNotices: ['yahooSurvey'], validation: { logErrors: false, logOptionsErrors: false } })
const robots = robotsOnbellegi((metin, yol) => robotsIzinVerirMi(metin, UA, yol))
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms))
const metinSiniri = (s: unknown, n: number) => (typeof s === 'string' && s.trim() ? s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').trim().slice(0, n) : undefined)

async function gorselIndir(url: string): Promise<{ webp: Buffer; en: number; boy: number; url: string } | { neden: string }> {
  const s = await guvenliGetir(url, { enCokBayt: GORSEL_SINIRI, kabul: 'image/svg+xml,image/png,image/webp,image/jpeg;q=0.8', izinVar: robots.izinVar })
  if (s.tur !== 'tamam') return { neden: s.tur === 'durum' ? `http ${s.durum}` : `${s.neden}: ${s.ayrinti}` }
  const d = await webpeDonustur(s.govde)
  if (!d.ok) return { neden: d.neden }
  return { webp: d.webp, en: d.en, boy: d.boy, url: s.url }
}

/** Yalnız `Category:PD textlogo` üyesi ve başlığı şirket adı belirteci taşıyan Commons dosyası. */
async function wikimediaAdayi(sirket: string): Promise<string | null> {
  const belirtec = adBelirtecleri(sirket).filter((t) => t.length >= 4)
  if (belirtec.length === 0) return null
  const arama = `${belirtec.slice(0, 2).join(' ')} logo incategory:"PD textlogo"`
  const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=5` +
    `&gsrsearch=${encodeURIComponent(arama)}&prop=categories%7Cimageinfo&clcategories=Category:PD_textlogo&iiprop=url%7Cmime`
  const s = await guvenliGetir(api, { enCokBayt: 256 * 1024, kabul: 'application/json', izinVar: robots.izinVar })
  if (s.tur !== 'tamam') return null
  let veri: { query?: { pages?: Record<string, { title?: string; categories?: { title?: string }[]; imageinfo?: { url?: string; mime?: string }[] }> } }
  try { veri = JSON.parse(s.govde.toString('utf8')) } catch (e) { console.warn(`wikimedia JSON: ${(e as Error).message}`); return null }
  for (const sayfa of Object.values(veri.query?.pages ?? {})) {
    const pd = (sayfa.categories ?? []).some((c) => c.title === 'Category:PD textlogo')
    const baslik = (sayfa.title ?? '').toLocaleLowerCase('tr')
    const bilgi = sayfa.imageinfo?.[0]
    const u = bilgi?.url ? urlDenetle(bilgi.url) : null
    if (!pd || !u?.ok || !WIKI_HOSTLARI.has(u.url.hostname)) continue
    if (!/^image\/(svg\+xml|png|jpeg|webp)$/.test(bilgi?.mime ?? '')) continue
    if (belirtec.some((t) => baslik.includes(t))) return u.url.href
  }
  return null
}

async function sembolIsle(sembol: string): Promise<Bulunan & { yahooHatasi?: boolean }> {
  const tarih = new Date().toISOString()
  let website: unknown
  let kisa: string | undefined
  let uzun: string | undefined
  try {
    const q = await yahoo.quoteSummary(`${sembol}.IS`, { modules: ['assetProfile', 'price'] })
    website = q.assetProfile?.website
    kisa = metinSiniri(q.price?.shortName, 160)
    uzun = metinSiniri(q.price?.longName, 160)
  } catch (e) {
    console.warn(`${sembol}: Yahoo hatası: ${(e as Error).message.slice(0, 120)}`)
    return { satir: { sembol, yontem: 'yok', neden: 'yahoo-hata', tarih }, yahooHatasi: true }
  }
  const sirket = uzun ?? kisa
  const temel: Pick<Satir, 'sembol' | 'sirket' | 'tarih'> = { sembol, tarih, ...(sirket ? { sirket } : {}) }
  const supheli: string[] = []
  if (unvanFarkliMi(kisa, uzun)) supheli.push('unvan-farkli')
  const yok = (neden: string, alanAdi?: string): Bulunan => ({ satir: { ...temel, ...(alanAdi ? { alanAdi } : {}), yontem: 'yok', neden } })

  if (website === undefined || website === null || website === '') return yok('website-yok')
  const host = alanAdiIndirge(website)
  if (!host) return yok('alan-adi-gecersiz')
  if (alanAdiUyumsuzMu(host, sirket ?? null, sembol)) supheli.push('alan-adi-uyumsuz')

  const bulundu = (yontem: Yontem, g: { webp: Buffer; en: number; boy: number; url: string }): Bulunan => {
    const s = [...supheli]
    if (kareDegilMi(g.en, g.boy)) s.push('kare-degil')
    return {
      satir: { ...temel, alanAdi: host, kaynakUrl: g.url, yontem, boyut: { en: g.en, boy: g.boy, bayt: g.webp.length }, ...(s.length ? { supheli: s } : {}) },
      webp: g.webp,
      hash: createHash('sha256').update(g.webp).digest('hex'),
    }
  }

  let sitedeNeden = 'aday-yok'
  if (!(await robots.okunabildiMi(host))) sitedeNeden = 'robots-okunamadi'
  else {
    const sayfa = await guvenliGetir(`https://${host}/`, { enCokBayt: HTML_SINIRI, kabul: 'text/html', izinVar: robots.izinVar })
    if (sayfa.tur === 'hata') sitedeNeden = sayfa.neden === 'robots' ? 'robots' : 'ag-hata'
    else if (sayfa.tur === 'durum') sitedeNeden = engelSayfasiMi(sayfa.durum, '') ? 'engel' : 'http-hata'
    else {
      const html = sayfa.govde.toString('utf8')
      if (engelSayfasiMi(sayfa.durum, html)) sitedeNeden = 'engel'
      else {
        const adaylar = adayGorseller(html, sayfa.url)
        if (adaylar.length) sitedeNeden = 'gorsel-gecersiz'
        for (const a of adaylar) {
          const g = await gorselIndir(a.url)
          if ('webp' in g) return bulundu(a.yontem, g)
          console.warn(`${sembol}: ${a.yontem} ${a.url.slice(0, 120)} → ${g.neden}`)
        }
      }
    }
  }
  if (sirket && sitedeNeden !== 'engel') {
    const w = await wikimediaAdayi(sirket)
    if (w) {
      const g = await gorselIndir(w)
      if ('webp' in g) return bulundu('wikimedia', g)
    }
  }
  return yok(sitedeNeden, host)
}

function bist30Sirasi(): string[] {
  const yol = join(process.cwd(), 'scripts/logolar/bist30.json')
  if (!existsSync(yol)) return []
  const v = JSON.parse(readFileSync(yol, 'utf8')) as { semboller?: unknown }
  return Array.isArray(v.semboller) ? v.semboller.filter((s): s is string => typeof s === 'string') : []
}

async function main(): Promise<void> {
  const cikti = process.argv[2]
  if (!cikti || cikti.startsWith('--')) {
    console.error('kullanım: npx tsx scripts/logolar/indir.ts <bos-cikti-dizini> [--yalniz=THYAO,AKBNK]')
    process.exit(2)
  }
  if (existsSync(cikti) && readdirSync(cikti).length > 0) throw new Error(`çıktı dizini boş değil: ${cikti}`)
  const yalnizArg = process.argv.find((a) => a.startsWith('--yalniz='))
  const bist = new Set<string>(BIST_SYMBOLS)
  const semboller = yalnizArg ? yalnizArg.slice(9).split(',').filter((s) => bist.has(s)) : [...BIST_SYMBOLS]
  const baslangic = Date.now()
  const sonuclar: Bulunan[] = []
  let artArdaYahoo = 0
  for (const [i, sembol] of semboller.entries()) {
    if (Date.now() - baslangic > SURE_SINIRI_MS) {
      sonuclar.push({ satir: { sembol, yontem: 'yok', neden: 'sure-doldu', tarih: new Date().toISOString() } })
      continue
    }
    const r = await sembolIsle(sembol)
    artArdaYahoo = r.yahooHatasi ? artArdaYahoo + 1 : 0
    if (artArdaYahoo >= YAHOO_ART_ARDA_HATA && sonuclar.every((x) => x.satir.neden === 'yahoo-hata')) {
      throw new Error(`Yahoo art arda ${artArdaYahoo} kez yanıt vermedi (runner IP engeli olabilir). Yedek yol: yerel koşu (spec R3).`)
    }
    sonuclar.push({ satir: r.satir, webp: r.webp, hash: r.hash })
    console.log(`[${i + 1}/${semboller.length}] ${sembol}: ${r.satir.yontem}${r.satir.neden ? ` (${r.satir.neden})` : ''}`)
    await bekle(1000 + Math.floor(Math.random() * 1000))
  }

  const cakisma = hashCakismalari(sonuclar.filter((s) => s.hash).map((s) => ({ sembol: s.satir.sembol, hash: s.hash! })))
  for (const s of sonuclar) {
    if (!cakisma.has(s.satir.sembol)) continue
    s.satir.supheli = [...new Set([...(s.satir.supheli ?? []), 'ayni-gorsel'])]
  }
  const rapor = { surum: 1, uretildi: new Date().toISOString(), satirlar: sonuclar.map((s) => s.satir) }
  const denetim = raporDogrula(rapor, bist)
  if (!denetim.ok) throw new Error(`rapor kendi denetiminden geçmedi:\n${(denetim.hatalar ?? []).slice(0, 50).join('\n')}`)

  mkdirSync(join(cikti, 'logolar'), { recursive: true })
  mkdirSync(join(cikti, 'kontak'), { recursive: true })
  const logolu = sonuclar.filter((s) => s.webp)
  for (const s of logolu) writeFileSync(join(cikti, 'logolar', `${s.satir.sembol}.webp`), s.webp!)
  writeFileSync(join(cikti, 'rapor.json'), `${JSON.stringify(denetim.rapor, null, 2)}\n`)

  const oncelik = new Map(bist30Sirasi().map((s, i) => [s, i]))
  const sirali = [...logolu].sort((a, b) =>
    (oncelik.get(a.satir.sembol) ?? 1e3) - (oncelik.get(b.satir.sembol) ?? 1e3) ||
    Number(!a.satir.supheli) - Number(!b.satir.supheli) || a.satir.sembol.localeCompare(b.satir.sembol))
  for (let p = 0; p * 100 < sirali.length; p++) {
    const dilim = sirali.slice(p * 100, p * 100 + 100)
    const png = await kontakSayfasi(dilim.map((s) => ({ sembol: s.satir.sembol, alanAdi: s.satir.alanAdi ?? '', webp: s.webp!, supheli: !!s.satir.supheli })))
    writeFileSync(join(cikti, 'kontak', `kontak-${p + 1}.png`), png)
  }
  console.log(`Bitti: ${logolu.length} / ${semboller.length} logolu (kapsama %${((100 * logolu.length) / Math.max(1, semboller.length)).toFixed(1)}); ${Math.round((Date.now() - baslangic) / 60000)} dk.`)
}

main().catch((e: unknown) => {
  console.error((e as Error).message)
  process.exit(1)
})
