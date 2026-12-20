/**
 * Dünya Gündemi — Faz 0 kaynak sondası (spec: docs/specs/2026-12-20-dunya-gundemi.md, "Fazlar" Faz 0 / Y10).
 *
 * Amaç: aday kaynakların BUGÜN gerçekten çalıştığını ve ne döndürdüğünü ölçmek; ayrıştırıcılar
 * yalnız buradan kaydedilen gerçek yanıtlarla (fixture) yazılır. Ürün kodu değildir, sır kullanmaz,
 * hiçbir veritabanına yazmaz. GitHub Actions'ta çalışır (.github/workflows/dunya-kaynak-sonda.yml).
 *
 * Çıktı: <cikti>/ozet.json (kaynak/varyant başına HTTP kodu, öğe sayısı, kaynak kimliği ve dil dağılımı)
 *        <cikti>/ham/*.{json,xml} (ham yanıtlar, boyut tavanlı)
 *
 * Kullanım: npx tsx scripts/dunya-kaynak-sonda.ts [cikti-klasoru]
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync, inflateRawSync } from 'node:zlib'
import { createHash } from 'node:crypto'

const CIKTI = process.argv[2] ?? 'dunya-sonda'
const HAM = join(CIKTI, 'ham')
const UA = 'Mozilla/5.0 (compatible; BistAI-kaynak-sonda/1.0)'
const ZAMAN_ASIMI_MS = 15_000
const BOYUT_TAVANI = 2 * 1024 * 1024
const GDELT_BEKLEME_MS = Number(process.env.GDELT_BEKLEME_MS ?? 20_000)
// Artifact'ı indiremeyen ortamlar için ham yanıtı iş loguna da yazar (fixture kaynağı). Tavan: yanıt başına 60 KB.
const LOGA_HAM = process.env.LOGA_HAM === '1'
const LOG_HAM_TAVAN = 60_000

function hamLogla(ad: string, govde: string) {
  if (!LOGA_HAM) return
  console.log(`<<<HAM ${ad} bayt=${govde.length}>>>`)
  console.log(govde.slice(0, LOG_HAM_TAVAN))
  console.log(`<<<HAM-SON ${ad}>>>`)
}

// Spec "Kaynak izin listesi" taslağı — sondada yalnız dağılımı raporlamak için.
const IZINLI: Record<string, string[]> = {
  reuters: ['reuters.com'], ap: ['apnews.com'], afp: ['afp.com'], bbc: ['bbc.com', 'bbc.co.uk'],
  ft: ['ft.com'], bloomberg: ['bloomberg.com'], aa: ['aa.com.tr'], trt: ['trthaber.com'],
  dunya: ['dunya.com'], bloomberght: ['bloomberght.com'],
}

function kaynakKimligi(host: string): string | null {
  const h = host.toLowerCase().replace(/\.$/, '')
  for (const [kimlik, alanlar] of Object.entries(IZINLI)) {
    if (alanlar.some((a) => h === a || h.endsWith('.' + a))) return kimlik
  }
  return null
}

interface Sonuc {
  ad: string
  url: string
  http: number | null
  hata: string | null
  bayt: number
  ogeSayisi: number | null
  turkceOge?: number
  izinliOge?: number
  kaynakKimlikleri?: Record<string, number>
  diller?: Record<string, number>
  ulkeler?: Record<string, number>
  ilkAlanAdlari?: Record<string, number>
  seendateOrnek?: string[]
  not?: string
}

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function getir(url: string): Promise<{ http: number | null; govde: string; hata: string | null }> {
  try {
    const yanit = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: '*/*' },
      signal: AbortSignal.timeout(ZAMAN_ASIMI_MS),
      redirect: 'follow',
    })
    const tampon = Buffer.from(await yanit.arrayBuffer())
    const govde = tampon.subarray(0, BOYUT_TAVANI).toString('utf8')
    return { http: yanit.status, govde, hata: tampon.length > BOYUT_TAVANI ? 'boyut tavanı aşıldı (kırpıldı)' : null }
  } catch (e) {
    return { http: null, govde: '', hata: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }
  }
}

function say(sayac: Record<string, number>, anahtar: string) {
  sayac[anahtar] = (sayac[anahtar] ?? 0) + 1
}

function ilkN(sayac: Record<string, number>, n: number): Record<string, number> {
  return Object.fromEntries(Object.entries(sayac).sort((a, b) => b[1] - a[1]).slice(0, n))
}

function dosyaAdi(ad: string, uzanti: string) {
  return join(HAM, ad.replace(/[^a-z0-9_-]+/gi, '_') + '.' + uzanti)
}

// ── GDELT DOC 2.0 ────────────────────────────────────────────────────────────
// SONDA_TEMALAR=hurmuz,fed gibi virgüllü liste ile daraltılabilir (oran sınırı denemeleri için).
const TUM_TEMALAR: Record<string, string> = {
  hurmuz: '(Hormuz OR "Strait of Hormuz" OR Hürmüz)',
  fed: '("Federal Reserve" OR Powell OR "Fed faiz")',
  opec: '(OPEC OR "oil supply" OR petrol)',
  ukrayna: '(Ukraine OR Ukrayna) (Russia OR Rusya)',
  gumruk: '(tariff OR tariffs OR gümrük) (China OR Çin OR "United States")',
}
const SECILI = (process.env.SONDA_TEMALAR ?? '').split(',').filter(Boolean)
const TEMALAR = SECILI.length ? Object.fromEntries(Object.entries(TUM_TEMALAR).filter(([k]) => SECILI.includes(k))) : TUM_TEMALAR
const VARYANTLAR: Record<string, string> = {
  genel: '',
  tr_dil: ' sourcelang:turkish',
  tr_ulke: ' sourcecountry:TU',
}

