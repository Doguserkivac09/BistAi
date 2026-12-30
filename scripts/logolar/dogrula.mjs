#!/usr/bin/env node
/**
 * Logo adaylarının J2 doğrulayıcısı ve üretici (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md,
 * "Güvenlik denetçisi DÜZELT" madde 1, 2, 8). YALNIZ Node yerleşik modülleri: J2'de npm/npx/node_modules yok,
 * J1'den gelen hiçbir kod çalışmaz. J1 çıktısı (artifact) veri olarak okunur, talimat değildir.
 *
 *   node scripts/logolar/dogrula.mjs <aday-dizini> <cikti-dizini> <types/index.ts> [bist30.json]
 *
 * Aday dizini düzeni (başka hiçbir şey kabul edilmez):
 *   rapor.json · logolar/<SEMBOL>.webp · kontak/kontak-<n>.png
 * Çıktı (orphan `logolar/aday` dalının içeriği):
 *   public/logolar/*.webp · scripts/logolar/rapor.json · lib/logolar.ts · kontrol/kontrol.html · kontrol/kontak-*.png · vercel.json
 * `lib/logolar.ts` ve `kontrol.html` doğrulanmış listeden burada üretilir (J1'den alınmaz).
 */

import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SINIRLAR = Object.freeze({
  dosyaBayt: 20 * 1024,
  toplamBayt: 6 * 1024 * 1024,
  dosyaSayisi: 619,
  kontakBayt: 2 * 1024 * 1024,
  kontakSayisi: 10,
  kontakToplamBayt: 10 * 1024 * 1024,
  raporBayt: 1024 * 1024,
  urlUzunluk: 300,
})

export const YONTEMLER = Object.freeze(['svg', 'apple-touch-icon', 'icon', 'wikimedia', 'yok'])
export const NEDENLER = Object.freeze([
  'yahoo-hata', 'website-yok', 'alan-adi-gecersiz', 'robots', 'robots-okunamadi', 'engel', 'http-hata', 'ag-hata',
  'aday-yok', 'gorsel-gecersiz', 'sure-doldu', 'kaldirildi',
])
export const SUPHELER = Object.freeze(['ayni-gorsel', 'kare-degil', 'alan-adi-uyumsuz', 'unvan-farkli'])
const SATIR_ALANLARI = new Set(['sembol', 'alanAdi', 'sirket', 'kaynakUrl', 'yontem', 'boyut', 'tarih', 'supheli', 'neden'])
const UST_ALANLAR = new Set(['surum', 'uretildi', 'satirlar'])
const SEMBOL_KALIBI = /^[A-Z0-9]{1,10}$/
/** Host kalıbının tek kaynağı (saf.ts buradan alır; J2 yalnız yerleşik modülle çalışır). */
export const HOST_KALIBI = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$/
const TARIH_KALIBI = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/
// eslint-disable-next-line no-control-regex
const KONTROL_KARAKTERI = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/

/**
 * Güvenilmeyen değeri loga TEK SATIR yazar: JSON dizesi + JSON'un kaçırmadığı satır/bidi karakterleri \uXXXX.
 * Satır sonuyla `::workflow-command::` enjeksiyonu olmaz (güvenlik denetimi NOT 1).
 */
