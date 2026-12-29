/**
 * K2 fiyat grafiği geometrisi (docs/specs/2026-12-29-k2-hisse-detay.md "C. Grafik"): sağda yuvarlak
 * adımlı fiyat ekseni (referanstaki 302 · 306 · 310 · 314 gibi), çizgi + alan yolu ve son nokta
 * (fiyat balonu bunun üstünde durur). Saf; bileşen `components/new/hisse/FiyatGrafigi.tsx` yalnız çizer.
 */

export interface Olcek {
  alt: number
  ust: number
  /** Artan sıralı eksen değerleri (`adet` tane, uçlar dahil). */
  adimlar: number[]
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const KATSAYILAR = [1, 2, 2.5, 4, 5, 10]

/** Serinin tamamını kapsayan `adet` adımlı yuvarlak eksen; 1'den az değer → null. */
export function eksenOlcegi(degerler: readonly number[], adet = 4): Olcek | null {
  const v = degerler.filter(sonlu)
  if (v.length === 0 || adet < 2) return null
  let min = Math.min(...v)
  let max = Math.max(...v)
  if (max === min) {
    const pay = Math.abs(min) * 0.01 || 1
    min -= pay
    max += pay
  }
  const ham = (max - min) / (adet - 1)
  const us = Math.pow(10, Math.floor(Math.log10(ham)))
  const adaylar = [...KATSAYILAR.map((k) => k * us), ...KATSAYILAR.map((k) => k * us * 10)]
  const yuvarla = (x: number) => Number(x.toFixed(10))
  for (const adim of adaylar) {
    if (adim < ham) continue
    // Eksen seriyi ortalar; alt uç yarım adıma hizalanır (referanstaki 302 · 306 · 310 · 314 gibi).
    const birim = adim / 2
    const merkezAlt = Math.floor(((min + max) / 2 - (adim * (adet - 1)) / 2) / birim + 1e-9) * birim
    for (const alt of [merkezAlt, merkezAlt + birim]) {
      const ust = alt + adim * (adet - 1)
      if (alt <= min + 1e-9 && ust + 1e-9 >= max) {
        return { alt: yuvarla(alt), ust: yuvarla(ust), adimlar: Array.from({ length: adet }, (_, i) => yuvarla(alt + adim * i)) }
      }
    }
  }
  return null
}

/** Değerin y konumu (0 = üst). */
export function yAt(deger: number, olcek: Olcek, yukseklik: number): number {
  const aralik = olcek.ust - olcek.alt || 1
  return yukseklik * (1 - (deger - olcek.alt) / aralik)
}

const bir = (n: number) => String(Math.round(n * 10) / 10)

/** Çizgi ve alan yolu (alan tabana, `olcek.alt`'a kapanır) + son nokta; 2 değerden az → boş. */
export function grafikYollari(
  degerler: readonly number[],
  boyut: { genislik: number; yukseklik: number },
  olcek: Olcek,
): { cizgi: string; alan: string; son: { x: number; y: number } | null } {
  const v = degerler.filter(sonlu)
  if (v.length < 2) return { cizgi: '', alan: '', son: null }
  const n = v.map((d, i): [number, number] => [(i * boyut.genislik) / (v.length - 1), yAt(d, olcek, boyut.yukseklik)])
  const cizgi = n.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${bir(x)} ${bir(y)}`).join(' ')
  const taban = bir(boyut.yukseklik)
  const [sx, sy] = n[n.length - 1]!
  return { cizgi, alan: `${cizgi} L${bir(sx)} ${taban} L0 ${taban} Z`, son: { x: sx, y: sy } }
}

/**
 * Grafik rengi için yön: son değer tabandan aşağıdaysa düşüş. 1G'de taban önceki işlem gününün kapanışı
 * (başlıktaki değişimle aynı taban, D36; `lib/piyasa/endeks.ts` `endeksOlcekMetni` notu); taban yoksa serinin
 * ilk değeri.
 */
export function seriDusuyor(degerler: readonly number[], taban?: number | null): boolean {
  const son = degerler[degerler.length - 1]
  const t = typeof taban === 'number' && Number.isFinite(taban) ? taban : degerler[0]
  return son != null && t != null && son < t
}