async function gdelt(ad: string, sorgu: string): Promise<Sonuc> {
  const url =
    'https://api.gdeltproject.org/api/v2/doc/doc?' +
    new URLSearchParams({ query: sorgu, mode: 'artlist', format: 'json', maxrecords: '75', timespan: '3d', sort: 'datedesc' })
  const { http, govde, hata } = await getir(url)
  writeFileSync(dosyaAdi(ad, 'json'), govde)
  hamLogla(ad, govde)
  const s: Sonuc = { ad, url, http, hata, bayt: govde.length, ogeSayisi: null }
  if (http !== 200) return s
  try {
    const veri = JSON.parse(govde) as { articles?: Array<Record<string, string>> }
    const makaleler = veri.articles ?? []
    const kimlikler: Record<string, number> = {}
    const diller: Record<string, number> = {}
    const ulkeler: Record<string, number> = {}
    const alanlar: Record<string, number> = {}
    let izinli = 0
    let turkce = 0
    for (const m of makaleler) {
      let host = ''
      try { host = new URL(m.url).hostname } catch { host = '(geçersiz url)' }
      say(alanlar, host)
      const k = kaynakKimligi(host)
      if (k) { izinli++; say(kimlikler, k) }
      say(diller, m.language ?? '(yok)')
      say(ulkeler, m.sourcecountry ?? '(yok)')
      if ((m.language ?? '').toLowerCase() === 'turkish') turkce++
    }
    Object.assign(s, {
      ogeSayisi: makaleler.length,
      turkceOge: turkce,
      izinliOge: izinli,
      kaynakKimlikleri: kimlikler,
      diller,
      ulkeler: ilkN(ulkeler, 8),
      ilkAlanAdlari: ilkN(alanlar, 12),
      seendateOrnek: makaleler.slice(0, 3).map((m) => m.seendate),
    })
  } catch (e) {
    s.hata = `JSON ayrıştırılamadı: ${e instanceof Error ? e.message : e} · ilk 200: ${govde.slice(0, 200)}`
  }
  return s
}

// ── RSS (BBC) ────────────────────────────────────────────────────────────────
/** Ayrıştırıcı fixture'ı: akış başlığı + ilk 3 öğe (item/entry) tam + kapanış etiketleri. */
function fixtureKes(govde: string): string {
  const re = /<(item|entry)[\s>][\s\S]*?<\/\1>/g
  const ogeler = [...govde.matchAll(re)]
  if (ogeler.length === 0) return govde.slice(0, 3000)
  const bas = govde.slice(0, ogeler[0].index)
  const son = ogeler[ogeler.length - 1]
  const kapanis = govde.slice(son.index! + son[0].length)
  return bas + ogeler.slice(0, 3).map((m) => m[0]).join('\n') + kapanis
}

