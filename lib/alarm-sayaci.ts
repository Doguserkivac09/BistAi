/**
 * Bugün tetiklenen fiyat alarmı sayısı (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A, kabul 4).
 * Ana Sayfa'daki zil rozeti; Faz C'de Alarmlar sekmesi de bunu kullanır.
 *
 * Gün sınırı Europe/Istanbul (`trGun`, sabit UTC+3): tarayıcının saat dilimi sonucu değiştirmez.
 * Bildirim gelen kutusu tablosu yok; rozet yalnız `GET /api/price-alerts` → `triggered_at` sayar,
 * uydurma sayı yazılmaz. Saf; istemci güvenli.
 */

import { trGun } from '@/lib/portfoy-ozet'

export interface AlarmKaydi {
  triggered?: boolean | null
  triggered_at?: string | null
}

export function bugunTetiklenenSayisi(alarmlar: readonly AlarmKaydi[], simdi: Date): number {
  const bugun = trGun(simdi)
  let n = 0
  for (const a of alarmlar) {
    if (!a.triggered || typeof a.triggered_at !== 'string') continue
    const t = Date.parse(a.triggered_at)
    if (Number.isFinite(t) && trGun(new Date(t)) === bugun) n += 1
  }
  return n
}
