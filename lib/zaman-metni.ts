/**
 * Verinin hesap anını kullanıcıya gösteren kısa metinler (spec 2026-12-22-sunucu-onbellegi).
 * Önbellekten gelen veri taze gibi gösterilmez: zaman her zaman yanıttaki hesap anından
 * (`asOf` / `fetchedAt` / `scannedAt`) üretilir, tarayıcı saatinden değil.
 * Test: lib/__tests__/sunucu-onbellek.test.ts
 */

function zamanMs(v: string | Date | null | undefined): number {
  if (v == null) return NaN;
  return v instanceof Date ? v.getTime() : Date.parse(v);
}

/** "şimdi" / "45 sn önce" / "7 dk önce" / "2 sa önce". Geçersiz zaman → null. */
export function veriYasiMetni(hesapAni: string | Date | null | undefined, simdiMs: number): string | null {
  const t = zamanMs(hesapAni);
  if (!Number.isFinite(t)) return null;
  const diffSec = Math.max(0, Math.floor((simdiMs - t) / 1000));
  if (diffSec < 30) return 'şimdi';
  if (diffSec < 60) return `${diffSec} sn önce`;
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m} dk önce`;
  return `${Math.floor(m / 60)} sa önce`;
}

const TARAMA_BICIMI = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** "GG.AA.YYYY SS:DD" (Europe/Istanbul). Geçersiz zaman → null. */
export function taramaZamaniMetni(iso: string | null | undefined): string | null {
  const t = zamanMs(iso);
  if (!Number.isFinite(t)) return null;
  const p = Object.fromEntries(TARAMA_BICIMI.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
}
