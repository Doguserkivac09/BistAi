/**
 * GKG 15 dakikalık dosya damgaları, watermark ve deneme kuralı (spec "1. topla": dosya listesi, aday damgalar,
 * hata kuralları). Saf fonksiyonlar.
 *
 * - URL veriden alınmaz: `lastupdate.txt` satırından yalnız damga regex ile alınır, URL koddan kurulur (sabit host).
 * - Watermark = en büyük D öyle ki pencere başından D'ye kadar her damga `islendi` ya da `kacirilan`.
 * - Pencere = L dahil son 24 saat (96 damga). Pencereden eski ve işlenmemiş damga (denenmiş ya da hiç denenmemiş)
 *   `kacirilan` olur.
 */

export const GKG_HOST = 'data.gdeltproject.org'
export const PENCERE_DAMGA = 96
export const DOSYA_TAVANI = 48
export const DENEME_TAVANI = 3
const ADIM_MS = 15 * 60_000

export type DosyaDurumu = 'bekliyor' | 'islendi' | 'kacirilan'

export interface DosyaKaydi {
  damga: string
  durum: DosyaDurumu
  deneme: number
}

export interface LastupdateGkg {
  damga: string
  boyut: number
  md5: string
}

export function damgaMs(damga: string): number {
  return Date.UTC(+damga.slice(0, 4), +damga.slice(4, 6) - 1, +damga.slice(6, 8), +damga.slice(8, 10), +damga.slice(10, 12), +damga.slice(12, 14))
}

export function msDamga(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`
}

/** `^\d{14}$`, dakika 00/15/30/45, saniye 00 ve gerçek bir UTC tarih. */
export function damgaGecerli(damga: string): boolean {
  if (!/^\d{14}$/.test(damga)) return false
  if (!['00', '15', '30', '45'].includes(damga.slice(10, 12)) || damga.slice(12, 14) !== '00') return false
  const ms = damgaMs(damga)
  return Number.isFinite(ms) && msDamga(ms) === damga
}

export function damgaKaydir(damga: string, adim: number): string {
  return msDamga(damgaMs(damga) + adim * ADIM_MS)
}

/** Sabit host + https; damga doğrulanmadan URL kurulmaz. */
export function gkgUrl(damga: string): string {
  if (!damgaGecerli(damga)) throw new Error('geçersiz GKG damgası')
  return `https://${GKG_HOST}/gdeltv2/${damga}.gkg.csv.zip`
}

/** `lastupdate.txt` → GKG satırının damgası, boyutu ve MD5'i. Biçim bozuksa null (koşu `basarisiz`). */
export function lastupdateAyristir(metin: string): LastupdateGkg | null {
  for (const satir of metin.split('\n')) {
    const p = satir.trim().split(/\s+/)
    if (p.length !== 3 || !p[2].endsWith('.gkg.csv.zip')) continue
    const damga = /\/(\d+)\.gkg\.csv\.zip$/.exec(p[2])?.[1]
    if (!damga || !damgaGecerli(damga)) return null
    if (!/^\d{1,9}$/.test(p[0]) || !/^[0-9a-f]{32}$/.test(p[1])) return null
    return { damga, boyut: Number(p[0]), md5: p[1] }
  }
  return null
}

/** L dahil son 24 saatin damgaları, eskiden yeniye. */
export function pencere(L: string): string[] {
  return Array.from({ length: PENCERE_DAMGA }, (_, i) => damgaKaydir(L, i - (PENCERE_DAMGA - 1)))
}

function bitti(k: DosyaKaydi | undefined): boolean {
  return k?.durum === 'islendi' || k?.durum === 'kacirilan'
}

export function watermark(L: string, kayitlar: Map<string, DosyaKaydi>): string | null {
  let w: string | null = null
  for (const d of pencere(L)) {
    if (!bitti(kayitlar.get(d))) break
    w = d
  }
  return w
}

/** Boşluk üretiminin tavanı: GKG dosya kayıtlarının saklama süresi (30 gün). */
export const BOSLUK_TAVANI = 30 * PENCERE_DAMGA

/**
 * Bu koşuda denenecek damgalar (watermark'tan sonra bitmemiş olanlar; en eski önce, en çok `tavan`) ve `kacirilan`
 * yazılacak damgalar: pencereden eski olup hâlâ `bekliyor` olanlar + hiç denenmeden pencereden düşenler (V2: pencere
 * öncesindeki son kayıtlı damga `sonOnceki` ile pencere başı arasındaki boşluk; ör. 3 koşu kaçtıysa). İlk koşuda
 * (`sonOnceki` null) boşluk yoktur. Boşluk en çok 30 gün geriye üretilir.
 */
export function adayDamgalar(
  L: string,
  kayitlar: Map<string, DosyaKaydi>,
  pencereOncesiBekleyenler: string[],
  tavan: number = DOSYA_TAVANI,
  sonOnceki: string | null = null,
): { adaylar: string[]; kacirilacak: string[]; geride: number } {
  const ilk = pencere(L)[0]
  const bitmemis = pencere(L).filter((d) => !bitti(kayitlar.get(d)))
  const bosluk: string[] = []
  if (sonOnceki && damgaGecerli(sonOnceki) && sonOnceki < ilk) {
    const alt = damgaKaydir(ilk, -BOSLUK_TAVANI)
    let d = sonOnceki < alt ? alt : damgaKaydir(sonOnceki, 1)
    while (d < ilk) {
      bosluk.push(d)
      d = damgaKaydir(d, 1)
    }
  }
  const kacirilacak = [...new Set([...pencereOncesiBekleyenler.filter((d) => d < ilk), ...bosluk])].sort()
  return { adaylar: bitmemis.slice(0, tavan), kacirilacak, geride: bitmemis.length }
}

/** Başarısız deneme sonrası durum: 3. başarısız denemede `kacirilan`. */
export function denemeSonrasi(oncekiDeneme: number): { durum: DosyaDurumu; deneme: number } {
  const deneme = oncekiDeneme + 1
  return { durum: deneme >= DENEME_TAVANI ? 'kacirilan' : 'bekliyor', deneme }
}
