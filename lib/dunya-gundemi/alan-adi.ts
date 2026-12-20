/** Nokta sınırlı sonek eşleşmesi: `news.un.org` → `un.org` eşleşir, `notun.org` eşleşmez (spec Ek B kuralı). */
export function alanEslesir(host: string, alan: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '')
  return h === alan || h.endsWith('.' + alan)
}
