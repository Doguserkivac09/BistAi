/**
 * Sparkline ve alan grafiği için SVG yolu (docs/specs/2026-12-27-tasarim-k1.md "Sparkline").
 * Saf fonksiyon; bileşen (`components/new/k1/Sparkline.tsx`, `AlanGrafik.tsx`) yalnız çizer.
 * Kopyalar (PortfoyKartlari, PortfolyoHub, EmtiaSekmesi, SektorDetay) kendi fazlarında buna iner.
 */

export interface YolBoyutu {
  genislik: number
  yukseklik: number
  /** Kenarlardan iç boşluk (çizgi kalınlığı kırpılmasın). Varsayılan 2. */
  pay?: number
}

const bir = (n: number) => String(Math.round(n * 10) / 10)

function noktalar(degerler: readonly number[], { genislik, yukseklik, pay = 2 }: YolBoyutu): [number, number][] {
  const v = degerler.filter((x) => typeof x === 'number' && Number.isFinite(x))
  if (v.length < 2) return []
  const min = Math.min(...v)
  const max = Math.max(...v)
  const aralik = max - min
  const w = genislik - 2 * pay
  const h = yukseklik - 2 * pay
  return v.map((d, i) => [pay + (i * w) / (v.length - 1), aralik === 0 ? pay + h / 2 : pay + h * (1 - (d - min) / aralik)])
}

/** "M0 20 L50 0 L100 10"; sonlu olmayan değerler atlanır; 2 noktadan az → "". */
export function sparkYolu(degerler: readonly number[], boyut: YolBoyutu): string {
  const n = noktalar(degerler, boyut)
  if (n.length === 0) return ''
  return n.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${bir(x)} ${bir(y)}`).join(' ')
}

/** Çizgi + tabana kapanış (alan dolgusu için). */
export function alanYolu(degerler: readonly number[], boyut: YolBoyutu): string {
  const n = noktalar(degerler, boyut)
  if (n.length === 0) return ''
  const pay = boyut.pay ?? 2
  const taban = bir(boyut.yukseklik - pay)
  return `${sparkYolu(degerler, boyut)} L${bir(n[n.length - 1][0])} ${taban} L${bir(n[0][0])} ${taban} Z`
}

/** `i`. noktanın SVG koordinatı (çizgiyle aynı ölçek; işaret çizmek için); geçersiz sıra ya da < 2 nokta → null. */
export function noktaKonumu(degerler: readonly number[], boyut: YolBoyutu, i: number): [number, number] | null {
  const n = noktalar(degerler, boyut)
  const p = n[i]
  return p ? [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] : null
}
