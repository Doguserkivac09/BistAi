/**
 * Son çeyrek net kârı ve geçen yılın aynı çeyreğine göre değişimi (K2 DÜZELT 7; borsa müdürü son tur 2–3).
 * Seri: İş Yatırım kümülatif tablolarından `toStandaloneQuarters` ile türetilen tek çeyrek net kâr ("2026Q3").
 * Sunucu (`/api/earnings-quality`) seriyi DIŞA VERMEZ; yalnız `ceyrekKarOzeti` çıktısını döner (veri
 * minimizasyonu, `lib/isyatirim-financials.ts` lisans kuralı: ham tablo değil türetilmiş değer). İstemci
 * `ceyrekKarOzetiOku` ile okur; 3 günlük önbellekte kalmış eski kayıt (`quarterlyNetIncome`) da okunur.
 * Önceki çeyreğe göre değişim yok: TMS-29'da dönemler farklı tarihlerin TL'siyle, türetilmiş fark yanıltıcı.
 * Tutarlar nominal TL (enflasyon arındırması yok).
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
}

/** `/api/earnings-quality` yanıtındaki `quarterNetIncome` (etiketler ham "2026Q3"). */
export interface CeyrekKarOzeti {
  label: string
  netIncome: number | null
  yoyBaseLabel: string | null
  /** Oran (0.38 = %38); yüzde yazılamıyorsa null. */
  yoyRatio: number | null
  yoyFact: KarOlgusu | null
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

/** Özet cümlesi (geçen yılın aynı çeyreğine göre); her olgunun kendi kalıbı (D39 sonrası bozuk birleşim yok). */
export function karOlguCumlesi(o: KarOlgusu, etiket: string): string {
  const ad = 'geçen yılın aynı çeyreğindeki', adda = 'geçen yılın aynı çeyreğinde'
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

/** Sunucu: tek çeyrek serisi → son çeyrek özeti; seri boşsa null. */
export function ceyrekKarOzeti(seri: readonly CeyrekKar[] | null | undefined): CeyrekKarOzeti | null {
  const gecerli = (seri ?? []).filter((q) => coz(q.label) !== null)
  const son = gecerli[gecerli.length - 1]
  if (!son) return null
  const k = coz(son.label)!
  const taban = gecerli.find((q) => q.label === `${k.yil - 1}Q${k.c}`)
  const d = taban ? karDegisimi(son.netIncome, taban.netIncome, taban.label) : null
  return {
    label: son.label,
    netIncome: sonlu(son.netIncome) ? son.netIncome : null,
    // Kıyas yapılamadıysa (taban değeri yok) taban etiketi de yok: istemci "veri yok" der, "hesaplanmadı" değil.
    yoyBaseLabel: d ? taban!.label : null,
    yoyRatio: d?.oran ?? null,
    yoyFact: d?.olgu ?? null,
  }
}

const OLGULAR: readonly KarOlgusu[] = ['zarardan-kara', 'kardan-zarara', 'iki-donem-zarar', 'zarar-sifirlandi', 'sifirdan-zarara']

function ozetMi(x: unknown): x is CeyrekKarOzeti {
  if (!x || typeof x !== 'object') return false
  const o = x as Record<string, unknown>
  const sayiYaNull = (v: unknown) => v === null || sonlu(v)
  return typeof o.label === 'string' && coz(o.label) !== null && sayiYaNull(o.netIncome) && sayiYaNull(o.yoyRatio)
    && (o.yoyBaseLabel === null || (typeof o.yoyBaseLabel === 'string' && coz(o.yoyBaseLabel) !== null))
    && (o.yoyFact === null || OLGULAR.includes(o.yoyFact as KarOlgusu))
}

function seriMi(x: unknown): x is CeyrekKar[] {
  return Array.isArray(x) && x.every((q) => q && typeof q.label === 'string' && (q.netIncome === null || sonlu(q.netIncome)))
}

/** İstemci: yanıttaki `quarterNetIncome` (yeni) ya da `quarterlyNetIncome` (eski önbellek kaydı) → ekran değeri. */
export function ceyrekKarOzetiOku(yeni: unknown, eski?: unknown): NetKarDegisimleri | null {
  if (ozetMi(yeni)) {
    const yillik = yeni.yoyBaseLabel
      ? { oran: yeni.yoyRatio, olgu: yeni.yoyFact, tabanEtiket: ceyrekEtiketi(yeni.yoyBaseLabel) }
      : null
    return { etiket: ceyrekEtiketi(yeni.label), netKar: yeni.netIncome, yillik }
  }
  return yeni === undefined && seriMi(eski) ? netKarDegisimleri(eski) : null
}

export function netKarDegisimleri(seri: readonly CeyrekKar[] | null | undefined): NetKarDegisimleri | null {
  return ceyrekKarOzetiOku(ceyrekKarOzeti(seri))
}
