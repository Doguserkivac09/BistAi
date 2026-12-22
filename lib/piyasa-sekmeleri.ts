/**
 * Piyasa hub'ının sekmeleri (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md "Teknik tasarım (Faz 1b)" B1).
 * Sekme URL'den türetilir (`?tab=`); yerel durum tutulmaz. Dünya Gündemi ayrı sayfadır (/makro/dunya), burada yok.
 * İstemci bileşenleri içe aktarır (node bağımlılığı yok).
 */

export type PiyasaSekme = 'buyuk' | 'emtia' | 'sektorler' | 'gundem'

/** Sekme satırının sırası ve etiketleri (tek kaynak; `PiyasaSekmeleri.tsx` buradan okur). */
export const PIYASA_SEKMELERI: readonly { key: PiyasaSekme; label: string }[] = [
  { key: 'buyuk', label: 'Büyük resim' },
  { key: 'emtia', label: 'Emtia & Döviz' },
  { key: 'sektorler', label: 'Sektörler' },
  { key: 'gundem', label: 'Gündem' },
]

const VARSAYILAN: PiyasaSekme = 'buyuk'

/** `?tab=` değeri → sekme. Dizi ise ilk eleman; eksik, boş ya da bilinmeyen değer (ör. `dunya`) → `buyuk`. */
export function piyasaSekmesiCoz(x: string | string[] | null | undefined): PiyasaSekme {
  const v = Array.isArray(x) ? x[0] : x
  return PIYASA_SEKMELERI.find((s) => s.key === v)?.key ?? VARSAYILAN
}
