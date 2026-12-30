/**
 * Ana Sayfa endeks kutuları — BIST 100 · BIST 30 · USD/TRY (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md
 * Faz A madde 4, kabul 5). Kaynak `/api/ohlcv?symbol=…&days=365` günlük mumları (Yahoo). Saf; istemci güvenli.
 *
 * - XU100/XU030: değer, değişim ve tarih `lib/piyasa/endeks.ts` `endeksOzeti`'nden (D8: son mum; quote alanı
 *   okunmaz). Yahoo BIST tatilinde son günün tekrar mumunu yazabilir; işlem günü olmayan mum önce atılır, böylece
 *   tatil günü "%0" görünmez ve kutu son işlem gününün kapanışını kendi tarihiyle yazar.
 *   "Kapanış" sözü yalnız kapanış oturmuşsa (`fiyatDurumu`, 18:10 sonrası); seans içinde "gecikmeli".
 * - USD/TRY: döviz BIST takvimi dışında da işlem görür. Önceki mum Yahoo serisindeki bir önceki gündür
 *   (BIST takvimine göre seçilmez). Not "Yahoo · <gün saat>": gün = son mumun günü; saat = verinin alındığı an
 *   (CDN önbelleği yüzünden gecikmeli olabilir, `title`'da yazılı).
 */

import type { OHLCVCandle } from '@/types'
import { endeksOzeti } from '@/lib/piyasa/endeks'
import { fiyatDurumu, gunAy, islemGunuMu } from '@/lib/portfoy-ozet'

export type KutuDurumu = 'tamam' | 'yok'

export interface EndeksKutusu {
  durum: KutuDurumu
  deger: number | null
  /** Önceki muma göre yüzde değişim; hesaplanamazsa null ("—"). */
  chg: number | null
  /** Küçük tarih/tazelik notu (İ2). */
  not: string | null
  /** `title` içinde: kaynak ve kıyas tabanı. */
  kaynak: string
  /** Son mumun günü (YYYY-MM-DD); vitrin notundaki gün karşılaştırması için. */
  tarih: string | null
}

const YOK = (kaynak: string): EndeksKutusu => ({ durum: 'yok', deger: null, chg: null, not: null, kaynak, tarih: null })
const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const gecerliGun = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

/**
 * XU100 / XU030 kutusu. `alindi`: verinin ALINDIĞI an (ekranın şimdiki saati değil): seans içinde alınmış mum
 * akşam ekranda "kapanış" diye etiketlenmez (D33/D35).
 */
export function endeksKutusu(mumlar: readonly OHLCVCandle[], alindi: Date): EndeksKutusu {
  const islemGunleri = mumlar.filter((m) => gecerliGun(m.date) && islemGunuMu(m.date))
  const o = endeksOzeti(islemGunleri)
  if (o.deger == null || !o.asOfDate) return YOK('Yahoo Finance')
  const d = fiyatDurumu(alindi.toISOString(), o.asOfDate)
  const not = `Yahoo · ${d === 'seans' ? 'seans içi, gecikmeli' : d === 'seans_sonu' ? 'seans sonu, gecikmeli' : `${gunAy(o.asOfDate)} kapanış`}`
  return {
    durum: 'tamam',
    deger: o.deger,
    chg: o.chg,
    not,
    kaynak: `Yahoo Finance, günlük mum (${gunAy(o.asOfDate)}); değişim önceki işlem günü kapanışına göre`,
    tarih: o.asOfDate,
  }
}

export interface DovizGunOzeti {
  deger: number | null
  chg: number | null
  /** Son mumun günü (Yahoo). */
  tarih: string | null
  /** Kıyaslanan önceki mumun günü (Yahoo serisinde bir önceki gün). */
  oncekiTarih: string | null
}

/** USD/TRY: son mum ve Yahoo serisindeki bir önceki mum. Aynı günlü mumlar tekilleşir (sonraki tutulur). */
export function dovizGunOzeti(mumlar: readonly OHLCVCandle[]): DovizGunOzeti {
  const gun = new Map<string, number>()
  for (const m of mumlar) if (gecerliGun(m.date) && sonlu(m.close) && m.close > 0) gun.set(m.date, m.close)
  const g = [...gun].sort((a, b) => a[0].localeCompare(b[0]))
  const son = g[g.length - 1]
  if (!son) return { deger: null, chg: null, tarih: null, oncekiTarih: null }
  const onceki = g[g.length - 2]
  return {
    deger: son[1],
    chg: onceki ? ((son[1] - onceki[1]) / onceki[1]) * 100 : null,
    tarih: son[0],
    oncekiTarih: onceki ? onceki[0] : null,
  }
}

const SAAT = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false })

/** "14:05" → "’te", "09:00" → "’da" (dakikanın okunuşuna göre bulunma eki; :00 ise saatin okunuşu). */
export function saatEki(saat: string): string {
  const [s, d] = saat.split(':').map(Number) as [number, number]
  const n = d === 0 ? s : d
  // Son hecenin ünlüsü / sert ünsüz: Türkçe sayı okunuşları (1–59).
  const birler = ['', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da']
  const onlar = ['', 'da', 'de', 'da', 'ta', 'de', 'ta', 'de', 'de', 'da']
  const ek = n === 0 ? 'da' : n % 10 !== 0 ? birler[n % 10]! : onlar[Math.floor(n / 10)]!
  return `’${ek}`
}

/** USD/TRY kutusu; `an` = verinin alındığı an. */
export function dovizKutusu(mumlar: readonly OHLCVCandle[], an: Date): EndeksKutusu {
  const o = dovizGunOzeti(mumlar)
  if (o.deger == null || !o.tarih) return YOK('Yahoo Finance')
  const saat = SAAT.format(an)
  return {
    durum: 'tamam',
    deger: o.deger,
    chg: o.chg,
    // Saat verinin değil alınma anının saati; BIST kapanınca uzun önbellek yüzünden saatlerce eski olabilir (İ2, görünür).
    not: `Yahoo · ${gunAy(o.tarih)} · ${saat}${saatEki(saat)} alındı, gecikmeli olabilir`,
    kaynak: `Yahoo Finance, günlük mum (${gunAy(o.tarih)}); değişim Yahoo'daki önceki muma${o.oncekiTarih ? ` (${gunAy(o.oncekiTarih)})` : ''} göre`,
    tarih: o.tarih,
  }
}
