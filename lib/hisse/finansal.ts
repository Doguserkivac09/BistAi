/**
 * K2 Hisse Detay "Finansal" sekmesinin kart satırları (docs/specs/2026-12-29-k2-hisse-detay.md F).
 * Kaynaklar: `/api/earnings-quality` (İş Yatırım çeyreklik tablolarından son 12 ay net kâr, hasılat,
 * hasılat yıllık değişimi, faaliyet nakdi / net kâr ve tek çeyrek net kâr serisi `quarterlyNetIncome`),
 * `/api/bank-health` (bankada net kâr yıllık değişimi), `/api/fundamentals` (Yahoo: serbest nakit akışı;
 * net kâr değişimi yalnız İş Yatırım serisi yoksa, "çeyrek belirtilmiyor" etiketiyle). Net kâr değişimleri
 * tek çeyrek serisinden, çeyrek etiketiyle (`lib/hisse/ceyrek-kar.ts`); tutarlar nominal. Olmayan kalem
 * "veri yok"; okuma hatası "şu an alınamadı", evren dışı ortak liste dışı metni (M4, İ3; G5 korumaları
 * eski KarKalitesi kartından buraya taşındı). Değişimler renksiz (K1 kararı 1). Saf; istemci güvenli.
 */

import type { YahooFundamentals } from '@/lib/yahoo-fundamentals'
import { sayiMetni } from '@/lib/k1-bicim'
import { buyukSayi, oranYuzde, yuzdeIsaretli, VERI_YOK } from '@/lib/hisse/bicim'
import { ceyrekEtiketi, karOlguKisa, netKarDegisimleri, type CeyrekKar, type KarDegisimi } from '@/lib/hisse/ceyrek-kar'
import { panelYanitiOku } from '@/lib/panel-yaniti'
import { LISTE_DISI_METNI } from '@/lib/sembol-evreni'

export { VERI_YOK }
export const ALINAMADI = 'şu an alınamadı'
export const BANKADA_YOK = 'bankada uygulanmaz'
export const ISY_ALINAMADI = 'İş Yatırım çeyreklik tablo verisi şu an alınamadı.'
const NOMINAL = 'İş Yatırım tek çeyrek tablosu · nominal TL'
const YUKLENIYOR = '…'

export type OkumaDurumu = 'yukleniyor' | 'tamam' | 'hata' | 'evren_disi'

export interface KarVerisi {
  durum: OkumaDurumu
  netKar?: number | null
  donem?: 'ttm' | 'quarter'
  sonCeyrek?: string | null
  hasilat?: number | null
  /** Oran (0.21 = %21). */
  hasilatYoY?: number | null
  /** Faaliyet nakdi / net kâr (kat). */
  fcfDonusum?: number | null
  /** Tek çeyrek net kâr serisi (eskiden önbelleğe yazılmış yanıtta yok olabilir). */
  ceyrekler?: CeyrekKar[]
}

interface EqYaniti {
  applicable: boolean
  reason?: string
  netIncome?: number | null
  periodBasis?: 'ttm' | 'quarter'
  lastQuarter?: string
  bridge?: { key: string; amount: number }[]
  revenueYoY?: number | null
  fcfConversion?: number | null
  quarterlyNetIncome?: unknown
}

function ceyreklerMi(x: unknown): x is CeyrekKar[] {
  return Array.isArray(x) && x.every((q) => q && typeof q.label === 'string' && (q.netIncome === null || typeof q.netIncome === 'number'))
}

/** `/api/earnings-quality` yanıtı → KarVerisi. `!r.ok` → hata; 400 evren_disi → evren_disi; `reason:'error'` → hata. */
/** Ekranda yazılacak hasılat yıllık değişimi: |değişim| > %500 → yüzde anlamsız, yazılmaz (D7). Sınır
 *  yalnız gösterimde; motor ham değeri bayrak/skor için korur. */
export function hasilatYoYGosterim(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 5 ? v : null
}

export async function karVerisiOku(r: Response): Promise<KarVerisi> {
  const d = await panelYanitiOku<EqYaniti>(r, (x): x is EqYaniti => !!x && typeof x === 'object' && 'applicable' in x)
  if (d.tur === 'evren_disi') return { durum: 'evren_disi' }
  if (d.tur !== 'tamam') return { durum: 'hata' }
  const v = d.veri
  if (v.reason === 'error') return { durum: 'hata' }
  return {
    durum: 'tamam',
    netKar: v.netIncome ?? null,
    donem: v.periodBasis,
    sonCeyrek: v.lastQuarter ?? null,
    hasilat: v.bridge?.find((b) => b.key === 'revenue')?.amount ?? null,
    hasilatYoY: hasilatYoYGosterim(v.revenueYoY),
    fcfDonusum: v.fcfConversion ?? null,
    ceyrekler: ceyreklerMi(v.quarterlyNetIncome) ? v.quarterlyNetIncome : undefined,
  }
}

export interface BankaVerisi {
  durum: OkumaDurumu
  /** Yüzde (24.3 = %24,3). */
  netKarYoYPct: number | null
  sonCeyrek: string | null
}

