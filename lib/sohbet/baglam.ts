/**
 * AI Asistan bağlam blokları — saf biçimleyiciler (docs/specs/2026-12-30-ai-asistan-talimati.md PR-1a madde 3).
 * Veri erişimi `lib/sohbet/baglam-veri.ts`'te; burada ağ/DB yok (M2). Testler: sohbet-baglam, sohbet-talimati.
 *
 * Makro (İ2, İ3):
 *  - Girdi `formatMacroResponse` biçimidir (lib/macro-service.ts): küçük harfli `indicators.usdtry|vix|brent|gold`
 *    (`MacroQuote.price`) ve `turkey.policyRate|inflation` (`TurkeyIndicator.value/source/history`). Makro skor okunmaz.
 *  - `updatedAt` her iki kaynakta da ÇEKİM anıdır (`new Date()`), veri dönemi değil → "çekildi <saat>".
 *    Türkiye göstergesinin dönemi `history` son tarihidir ("dönem: Kasım 2026"); boşsa "dönem bilgisi yok".
 *    Yahoo'da `regularMarketTime` (son işlem) varsa ayrıca yazılır.
 *  - Sabit yedek kaynaklı (`YEDEK_KAYNAK`: hardcoded, error-fallback, proxy-estimate) değerin RAKAMI yazılmaz:
 *    "…: güncel veri alınamadı". Gerçek proxy değeri "(tahmini, proxy)" etiketiyle kalır. Değeri olmayan alan
 *    için satır yazılmaz; sıfır ya da ortalamayla doldurulmaz.
 *
 * Portföy (İ4): aynı sembol birleşir (toplam lot, ağırlıklı ortalama alış), maliyete göre ağırlık (toplam %100),
 * satır sınırı aşılırsa "ilk N / toplam M kayıt; ağırlıklar eksik" (DB satırı = kayıt; birleşmiş sembol = pozisyon),
 * sembolü/lotu/fiyatı geçersiz olduğu için düşen kayıt varsa "N kayıttan K tanesi okunamadı; ağırlıklar eksik",
 * sonda iki sabit uyarı satırı.
 */

import { sayiMetni } from '@/lib/bicim-cekirdek'
import { trSaatMetni } from '@/lib/piyasa/endeks'
import { YEDEK_KAYNAK } from '@/lib/piyasa/turkiye-gosterge'

// ── Makro ────────────────────────────────────────────────────────────

export interface YahooGostergeGirdisi {
  price: number
  /** Çekim anı (ISO) — `MacroQuote.updatedAt = new Date()` */
  updatedAt?: string | null
  /** Yahoo `meta.regularMarketTime` (ISO); varsa son işlem zamanı */
  regularMarketTime?: string | null
}

export interface TurkiyeGostergeGirdisi {
  value: number
  source?: string | null
  /** Çekim anı (ISO) — `TurkeyIndicator.updatedAt = new Date()` */
  updatedAt?: string | null
  history?: readonly { date: string; value: number }[] | null
}

export interface MakroBaglamGirdisi {
  indicators?: {
    usdtry?: YahooGostergeGirdisi | null
    vix?: YahooGostergeGirdisi | null
    brent?: YahooGostergeGirdisi | null
    gold?: YahooGostergeGirdisi | null
  } | null
  turkey?: {
    policyRate?: TurkiyeGostergeGirdisi | null
    inflation?: TurkiyeGostergeGirdisi | null
  } | null
}

const YAHOO_GOSTERGELERI: readonly { anahtar: 'usdtry' | 'vix' | 'brent' | 'gold'; etiket: string; ondalik: number; birim: string }[] = [
  { anahtar: 'usdtry', etiket: 'USD/TRY', ondalik: 2, birim: '' },
  { anahtar: 'vix', etiket: 'VIX', ondalik: 2, birim: '' },
  { anahtar: 'brent', etiket: 'Brent petrol', ondalik: 2, birim: ' USD/varil' },
  { anahtar: 'gold', etiket: 'Altın (ons)', ondalik: 0, birim: ' USD' },
]

const TURKIYE_GOSTERGELERI: readonly { anahtar: 'policyRate' | 'inflation'; etiket: string }[] = [
  { anahtar: 'policyRate', etiket: 'TCMB politika faizi' },
  { anahtar: 'inflation', etiket: 'TÜFE (yıllık)' },
]

const ALINAMADI = 'güncel veri alınamadı'
const PROXY = /proxy|tahmin|estimate/i
const TR_AY_YIL = new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', month: 'long', year: 'numeric' })

function saat(iso: string | null | undefined): string | null {
  const t = typeof iso === 'string' ? Date.parse(iso) : Number.NaN
  return Number.isFinite(t) ? trSaatMetni(t) : null
}

function cekildi(iso: string | null | undefined): string {
  const s = saat(iso)
  return s ? `çekildi ${s}` : 'çekim saati bilinmiyor'
}

/** `history` içindeki en son geçerli tarih → "Kasım 2026"; yoksa null. */
function donem(history: TurkiyeGostergeGirdisi['history']): string | null {
  const tarihler = (history ?? []).map((h) => h?.date).filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d))
  if (tarihler.length === 0) return null
  const son = tarihler.sort().at(-1)!
  const [y, a] = son.split('-').map(Number)
  return TR_AY_YIL.format(new Date(Date.UTC(y!, a! - 1, 1)))
}

function kaynakAdi(source: string | null | undefined): string {
  const s = (source ?? '').trim()
  if (/tradingeconomics/i.test(s)) return 'TradingEconomics'
  if (/evds/i.test(s)) return 'TCMB EVDS'
  const temiz = s.replace(/\(scrape\)/i, '').replace(/[<>]/g, '').trim().slice(0, 40)
  return temiz || 'kaynak belirtilmemiş'
}

