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
}

export function kabulEdilmeyenAciklar(rapor: AuditRaporu, bilinen: string[]): string[] {
  return Object.entries(rapor.vulnerabilities ?? {})
    .filter(([ad, v]) => (v.severity === 'high' || v.severity === 'critical') && !bilinen.includes(ad))
    .map(([ad, v]) => `${ad} (${v.severity})`)
}
