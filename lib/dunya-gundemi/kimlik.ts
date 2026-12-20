/**
 * Kimlik birleştirme (spec "Kimlik birleştirme"): sayımlar alan adıyla değil kimlikle yapılır.
 *  (a) yayıncı grubu — Ek A kimliği / resmi kimlik,
 *  (b) ağ ailesi — `ag-aileleri.ts`,
 *  (c) aynı ajans metni — aynı `baslik_hash` ≥2 alan adında görünürse o yayıncılar tek kimlik.
 * Ve Faz 1b geçiş ölçüsü `adayKumeleri`.
 */
import { agAilesi } from './ag-aileleri'

export interface KimlikGirdisi {
  alanAdi: string
  yayinciKimligi: string | null
  baslikHash: string | null
}

function temelKimlik(g: KimlikGirdisi): string {
  const host = g.alanAdi.toLowerCase().replace(/^www\./, '')
  return g.yayinciKimligi ?? agAilesi(host) ?? host
}

/** Her girdi için birleştirilmiş kimlik (aynı dizin sırasıyla). */
export function kimlikBirlestir(girdiler: KimlikGirdisi[]): string[] {
  const ata = new Map<string, string>()
  const bul = (k: string): string => {
    let x = k
    while (ata.get(x) !== x) x = ata.get(x) as string
    ata.set(k, x)
    return x
  }
  const birlestir = (a: string, b: string) => {
    const ka = bul(a)
    const kb = bul(b)
    if (ka !== kb) ata.set(ka < kb ? kb : ka, ka < kb ? ka : kb)
  }
  const temeller = girdiler.map(temelKimlik)
  for (const t of temeller) if (!ata.has(t)) ata.set(t, t)

  const hashAlanlari = new Map<string, Set<string>>()
  const hashKimlikleri = new Map<string, string[]>()
  girdiler.forEach((g, i) => {
    if (!g.baslikHash) return
    const host = g.alanAdi.toLowerCase().replace(/^www\./, '')
    if (!hashAlanlari.has(g.baslikHash)) hashAlanlari.set(g.baslikHash, new Set())
    hashAlanlari.get(g.baslikHash)!.add(host)
    hashKimlikleri.set(g.baslikHash, [...(hashKimlikleri.get(g.baslikHash) ?? []), temeller[i]])
  })
  for (const [hash, alanlar] of hashAlanlari) {
    if (alanlar.size < 2) continue
    const k = hashKimlikleri.get(hash)!
    for (const x of k.slice(1)) birlestir(k[0], x)
  }
  return temeller.map(bul)
}

export function kimlikSayisi(girdiler: KimlikGirdisi[]): number {
  return new Set(kimlikBirlestir(girdiler)).size
}

/** Aday küme girdisi: başlık metni yok (BM-1); topla anında türetilen ülke dışı varlık grupları. */
export interface AdayHaber extends KimlikGirdisi {
  varlikGruplari: string[]
  zaman: string
  kaynakTuru?: 'gdelt' | 'resmi'
}

const KUME_PENCERESI_MS = 72 * 3600_000
const OLCUM_PENCERESI_MS = 7 * 24 * 3600_000

/**
 * Son 7 günde, aynı ülke dışı varlık grubunu taşıyan (topla anında başlıktan türetilmiş) ve birleştirmeden sonra ≥2 farklı kimlikten haber içeren
 * 72 saatlik kümelerin sayısı. Kümeler grup başına açgözlü kurulur: ilk haberden 72 saat; sonraki küme pencere
 * dışındaki ilk haberle başlar. Kimlik birleştirme tüm 7 günlük girdi üzerinde yapılır.
 */
export function adayKumeleri(haberler: AdayHaber[], simdi: Date): number {
  const alt = simdi.getTime() - OLCUM_PENCERESI_MS
  const icerde = haberler.filter((h) => {
    const t = Date.parse(h.zaman)
    return Number.isFinite(t) && t >= alt && t <= simdi.getTime()
  })
  const kimlikler = kimlikBirlestir(icerde)
  const gruplar = new Map<string, { t: number; kimlik: string }[]>()
  icerde.forEach((h, i) => {
    for (const g of h.varlikGruplari) {
      if (!gruplar.has(g)) gruplar.set(g, [])
      gruplar.get(g)!.push({ t: Date.parse(h.zaman), kimlik: kimlikler[i] })
    }
  })
  let sayi = 0
  for (const liste of gruplar.values()) {
    liste.sort((a, b) => a.t - b.t)
    let i = 0
    while (i < liste.length) {
      const bas = liste[i].t
      const kume = new Set<string>()
      while (i < liste.length && liste[i].t - bas <= KUME_PENCERESI_MS) {
        kume.add(liste[i].kimlik)
        i++
      }
      if (kume.size >= 2) sayi++
    }
  }
  return sayi
}