async function rss(ad: string, url: string): Promise<Sonuc> {
  const { http, govde, hata } = await getir(url)
  writeFileSync(dosyaAdi(ad, 'xml'), govde)
  if (process.env.SONDA_SADECE_RSS === '1') hamLogla(ad, fixtureKes(govde))
  else hamLogla(ad, govde)
  const s: Sonuc = { ad, url, http, hata, bayt: govde.length, ogeSayisi: null }
  if (http === 200) {
    s.ogeSayisi = (govde.match(/<item[\s>]/g) ?? []).length || (govde.match(/<entry[\s>]/g) ?? []).length
    s.seendateOrnek = [...govde.matchAll(/<(?:pubDate|updated|dc:date)>([^<]+)<\/(?:pubDate|updated|dc:date)>/g)].slice(0, 3).map((m) => m[1])
    const basliklar = [...govde.matchAll(/<title>(?:<!\[CDATA\[)?([^<\]]*)/g)].slice(1, 4).map((m) => m[1].trim())
    s.not = `ilk başlıklar: ${JSON.stringify(basliklar)} · tarih örnek: ${JSON.stringify(s.seendateOrnek)}`
  }
  return s
}

// ── Yahoo: XU100, USDTRY ve resmi sektör endeksleri (açık soru 4) ─────────────
const YAHOO = ['XU100.IS', 'USDTRY=X', 'BZ=F', 'XBANK.IS', 'XULAS.IS', 'XUSIN.IS', 'XELKT.IS', 'XGIDA.IS', 'XHOLD.IS', 'XUTEK.IS', 'XKMYA.IS', 'XMANA.IS', 'XGMYO.IS', 'XTRZM.IS']

async function yahoo(sembol: string): Promise<Sonuc> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sembol)}?range=1mo&interval=1d`
  const { http, govde, hata } = await getir(url)
  writeFileSync(dosyaAdi('yahoo_' + sembol, 'json'), govde)
  if (['XU100.IS', 'USDTRY=X', 'XBANK.IS'].includes(sembol)) hamLogla('yahoo_' + sembol, govde)
  const s: Sonuc = { ad: 'yahoo_' + sembol, url, http, hata, bayt: govde.length, ogeSayisi: null }
  if (http !== 200) return s
  try {
    const veri = JSON.parse(govde)
    const r = veri?.chart?.result?.[0]
    const ts: number[] = r?.timestamp ?? []
    const kapanis: Array<number | null> = r?.indicators?.quote?.[0]?.close ?? []
    const hacim: Array<number | null> = r?.indicators?.quote?.[0]?.volume ?? []
    s.ogeSayisi = ts.length
    s.seendateOrnek = ts.slice(-3).map((t) => new Date(t * 1000).toISOString())
    s.not = `son kapanış=${kapanis.at(-1) ?? 'yok'} · null kapanış=${kapanis.filter((c) => c == null).length} · ` +
      `sıfır/boş hacim=${hacim.filter((v) => !v).length} · exchangeTimezone=${r?.meta?.exchangeTimezoneName ?? '?'}`
  } catch (e) {
    s.hata = `JSON ayrıştırılamadı: ${e instanceof Error ? e.message : e}`
  }
  return s
}

// ── GDELT GKG 15 dakikalık ham dosya incelemesi (DOC API 429 verince alternatif) ──
/** Tek girdili zip'i merkezi dizinden (EOCD) okuyup açar. */
function zipAc(buf: Buffer): Buffer {
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('EOCD yok')
  const cd = buf.readUInt32LE(eocd + 16)
  if (buf.readUInt32LE(cd) !== 0x02014b50) throw new Error('merkezi dizin yok')
  const yontem = buf.readUInt16LE(cd + 10)
  const sikisik = buf.readUInt32LE(cd + 20)
  const yerel = buf.readUInt32LE(cd + 42)
  const veri = yerel + 30 + buf.readUInt16LE(yerel + 26) + buf.readUInt16LE(yerel + 28)
  const parca = buf.subarray(veri, veri + sikisik)
  return yontem === 0 ? parca : inflateRawSync(parca)
}

function hostOf(u: string): string {
  try { return new URL(u).hostname } catch { return '' }
}

async function gkgIncele(ad: string, dizinUrl: string): Promise<Sonuc> {
  const d = await getir(dizinUrl)
  const gkgUrl = d.govde.split('\n').map((l) => l.trim().split(' ')[2]).find((u) => u?.endsWith('.gkg.csv.zip'))
  const s: Sonuc = { ad, url: gkgUrl ?? dizinUrl, http: d.http, hata: d.hata, bayt: 0, ogeSayisi: null }
  if (!gkgUrl) { s.hata = s.hata ?? 'gkg url yok'; return s }
  try {
    const y = await fetch(gkgUrl, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60_000) })
    s.http = y.status
    const zip = Buffer.from(await y.arrayBuffer())
    s.bayt = zip.length
    const t0 = Date.now()
    const metin = zipAc(zip).toString('utf8')
    const satirlar = metin.split('\n').filter(Boolean)
    s.ogeSayisi = satirlar.length
    const kaynak: Record<string, number> = {}, trKaynak: Record<string, number> = {}, kimlik: Record<string, number> = {}
    const dil: Record<string, number> = {}, tema: Record<string, number> = {}
    let baslikli = 0, hurmuz = 0, turkiye = 0, alanSayisiHatali = 0
    const ornekTr: string[] = [], ornekIzinli: string[] = []
    for (const satir of satirlar) {
      const f = satir.split('\t')
      if (f.length !== 27) { alanSayisiHatali++; continue }
      const url = f[4], host = hostOf(url)
      say(kaynak, f[3])
      const baslik = /<PAGE_TITLE>(.*?)<\/PAGE_TITLE>/.exec(f[26])?.[1]?.trim()
      if (baslik) baslikli++
      const k = kaynakKimligi(host)
      if (k) { say(kimlik, k); if (ornekIzinli.length < 10) ornekIzinli.push(`${k} | ${f[1]} | ${baslik ?? '(başlıksız)'} | ${url}`) }
      if (host.endsWith('.tr')) { say(trKaynak, f[3]); if (ornekTr.length < 10) ornekTr.push(`${f[3]} | ${baslik ?? '(başlıksız)'}`) }
      say(dil, /srclc:(\w+)/.exec(f[25])?.[1] ?? 'eng(yok)')
      for (const t of new Set(f[7].split(';').filter(Boolean))) say(tema, t)
      if (/hormuz/i.test(f[10])) hurmuz++
      if (/#TU#/.test(f[10]) || /\bTurkey\b/.test(f[10])) turkiye++
    }
    s.kaynakKimlikleri = kimlik
    s.diller = ilkN(dil, 10)
    s.ilkAlanAdlari = ilkN(kaynak, 15)
    s.not = `açma+ayrıştırma ${Date.now() - t0} ms · açık ${metin.length} bayt · başlıklı ${baslikli} · alan sayısı≠27: ${alanSayisiHatali} · Hürmüz konumlu ${hurmuz} · Türkiye konumlu ${turkiye} · .tr kaynak ${Object.values(trKaynak).reduce((a, b) => a + b, 0)}`
    console.log(`${ad} TR kaynaklar: ${JSON.stringify(ilkN(trKaynak, 15))}`)
    console.log(`${ad} ilk temalar: ${JSON.stringify(ilkN(tema, 25))}`)
    console.log(`${ad} örnek TR:\n  ` + ornekTr.join('\n  '))
    console.log(`${ad} örnek izinli:\n  ` + ornekIzinli.join('\n  '))
    hamLogla(ad + '_ilk3satir', satirlar.slice(0, 3).map((x) => x.slice(0, 4000)).join('\n'))
  } catch (e) {
    s.hata = e instanceof Error ? `${e.name}: ${e.message}` : String(e)
  }
  return s
}

// Faz 0 tur 4: doğrudan RSS adayları (GDELT yerine). Lisans/kullanım koşulları ayrıca okunur; burada yalnız erişim.
const RSS_ADAYLARI: [string, string][] = [
  ['aa_guncel', 'https://www.aa.com.tr/tr/rss/default?cat=guncel'],
  ['aa_ekonomi', 'https://www.aa.com.tr/tr/rss/default?cat=ekonomi'],
  ['aa_dunya', 'https://www.aa.com.tr/tr/rss/default?cat=dunya'],
  ['aa_en_economy', 'https://www.aa.com.tr/en/rss/default?cat=economy'],
  ['trt_manset', 'https://www.trthaber.com/manset_articles.rss'],
  ['trt_ekonomi', 'https://www.trthaber.com/ekonomi_articles.rss'],
  ['trt_dunya', 'https://www.trthaber.com/dunya_articles.rss'],
  ['bloomberght', 'https://www.bloomberght.com/rss'],
  ['dunya_gazetesi', 'https://www.dunya.com/rss'],
  ['dw_tr', 'https://rss.dw.com/rdf/rss-tur-all'],
  ['dw_en_business', 'https://rss.dw.com/rdf/rss-en-bus'],
  ['bbc_turkce', 'https://feeds.bbci.co.uk/turkce/rss.xml'],
  ['bbc_world', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
  ['bbc_business', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
  ['aljazeera', 'https://www.aljazeera.com/xml/rss/all.xml'],
  ['guardian_business', 'https://www.theguardian.com/uk/business/rss'],
  ['cnbc_world', 'https://www.cnbc.com/id/100727362/device/rss/rss.html'],
  ['france24_en', 'https://www.france24.com/en/rss'],
  ['euronews_tr', 'https://tr.euronews.com/rss'],
  ['fed_press', 'https://www.federalreserve.gov/feeds/press_all.xml'],
  ['ecb_press', 'https://www.ecb.europa.eu/rss/press.html'],
]

async function sadeceRss() {
  mkdirSync(HAM, { recursive: true })
  const sonuclar: Sonuc[] = []
  for (const [ad, url] of RSS_ADAYLARI) {
    const s = await rss(ad, url)
    sonuclar.push(s)
    console.log(`${s.ad}: http=${s.http} öğe=${s.ogeSayisi} bayt=${s.bayt} ${s.hata ?? ''} ${s.not ?? ''}`.slice(0, 600))
    await bekle(1000)
  }
  writeFileSync(join(CIKTI, 'ozet.json'), JSON.stringify({ sonuclar }, null, 2))
}

// Faz 0 tur 6: kaynakların kullanım şartı sayfaları (ajan ortamından erişilemiyor; iş loguna anahtar kelime çevresi yazılır)
const SART_SAYFALARI: [string, string][] = [
  ['bloomberght_kosul', 'https://www.bloomberght.com/kullanimkosullari'],
  ['trt_kosul1', 'https://www.trthaber.com/kullanim-kosullari.html'],
  ['trt_kosul2', 'https://www.trt.net.tr/kurumsal/kullanim-kosullari'],
  ['dw_terms', 'https://www.dw.com/en/terms-of-use/a-62574093'],
  ['dw_rss_tr', 'https://corporate.dw.com/en/rss/s-31500'],
  ['gdelt_about', 'https://www.gdeltproject.org/about.html'],
  ['un_news_rss', 'https://news.un.org/feed/subscribe/en/news/all/rss.xml'],
  ['un_terms', 'https://www.un.org/en/about-us/terms-of-use'],
  ['ec_press_rss', 'https://ec.europa.eu/commission/presscorner/api/rss?language=en'],
  ['ec_legal', 'https://commission.europa.eu/legal-notice_en'],
  ['treasury_rss', 'https://home.treasury.gov/system/files/126/ofac.xml'],
  ['eia_rss', 'https://www.eia.gov/rss/todayinenergy.xml'],
  ['imf_rss', 'https://www.imf.org/en/News/RSS?language=eng'],
  ['imf_copyright', 'https://www.imf.org/external/terms.htm'],
]
const SART_RE = /metadata|headline|başlık|kaynak göster|rss|ticari|commercial|non-commercial|izin|yeniden yay|reproduc|kopyala|copyright|telif|feed|atıf|attribution|personal|kişisel/gi

function metneCevir(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#039;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
}

async function sartlar() {
  for (const [ad, url] of SART_SAYFALARI) {
    const g = await getir(url)
    const metin = metneCevir(g.govde)
    const baglantilar = [...g.govde.matchAll(/href="([^"]*(?:kosul|koşul|terms|condition|rss|yasal|legal|copyright|telif)[^"]*)"/gi)]
      .map((m) => m[1]).filter((v, i, a) => a.indexOf(v) === i).slice(0, 12)
    console.log(`\n### ŞART ${ad} http=${g.http} metin=${metin.length} ${g.hata ?? ''} ${url}`)
    console.log(`bağlantılar: ${JSON.stringify(baglantilar)}`)
    const pencereler: [number, number][] = []
    for (const m of metin.matchAll(SART_RE)) {
      const b = Math.max(0, m.index! - 350), e = Math.min(metin.length, m.index! + 350)
      const son = pencereler[pencereler.length - 1]
      if (son && b <= son[1]) son[1] = e
      else pencereler.push([b, e])
    }
    for (const [b, e] of pencereler.slice(0, 25)) console.log(`  …${metin.slice(b, e)}…`)
    await bekle(1000)
  }
}

