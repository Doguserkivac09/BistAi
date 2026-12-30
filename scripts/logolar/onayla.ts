/**
 * Logo adaylarından onaylı seti kurar (K3 Faz A0-b; docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "A0-b uygulama notları").
 * Yeniden çalıştırılabilir:
 *
 *   npx tsx scripts/logolar/onayla.ts <aday-kökü> [--olcum <cikti.json>] [--dusus-kabul]
 *
 * `<aday-kökü>`: `logolar/aday` dalının açıldığı boş dizin (`git archive <sha> | tar x -C <dizin>`); içinden yalnız
 * `scripts/logolar/rapor.json` ve `public/logolar/*.webp` okunur (veri olarak; kontrol/, lib/ ve diğerleri yok sayılır).
 * Adımlar: rapor doğrulama (dogrula.mjs `raporDogrula`) → dosya denetimi (ad, WebP imzası, ≤ 20 KB, rapor boyutu) →
 * kontrast ölçümü (sharp; logo `bg-k2-ink` zeminine karıştırılır) → onay kuralları (onay-kurallari.ts) → yazım:
 * `scripts/logolar/onay.json` (619 sembol), `scripts/logolar/rapor.json`, `public/logolar/` (yalnız onaylılar, eskiler
 * silinir), `lib/logolar.ts` (dogrula.mjs `logolarTsUret`). Elle red listesi: `scripts/logolar/elle-red.json`.
 * Korumalar (A0-b DÜZELT): önceki `onay.json` kural denetiminden geçer; onay sayısı öncekine göre %10'dan fazla düşerse
 * hiçbir şey yazılmadan durur (`--dusus-kabul` ile geçilir); önceden onaylı olmayan ya da dosyası değişen onaylılar
 * stdout'ta listelenir ve `onay.json`'da `gozKontrolu` ile işaretlenir — kontak sayfasında gözle onaylanmadan yayına girmez.
 * Kaldırılan semboller (`kural: kaldirildi`) her yolda korunur (kurallar, eksik sembol, `rapor.json` satırı).
 */

import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import sharp from 'sharp'

import { BIST_SYMBOLS } from '../../types'
import { logolarTsUret, raporDogrula, SINIRLAR, webpMi } from './dogrula.mjs'
import { KONTRAST_ESIGI, LISTE_ZEMINI, YAKIN_GORSEL_ESIGI, benzerGruplar, kontrastOlc } from './kontrast-saf'
import {
  eksikleriDoldur,
  gozKontroluListesi,
  kotuKosuDenetle,
  oncekiOnayDogrula,
  onayKurallariUygula,
  raporaKaldirmalariUygula,
  type OnayGirdiSatiri,
  type OnayKaydi,
} from './onay-kurallari'

sharp.cache(false)
sharp.concurrency(1)

const BIST = new Set<string>(BIST_SYMBOLS)

interface RaporSatiri extends OnayGirdiSatiri { boyut?: { en: number; boy: number; bayt: number }; tarih: string }
interface Rapor { surum: 1; uretildi: string; satirlar: RaporSatiri[] }

/** WebP (güvenilmeyen; imza ve boyut önceden denetlenmiş) → ayırt edilen piksel oranı. */
export async function dosyaKontrasti(webp: Buffer): Promise<number> {
  const { data, info } = await sharp(webp, { limitInputPixels: 512 * 512, failOn: 'error' })
    .ensureAlpha()
    .raw()
    .timeout({ seconds: 10 })
    .toBuffer({ resolveWithObject: true })
  if (info.channels !== 4) throw new Error(`kanal sayısı ${info.channels}`)
  return kontrastOlc(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height, LISTE_ZEMINI)
}

/** Neredeyse aynı görsel karşılaştırması için 16×16, zemine karıştırılmış RGB vektörü. */
export async function kucukVektor(webp: Buffer): Promise<number[]> {
  const [r, g, b] = LISTE_ZEMINI
  const data = await sharp(webp, { limitInputPixels: 512 * 512, failOn: 'error' })
    .flatten({ background: { r, g, b } })
    .resize(16, 16, { fit: 'fill' })
    .raw()
    .timeout({ seconds: 10 })
    .toBuffer()
  return [...data]
}

