/**
 * K2 Hisse Detay "Finansal" sekmesinin kart satırları (docs/specs/2026-12-29-k2-hisse-detay.md F).
 * Kaynaklar (uçlar değişmez): `/api/earnings-quality` (İş Yatırım çeyreklik tablolarından son 12 ay
 * net kâr, hasılat, hasılat yıllık değişimi, faaliyet nakdi / net kâr), `/api/bank-health` (bankada net
 * kâr yıllık değişimi), `/api/fundamentals` (Yahoo: son çeyrek net kâr yıllık değişimi, serbest nakit
 * akışı). Olmayan kalem "veri yok"; okuma hatası "şu an alınamadı" (M4, İ3). Değişimler renksiz
 * (renk yalnız gerçekleşmiş fiyat değişiminde, K1 kararı 1). Saf; istemci güvenli.
 */

import type { YahooFundamentals } from '@/lib/yahoo-fundamentals'
import { sayiMetni } from '@/lib/k1-bicim'
import { buyukSayi, oranYuzde, yuzdeIsaretli, VERI_YOK } from '@/lib/hisse/bicim'

export { VERI_YOK }
export const ALINAMADI = 'şu an alınamadı'
export const BANKADA_YOK = 'bankada uygulanmaz'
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
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Durumlu kaynak: yükleniyor → "…", hata → "şu an alınamadı", değer yoksa "veri yok". */
function durumlu(durum: OkumaDurumu, deger: number | null | undefined, bicim: (v: number) => string): string {
  if (durum === 'yukleniyor') return YUKLENIYOR
  if (durum === 'hata') return ALINAMADI
  return sonlu(deger) ? bicim(deger) : VERI_YOK
}

const tl = (v: number) => buyukSayi(v, '₺')
const kat = (v: number) => `${sayiMetni(v, 2)} kat`

export function finansalKartlar({ kar, fund, banka }: {
  kar: KarVerisi
  fund: Pick<YahooFundamentals, 'earningsGrowth' | 'revenueGrowth' | 'freeCashflow'> | null
  /** Banka/finans hissesinde banka verisi; değilse `false`. */
  banka: BankaVerisi | false
}): FinansalKart[] {
  const donem = kar.donem === 'quarter' ? 'son çeyrek' : 'son 12 ay'
  const isy = banka ? 'İş Yatırım (banka tabloları)' : `İş Yatırım çeyreklik tabloları${kar.sonCeyrek ? `, son çeyrek ${kar.sonCeyrek}` : ''}`

  const netKar: FinansalSatir[] = [
    banka
      ? { etiket: 'Net kâr (son 12 ay)', deger: VERI_YOK }
      : { etiket: `Net kâr (${donem})`, deger: durumlu(kar.durum, kar.netKar, tl) },
    {
      etiket: 'Yıllık değişim (son çeyrek, geçen yılın aynı çeyreğine göre)',
      deger: sonlu(fund?.earningsGrowth) ? oranYuzde(fund!.earningsGrowth) : VERI_YOK,
      dipnot: 'Yahoo Finance',
    },
    { etiket: 'Çeyreklik değişim (önceki çeyreğe göre)', deger: VERI_YOK, dipnot: 'bu kalem şu an sunulmuyor' },
  ]
  if (banka) {
    netKar.push({
      etiket: 'Yıllık değişim (son 12 ay, bir yıl öncesine göre)',
      deger: durumlu(banka.durum, banka.netKarYoYPct, (v) => yuzdeIsaretli(v, 1)),
      dipnot: banka.sonCeyrek ? `son çeyrek ${banka.sonCeyrek}` : undefined,
    })
  }

  const satislar: FinansalSatir[] = banka
    ? [{ etiket: 'Hasılat (son 12 ay)', deger: BANKADA_YOK }, { etiket: 'Hasılat yıllık değişim', deger: BANKADA_YOK }]
    : [
        { etiket: `Hasılat (${donem})`, deger: durumlu(kar.durum, kar.hasilat, tl) },
        sonlu(kar.hasilatYoY) || !sonlu(fund?.revenueGrowth)
          ? { etiket: 'Hasılat yıllık değişim', deger: durumlu(kar.durum, kar.hasilatYoY, oranYuzde) }
          : { etiket: 'Hasılat yıllık değişim', deger: oranYuzde(fund!.revenueGrowth), dipnot: 'Yahoo Finance, son çeyrek' },
      ]

  const nakit: FinansalSatir[] = [
    { etiket: 'Serbest nakit akışı', deger: sonlu(fund?.freeCashflow) ? tl(fund!.freeCashflow) : VERI_YOK, dipnot: 'Yahoo Finance' },
    banka
      ? { etiket: 'Faaliyet nakdi / net kâr', deger: BANKADA_YOK }
      : { etiket: 'Faaliyet nakdi / net kâr', deger: durumlu(kar.durum, kar.fcfDonusum, kat) },
  ]

  return [
    { baslik: 'Net kâr', satirlar: netKar, kaynak: `${isy} · Yahoo Finance` },
    { baslik: 'Satışlar', satirlar: satislar, kaynak: isy },
    { baslik: 'Nakit akışı', satirlar: nakit, kaynak: `${isy} · Yahoo Finance` },
  ]
}