// Faz 0 tur 9: 24 saatlik GDELT GKG ölçümü (kullanıcı kararı: yalnız izinli kaynaklar)
const ILGILI_TEMA = /^(ECON_|ENV_OIL|ENV_NATURALGAS|ENV_COAL|SANCTIONS|BLOCKADE|ARMEDCONFLICT|MILITARY|TAX_FNCACT_CENTRAL_BANK|WB_.*TRADE|CRISISLEX_C04_LOGISTICS|MARITIME)/
const RESMI_AKISLAR: [string, string][] = [
  ['ec_press', 'https://ec.europa.eu/commission/presscorner/api/rss?language=en'],
  ['ofac', 'https://home.treasury.gov/system/files/126/ofac.xml'],
  ['eia_today', 'https://www.eia.gov/rss/todayinenergy.xml'],
]

function gkgZamanlari(son: string, adet: number): string[] {
  // son: YYYYMMDDHHMMSS (UTC)
  const t = Date.UTC(+son.slice(0, 4), +son.slice(4, 6) - 1, +son.slice(6, 8), +son.slice(8, 10), +son.slice(10, 12))
  const p = (n: number) => String(n).padStart(2, '0')
  return Array.from({ length: adet }, (_, i) => {
    const d = new Date(t - i * 15 * 60_000)
    return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}00`
  })
}

async function gkg24() {
  mkdirSync(HAM, { recursive: true })
  for (const [ad, url] of RESMI_AKISLAR) {
    const r = await rss(ad, url)
    console.log(`${r.ad}: http=${r.http} öğe=${r.ogeSayisi} ${r.hata ?? ''} ${(r.not ?? '').slice(0, 300)}`)
  }
  const d = await getir('http://data.gdeltproject.org/gdeltv2/lastupdate.txt')
  const son = /\/(\d{14})\.gkg\.csv\.zip/.exec(d.govde)?.[1]
  if (!son) throw new Error('lastupdate okunamadı')
  const zamanlar = gkgZamanlari(son, Number(process.env.GKG_DOSYA ?? 96))
  let toplam = 0, ilgili = 0, ilgiliTr = 0, trAlan = 0, hata = 0, inenBayt = 0, sureMs = 0
  const kaynak: Record<string, number> = {}, tema: Record<string, number> = {}, saatlik: Record<string, number> = {}
  const ornek: string[] = [], hurmuz: string[] = [], trOrnek: string[] = []
  const gorulenUrl = new Set<string>()
  let tekrar = 0
  for (const z of zamanlar) {
    const t0 = Date.now()
    try {
      const y = await fetch(`http://data.gdeltproject.org/gdeltv2/${z}.gkg.csv.zip`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60_000) })
      if (y.status !== 200) { hata++; continue }
      const zip = Buffer.from(await y.arrayBuffer()); inenBayt += zip.length
      const satirlar = zipAc(zip).toString('utf8').split('\n').filter(Boolean)
      for (const satir of satirlar) {
        const f = satir.split('\t'); if (f.length !== 27) continue
        toplam++
        if (gorulenUrl.has(f[4])) { tekrar++; continue }
        gorulenUrl.add(f[4])
        const temalar = [...new Set(f[7].split(';').filter(Boolean))]
        const ilg = temalar.filter((t) => ILGILI_TEMA.test(t))
        const host = hostOf(f[4])
        if (host.endsWith('.tr')) trAlan++
        if (ilg.length < 2) continue
        ilgili++
        say(kaynak, f[3]); say(saatlik, z.slice(8, 10))
        for (const t of ilg) say(tema, t)
        const baslik = /<PAGE_TITLE>(.*?)<\/PAGE_TITLE>/.exec(f[26])?.[1]?.trim() ?? '(başlıksız)'
        if (/#TU#/.test(f[10])) { ilgiliTr++; if (trOrnek.length < 15) trOrnek.push(`${f[3]} | ${baslik}`) }
        if (/hormuz/i.test(f[10] + baslik) && hurmuz.length < 10) hurmuz.push(`${f[3]} | ${baslik}`)
        if (ornek.length < 40 && Math.random() < 0.02) ornek.push(`${f[3]} | ${baslik} | ${ilg.slice(0, 4).join(',')}`)
      }
    } catch (e) { hata++; console.log(`${z}: ${e instanceof Error ? e.message : e}`) }
    sureMs += Date.now() - t0
  }
  const kaynakSayisi = Object.keys(kaynak).length
  const sirali = Object.entries(kaynak).sort((a, b) => b[1] - a[1])
  const ilk50Pay = sirali.slice(0, 50).reduce((a, [, n]) => a + n, 0) / Math.max(1, ilgili)
  const ikiPlus = sirali.filter(([, n]) => n >= 2).length
  console.log(`\n=== GKG 24s: dosya=${zamanlar.length} hata=${hata} indirilen=${(inenBayt / 1e6).toFixed(1)}MB süre=${(sureMs / 1000).toFixed(0)}s (dosya başı ${(sureMs / zamanlar.length / 1000).toFixed(2)}s)`)
  console.log(`satır=${toplam} tekrar-url=${tekrar} ilgili(≥2 ilgili tema)=${ilgili} ilgili+Türkiye konumlu=${ilgiliTr} .tr alan adı=${trAlan} ilgili kaynak sayısı=${kaynakSayisi} (≥2 haberli ${ikiPlus}) ilk-50 kaynak payı=${(ilk50Pay * 100).toFixed(0)}%`)
  console.log(`saatlik ilgili: ${JSON.stringify(saatlik)}`)
  console.log(`ilk temalar: ${JSON.stringify(ilkN(tema, 30))}`)
  console.log(`ilk 60 kaynak: ${JSON.stringify(Object.fromEntries(sirali.slice(0, 60)))}`)
  console.log(`örnek başlıklar:\n  ` + ornek.join('\n  '))
  console.log(`Hürmüz:\n  ` + hurmuz.join('\n  '))
  console.log(`Türkiye konumlu:\n  ` + trOrnek.join('\n  '))
}

