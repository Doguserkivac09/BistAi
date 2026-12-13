/**
 * Sicil — İ1 (docs/ILKELER.md): "Sicili olmayan karar etiketi yok."
 *
 * Bir kural alım/satım yönlü hüküm (AL/SAT/TUT...) gösterebilmek için:
 *   1. ileriye dönük kayıt (karar verildiği an kaydedilmiş; backtest sayılmaz)
 *   2. n ≥ SICIL_MIN_N kapanmış karar
 *   3. kontrol grubuna (rastgele giriş) veya endekse göre fark, KOMİSYON DAHİL
 *   4. farkın %95 güven aralığının alt ucu > 0
 *   5. ölçüm boyunca kural sürümü sabit
 * 1, 3 ve 5 ölçümü üreten tarafın sorumluluğudur; bu modül 2 ve 4'ü hesaplar.
 *
 * Bu dosya ilke testinde İ1'den muaftır (etiketi yetkilendiren tek yer).
 */

export const SICIL_MIN_N = 30

/** %95 iki yönlü normal yaklaşım katsayısı (n ≥ 30 için yeterli). */
const Z_95 = 1.96

export interface GuvenAraligi {
  ort: number
  alt: number
  ust: number
  n: number
}

/**
 * Kıyasa göre farkların ortalaması ve %95 güven aralığı: ort ± 1,96·s/√n
 * (s = örneklem standart sapması, n−1). Farklar KOMİSYON DÜŞÜLMÜŞ net fark olmalı.
 */
export function farkGuvenAraligi(farklar: number[]): GuvenAraligi {
  const n = farklar.length
  if (n === 0) return { ort: 0, alt: 0, ust: 0, n: 0 }
  // Tüm farklar aynıysa kayan nokta toplamı yerine değerin kendisi (sapma tam 0)
  if (farklar.every((x) => x === farklar[0])) return { ort: farklar[0], alt: farklar[0], ust: farklar[0], n }
  const ort = farklar.reduce((a, b) => a + b, 0) / n
  const s = n > 1 ? Math.sqrt(farklar.reduce((a, x) => a + (x - ort) ** 2, 0) / (n - 1)) : 0
  const yari = (Z_95 * s) / Math.sqrt(n)
  return { ort, alt: ort - yari, ust: ort + yari, n }
}

export type SicilDurumu = 'gecerli' | 'yetersiz-orneklem' | 'anlamsiz'

export interface SicilOlcumu {
  kuralId: string
  kuralSurumu: string
  kiyas: 'rastgele' | 'endeks'
  /** ISO tarih — ileriye dönük kaydın başladığı gün */
  baslangic: string
  /** Komisyon düşülmüş net farkların güven aralığı */
  ga: GuvenAraligi
  kazanmaOrani: number | null
  enKotu: number | null
}

export function sicilDurumu(o: Pick<SicilOlcumu, 'ga'>): SicilDurumu {
  if (o.ga.n < SICIL_MIN_N) return 'yetersiz-orneklem'
  // NaN/sonsuz (ör. eksik fiyattan türeyen fark) hiçbir zaman etiketi yetkilendirmez
  if (!Number.isFinite(o.ga.alt) || o.ga.alt <= 0) return 'anlamsiz'
  return 'gecerli'
}

export interface SicilKaydi {
  id: string
  ad: string
  kaynakTablo: string
  /** 'karar' = AL/SAT gibi hüküm; 'risk-uyarisi' = yalnız "dikkat" (İ1 istisnası) */
  tur: 'karar' | 'risk-uyarisi'
  kuralSurumu: string
  not?: string
}

/**
 * Etiket göstermeye yetkili kurallar. Bir 'karar' kaydı yalnız ölçümü
 * sicilDurumu === 'gecerli' çıktıktan sonra eklenir (ölçüm: bistai-istatistik-denetcisi).
 */
export const SICIL_DEFTERI: SicilKaydi[] = [
  {
    id: 'fon-sert-dusus',
    ad: 'Fon — emsale göre sert düşüş uyarısı',
    kaynakTablo: 'fund_prices',
    tur: 'risk-uyarisi',
    kuralSurumu: '1',
    not: 'İ1 istisnası — F3, önceden kayıtlı tek seferlik ölçüm (DENEY-DEFTERI F3: kötü sonuç %21,5 vs taban %3,5); ileriye dönük kayıt başlatılmalı',
  },
]
