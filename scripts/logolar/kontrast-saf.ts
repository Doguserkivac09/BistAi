/**
 * Logo görünürlük ölçümü — saf (K3 Faz A0-b; docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "A0-b uygulama notları").
 *
 * Logo, `SembolLogosu`'nun çizildiği zemine (`logoSinifi="bg-k2-ink"`, #EEF1F8) alfa ile karıştırılır. Her pikselin
 * zeminle renk farkı CIE76 ΔE (sRGB → Lab, D65) ile ölçülür; farkı `PIKSEL_DELTA_E`'den büyük olan piksel "ayırt
 * edilir" sayılır. Sonuç: ayırt edilen piksellerin tüm tuvale oranı (0–1). Parlaklık oranı (WCAG) yerine ΔE: sarı
 * gibi doygun renkler açık zeminde parlaklıkça yakın ama gözle ayırt edilir; ΔE tonu da sayar.
 * Opak beyaz karo zeminle aynı görünür (sayılmaz), üstündeki işaret sayılır.
 */

/** `bg-k2-ink` — `app/globals.css` `.k2 { --k2-ink: 238 241 248 }` (K2 açık/koyu temada aynı). */
export const LISTE_ZEMINI: readonly [number, number, number] = [238, 241, 248]

/** Piksel eşiği: ΔE 76 ≈ 2,3 "fark edilebilir"; 20 küçük boyutta (36–44 px) rahat ayırt edilen fark. */
export const PIKSEL_DELTA_E = 20

/**
 * Görünürlük eşiği (ayırt edilen piksel / tuval). Gerekçe ve ölçülen dağılım: spec "A0-b uygulama notları".
 * Altındaki logo listede soluk/görünmez kalır ve harf dairesine düşer.
 */
export const KONTRAST_ESIGI = 0.045

function dogrusal(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

function lab(r: number, g: number, b: number): [number, number, number] {
  const R = dogrusal(r)
  const G = dogrusal(g)
  const B = dogrusal(b)
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

/** CIE76 renk farkı. */
export function deltaE(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  const [l1, a1, b1] = lab(a[0], a[1], a[2])
  const [l2, a2, b2] = lab(b[0], b[1], b[2])
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

/** RGBA (satır satır, 4 bayt/piksel) → zemine karışmış hâlde ayırt edilen piksel oranı. */
export function kontrastOlc(rgba: Uint8Array, en: number, boy: number, zemin: readonly [number, number, number], esikDeltaE = PIKSEL_DELTA_E): number {
  const toplam = en * boy
  if (toplam === 0 || rgba.length < toplam * 4) throw new Error('rgba boyutu uyuşmuyor')
  const onbellek = new Map<number, boolean>()
  let ayirt = 0
  for (let i = 0; i < toplam; i++) {
    const a = rgba[i * 4 + 3]! / 255
    if (a === 0) continue
    const r = Math.round(rgba[i * 4]! * a + zemin[0] * (1 - a))
    const g = Math.round(rgba[i * 4 + 1]! * a + zemin[1] * (1 - a))
    const b = Math.round(rgba[i * 4 + 2]! * a + zemin[2] * (1 - a))
    const anahtar = (r << 16) | (g << 8) | b
    let farkli = onbellek.get(anahtar)
    if (farkli === undefined) {
      farkli = deltaE([r, g, b], zemin) > esikDeltaE
      onbellek.set(anahtar, farkli)
    }
    if (farkli) ayirt++
  }
  return ayirt / toplam
}

/**
 * Neredeyse aynı görsel eşiği: 16×16 küçültülmüş, zemine karıştırılmış RGB vektörlerinde ortalama mutlak fark (0–255).
 * Aynı logonun ayrı ayrı indirilip kodlanmış kopyaları (holding sitesindeki ortak logo) ≤ 1 çıkar; ölçülen en yakın
 * farklı logo çifti ≈ 13,7. Eşik 2: yalnız yeniden kodlama farkını yakalar (spec "A0-b uygulama notları").
 */
export const YAKIN_GORSEL_ESIGI = 2

/** Sembol → görsel grubu (grubun alfabetik ilk sembolü). Fark eşiğin altındaki çiftler birleşir (geçişli). */
export function benzerGruplar(vektorler: ReadonlyMap<string, readonly number[]>, esik: number): Map<string, string> {
  const semboller = [...vektorler.keys()].sort()
  const ebeveyn = new Map(semboller.map((s) => [s, s]))
  const kok = (s: string): string => {
    let k = s
    while (ebeveyn.get(k) !== k) k = ebeveyn.get(k)!
    return k
  }
  for (let i = 0; i < semboller.length; i++) {
    const a = vektorler.get(semboller[i]!)!
    for (let j = i + 1; j < semboller.length; j++) {
      const b = vektorler.get(semboller[j]!)!
      if (a.length !== b.length) continue
      let fark = 0
      for (let k = 0; k < a.length; k++) fark += Math.abs(a[k]! - b[k]!)
      if (fark / a.length < esik) {
        const ka = kok(semboller[i]!)
        const kb = kok(semboller[j]!)
        if (ka !== kb) ebeveyn.set(ka < kb ? kb : ka, ka < kb ? ka : kb)
      }
    }
  }
  return new Map(semboller.map((s) => [s, kok(s)]))
}