function elleRedOku(yol: string): Record<string, string> {
  const v = JSON.parse(readFileSync(yol, 'utf8')) as unknown
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('elle-red.json nesne değil')
  const sonuc: Record<string, string> = {}
  for (const [s, neden] of Object.entries(v as Record<string, unknown>)) {
    if (!BIST.has(s) || typeof neden !== 'string' || neden.length === 0 || neden.length > 200) throw new Error(`elle-red.json: ${s}`)
    sonuc[s] = neden
  }
  return sonuc
}

async function calistir(argv: string[]): Promise<void> {
  const adayArg = argv[0]
  if (!adayArg) {
    console.error('kullanım: npx tsx scripts/logolar/onayla.ts <aday-kökü> [--olcum <cikti.json>] [--dusus-kabul]')
    process.exit(2)
  }
  const olcumIndeks = argv.indexOf('--olcum')
  const olcumYolu = olcumIndeks > 0 ? argv[olcumIndeks + 1] : undefined
  const dususKabul = argv.includes('--dusus-kabul')
  const aday = resolve(adayArg)
  const kok = process.cwd()
  const adayLogo = join(aday, 'public/logolar')

  const ham = JSON.parse(readFileSync(join(aday, 'scripts/logolar/rapor.json'), 'utf8')) as unknown
  const d = raporDogrula(ham, BIST)
  if (!d.ok) throw new Error(`aday rapor.json doğrulanamadı:\n${(d.hatalar ?? []).slice(0, 50).join('\n')}`)
  const rapor = d.rapor as Rapor

  const shaGrubu = new Map<string, string>()
  const vektorler = new Map<string, number[]>()
  const kontrast = new Map<string, number>()
  const hatalar: string[] = []
  for (const s of rapor.satirlar) {
    if (s.yontem === 'yok') continue
    const yol = join(adayLogo, `${s.sembol}.webp`)
    if (!existsSync(yol) || !lstatSync(yol).isFile()) { hatalar.push(`${s.sembol}: dosya yok`); continue }
    const b = readFileSync(yol)
    if (b.length > SINIRLAR.dosyaBayt || !webpMi(b) || (s.boyut && s.boyut.bayt !== b.length)) { hatalar.push(`${s.sembol}: dosya denetimi`); continue }
    shaGrubu.set(s.sembol, createHash('sha256').update(b).digest('hex'))
    try {
      kontrast.set(s.sembol, await dosyaKontrasti(b))
      vektorler.set(s.sembol, await kucukVektor(b))
    } catch (e) {
      hatalar.push(`${s.sembol}: kontrast ölçülemedi (${(e as Error).message.slice(0, 80)})`)
    }
  }
  if (hatalar.length) throw new Error(`aday dosyaları:\n${hatalar.join('\n')}`)
  // Görsel grubu: birebir aynı dosya (sha256) her zaman aynı grupta. Ayrıca liste zemininde görünür olan
  // (kontrast ≥ eşik) logolar arasında neredeyse aynı görsel (yeniden kodlanmış ortak logo) aynı grupta. Soluk
  // logolar benzerlik karşılaştırmasına girmez: hepsi zemine yakın göründüğü için birbirine "benzer" çıkar.
  const gorunur = new Map([...vektorler].filter(([s]) => (kontrast.get(s) ?? 0) >= KONTRAST_ESIGI))
  const benzer = benzerGruplar(gorunur, YAKIN_GORSEL_ESIGI)
  const hashler = new Map([...shaGrubu].map(([s, h]) => [s, benzer.has(s) ? `benzer:${benzer.get(s)}` : `sha:${h}`]))

  const onayYolu = join(kok, 'scripts/logolar/onay.json')
  const raporYolu = join(kok, 'scripts/logolar/rapor.json')
  const hedef = join(kok, 'public/logolar')
  const onceki = existsSync(onayYolu) ? oncekiOnayDogrula(JSON.parse(readFileSync(onayYolu, 'utf8'))) : {}
  const kaldirilan = new Set(Object.entries(onceki).filter(([, k]) => k.kural === 'kaldirildi').map(([s]) => s))
  const tarih = new Date().toISOString().slice(0, 10)
  const onay: Record<string, OnayKaydi> = eksikleriDoldur(
    onayKurallariUygula({
      satirlar: rapor.satirlar,
      hashler,
      kontrast,
      elleRed: elleRedOku(join(kok, 'scripts/logolar/elle-red.json')),
      esik: KONTRAST_ESIGI,
      kaldirilan,
      tarih,
    }),
    BIST_SYMBOLS,
    onceki,
    tarih,
  )
  const onayli = Object.entries(onay).filter(([, k]) => k.durum === 'onay').map(([s]) => s).sort()

  // Kötü koşu koruması: hiçbir dosya silinmeden/yazılmadan önce.
  const oncekiOnayli = Object.entries(onceki).filter(([, k]) => k.durum === 'onay').map(([s]) => s)
  const denetim = kotuKosuDenetle({ onceki: oncekiOnayli.length, yeni: onayli.length, dususKabul })
  if (denetim.dur) throw new Error(denetim.mesaj)
  if (denetim.mesaj) console.warn(denetim.mesaj)
  const oncekiSha = new Map<string, string>()
  for (const s of oncekiOnayli) {
    const yol = join(hedef, `${s}.webp`)
    if (existsSync(yol) && lstatSync(yol).isFile()) oncekiSha.set(s, createHash('sha256').update(readFileSync(yol)).digest('hex'))
  }
  const goz = gozKontroluListesi(oncekiSha, onayli, shaGrubu)
  for (const s of goz.yeni) onay[s] = { ...onay[s]!, gozKontrolu: 'yeni' }
  for (const s of goz.degisen) onay[s] = { ...onay[s]!, gozKontrolu: 'dosya-degisti' }

  const oncekiRapor = existsSync(raporYolu) ? (JSON.parse(readFileSync(raporYolu, 'utf8')) as { satirlar?: unknown }) : {}
  const oncekiSatirlar = Array.isArray(oncekiRapor.satirlar) ? (oncekiRapor.satirlar as RaporSatiri[]) : []
  const yazilacakRapor = raporaKaldirmalariUygula(rapor, oncekiSatirlar, kaldirilan, new Date().toISOString())
  const raporDenetimi = raporDogrula(yazilacakRapor, BIST)
  if (!raporDenetimi.ok) throw new Error(`yazılacak rapor.json doğrulanamadı:\n${(raporDenetimi.hatalar ?? []).slice(0, 20).join('\n')}`)

  if (existsSync(hedef)) for (const ad of readdirSync(hedef)) if (/^[A-Z0-9]{1,10}\.webp$/.test(ad)) rmSync(join(hedef, ad))
  mkdirSync(hedef, { recursive: true })
  for (const s of onayli) copyFileSync(join(adayLogo, `${s}.webp`), join(hedef, `${s}.webp`))

  const sirali = Object.fromEntries(Object.keys(onay).sort().map((s) => [s, onay[s]!]))
  writeFileSync(onayYolu, `${JSON.stringify(sirali, null, 2)}\n`)
  writeFileSync(raporYolu, `${JSON.stringify(yazilacakRapor, null, 2)}\n`)
  writeFileSync(join(kok, 'lib/logolar.ts'), logolarTsUret(onayli))

  const sayac: Record<string, number> = {}
  for (const k of Object.values(onay)) sayac[k.kural] = (sayac[k.kural] ?? 0) + 1
  console.log(`Onaylı: ${onayli.length} / ${BIST_SYMBOLS.length}. Kural dağılımı: ${JSON.stringify(sayac)}`)
  if (goz.yeni.length || goz.degisen.length) {
    console.log('GÖZLE KONTROL GEREKİR (kontak sayfasında bakılmadan yayına girmez; onay.json `gozKontrolu`):')
    if (goz.yeni.length) console.log(`  yeni onay (${goz.yeni.length}): ${goz.yeni.join(', ')}`)
    if (goz.degisen.length) console.log(`  dosyası değişen (${goz.degisen.length}): ${goz.degisen.join(', ')}`)
  }
  if (olcumYolu) {
    const olcum = [...kontrast].map(([sembol, oran]) => ({ sembol, oran: Number(oran.toFixed(4)), kural: onay[sembol]?.kural })).sort((a, b) => a.oran - b.oran)
    writeFileSync(olcumYolu, `${JSON.stringify({ esik: KONTRAST_ESIGI, zemin: LISTE_ZEMINI, olcum }, null, 2)}\n`)
  }
}

// tsx bu projede CJS üretir (import.meta.url yok); doğrudan çalıştırma dosya adından anlaşılır.
if (process.argv[1] && /onayla\.ts$/.test(process.argv[1])) {
  calistir(process.argv.slice(2)).catch((e: Error) => {
    console.error(e.message)
    process.exit(1)
  })
}
