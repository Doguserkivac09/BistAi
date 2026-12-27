/**
 * K1'e geçmiş ekranların adresleri (docs/specs/2026-12-27-tasarim-k1.md; Faz 1c'den itibaren).
 *
 * Kabuk (`AppShell`) içerik alanının zeminini buna göre seçer: K1 ekranında `k1-zemin`, geçmemiş
 * ekranlarda bugünkü eski zemin (`EskiEkranZemini`, kabul 11). Ekran kendi fazında K1'e geçince
 * adresi buraya eklenir. Saf; istemci güvenli.
 */
const K1_EKRANLARI: readonly string[] = ['/makro', '/makro/dunya', '/bugun']

export function k1EkraniMi(yol: string): boolean {
  return K1_EKRANLARI.includes(yol)
}
