/**
 * Açık yönlendirme koruması (G10; spec docs/specs/2026-12-22-hiz-siniri-g5.md kapsam 6).
 * Saf; Node/Next API'si kullanmaz — istemci bileşeni (`GirisScreen`) ve route aynı kuralı kullanır.
 * `lib/auth/yonlendirme.ts` bunu yeniden dışa aktarır (spec'teki konum); istemci bu dosyadan
 * alır, çünkü `yonlendirme.ts` `next/server`'ı içe aktarıyor.
 *
 * Eski kontrol (`startsWith('/') && !startsWith('//')`) `/\evil.com`'u geçiriyordu: tarayıcı
 * `\`'i `/` sayar → `//evil.com`.
 *
 * Sözleşme: dönen değer kodlanmış (URL'den kurulan) haliyle yönlendirmede kullanılır. Çağıran
 * onu `decodeURIComponent` ile çözüp çözülmüş halini yönlendirmeye vermemelidir — çözme
 * `%2F%2F` / `%5C` gibi kodlanmış ayraçları yeniden açar ve buradaki kontrolleri boşa çıkarır.
 */

const SAHTE_KOK = 'https://x.invalid';

/**
 * Site içi göreli yol ya da `varsayilan`. Dönen değer ham girdi değil, URL'den yeniden
 * kurulan `pathname + search + hash`'tir.
 */
export function guvenliIcYol<V extends string | null>(raw: string | null | undefined, varsayilan: V): string | V {
  if (!raw) return varsayilan;
  // `\`, kontrol karakteri (sekme/satır sonu tarayıcıda silinir) ya da kodlanmış `\` / `//`
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return varsayilan;
  const kucuk = raw.toLowerCase();
  if (kucuk.includes('%5c') || kucuk.includes('%2f%2f')) return varsayilan;
  if (!raw.startsWith('/')) return varsayilan;
  let u: URL;
  try {
    u = new URL(raw, SAHTE_KOK);
  } catch {
    return varsayilan; // ayrıştırılamayan girdi güvenli varsayılana düşer (bilinçli)
  }
  if (u.origin !== SAHTE_KOK) return varsayilan;
  const yol = `${u.pathname}${u.search}${u.hash}`;
  if (!yol.startsWith('/') || yol.startsWith('//')) return varsayilan;
  return yol;
}
