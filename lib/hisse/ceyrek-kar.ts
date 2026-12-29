/**
 * Tek çeyrek net kâr değişimleri (K2 DÜZELT 7). Kaynak: `/api/earnings-quality` yanıtındaki
 * `quarterlyNetIncome` — İş Yatırım kümülatif tablolarından `toStandaloneQuarters` ile türetilen tek çeyrek
 * net kâr serisi ("2026Q3"). Yıllık = aynı çeyrek geçen yıl; çeyreklik = hemen önceki çeyrek (ardışık değilse
 * kıyas yok). Tutarlar nominal TL (enflasyon arındırması yok).
 *
 * Yüzde yalnız taban > 0 ve |değişim| ≤ %500 iken yazılır; taban zarar ya da sıfırsa yüzde anlamsızdır →
 * olgu cümlesi ("zarardan kâra geçti" vb.) ya da hiçbir şey. Saf; istemci güvenli.
 */

export interface CeyrekKar {
  label: string
  netIncome: number | null
}

export interface KarDegisimi {
  /** Oran (0.38 = %38); yazılamıyorsa null. */
  oran: number | null
  /** Yüzde yazılamadığında olgu: "zarardan kâra geçti", "kârdan zarara geçti", "iki dönemde de zarar". */
  olgu: string | null
  /** Kıyaslanan çeyrek, ör. "2025/3. çeyrek". */
  tabanEtiket: string
}

export interface NetKarDegisimleri {
  /** Son çeyrek, ör. "2026/3. çeyrek". */
  etiket: string
  netKar: number | null
  yillik: KarDegisimi | null
  ceyreklik: KarDegisimi | null
}

const ESIK = 5 // |değişim| > %500 → yüzde yazılmaz
const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function coz(label: string): { yil: number; c: number } | null {
  const m = /^(\d{4})Q([1-4])$/.exec(label)
  return m ? { yil: Number(m[1]), c: Number(m[2]) } : null
}

/** "2026Q3" → "2026/3. çeyrek"; tanınmayan biçim olduğu gibi. */
export function ceyrekEtiketi(label: string): string {
  const k = coz(label)
  return k ? `${k.yil}/${k.c}. çeyrek` : label
}

export function karDegisimi(son: number | null | undefined, taban: number | null | undefined, tabanEtiket: string): KarDegisimi | null {
  if (!sonlu(son) || !sonlu(taban)) return null
  if (taban > 0 && son >= 0) {
    const oran = (son - taban) / taban
    return { oran: Math.abs(oran) > ESIK ? null : oran, olgu: null, tabanEtiket }
  }
  if (taban > 0 && son < 0) return { oran: null, olgu: 'kârdan zarara geçti', tabanEtiket }
  if (taban < 0 && son > 0) return { oran: null, olgu: 'zarardan kâra geçti', tabanEtiket }
  if (taban < 0 && son < 0) return { oran: null, olgu: 'iki dönemde de zarar', tabanEtiket }
  return { oran: null, olgu: null, tabanEtiket }
}

export function netKarDegisimleri(seri: readonly CeyrekKar[] | null | undefined): NetKarDegisimleri | null {
  const gecerli = (seri ?? []).filter((q) => coz(q.label) !== null)
  const son = gecerli[gecerli.length - 1]
  if (!son) return null
  const k = coz(son.label)!
  const bul = (yil: number, c: number) => gecerli.find((q) => q.label === `${yil}Q${c}`)
  const gecenYil = bul(k.yil - 1, k.c)
  const onceki = k.c === 1 ? bul(k.yil - 1, 4) : bul(k.yil, k.c - 1)
  return {
    etiket: ceyrekEtiketi(son.label),
    netKar: sonlu(son.netIncome) ? son.netIncome : null,
    yillik: gecenYil ? karDegisimi(son.netIncome, gecenYil.netIncome, ceyrekEtiketi(gecenYil.label)) : null,
    ceyreklik: onceki ? karDegisimi(son.netIncome, onceki.netIncome, ceyrekEtiketi(onceki.label)) : null,
  }
}
