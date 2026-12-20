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
async function rss(ad: string, url: string): Promise<Sonuc> {
  const { http, govde, hata } = await getir(url)
  writeFileSync(dosyaAdi(ad, 'xml'), govde)
  hamLogla(ad, govde)
  const s: Sonuc = { ad, url, http, hata, bayt: govde.length, ogeSayisi: null }
  if (http === 200) {
    s.ogeSayisi = (govde.match(/<item[\s>]/g) ?? []).length
    s.seendateOrnek = [...govde.matchAll(/<pubDate>([^<]+)<\/pubDate>/g)].slice(0, 3).map((m) => m[1])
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

async function main() {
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
