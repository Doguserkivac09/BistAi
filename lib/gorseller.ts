/**
 * Ana Sayfa vitrin kartının fotoğrafı (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A0 madde 10; kullanıcı
 * kararı A0-2: İstanbul finans silueti, serbest lisanslı, tek sabit dosya). Fotoğraf Faz A0-b'de gelir:
 * `public/gorseller/<vitrin>.webp` + lisans `public/gorseller/KAYNAKLAR.md`. O zamana kadar `null`: kart aynı yerde,
 * aynı boyutta düz K2 zemininde çizilir. Fotoğraf ve örtü günün özetine göre DEĞİŞMEZ (İ1/İ7).
 */

export interface VitrinFotografi {
  /** Yalnız kendi alan adımızdan, `/gorseller/` altında. */
  yol: `/gorseller/${string}.webp`
  /** Kartın köşesindeki atıf: "Fotoğraf: <yazar> / <kaynak>". */
  atif: string
}

export const HERO_FOTO: VitrinFotografi | null = null