// Faz 1a başı ek sonda (spec "Fazlar"): EC/OFAC/EIA fixture'ları, lastupdate.txt, 20 satırlık GKG fixture'ı
// (PAGE_TITLE ve alıntılar sentetik metinle değiştirilir), gerçek GDELT zip başlık bayrakları, MD5 kontrolü,
// 24 saatlik kaynak listesi (Ek A genişletmesi için) ve Ek A yayıncılarının şart sayfaları.
// Fixture'lar loga gzip+base64 parçaları olarak yazılır (sekme ve uzun satırlar bozulmasın).
function fixtureLogla(ad: string, metin: string) {
  const b64 = gzipSync(Buffer.from(metin, 'utf8')).toString('base64')
  console.log(`<<<FIXTURE ${ad} bayt=${Buffer.byteLength(metin)} b64=${b64.length}>>>`)
  for (let i = 0; i < b64.length; i += 2000) console.log('FX ' + b64.slice(i, i + 2000))
  console.log(`<<<FIXTURE-SON ${ad}>>>`)
}

function zipBasliklari(buf: Buffer): string {
  // Merkezi dizin girişlerini sayar; yöntem, bayrak, boyutlar ve ZIP64 işareti.
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) return 'EOCD yok'
  const giris = buf.readUInt16LE(eocd + 10)
  const cd = buf.readUInt32LE(eocd + 16)
  const yontem = buf.readUInt16LE(cd + 10), bayrak = buf.readUInt16LE(cd + 8)
  const sikisik = buf.readUInt32LE(cd + 20), acik = buf.readUInt32LE(cd + 24)
  const yerel = buf.readUInt32LE(cd + 42)
  const yerelBayrak = buf.readUInt16LE(yerel + 6), yerelSikisik = buf.readUInt32LE(yerel + 18)
  const zip64 = sikisik === 0xffffffff || acik === 0xffffffff || yerel === 0xffffffff
  return `giris=${giris} yontem=${yontem} bayrak=0x${bayrak.toString(16)} yerelBayrak=0x${yerelBayrak.toString(16)} ` +
    `sikisik=${sikisik} yerelSikisik=${yerelSikisik} acik=${acik} zip64=${zip64} cdOfset=${cd} ad=${buf.toString('utf8', cd + 46, cd + 46 + buf.readUInt16LE(cd + 28))}`
}

const SART_RE_DAR = /non-?commercial|personal use|personal,|commercial use|artificial intelligence|AI\/ML|machine learning|data mining|scrap|crawl|RSS|headline|prior written/gi
const EK_A_ALANLAR = [
  'livemint.com', 'hindustantimes.com', 'thehindu.com', 'thehindubusinessline.com', 'jpost.com', 'moneycontrol.com',
  'indiatimes.com', 'business-standard.com', 'arabnews.com', 'aawsat.com', 'thedailystar.net', 'freemalaysiatoday.com',
  'tribuneindia.com', 'tribune.com.pk', 'manilatimes.net', 'gdnonline.com', 'businesstoday.in', 'thenationalnews.com',
  'middleeasteye.net', 'al-monitor.com', 'hurriyetdailynews.com',
]
const YASAKLI_ALANLAR = ['aa.com.tr', 'dunya.com', 'france24.com', 'bbc.com', 'bbc.co.uk', 'cnbc.com', 'un.org', 'aljazeera.com', 'trthaber.com', 'trtworld.com', 'bloomberght.com']
const sonekEslesir = (host: string, alanlar: string[]) => alanlar.some((a) => host === a || host.endsWith('.' + a))