/** Makro bloğunun satırları (değeri olmayan gösterge için satır yok). */
export function makroSatirlari(g: MakroBaglamGirdisi | null | undefined): string[] {
  const satirlar: string[] = []
  for (const { anahtar, etiket, ondalik, birim } of YAHOO_GOSTERGELERI) {
    const q = g?.indicators?.[anahtar]
    if (!q || typeof q.price !== 'number' || !Number.isFinite(q.price)) continue
    const islem = saat(q.regularMarketTime)
    satirlar.push([`${etiket}: ${sayiMetni(q.price, ondalik)}${birim}`, 'Yahoo', islem ? `son işlem ${islem}` : null, cekildi(q.updatedAt)]
      .filter(Boolean).join(' · '))
  }
  for (const { anahtar, etiket } of TURKIYE_GOSTERGELERI) {
    const t = g?.turkey?.[anahtar]
    if (!t) continue
    if (YEDEK_KAYNAK.test(t.source ?? '')) { satirlar.push(`${etiket}: ${ALINAMADI}`); continue }
    if (typeof t.value !== 'number' || !Number.isFinite(t.value)) continue
    const proxy = PROXY.test(t.source ?? '') ? ' (tahmini, proxy)' : ''
    const d = donem(t.history)
    satirlar.push([`${etiket}: %${sayiMetni(t.value, 2)}${proxy}`, kaynakAdi(t.source), d ? `dönem: ${d}` : 'dönem bilgisi yok', cekildi(t.updatedAt)]
      .join(' · '))
  }
  return satirlar
}

// ── Portföy ──────────────────────────────────────────────────────────

export interface PortfoySatiri {
  sembol: string
  miktar: number
  alis_fiyati: number
}

export const PORTFOY_UYARI_SATIRLARI = [
  'Ağırlıklar alış maliyetine göredir; fiyat değişimi, bedelsiz ya da bölünme sonrası güncel dağılım farklı olabilir.',
  'Güncel fiyat bu bağlamda yok; kâr/zarar hesaplanamaz.',
] as const

/**
 * BIST sembolü yalnız harf-rakam; Yahoo'nun ".IS" soneki kırpılır (THYAO.IS ile THYAO birleşir), kullanıcı
 * girdisinden gelen başka karakter (etiket, boşluk) atılır.
 */
function sembolTemizle(s: unknown): string {
  return typeof s === 'string' ? s.trim().toUpperCase().replace(/\.IS$/, '').replace(/[^A-Z0-9]/g, '').slice(0, 10) : ''
}

/** En büyük kalan yöntemi: yuvarlanmış yüzdelerin toplamı tam 100. */
function yuzdeler(paylar: readonly number[]): number[] {
  const toplam = paylar.reduce((a, b) => a + b, 0)
  if (!(toplam > 0)) return paylar.map(() => 0)
  const ham = paylar.map((p) => (p / toplam) * 100)
  const taban = ham.map(Math.floor)
  let kalan = 100 - taban.reduce((a, b) => a + b, 0)
  const sira = ham.map((h, i) => ({ i, k: h - taban[i]! })).sort((a, b) => b.k - a.k || a.i - b.i)
  for (const { i } of sira) {
    if (kalan <= 0) break
    taban[i]! += 1
    kalan -= 1
  }
  return taban
}

/**
 * Portföy bloğu. `toplam` kullanıcının toplam satır sayısı (sınırla kesilmişse okunan satırdan fazla);
 * `sinir` okunacak en çok satır. Hiç satır yoksa boş metin; satırlar var ama hiçbiri
 * temizlikten geçmezse "okunamadı" notu (portföy yok gibi yanlış olgu söylenmez, İ3).
 */
export function portfoyBlogu(satirlar: readonly PortfoySatiri[], secenek: { toplam?: number; sinir?: number } = {}): string {
  const okunan = secenek.sinir != null ? satirlar.slice(0, secenek.sinir) : satirlar
  const birlesik = new Map<string, { lot: number; maliyet: number }>()
  let dusen = 0
  for (const s of okunan) {
    const sembol = sembolTemizle(s.sembol)
    const lot = Number(s.miktar)
    const fiyat = Number(s.alis_fiyati)
    if (!sembol || !Number.isFinite(lot) || !Number.isFinite(fiyat) || lot <= 0 || fiyat <= 0) { dusen += 1; continue }
    const o = birlesik.get(sembol) ?? { lot: 0, maliyet: 0 }
    birlesik.set(sembol, { lot: o.lot + lot, maliyet: o.maliyet + lot * fiyat })
  }
  if (birlesik.size === 0) {
    return dusen > 0 ? `${dusen} kayıt var ama hiçbiri okunamadı; portföy hakkında bilgi verilemez.` : ''
  }

  const girisler = [...birlesik.entries()]
  const agirlik = yuzdeler(girisler.map(([, v]) => v.maliyet))
  const liste = girisler.map(([sembol, v], i) => {
    const lot = sayiMetni(v.lot, Number.isInteger(v.lot) ? 0 : 2)
    return `${sembol} ${lot} lot @ ${sayiMetni(v.maliyet / v.lot, 2)} ₺ (%${agirlik[i]})`
  })

  const eksik = secenek.toplam != null && secenek.toplam > okunan.length
  return [
    eksik ? `ilk ${okunan.length} / toplam ${secenek.toplam} kayıt; ağırlıklar eksik` : null,
    dusen > 0 ? `${okunan.length} kayıttan ${dusen} tanesi okunamadı; ağırlıklar eksik` : null,
    `${birlesik.size} pozisyon (maliyete göre ağırlık): ${liste.join(' · ')}`,
    ...PORTFOY_UYARI_SATIRLARI,
  ].filter(Boolean).join('\n')
}