export interface FinansalSatir {
  etiket: string
  deger: string
  dipnot?: string
}
export interface FinansalKart {
  baslik: 'Net kâr' | 'Satışlar' | 'Nakit akışı'
  satirlar: FinansalSatir[]
  kaynak: string
  /** Kaynak okunamadıysa ya da sembol liste dışındaysa kartın altında tek satır. */
  uyari?: string
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Durumlu kaynak: yükleniyor → "…", hata → "şu an alınamadı", değer yoksa "veri yok". */
function durumlu(durum: OkumaDurumu, deger: number | null | undefined, bicim: (v: number) => string): string {
  if (durum === 'yukleniyor') return YUKLENIYOR
  if (durum === 'hata') return ALINAMADI
  return sonlu(deger) ? bicim(deger) : VERI_YOK
}

/** Değişim hücresi: yüzde, yoksa olgu, o da yoksa "yüzde hesaplanmadı" (taban sıfır ya da çok küçük). */
function degisimDegeri(d: KarDegisimi | null): string {
  if (!d) return VERI_YOK
  if (d.oran != null) return oranYuzde(d.oran)
  return d.olgu ? karOlguKisa(d.olgu) : 'yüzde hesaplanmadı'
}

function uyariMetni(durum: OkumaDurumu): string | undefined {
  return durum === 'hata' ? ISY_ALINAMADI : durum === 'evren_disi' ? LISTE_DISI_METNI : undefined
}

const tl = (v: number) => buyukSayi(v, '₺')
const HASILAT_YOY = 'Hasılat yıllık değişim (son çeyrek, geçen yılın aynı çeyreğine göre)'
const kat = (v: number) => `${sayiMetni(v, 2)} kat`

export function finansalKartlar({ kar, fund, banka }: {
  kar: KarVerisi
  fund: Pick<YahooFundamentals, 'earningsGrowth' | 'revenueGrowth' | 'freeCashflow'> | null
  /** Banka/finans hissesinde banka verisi; değilse `false`. */
  banka: BankaVerisi | false
}): FinansalKart[] {
  const donem = kar.donem === 'quarter' ? 'son çeyrek' : 'son 12 ay'
  const isy = banka ? 'İş Yatırım (banka tabloları)' : `İş Yatırım çeyreklik tabloları${kar.sonCeyrek ? `, son çeyrek ${ceyrekEtiketi(kar.sonCeyrek)}` : ''}`

  const ceyrek = !banka && kar.durum === 'tamam' ? netKarDegisimleri(kar.ceyrekler) : null
  const netKar: FinansalSatir[] = [
    banka
      ? { etiket: 'Net kâr (son 12 ay)', deger: VERI_YOK }
      : { etiket: `Net kâr (${donem})`, deger: durumlu(kar.durum, kar.netKar, tl) },
  ]
  if (ceyrek) {
    netKar.push(
      { etiket: `Net kâr (${ceyrek.etiket})`, deger: sonlu(ceyrek.netKar) ? tl(ceyrek.netKar) : VERI_YOK, dipnot: NOMINAL },
      { etiket: `Yıllık değişim (${ceyrek.etiket}, geçen yılın aynı çeyreğine göre)`, deger: degisimDegeri(ceyrek.yillik), dipnot: NOMINAL },
      { etiket: `Çeyreklik değişim (${ceyrek.etiket}, önceki çeyreğe göre)`, deger: degisimDegeri(ceyrek.ceyreklik), dipnot: NOMINAL },
    )
  } else if (!banka) {
    netKar.push(
      sonlu(fund?.earningsGrowth)
        ? { etiket: 'Yıllık değişim (geçen yılın aynı dönemine göre)', deger: oranYuzde(fund!.earningsGrowth), dipnot: 'Yahoo, çeyrek belirtilmiyor · nominal' }
        : { etiket: 'Yıllık değişim (son çeyrek, geçen yılın aynı çeyreğine göre)', deger: kar.durum === 'tamam' ? VERI_YOK : durumlu(kar.durum, null, tl) },
      { etiket: 'Çeyreklik değişim (son çeyrek, önceki çeyreğe göre)', deger: kar.durum === 'tamam' ? VERI_YOK : durumlu(kar.durum, null, tl) },
    )
  }
  if (banka) {
    netKar.push({
      etiket: 'Yıllık değişim (son 12 ay, bir yıl öncesine göre)',
      deger: durumlu(banka.durum, banka.netKarYoYPct, (v) => yuzdeIsaretli(v, 1)),
      dipnot: banka.sonCeyrek ? `son çeyrek ${banka.sonCeyrek}` : undefined,
    })
  }

  const satislar: FinansalSatir[] = banka
    ? [{ etiket: 'Hasılat (son 12 ay)', deger: BANKADA_YOK }, { etiket: HASILAT_YOY, deger: BANKADA_YOK }]
    : [
        { etiket: `Hasılat (${donem})`, deger: durumlu(kar.durum, kar.hasilat, tl) },
        sonlu(kar.hasilatYoY) || !sonlu(fund?.revenueGrowth)
          ? { etiket: HASILAT_YOY, deger: durumlu(kar.durum, kar.hasilatYoY, oranYuzde), dipnot: 'nominal' }
          : { etiket: HASILAT_YOY, deger: oranYuzde(fund!.revenueGrowth), dipnot: 'Yahoo Finance · nominal' },
      ]

  const nakit: FinansalSatir[] = [
    { etiket: 'Serbest nakit akışı', deger: sonlu(fund?.freeCashflow) ? tl(fund!.freeCashflow) : VERI_YOK, dipnot: 'Yahoo Finance' },
    banka
      ? { etiket: 'Faaliyet nakdi / net kâr', deger: BANKADA_YOK }
      : { etiket: 'Faaliyet nakdi / net kâr', deger: durumlu(kar.durum, kar.fcfDonusum, kat) },
  ]

  const uyari = uyariMetni(banka ? banka.durum : kar.durum)
  return [
    { baslik: 'Net kâr', satirlar: netKar, kaynak: ceyrek ? isy : `${isy} · Yahoo Finance`, uyari },
    { baslik: 'Satışlar', satirlar: satislar, kaynak: isy, uyari: banka ? undefined : uyari },
    { baslik: 'Nakit akışı', satirlar: nakit, kaynak: `${isy} · Yahoo Finance`, uyari: banka ? undefined : uyari },
  ]
}