async function faz1a() {
  // 1) Resmi akış fixture'ları (başlık + ilk 3 öğe)
  for (const [ad, url] of RESMI_AKISLAR) {
    const g = await getir(url)
    console.log(`${ad}: http=${g.http} bayt=${g.govde.length} ${g.hata ?? ''}`)
    if (g.http === 200) fixtureLogla(ad, fixtureKes(g.govde))
  }
  // 2) lastupdate.txt (https)
  const lu = await getir('https://data.gdeltproject.org/gdeltv2/lastupdate.txt')
  console.log(`lastupdate: http=${lu.http} ${lu.hata ?? ''}`)
  fixtureLogla('lastupdate', lu.govde)
  const gkgSatir = lu.govde.split('\n').find((l) => l.includes('.gkg.csv.zip')) ?? ''
  const [boyutStr, md5Bek] = gkgSatir.trim().split(' ')
  const son = /\/(\d{14})\.gkg\.csv\.zip/.exec(gkgSatir)?.[1]
  if (!son) throw new Error('lastupdate okunamadı')
  // 3) 96 dosya: zip başlık bayrakları dağılımı + kaynak listesi; en son dosyada MD5 + fixture
  // Faz 1a sonda v2 teşhisi: v1'de en yeni 4 dosya https'te 404 verdi. http ile karşılaştır, bekleyip yeniden dene.
  for (const z of gkgZamanlari(son, 6)) {
    const h1 = await fetch(`https://data.gdeltproject.org/gdeltv2/${z}.gkg.csv.zip`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) }).then((r) => r.status, (e) => String(e))
    const h0 = await fetch(`http://data.gdeltproject.org/gdeltv2/${z}.gkg.csv.zip`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) }).then((r) => r.status, (e) => String(e))
    console.log(`TEŞHİS ${z}: https HEAD=${h1} http HEAD=${h0} (şimdi ${new Date().toISOString()})`)
  }
  for (const bekleMs of [90_000, 180_000]) {
    await bekle(bekleMs)
    const r = await fetch(`https://data.gdeltproject.org/gdeltv2/${son}.gkg.csv.zip`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) }).then((x) => x.status, (e) => String(e))
    console.log(`TEŞHİS L=${son} +${bekleMs / 1000}s https HEAD=${r} (şimdi ${new Date().toISOString()})`)
  }
  const zamanlar = gkgZamanlari(son, Number(process.env.GKG_DOSYA ?? 96))
  let fixtureAlindi = false
  const bayrakDag: Record<string, number> = {}
  const kaynakIlgili: Record<string, number> = {}, kaynakTum: Record<string, number> = {}
  let ekA = 0, yasakli = 0, ilgiliToplam = 0, toplam = 0, hata = 0
  let fixtureSatirlari: string[] = []
  for (const z of zamanlar) {
    try {
      const y = await fetch(`https://data.gdeltproject.org/gdeltv2/${z}.gkg.csv.zip`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60_000), redirect: 'error' })
      if (y.status !== 200) { hata++; console.log(`${z}: http=${y.status}`); continue }
      const zip = Buffer.from(await y.arrayBuffer())
      const bilgi = zipBasliklari(zip)
      const anahtar = bilgi.replace(/sikisik=\d+ yerelSikisik=\d+ acik=\d+ /, '').replace(/cdOfset=\d+ ad=\S+/, '')
      say(bayrakDag, anahtar)
      if (!fixtureAlindi) {
        const md5 = createHash('md5').update(zip).digest('hex')
        console.log(`İNEN EN YENİ ${z} (L=${son}): ${bilgi} · lastupdate boyut=${boyutStr} gerçek=${zip.length} · md5 bek=${md5Bek} gerçek=${md5} eşit=${md5 === md5Bek}`)
      }
      const satirlar = zipAc(zip).toString('utf8').split('\n').filter(Boolean)
      for (const satir of satirlar) {
        const f = satir.split('\t'); if (f.length !== 27) continue
        toplam++
        const host = hostOf(f[4]).toLowerCase()
        say(kaynakTum, f[3])
        const ilg = [...new Set(f[7].split(';').filter(Boolean))].filter((t) => ILGILI_TEMA.test(t))
        if (sonekEslesir(host, YASAKLI_ALANLAR)) yasakli++
        if (ilg.length >= 2) { ilgiliToplam++; say(kaynakIlgili, f[3]); if (sonekEslesir(host, EK_A_ALANLAR)) ekA++ }
      }
      if (!fixtureAlindi) {
        fixtureAlindi = true
        const ekAIlgili = satirlar.filter((s) => { const f = s.split('\t'); return f.length === 27 && sonekEslesir(hostOf(f[4]).toLowerCase(), EK_A_ALANLAR) })
        const yasak = satirlar.filter((s) => { const f = s.split('\t'); return f.length === 27 && sonekEslesir(hostOf(f[4]).toLowerCase(), YASAKLI_ALANLAR) })
        const ilgiliDiger = satirlar.filter((s) => { const f = s.split('\t'); return f.length === 27 && [...new Set(f[7].split(';'))].filter((t) => ILGILI_TEMA.test(t)).length >= 2 })
        const diger = satirlar.filter((s) => s.split('\t').length === 27)
        const secim = [...new Set([...ekAIlgili.slice(0, 8), ...yasak.slice(0, 3), ...ilgiliDiger.slice(0, 5), ...diger.slice(0, 20)])].slice(0, 20)
        let n = 0
        fixtureSatirlari = secim.map((s) => {
          const f = s.split('\t')
          n++
          f[26] = f[26].replace(/<PAGE_TITLE>[\s\S]*?<\/PAGE_TITLE>/, `<PAGE_TITLE>SENTETIK_BASLIK_${n}</PAGE_TITLE>`)
          // V2.1Quotations (alan 22) makale metninden alıntı taşır → sentetik
          if (f[22]) f[22] = f[22].split('#').map((q) => (q.includes('|') ? q.replace(/\|[^|]*$/, '|SENTETIK_ALINTI') : q)).join('#')
          return f.join('\t')
        })
      }
    } catch (e) { hata++; console.log(`${z}: ${e instanceof Error ? e.message : e}`) }
  }
  console.log(`\n=== GKG 24s (https): dosya=${zamanlar.length} hata=${hata} satır=${toplam} ilgili=${ilgiliToplam} ekA-ilgili=${ekA} yasaklı=${yasakli}`)
  console.log(`zip başlık dağılımı: ${JSON.stringify(bayrakDag)}`)
  console.log(`ilgili ilk 300 kaynak: ${JSON.stringify(ilkN(kaynakIlgili, 300))}`)
  console.log(`tüm ilk 150 kaynak: ${JSON.stringify(ilkN(kaynakTum, 150))}`)
  fixtureLogla('gkg_20satir', fixtureSatirlari.join('\n') + '\n')
  // 4) Ek A yayıncıları + Guardian şart sayfaları: ana sayfadaki şart/yasal bağlantılar izlenir
  const SART_ATLA = new Set(['livemint.com', 'hindustantimes.com', 'jpost.com', 'gdnonline.com', 'thenationalnews.com'])  // v1'de okundu
  for (const alan of [...EK_A_ALANLAR, 'theguardian.com'].filter((a) => !SART_ATLA.has(a))) {
    const ana = await getir(`https://www.${alan}/`)
    const baglantilar = [...ana.govde.matchAll(/href="([^"]*(?:terms|condition|termsofuse|tnc|copyright|disclaimer)[^"]*)"/gi)]
      .map((m) => { try { return new URL(m[1].replace(/&amp;/g, '&'), `https://www.${alan}/`).toString() } catch { return '' } })
      .filter((v, i, a) => v && a.indexOf(v) === i && !/privacy|cookie|photo|video|\.(png|jpe?g|svg|webp)/i.test(v) && !/\/(story|article|news)\/|\d{5,}/i.test(v)).slice(0, 3)
    console.log(`\n### ŞART ${alan} ana=${ana.http} ${ana.hata ?? ''} bağlantılar=${JSON.stringify(baglantilar)}`)
    for (const u of baglantilar) {
      const g = await getir(u)
      const metin = metneCevir(g.govde)
      console.log(`  sayfa ${u} http=${g.http} metin=${metin.length}`)
      const pencereler: [number, number][] = []
      for (const m of metin.matchAll(SART_RE_DAR)) {
        const b = Math.max(0, m.index! - 220), e = Math.min(metin.length, m.index! + 220)
        const sonP = pencereler[pencereler.length - 1]
        if (sonP && b <= sonP[1]) sonP[1] = e
        else pencereler.push([b, e])
      }
      for (const [b, e] of pencereler.slice(0, 8)) console.log(`    …${metin.slice(b, e)}…`)
      await bekle(500)
    }
  }
}


