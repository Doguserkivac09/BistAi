/**
 * Resmi akışlar (spec "Veri kaynakları": Fed, ECB, Avrupa Komisyonu, EIA). Şartlar: kamu malı / serbest / CC BY 4.0 —
 * kaynak gösterilir. Başlıklar ekranda olduğu gibi ("resmi kurum yayını · EN") gösterilebilir. Ayrıştırıcı yalnız gerçek
 * fixture'larla yazıldı (`lib/__tests__/fixtures/dunya-rss/`). Faz 1a sondası (koşu 50636808464): dört akış da
 * yönlendirmesiz 200 (`redirect: 'error'` güvenli).
 *
 * OFAC (`home.treasury.gov/system/files/126/ofac.xml`) spec'te vardı ama akış donmuş: 41 öğenin en yenisi
 * 2023-03-31 (aynı koşu). Her koşuda "eski" uyarısı üretmemesi için etkin listeden çıkarıldı; fixture ayrıştırıcı
 * testinde kalır. Yerine geçecek resmi kanal ayrıca aranır.
 */
import { alanEslesir } from './alan-adi'
import { hostAl, htmlTemizle, urlNormalize } from './metin'

export interface ResmiAkis {
  kimlik: string
  ad: string
  url: string
  /** Öğe linklerinin izinli alan adları (nokta sınırlı sonek). */
  alanlar: string[]
}

export const RESMI_AKISLAR: ResmiAkis[] = [
  { kimlik: 'fed', ad: 'Fed', url: 'https://www.federalreserve.gov/feeds/press_all.xml', alanlar: ['federalreserve.gov'] },
  { kimlik: 'ecb', ad: 'ECB', url: 'https://www.ecb.europa.eu/rss/press.html', alanlar: ['ecb.europa.eu'] },
  { kimlik: 'ab_komisyonu', ad: 'Avrupa Komisyonu', url: 'https://ec.europa.eu/commission/presscorner/api/rss?language=en', alanlar: ['ec.europa.eu', 'commission.europa.eu'] },
  { kimlik: 'eia', ad: 'ABD EIA', url: 'https://www.eia.gov/rss/todayinenergy.xml', alanlar: ['eia.gov'] },
]

export interface ResmiOge {
  baslik: string
  url: string
  zaman: string
}

/** Bayt dizisini XML bildirimindeki kodlamaya göre çözer (EIA: ISO-8859-1); varsayılan UTF-8. */
export function xmlCoz(bayt: Uint8Array): string {
  const bas = Buffer.from(bayt.subarray(0, 200)).toString('latin1')
  const kodlama = /encoding\s*=\s*["']([^"']+)["']/i.exec(bas)?.[1]?.toLowerCase()
  const latin = kodlama === 'iso-8859-1' || kodlama === 'latin1' || kodlama === 'windows-1252'
  return new TextDecoder(latin ? 'latin1' : 'utf-8').decode(bayt).replace(/^\uFEFF/, '')
}

function cdataAc(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
}

function etiket(govde: string, ad: string): string | null {
  const m = new RegExp(`<${ad}\\b[^>]*>([\\s\\S]*?)</${ad}>`, 'i').exec(govde)
  return m ? cdataAc(m[1]).trim() : null
}

function zamanAl(govde: string): string | null {
  for (const ad of ['pubDate', 'dc:date', 'published', 'updated']) {
    const v = etiket(govde, ad)
    if (!v) continue
    const ms = Date.parse(v.replace(/\s+/g, ' '))
    if (Number.isFinite(ms)) return new Date(ms).toISOString()
  }
  return null
}

function linkAl(govde: string): string | null {
  const metin = etiket(govde, 'link')
  if (metin) return metin
  return /<link\b[^>]*\bhref\s*=\s*["']([^"']+)["']/i.exec(govde)?.[1] ?? null
}

/** RSS `<item>` / Atom `<entry>` öğelerini çıkarır. Geçersiz öğe atılır ve `hatali` sayılır. */
export function resmiAkisAyristir(xml: string, akis: ResmiAkis): { ogeler: ResmiOge[]; hatali: number } {
  const ogeler: ResmiOge[] = []
  let hatali = 0
  for (const m of xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const govde = m[2]
    const baslik = htmlTemizle(etiket(govde, 'title') ?? '')
    const hamLink = linkAl(govde)
    const url = hamLink ? urlNormalize(htmlTemizle(hamLink)) : null
    const host = url ? hostAl(url) : null
    const zaman = zamanAl(govde)
    if (!baslik || !url || !host || !zaman || !akis.alanlar.some((a) => alanEslesir(host, a))) {
      hatali++
      continue
    }
    ogeler.push({ baslik, url, zaman })
  }
  return { ogeler, hatali }
}
