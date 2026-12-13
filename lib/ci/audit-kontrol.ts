/**
 * CI bağımlılık açığı kapısı (G8).
 * Üretim bağımlılıklarında yüksek/kritik açık varsa CI kırmızı olur — "bilinen açıklar"
 * listesindekiler hariç. Liste yalnız küçülmeli; her kaydın gerekçesi docs/MAIN-KORUMASI.md'de.
 */

export const BILINEN_ACIKLAR: string[] = [
  // Next.js 14 hattı: tüm düzeltmeler 15.5.x+ gerektiriyor (major yükseltme) — güvenlik
  // envanterinde 1. öncelik. postcss Next'in iç bağımlılığı olarak aynı yükseltmeyle kapanır.
  'next',
  'postcss',
]

interface AuditRaporu {
  vulnerabilities?: Record<string, { severity: string }>
  message?: string
  error?: unknown
}

/**
 * Kapı kapalı başarısız olur: npm audit hata raporu verirse (kayıt defteri erişilemez vb.)
 * veya rapor beklenen biçimde değilse "açık yok" sayılmaz.
 */
export function kabulEdilmeyenAciklar(rapor: AuditRaporu, bilinen: string[]): string[] {
  const v = rapor.vulnerabilities
  if (rapor.error !== undefined || typeof v !== 'object' || v === null) {
    return [`npm audit raporu okunamadı${rapor.message ? `: ${rapor.message}` : ''}`]
  }
  return Object.entries(v)
    .filter(([ad, v]) => (v.severity === 'high' || v.severity === 'critical') && !bilinen.includes(ad))
    .map(([ad, v]) => `${ad} (${v.severity})`)
}