// Faz 1a sonda v3: resmi akışların yönlendirme davranışı (ürün kodu redirect:'error' kullanır), OFAC akışının
// tazeliği (tüm öğe tarihleri), kalan Ek A yayıncılarının ve Ek A genişletme adaylarının şart sayfaları.
async function sartOku(alan: string, ekUrller: string[] = []) {
  const ana = await getir(`https://www.${alan}/`)
  const bulunan = [...ana.govde.matchAll(/href="([^"]*(?:terms|condition|termsofuse|tnc|copyright|disclaimer|legal)[^"]*)"/gi)]
    .map((m) => { try { return new URL(m[1].replace(/&amp;/g, '&'), `https://www.${alan}/`).toString() } catch { return '' } })
    .filter((v, i, a) => v && a.indexOf(v) === i && !/privacy|cookie|photo|video|\.(png|jpe?g|svg|webp)/i.test(v) && !/\/(story|article|news)\/|\d{5,}/i.test(v)).slice(0, 2)
  const baglantilar = [...new Set([...bulunan, ...ekUrller])]
  console.log(`\n### ŞART ${alan} ana=${ana.http} ${ana.hata ?? ''} bağlantılar=${JSON.stringify(baglantilar)}`)
  for (const u of baglantilar) {
    const g = await getir(u)
    const metin = metneCevir(g.govde)
    console.log(`  sayfa ${u} http=${g.http} metin=${metin.length}`)
    const pencereler: [number, number][] = []
    for (const m of metin.matchAll(SART_RE_DAR)) {
      const b = Math.max(0, m.index! - 220), e = Math.min(metin.length, m.index! + 220)
      const sonP = pencereler[pencereler.length - 1]
      if (sonP && b <= sonP[1]) sonP[1] = e
      else pencereler.push([b, e])
    }
    for (const [b, e] of pencereler.slice(0, 6)) console.log(`    …${metin.slice(b, e)}…`)
    await bekle(400)
  }
}

