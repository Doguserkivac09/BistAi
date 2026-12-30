// ÜRETİLDİ: scripts/logolar/dogrula.mjs — elle düzenleme. Kaldırma: npx tsx scripts/logolar/kaldir.ts <SEMBOL>
// Logosu `public/logolar/<SEMBOL>.webp` olarak bulunan ve gözle onaylanan semboller (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md, Faz A0).
// Listede olmayan sembolde `SembolLogosu` harf dairesi çizer.

export const LOGOLU_SEMBOLLER: ReadonlySet<string> = new Set<string>([])
