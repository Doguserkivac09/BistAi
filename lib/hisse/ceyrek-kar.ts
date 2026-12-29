/**
 * Tek çeyrek net kâr değişimleri (K2 DÜZELT 7). Kaynak: `/api/earnings-quality` yanıtındaki
 * `quarterlyNetIncome` — İş Yatırım kümülatif tablolarından `toStandaloneQuarters` ile türetilen tek çeyrek
 * net kâr serisi ("2026Q3"). Yıllık = aynı çeyrek geçen yıl; çeyreklik = hemen önceki çeyrek (ardışık değilse
 * kıyas yok). Tutarlar nominal TL (enflasyon arındırması yok).
 *
 * Yüzde yalnız taban > 0 ve |değişim| ≤ %500 iken yazılır; taban zarar ya da sıfırsa yüzde anlamsızdır →
 * olgu (kod) ve ona ait AYRI cümle kalıbı (`karOlguCumlesi`, `karOlguKisa`) ya da hiçbir şey. Saf; istemci güvenli.
 */

export interface CeyrekKar {
  label: string
  netIncome: number | null
}

/** Yüzde yazılamadığında olgu. */
export type KarOlgusu = 'zarardan-kara' | 'kardan-zarara' | 'iki-donem-zarar' | 'zarar-sifirlandi' | 'sifirdan-zarara'

export interface KarDegisimi {
  /** Oran (0.38 = %38); yazılamıyorsa null. */
  oran: number | null
  olgu: KarOlgusu | null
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
  const olgu = (o: KarOlgusu | null): KarDegisimi => ({ oran: null, olgu: o, tabanEtiket })
  if (taban > 0) {
    if (son < 0) return olgu('kardan-zarara')
    const oran = (son - taban) / taban
    return { oran: Math.abs(oran) > ESIK ? null : oran, olgu: null, tabanEtiket }
  }
  if (taban < 0) return olgu(son > 0 ? 'zarardan-kara' : son < 0 ? 'iki-donem-zarar' : 'zarar-sifirlandi')
  return olgu(son < 0 ? 'sifirdan-zarara' : null) // taban 0
}

/** Kıyas dönemi: yıllık → "geçen yılın aynı çeyreği", çeyreklik → "önceki çeyrek". */
type Kiyas = 'yillik' | 'ceyreklik'

/** Özet cümlesi; her olgunun kendi kalıbı (D39 sonrası: "… göre iki dönemde de zarar" gibi bozuk birleşim yok). */
export function karOlguCumlesi(o: KarOlgusu, etiket: string, kiyas: Kiyas = 'yillik'): string {
  const [ad, adda] = kiyas === 'yillik' ? ['geçen yılın aynı çeyreğindeki', 'geçen yılın aynı çeyreğinde'] : ['önceki çeyrekteki', 'önceki çeyrekte']
  switch (o) {
    case 'zarardan-kara': return `${etiket}te net kâr, ${ad} zarardan kâra döndü.`
    case 'kardan-zarara': return `${etiket}te net kâr, ${ad} kârdan zarara döndü.`
    case 'iki-donem-zarar': return `${etiket}te ve ${adda} net zarar var.`
    case 'zarar-sifirlandi': return `${etiket}te net kâr sıfır; ${adda} net zarar vardı.`
    case 'sifirdan-zarara': return `${etiket}te net zarar var; ${adda} net kâr sıfırdı.`
  }
}

/** Tablo hücresi için kısa olgu. */
export function karOlguKisa(o: KarOlgusu): string {
  return { 'zarardan-kara': 'zarardan kâra', 'kardan-zarara': 'kârdan zarara', 'iki-donem-zarar': 'iki dönemde zarar', 'zarar-sifirlandi': 'zarardan sıfıra', 'sifirdan-zarara': 'sıfırdan zarara' }[o]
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