async function faz1a3() {
  const akislar: [string, string][] = [
    ['fed', 'https://www.federalreserve.gov/feeds/press_all.xml'],
    ['ecb', 'https://www.ecb.europa.eu/rss/press.html'],
    ['ab_komisyonu', 'https://ec.europa.eu/commission/presscorner/api/rss?language=en'],
    ['ofac', 'https://home.treasury.gov/system/files/126/ofac.xml'],
    ['eia', 'https://www.eia.gov/rss/todayinenergy.xml'],
    ['lastupdate', 'https://data.gdeltproject.org/gdeltv2/lastupdate.txt'],
  ]
  for (const [ad, url] of akislar) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(15_000) })
      const govde = Buffer.from(await r.arrayBuffer()).toString('latin1')
      const tarihler = [...govde.matchAll(/<pubDate>(?:<!\[CDATA\[)?([^<\]]+)/g)].map((m) => m[1].trim())
      const ms = tarihler.map((t) => Date.parse(t.replace(/\s+/g, ' '))).filter(Number.isFinite)
      console.log(`YÖNLENDİRME ${ad}: http=${r.status} location=${r.headers.get('location') ?? '-'} bayt=${govde.length} öğe=${(govde.match(/<item[\s>]/g) ?? []).length} ` +
        `en yeni=${ms.length ? new Date(Math.max(...ms)).toISOString() : '-'} en eski=${ms.length ? new Date(Math.min(...ms)).toISOString() : '-'}`)
    } catch (e) {
      console.log(`YÖNLENDİRME ${ad}: hata ${e instanceof Error ? e.message : e}`)
    }
  }
  const kalanlar: [string, string[]][] = [
    ['arabnews.com', ['https://www.arabnews.com/terms-and-conditions', 'https://www.arabnews.com/terms-use']],
    ['aawsat.com', ['https://english.aawsat.com/terms-and-conditions', 'https://english.aawsat.com/terms-use']],
    ['thedailystar.net', ['https://www.thedailystar.net/terms-of-use', 'https://www.thedailystar.net/terms-and-conditions']],
    ['freemalaysiatoday.com', []],
    ['tribuneindia.com', ['https://www.tribuneindia.com/terms-of-use', 'https://www.tribuneindia.com/terms-and-conditions']],
    ['middleeasteye.net', []],
    ['al-monitor.com', ['https://www.al-monitor.com/terms-use', 'https://www.al-monitor.com/terms-of-use']],
    ['hurriyetdailynews.com', ['https://www.hurriyetdailynews.com/terms-of-use', 'https://www.hurriyetdailynews.com/kullanim-kosullari']],
  ]
  for (const [alan, ek] of kalanlar) await sartOku(alan, ek)
  const adaylar = ['thestar.com.my', 'bdnews24.com', 'sundaytimes.lk', 'punchng.com', 'thisdaylive.com', 'naharnet.com', 'deccanchronicle.com',
    'newindianexpress.com', 'thenews.com.pk', 'abc.net.au', 'cbc.ca', 'smh.com.au', 'philstar.com', 'winnipegfreepress.com', 'arkansasonline.com',
    'foxnews.com', 'freepressjournal.in', 'rediff.com', 'dailypioneer.com', 'leadership.ng', 'thehill.com', 'scmp.com', 'japantimes.co.jp',
    'koreaherald.com', 'straitstimes.com', 'dawn.com', 'channelnewsasia.com', 'euronews.com', 'dw.com', 'kyivindependent.com']
  for (const alan of adaylar) await sartOku(alan)
}

async function main() {
  if (process.env.SONDA_FAZ1A3 === '1') return faz1a3()
  if (process.env.SONDA_FAZ1A === '1') return faz1a()
  if (process.env.SONDA_GKG24 === '1') return gkg24()
  if (process.env.SONDA_SARTLAR === '1') return sartlar()
  if (process.env.SONDA_SADECE_RSS === '1') return sadeceRss()
  mkdirSync(HAM, { recursive: true })
  const sonuclar: Sonuc[] = []
  const baslangic = new Date().toISOString()

  let ilk = true
  for (const [tema, sorgu] of Object.entries(TEMALAR)) {
    for (const [varyant, ek] of Object.entries(VARYANTLAR)) {
      if (!ilk) await bekle(GDELT_BEKLEME_MS)
      ilk = false
      const s = await gdelt(`gdelt_${tema}_${varyant}`, sorgu + ek)
      sonuclar.push(s)
      console.log(`${s.ad}: http=${s.http} öğe=${s.ogeSayisi} türkçe=${s.turkceOge} izinli=${s.izinliOge} ${s.hata ?? ''}`)
    }
  }
  // domain: operatörü — izin listesini sorgu içinde süzme denemesi (spec "Kaynak izin listesi")
  await bekle(GDELT_BEKLEME_MS)
  const domainDeneme = await gdelt('gdelt_domain_operatoru', '(Iran OR oil) (domain:reuters.com OR domain:bbc.co.uk OR domain:aa.com.tr)')
  sonuclar.push(domainDeneme)
  console.log(`${domainDeneme.ad}: http=${domainDeneme.http} öğe=${domainDeneme.ogeSayisi} izinli=${domainDeneme.izinliOge} ${domainDeneme.hata ?? ''}`)

  // GDELT ham 15 dakikalık dosya dizini (API oran sınırına alternatif)
  for (const [ad, url] of [
    ['gdelt_lastupdate', 'http://data.gdeltproject.org/gdeltv2/lastupdate.txt'],
    ['gdelt_lastupdate_https', 'https://data.gdeltproject.org/gdeltv2/lastupdate.txt'],
  ] as const) {
    const g = await getir(url)
    hamLogla(ad, g.govde)
    sonuclar.push({ ad, url, http: g.http, hata: g.hata, bayt: g.govde.length, ogeSayisi: g.govde.split('\n').filter(Boolean).length })
    console.log(`${ad}: http=${g.http} satır=${g.govde.split('\n').filter(Boolean).length} ${g.hata ?? ''}`)
  }

  for (const [ad, url] of [
    ['gkg_ingilizce', 'http://data.gdeltproject.org/gdeltv2/lastupdate.txt'],
    ['gkg_ceviri', 'http://data.gdeltproject.org/gdeltv2/lastupdate-translation.txt'],
  ] as const) {
    const s = await gkgIncele(ad, url)
    sonuclar.push(s)
    console.log(`${s.ad}: http=${s.http} satır=${s.ogeSayisi} zip=${s.bayt} ${s.not ?? ''} ${s.hata ?? ''}`)
    console.log(`${s.ad} kimlikler=${JSON.stringify(s.kaynakKimlikleri)} diller=${JSON.stringify(s.diller)} kaynaklar=${JSON.stringify(s.ilkAlanAdlari)}`)
  }

  for (const [ad, url] of [
    ['bbc_world', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
    ['bbc_business', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
  ] as const) {
    const s = await rss(ad, url)
    sonuclar.push(s)
    console.log(`${s.ad}: http=${s.http} öğe=${s.ogeSayisi} ${s.hata ?? ''}`)
  }

  for (const sembol of YAHOO) {
    const s = await yahoo(sembol)
    sonuclar.push(s)
    console.log(`${s.ad}: http=${s.http} mum=${s.ogeSayisi} ${s.not ?? ''} ${s.hata ?? ''}`)
    await bekle(500)
  }

  const ozet = { baslangic, bitis: new Date().toISOString(), sonuclar }
  writeFileSync(join(CIKTI, 'ozet.json'), JSON.stringify(ozet, null, 2))
  console.log('\n=== ÖZET (JSON) ===\n' + JSON.stringify(ozet))
}

main().catch((e) => {
  console.error('sonda çöktü:', e)
  process.exit(1)
})
