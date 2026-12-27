/**
 * Piyasa sayfasını açan tek özet cümle (docs/specs/2026-12-27-tasarim-k1.md "İ5 ve İ6", kabul 6).
 *
 * Kural tabanlı şablon: LLM yok, "AI" etiketi yok. Ölçülen olguyu geçmiş zamanla yazar;
 * yön, "fırsat" ve kesinlik dili içermez. Veri eksikse o parça atlanır; hiçbir girdi fırlatmaz.
 *
 * "kapattı" kapısı (D8, XU100 bayatlığı): yalnız kapanış kesinken (`kapanis === 'kapali'`) VE son
 * mum son işlem gününe aitken (`asOfDate === sonIslemGunu`, ikisi de geçerli tarih). Aksi hâlde:
 *  - son mum güncel değil / tarih bilinmiyor → "son kayıt <tarih>" ya da "son kayıt tarihi bilinmiyor"
 *  - seans sonu (kapanış oturmadı) → "kapanış henüz kesinleşmedi"
 *  - seans içi → "seans içinde … (gecikmeli veri)"
 *
 * Biçim notu: cümlede yön sözcükle yazılır ("%0,8 artışla"), Türkçe düzyazı gibi önde "%";
 * rakam yanındaki kısa biçim (`Degisim`, "+0,8%") işaretle yazılır. İkisi de spec'te
 * (kabul 6 ve kabul 3) birebir verilen biçimdir.
 */

import { kisaTarih } from '@/lib/piyasa/buyuk-resim'
import { sayiMetni } from '@/lib/k1-bicim'

export type KapanisDurumu = 'seans' | 'seans_sonu' | 'kapali'

export interface PiyasaOzetGirdisi {
  /** BIST 100 son değeri. */
  bist100: number | null
  /** BIST 100 günlük yüzde değişim. */
  chg: number | null
  /** Kapanış durumu — kaynak `lib/portfoy-ozet.ts` `kapanisDurumu(an)` (eşikler `lib/cache-headers.ts`). */
  kapanis: KapanisDurumu
  /** Son mumun tarihi, `YYYY-MM-DD`; başka biçim ya da geçersiz tarih "bilinmiyor" sayılır. */
  asOfDate: string | null
  /** Verisi beklenen son işlem günü, `YYYY-MM-DD` — kaynak `lib/portfoy-ozet.ts` `sonIslemGunu(an)` (:232; tatil takvimi dahil). */
  sonIslemGunu: string | null
  usdtry: number | null
  brent: number | null
  /**
   * Dolar/Brent kaydının zamanı (ör. "22 Ara 09:47"; `macro_snapshots.created_at`). Endeksle aynı anda
   * ölçülmediği için cümlede belirtilir; bilinmiyorsa (`null`) Dolar/Brent cümleye girmez.
   */
  kurZamani: string | null
}

function sonlu(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** `YYYY-MM-DD` ve takvimde var olan bir gün mü (2026-02-30 hayır). */
function gecerliGun(s: string | null | undefined): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/**
 * Kapanış iddiası kapısı — TEK KAYNAK (Piyasa ve Bugün özet cümleleri, D35):
 *  - `eski`: son mum son işlem gününe ait değil ya da tarih geçersiz → "son kayıt <tarih>"
 *  - `seans` / `seans_sonu`: verinin günü son işlem günü ama kapanış oturmadı
 *  - `kapandi`: kapanış kesin ve son mum son işlem gününün → "kapattı" denebilir
 */
export function kapanisKapisi(
  kapanis: KapanisDurumu,
  asOfDate: string | null,
  sonIslemGunu: string | null,
): 'eski' | 'seans' | 'seans_sonu' | 'kapandi' {
  const guncel = gecerliGun(asOfDate) && gecerliGun(sonIslemGunu) && asOfDate === sonIslemGunu
  if (!guncel) return 'eski'
  if (kapanis === 'seans') return 'seans'
  if (kapanis === 'seans_sonu') return 'seans_sonu'
  return 'kapandi'
}

export type Degisim = { oran: string; yon: 'artis' | 'dusus' } | { oran: null; yon: 'yok' }

/** Bir ondalığa yuvarlanmış değişim; görünen değer 0 ise `yok`; eksik → null. */
export function degisimIfadesi(chg: number | null): Degisim | null {
  if (!sonlu(chg)) return null
  const r = Math.round(chg * 10) / 10
  if (r === 0) return { oran: null, yon: 'yok' }
  return { oran: sayiMetni(Math.abs(r), 1), yon: r > 0 ? 'artis' : 'dusus' }
}

/** "%0,8 artışla" / "%1,2 düşüşle" / "değişimsiz" (fiil tümleci). */
function zarf(d: Degisim): string {
  return d.yon === 'yok' ? 'değişimsiz' : `%${d.oran} ${d.yon === 'artis' ? 'artışla' : 'düşüşle'}`
}

/** "%0,8 artış" / "%1,2 düşüş" / "değişim yok" (parantez içi ad). */
function ad(d: Degisim): string {
  return d.yon === 'yok' ? 'değişim yok' : `%${d.oran} ${d.yon === 'artis' ? 'artış' : 'düşüş'}`
}

function endeksCumlesi(g: PiyasaOzetGirdisi): string | null {
  if (!sonlu(g.bist100)) return null
  const deger = sayiMetni(g.bist100, 0)
  const d = degisimIfadesi(g.chg)
  const kapi = kapanisKapisi(g.kapanis, g.asOfDate, g.sonIslemGunu)

  if (kapi === 'eski') {
    const tarih = gecerliGun(g.asOfDate) ? `son kayıt ${kisaTarih(g.asOfDate)}` : 'son kayıt tarihi bilinmiyor'
    return `BIST 100: ${deger} (${tarih}${d ? `; günlük değişim ${d.yon === 'yok' ? 'yok' : ad(d)}` : ''}).`
  }
  if (kapi === 'seans') {
    return `BIST 100 seans içinde ${deger} seviyesine geldi (${d ? `${ad(d)}; ` : ''}gecikmeli veri).`
  }
  if (kapi === 'seans_sonu') {
    return `BIST 100 seans sonunda ${deger} seviyesinde${d ? ` (${ad(d)})` : ''}; kapanış henüz kesinleşmedi.`
  }
  const gun = kisaTarih(g.asOfDate as string)
  return `BIST 100, ${gun} işlem gününü ${deger} seviyesinde${d ? `, ${zarf(d)}` : ''} kapattı.`
}

function piyasalarCumlesi(g: PiyasaOzetGirdisi): string | null {
  if (!g.kurZamani) return null
  const parcalar: string[] = []
  if (sonlu(g.usdtry)) parcalar.push(`Dolar ${sayiMetni(g.usdtry, 2)} TL`)
  if (sonlu(g.brent)) parcalar.push(`Brent ${sayiMetni(g.brent, 1)} dolar`)
  return parcalar.length > 0 ? `${parcalar.join(', ')} (son kayıt ${g.kurZamani}).` : null
}

/** Örnek: "BIST 100, 22 Ara işlem gününü 11.098 seviyesinde, %0,8 artışla kapattı. Dolar 51,44 TL, Brent 88,8 dolar (son kayıt 22 Ara 09:47)." */
export function piyasaOzetCumlesi(g: PiyasaOzetGirdisi): string {
  return [endeksCumlesi(g), piyasalarCumlesi(g)].filter((x): x is string => !!x).join(' ')
}
