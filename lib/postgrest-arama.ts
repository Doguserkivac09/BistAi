/**
 * PostgREST `.or()` için güvenli ILIKE arama filtresi.
 *
 * Sorun: kullanıcı girdisi `or=(title.ilike.%q%,…)` içine kaçışsız girerse
 * `,` `(` `)` `.` `:` filtre sözdizimini bozar ya da yeni filtre enjekte eder.
 *
 * Kurallar (doğrulama kaynağı):
 * - PostgREST belgesi, url_grammar "Reserved characters": ayrılmış karakter içeren
 *   değer çift tırnak içine alınır; içteki `"` → `\"`, `\` → `\\`.
 * - PostgREST `QueryParams.hs` `pLogicSingleVal`/`pQuotedValue`: logic-tree (`or`)
 *   değerleri de tırnaklı olabilir; tırnak içinde `\` sonraki karakteri literal yapar.
 * - PostgREST `SqlFragment.hs`: like/ilike değerinde `*` → `%` çevrilir (tırnak
 *   çözüldükten sonra) → `*` kaçışla literal yapılamaz; girdiden çıkarılır.
 * - Postgres ILIKE: `%` `_` joker, varsayılan kaçış karakteri `\`. Jokerler girdiden
 *   çıkarılır; kalan `\` LIKE katmanında `\\` yapılır (literal ters bölü).
 */

export const ARAMA_MAKS_UZUNLUK = 100;

const KOLON_ADI = /^[a-z_][a-z0-9_]*$/;

/** Joker ve kontrol karakterlerini çıkarır, boşluğu sadeleştirir, uzunluğu sınırlar. */
export function aramaMetniniTemizle(girdi: string | null | undefined): string {
  if (!girdi) return '';
  const sade = girdi
    .replace(/\s+/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[%_*]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
  return Array.from(sade).slice(0, ARAMA_MAKS_UZUNLUK).join('').trim();
}

/**
 * `kolon.ilike."%metin%"` filtrelerini virgülle birleştirir (`.or()` argümanı).
 * Temizlenmiş metin boşsa `null` döner — çağıran filtre eklememeli.
 */
export function postgrestIlikeOr(
  kolonlar: readonly string[],
  girdi: string | null | undefined,
): string | null {
  for (const k of kolonlar) {
    if (!KOLON_ADI.test(k)) throw new Error(`Geçersiz kolon adı: ${k}`);
  }
  const metin = aramaMetniniTemizle(girdi);
  if (!metin) return null;

  // 1) LIKE katmanı: ters bölü literal olsun.
  const likeKalip = `%${metin.replace(/\\/g, '\\\\')}%`;
  // 2) PostgREST tırnak katmanı: önce \, sonra ".
  const tirnakli = `"${likeKalip.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

  return kolonlar.map((k) => `${k}.ilike.${tirnakli}`).join(',');
}