export function logGuvenli(v) {
  // eslint-disable-next-line no-control-regex
  return JSON.stringify(String(v)).replace(/[\u0085\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
}
export const VERCEL_JSON = '{"git":{"deploymentEnabled":false}}\n'

/** `types/index.ts` kaynağından `BIST_SYMBOLS` dizisini metin olarak çıkarır (TS çalıştırmadan). */
export function bistSembolleriOku(kaynak) {
  const m = kaynak.match(/export const BIST_SYMBOLS = \[([\s\S]*?)\] as const/)
  if (!m) throw new Error('BIST_SYMBOLS bulunamadı')
  const govde = m[1].replace(/\/\/.*$/gm, '')
  const liste = [...govde.matchAll(/'([A-Z0-9]+)'/g)].map((x) => x[1])
  if (liste.length === 0) throw new Error('BIST_SYMBOLS boş')
  return liste
}

const duzMetin = (v, enCok) => typeof v === 'string' && v.length > 0 && v.length <= enCok && !KONTROL_KARAKTERI.test(v)
const tamsayi = (v, en, enCok) => Number.isInteger(v) && v >= en && v <= enCok

/** rapor.json yalnız izinli alanlar; her değer tip/uzunluk/kalıp denetiminden geçer. Temiz kopya döner. */
export function raporDogrula(girdi, bistKumesi) {
  const hatalar = []
  if (!girdi || typeof girdi !== 'object' || Array.isArray(girdi)) return { ok: false, hatalar: ['rapor nesne değil'] }
  for (const k of Object.keys(girdi)) if (!UST_ALANLAR.has(k)) hatalar.push(`izinsiz üst alan: ${logGuvenli(k)}`)
  if (girdi.surum !== 1) hatalar.push('surum 1 değil')
  if (typeof girdi.uretildi !== 'string' || !TARIH_KALIBI.test(girdi.uretildi)) hatalar.push('uretildi geçersiz')
  if (!Array.isArray(girdi.satirlar) || girdi.satirlar.length > SINIRLAR.dosyaSayisi) {
    hatalar.push('satirlar geçersiz')
    return { ok: false, hatalar }
  }
  const gorulen = new Set()
  const satirlar = []
  girdi.satirlar.forEach((s, i) => {
    const yer = `satır ${i}`
    if (!s || typeof s !== 'object' || Array.isArray(s)) { hatalar.push(`${yer}: nesne değil`); return }
    for (const k of Object.keys(s)) if (!SATIR_ALANLARI.has(k)) hatalar.push(`${yer}: izinsiz alan ${logGuvenli(k)}`)
    if (typeof s.sembol !== 'string' || !SEMBOL_KALIBI.test(s.sembol) || !bistKumesi.has(s.sembol)) hatalar.push(`${yer}: sembol`)
    else if (gorulen.has(s.sembol)) hatalar.push(`${yer}: yinelenen sembol ${s.sembol}`)
    else gorulen.add(s.sembol)
    if (!YONTEMLER.includes(s.yontem)) hatalar.push(`${yer}: yontem`)
    if (typeof s.tarih !== 'string' || !TARIH_KALIBI.test(s.tarih)) hatalar.push(`${yer}: tarih`)
    if (s.alanAdi !== undefined && !(typeof s.alanAdi === 'string' && HOST_KALIBI.test(s.alanAdi))) hatalar.push(`${yer}: alanAdi`)
    if (s.sirket !== undefined && !duzMetin(s.sirket, 160)) hatalar.push(`${yer}: sirket`)
    if (s.kaynakUrl !== undefined && !(duzMetin(s.kaynakUrl, SINIRLAR.urlUzunluk) && /^https:\/\/[^\s"'<>\\]+$/.test(s.kaynakUrl))) hatalar.push(`${yer}: kaynakUrl`)
    if (s.neden !== undefined && !NEDENLER.includes(s.neden)) hatalar.push(`${yer}: neden`)
    if (s.supheli !== undefined && !(Array.isArray(s.supheli) && s.supheli.length <= SUPHELER.length && s.supheli.every((x) => SUPHELER.includes(x))))
      hatalar.push(`${yer}: supheli`)
    if (s.boyut !== undefined) {
      const b = s.boyut
      const tamam = b && typeof b === 'object' && !Array.isArray(b) && Object.keys(b).every((k) => ['en', 'boy', 'bayt'].includes(k)) &&
        tamsayi(b.en, 1, 100000) && tamsayi(b.boy, 1, 100000) && tamsayi(b.bayt, 1, SINIRLAR.dosyaBayt)
      if (!tamam) hatalar.push(`${yer}: boyut`)
    }
    const logolu = s.yontem !== 'yok'
    if (logolu && (s.kaynakUrl === undefined || s.boyut === undefined || s.neden !== undefined)) hatalar.push(`${yer}: logolu satır eksik/fazla alan`)
    if (!logolu && (s.kaynakUrl !== undefined || s.boyut !== undefined || s.neden === undefined)) hatalar.push(`${yer}: logosuz satır eksik/fazla alan`)
    const temiz = {}
    for (const k of ['sembol', 'alanAdi', 'sirket', 'kaynakUrl', 'yontem', 'boyut', 'tarih', 'supheli', 'neden']) {
      if (s[k] !== undefined) temiz[k] = k === 'boyut' ? { en: s.boyut.en, boy: s.boyut.boy, bayt: s.boyut.bayt } : k === 'supheli' ? [...s.supheli] : s[k]
    }
    satirlar.push(temiz)
  })
  if (hatalar.length) return { ok: false, hatalar }
  satirlar.sort((a, b) => (a.sembol < b.sembol ? -1 : a.sembol > b.sembol ? 1 : 0))
  return { ok: true, rapor: { surum: 1, uretildi: girdi.uretildi, satirlar } }
}

export const webpMi = (b) => b.length >= 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP'
const PNG_IMZA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
export const pngMi = (b) => b.length >= 8 && b.subarray(0, 8).equals(PNG_IMZA)

/** Aday dizinini denetler: yalnız düzenli dosya (symlink/alt dizin/beklenmeyen yol red), ad, imza, boyut, rapor eşleşmesi. */
export function adayDizinDenetle(dizin, bistKumesi, sinirlar = SINIRLAR) {
  const hatalar = []
  const logolar = []
  const kontaklar = []
  let rapor = null
  const tur = (yol) => { const st = lstatSync(yol); return st.isSymbolicLink() ? 'symlink' : st.isDirectory() ? 'dizin' : st.isFile() ? 'dosya' : 'diger' }
  if (!existsSync(dizin) || tur(dizin) !== 'dizin') return { ok: false, hatalar: ['aday dizini yok'], logolar, kontaklar, rapor }
  for (const ad of readdirSync(dizin)) {
    const yol = join(dizin, ad)
    const t = tur(yol)
    if (ad === 'rapor.json' && t === 'dosya') continue
    if ((ad === 'logolar' || ad === 'kontak') && t === 'dizin') continue
    hatalar.push(`beklenmeyen yol: ${logGuvenli(ad)} (${t})`)
  }
  let toplam = 0
  const logoDizini = join(dizin, 'logolar')
  if (existsSync(logoDizini)) {
    for (const ad of readdirSync(logoDizini).sort()) {
      const yol = join(logoDizini, ad)
      const t = tur(yol)
      if (t !== 'dosya') { hatalar.push(`logolar/${logGuvenli(ad)}: düzenli dosya değil (${t})`); continue }
      const m = ad.match(/^([A-Z0-9]{1,10})\.webp$/)
      if (!m) { hatalar.push(`logolar/${logGuvenli(ad)}: ad kalıbı`); continue }
      if (!bistKumesi.has(m[1])) { hatalar.push(`logolar/${logGuvenli(ad)}: BIST_SYMBOLS dışında`); continue }
      const st = lstatSync(yol)
      if (st.size > sinirlar.dosyaBayt) { hatalar.push(`logolar/${logGuvenli(ad)}: ${st.size} bayt > ${sinirlar.dosyaBayt}`); continue }
      const b = readFileSync(yol)
      if (!webpMi(b)) { hatalar.push(`logolar/${logGuvenli(ad)}: WebP imzası yok`); continue }
      toplam += b.length
      logolar.push({ sembol: m[1], yol, bayt: b.length, hash: createHash('sha256').update(b).digest('hex') })
    }
  }
  if (logolar.length > sinirlar.dosyaSayisi) hatalar.push(`logo sayısı ${logolar.length} > ${sinirlar.dosyaSayisi}`)
  if (toplam > sinirlar.toplamBayt) hatalar.push(`toplam ${toplam} bayt > ${sinirlar.toplamBayt}`)
  let kontakToplam = 0
  const kontakDizini = join(dizin, 'kontak')
  if (existsSync(kontakDizini)) {
    for (const ad of readdirSync(kontakDizini).sort()) {
      const yol = join(kontakDizini, ad)
      const t = tur(yol)
      if (t !== 'dosya' || !/^kontak-\d{1,2}\.png$/.test(ad)) { hatalar.push(`kontak/${logGuvenli(ad)}: beklenmeyen (${t})`); continue }
      const st = lstatSync(yol)
      if (st.size > sinirlar.kontakBayt) { hatalar.push(`kontak/${logGuvenli(ad)}: büyük`); continue }
      if (!pngMi(readFileSync(yol))) { hatalar.push(`kontak/${logGuvenli(ad)}: PNG imzası yok`); continue }
      kontakToplam += st.size
      kontaklar.push({ ad, yol })
    }
  }
  if (kontakToplam > sinirlar.kontakToplamBayt) hatalar.push(`kontak toplamı ${kontakToplam} bayt > ${sinirlar.kontakToplamBayt}`)
  if (kontaklar.length > sinirlar.kontakSayisi) hatalar.push(`kontak sayısı ${kontaklar.length} > ${sinirlar.kontakSayisi}`)
  const raporYolu = join(dizin, 'rapor.json')
  if (!existsSync(raporYolu) || tur(raporYolu) !== 'dosya') hatalar.push('rapor.json yok')
  else if (lstatSync(raporYolu).size > sinirlar.raporBayt) hatalar.push('rapor.json büyük')
  else {
    let ham = null
    try { ham = JSON.parse(readFileSync(raporYolu, 'utf8')) } catch (e) { hatalar.push(`rapor.json ayrıştırılamadı: ${logGuvenli(e.message)}`) }
    if (ham !== null) {
      const r = raporDogrula(ham, bistKumesi)
      if (!r.ok) hatalar.push(...r.hatalar.map((h) => `rapor.json ${h}`))
      else rapor = r.rapor
    }
  }
  if (rapor) {
    const logolu = new Set(rapor.satirlar.filter((s) => s.yontem !== 'yok').map((s) => s.sembol))
    const dosyali = new Set(logolar.map((l) => l.sembol))
    for (const s of dosyali) if (!logolu.has(s)) hatalar.push(`${s}: dosya var, logolu rapor satırı yok`)
    for (const s of logolu) if (!dosyali.has(s)) hatalar.push(`${s}: logolu rapor satırı var, dosya yok`)
    const satirlar = new Map(rapor.satirlar.map((s) => [s.sembol, s]))
    for (const l of logolar) {
      const b = satirlar.get(l.sembol)?.boyut?.bayt
      if (b !== undefined && b !== l.bayt) hatalar.push(`${l.sembol}: rapor boyut.bayt ${b} ≠ dosya ${l.bayt}`)
    }
  }
  return { ok: hatalar.length === 0, hatalar, logolar, kontaklar, rapor }
}

/** `lib/logolar.ts` içeriği (üretilmiş dosya, sıralı ReadonlySet). */
export function logolarTsUret(semboller) {
  const sirali = [...new Set(semboller)].sort()
  for (const s of sirali) if (!SEMBOL_KALIBI.test(s)) throw new Error(`geçersiz sembol: ${s}`)
  const govde = sirali.length ? `\n${sirali.map((s) => `  '${s}',`).join('\n')}\n` : ''
  return [
    '// ÜRETİLDİ: scripts/logolar/dogrula.mjs — elle düzenleme. Kaldırma: npx tsx scripts/logolar/kaldir.ts <SEMBOL>',
    '// Logosu `public/logolar/<SEMBOL>.webp` olarak bulunan ve gözle onaylanan semboller (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md, Faz A0).',
    '// Listede olmayan sembolde `SembolLogosu` harf dairesi çizer.',
    '',
    `export const LOGOLU_SEMBOLLER: ReadonlySet<string> = new Set<string>([${govde}])`,
    '',
  ].join('\n')
}

const kac = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** Gözle kontrol tablosu (R2). Tüm metin kaçışlı; CSP betik çalıştırmaz; görseller daldaki göreli yoldan. */
export function kontrolHtmlUret({ rapor, logolar, bist30 }) {
  const hashler = new Map(logolar.map((l) => [l.sembol, l.hash]))
  const ayni = new Map()
  for (const [s, h] of hashler) ayni.set(h, [...(ayni.get(h) ?? []), s])
  const bist30Kume = new Set(bist30?.semboller ?? [])
  const satirlar = rapor.satirlar.map((s) => {
    const es = (ayni.get(hashler.get(s.sembol)) ?? []).filter((x) => x !== s.sembol)
    const supheli = [...new Set([...(s.supheli ?? []), ...(es.length ? ['ayni-gorsel'] : [])])]
    return { ...s, supheli, es }
  })
  const sira = (s) => (bist30Kume.has(s.sembol) ? 0 : 2) + (s.supheli.length ? 0 : 1)
  satirlar.sort((a, b) => sira(a) - sira(b) || (a.sembol < b.sembol ? -1 : 1))
  const logolu = satirlar.filter((s) => s.yontem !== 'yok').length
  const baslik = bist30
    ? `${kac(bist30.donem)} üyeleri en üstte (kaynak: ${kac(bist30.kaynak)}).`
    : 'BIST 30 listesi verilmedi (scripts/logolar/bist30.json yok); tablo şüpheli satırlar önde, alfabetik.'
  const gorsel = (s, zemin) => (s.yontem === 'yok' ? '—' : `<img src="../public/logolar/${kac(s.sembol)}.webp" width="64" height="64" alt="" style="background:${zemin}">`)
  const tr = satirlar.map((s) => `<tr id="satir-${kac(s.sembol)}"${s.supheli.length ? ' class="supheli"' : ''}>
<td>${bist30Kume.has(s.sembol) ? 'BIST 30' : ''}</td><td><b>${kac(s.sembol)}</b></td><td>${gorsel(s, '#0b1020')}</td><td>${gorsel(s, '#ffffff')}</td>
<td>${kac(s.sirket ?? '')}</td><td>${kac(s.alanAdi ?? '')}</td><td>${kac(s.yontem)}${s.neden ? ` (${kac(s.neden)})` : ''}</td>
<td class="url">${kac(s.kaynakUrl ?? '')}</td><td>${kac(s.supheli.join(', '))}${s.es.length ? `: ${kac(s.es.join(', '))}` : ''}</td></tr>`).join('\n')
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'unsafe-inline'">
<meta name="referrer" content="no-referrer">
<title>Logo kontrol tablosu</title>
<style>body{font:14px system-ui,sans-serif;margin:16px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 6px;vertical-align:middle}
tr.supheli{background:#fff3cd}td.url{max-width:320px;word-break:break-all;font-size:12px}</style></head><body>
<h1>Logo kontrol tablosu</h1>
<p>Üretildi: ${kac(rapor.uretildi)} · Logolu: ${logolu} / ${satirlar.length} satır. ${baslik}</p>
<p>Onay <code>scripts/logolar/onay.json</code>'a işlenir (sembol → onay | red + neden | yok). Şüpheli satırlar sarı ve grubunun üstünde. Holding logosu iştirake verilmez.</p>
<table><thead><tr><th></th><th>Sembol</th><th>Koyu zemin</th><th>Açık zemin</th><th>Yahoo şirket adı</th><th>Alan adı</th><th>Yöntem</th><th>Kaynak URL</th><th>Şüphe</th></tr></thead>
<tbody>
${tr}
</tbody></table></body></html>
`
}

/** `bist30.json` (isteğe bağlı): { donem, kaynak, semboller[] } — biçimi bozuksa yok sayılmaz, hata verir. */
export function bist30Oku(yol, bistKumesi) {
  if (!yol || !existsSync(yol)) return null
  const v = JSON.parse(readFileSync(yol, 'utf8'))
  const tamam = v && duzMetin(v.donem, 80) && duzMetin(v.kaynak, 300) && Array.isArray(v.semboller) && v.semboller.length <= 30 &&
    v.semboller.every((s) => typeof s === 'string' && bistKumesi.has(s))
  if (!tamam) throw new Error('bist30.json biçimi geçersiz')
  return { donem: v.donem, kaynak: v.kaynak, semboller: [...v.semboller] }
}

/** J2: doğrula → başarılıysa çıktı dizinini kur. Başarısızsa çıktı dizini hiç oluşturulmaz. */
export function yayinDiziniHazirla(adayDizini, ciktiDizini, typesYolu, bist30Yolu) {
  const bist = new Set(bistSembolleriOku(readFileSync(typesYolu, 'utf8')))
  const d = adayDizinDenetle(adayDizini, bist)
  if (!d.ok) return { ok: false, hatalar: d.hatalar }
  let bist30
  try { bist30 = bist30Oku(bist30Yolu, bist) } catch (e) { return { ok: false, hatalar: [e.message] } }
  if (existsSync(ciktiDizini)) return { ok: false, hatalar: ['çıktı dizini zaten var'] }
  for (const alt of ['public/logolar', 'scripts/logolar', 'lib', 'kontrol']) mkdirSync(join(ciktiDizini, alt), { recursive: true })
  for (const l of d.logolar) copyFileSync(l.yol, join(ciktiDizini, 'public/logolar', `${l.sembol}.webp`))
  for (const k of d.kontaklar) copyFileSync(k.yol, join(ciktiDizini, 'kontrol', k.ad))
  writeFileSync(join(ciktiDizini, 'scripts/logolar/rapor.json'), `${JSON.stringify(d.rapor, null, 2)}\n`)
  writeFileSync(join(ciktiDizini, 'lib/logolar.ts'), logolarTsUret(d.logolar.map((l) => l.sembol)))
  writeFileSync(join(ciktiDizini, 'kontrol/kontrol.html'), kontrolHtmlUret({ rapor: d.rapor, logolar: d.logolar, bist30 }))
  writeFileSync(join(ciktiDizini, 'vercel.json'), VERCEL_JSON)
  return { ok: true, hatalar: [], logoSayisi: d.logolar.length, satirSayisi: d.rapor.satirlar.length }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [aday, cikti, types, bist30] = process.argv.slice(2)
  if (!aday || !cikti || !types) {
    console.error('kullanım: node scripts/logolar/dogrula.mjs <aday-dizini> <cikti-dizini> <types/index.ts> [bist30.json]')
    process.exit(2)
  }
  const r = yayinDiziniHazirla(aday, cikti, types, bist30 ?? null)
  if (!r.ok) {
    console.error(`DOĞRULAMA BAŞARISIZ (${r.hatalar.length} hata):`)
    for (const h of r.hatalar.slice(0, 200)) console.error(`- ${h.replace(/[\r\n\u0085\u2028\u2029]/g, ' ')}`)
    process.exit(1)
  }
  console.log(`Doğrulandı: ${r.logoSayisi} logo, ${r.satirSayisi} rapor satırı.`)
}
