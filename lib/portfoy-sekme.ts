/**
 * Portföy hub'ının Takip Listem, Alarmlar ve Sinyal Takip sekmeleri — saf hesaplar
 * (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "Faz C"; dürüstlük envanteri 46-47). İstemci güvenli.
 *
 * İ1: akıllı para motorunun `status`/`action` alanları (NEGATIVE…STRONG, "Avoid…Strong Watch") sicilsiz hükümdür;
 * burada hiçbir tür ya da sıra bunlardan türetilmez. Tür yalnız kuralın ölçtüğü olgudan gelir:
 *  - akilli: `smart_money_entered` (tahmini para akışı satıştan alıma döndü + hacim arttı; OHLCV'den, takas değil)
 *  - teknik: `technical_score ≥ 6` (0–7; RSI, MACD, MA50 kesişimi, hacim)
 *  - hacim: `accumulation` / `distribution` (OBV + fiyat konumu kalıbı)
 * İ6: `summary` şablon ya da (ilk 20 POSITIVE/STRONG için) Haiku metni olabilir ve hangisi olduğu yanıtta yazmaz;
 * ayrıca tonu `status`'a göre süzülür. Bu yüzden gösterilmez; yerine kuralın tanımı yazılır.
 * Kaynak: lib/smart-signal/{engine,phase,technical-score,summary,ai-summary}.ts.
 */

import type { SmartSignalResult } from '@/lib/smart-signal/types'
import { kanonikSembol } from '@/lib/toplu-kapanis'
import { sayiMetni } from '@/lib/bicim-cekirdek'
import { gunAy } from '@/lib/portfoy-ozet'

export type SinyalTuru = 'akilli' | 'teknik' | 'hacim'

/** "Akıllı para" göstergesi gerçek kurum/takas verisi değildir (envanter 46). */
export const AKILLI_PARA_ETIKETI = 'Akıllı para (tahmini, OHLCV)'

export const SINYAL_TURU_ETIKETI: Record<SinyalTuru, string> = {
  akilli: AKILLI_PARA_ETIKETI,
  teknik: 'Teknik puan',
  hacim: 'Hacim kalıbı',
}

export const SINYAL_TURLERI: readonly SinyalTuru[] = ['akilli', 'teknik', 'hacim']

/** Teknik puan eşiği (eski "Teknik" akışıyla aynı). */
export const TEKNIK_ESIK = 6

/** Kuralın ölçtüğü olgudan tür; `status`/`action` kullanılmaz. */
export function sinyalTuru(r: SmartSignalResult): SinyalTuru | null {
  if (r.flags.includes('smart_money_entered')) return 'akilli'
  if (r.technical_score >= TEKNIK_ESIK) return 'teknik'
  if (r.flags.includes('accumulation') || r.flags.includes('distribution')) return 'hacim'
  return null
}

/** Satırın alt metni: kuralın tanımı (ölçülen olgu), yön/hüküm yok (İ7). */
export function sinyalAciklamasi(r: SmartSignalResult | null, tur: SinyalTuru | null): string {
  if (!r) return 'Bu hisse için taramada veri bulunamadı.'
  if (tur === 'akilli') return `${AKILLI_PARA_ETIKETI}: para akışı satıştan alıma döndü, hacim arttı.`
  if (tur === 'teknik') return `Teknik puan ${r.technical_score}/7 (kural tabanlı: RSI, MACD, MA50 kesişimi, hacim).`
  if (tur === 'hacim') {
    return r.flags.includes('accumulation')
      ? 'Hacim kalıbı: OBV yükselirken fiyat yatay (birikim kalıbı, OHLCV).'
      : 'Hacim kalıbı: OBV düşerken fiyat son dönem tepesine yakın (dağıtım kalıbı, OHLCV).'
  }
  return 'Bugün kural eşiğini geçen gözlem yok.'
}

export interface SinyalSatiri {
  sym: string
  portfoyde: boolean
  r: SmartSignalResult | null
  tur: SinyalTuru | null
}

/**
 * Portföy + takip listesi (kanonik, tekrarsız). Türü olan önce, sonra alfabetik: sicilsiz puana (`total_score`)
 * göre sıralama "daha iyi" ima eder, yapılmaz.
 */
export function sinyalSatirlari(portfoy: readonly string[], takip: readonly string[], sonuclar: readonly SmartSignalResult[]): SinyalSatiri[] {
  const harita = new Map(sonuclar.map((r) => [kanonikSembol(r.symbol), r]))
  const elde = new Set(portfoy.map(kanonikSembol).filter(Boolean))
  const hepsi = [...new Set([...elde, ...takip.map(kanonikSembol).filter(Boolean)])]
  return hepsi
    .map((sym) => {
      const r = harita.get(sym) ?? null
      return { sym, portfoyde: elde.has(sym), r, tur: r ? sinyalTuru(r) : null }
    })
    .sort((a, b) => (!!a.tur !== !!b.tur ? (a.tur ? -1 : 1) : a.sym.localeCompare(b.sym, 'tr')))
}

export function turSayilari(satirlar: readonly SinyalSatiri[]): Record<SinyalTuru, number> {
  const c: Record<SinyalTuru, number> = { akilli: 0, teknik: 0, hacim: 0 }
  for (const s of satirlar) if (s.tur) c[s.tur] += 1
  return c
}

/** Kural tabanlı sayım cümlesi (AI değil; "✦" taşımaz). */
export function sinyalOzetMetni(satirlar: readonly SinyalSatiri[]): string {
  if (satirlar.length === 0) return 'Henüz izlediğin hisse yok.'
  const turlu = satirlar.filter((s) => s.tur).length
  if (turlu === 0) return `İzlediğin ${satirlar.length} hissenin hiçbirinde bugün kural eşiğini geçen gözlem yok.`
  const c = turSayilari(satirlar)
  const parca = SINYAL_TURLERI.filter((t) => c[t] > 0).map((t) => `${SINYAL_TURU_ETIKETI[t]}: ${c[t]}`)
  return `İzlediğin ${satirlar.length} hissenin ${turlu} tanesinde bugün kural eşiğini geçen gözlem var. ${parca.join(' · ')}.`
}

/** Takip özeti sayımı; değişimi bilinmeyen sembol ne yükselen ne düşen sayılır. */
export function takipOzeti(satirlar: readonly { chg: number | null }[]): { yukselen: number; dusen: number; degismeyen: number; verisiz: number } {
  const o = { yukselen: 0, dusen: 0, degismeyen: 0, verisiz: 0 }
  for (const { chg } of satirlar) {
    if (chg == null || !Number.isFinite(chg)) o.verisiz += 1
    else if (chg > 0) o.yukselen += 1
    else if (chg < 0) o.dusen += 1
    else o.degismeyen += 1
  }
  return o
}

export function alarmKosulu(a: { direction: 'above' | 'below'; target_price: number }): string {
  return `${sayiMetni(a.target_price, 2)} ₺ ${a.direction === 'above' ? 'üzerine çıkınca' : 'altına düşünce'}`
}

/** ISO an → "22 Ara 14:20" (Türkiye saati, sabit UTC+3; tarayıcı saat dilimi sonucu değiştirmez). */
export function tsiZaman(iso: string | null | undefined): string | null {
  const t = typeof iso === 'string' ? Date.parse(iso) : NaN
  if (!Number.isFinite(t)) return null
  const s = new Date(t + 3 * 3600_000).toISOString()
  return `${gunAy(s.slice(0, 10))} ${s.slice(11, 16)}`
}
