/** İstemci bileşenlerinin de içe aktarabildiği sabitler (node modülü bağımlılığı yok). */

/** Ekranda listelenen resmi açıklamaların geriye dönük gün sayısı. */
export const RESMI_GUN = 7

/**
 * Resmi kayıtların ayrı okumasının geriye dönük penceresi (gün): Emtia kartı haberleri ve Dünya listeleri (`gundem`) bu
 * okumadan seçilir. Resmi kayıt 365 gün saklanır (spec 2026-12-22-piyasa-buyuk-resim B3a, kullanıcı kararı 2026-12-22);
 * ekranda bu sabit yazılmaz, pencere okunan satırların en eski kaydından söylenir.
 */
export const KART_HABER_GUN = 365
/**
 * Piyasa › Emtia kartındaki "İlgili resmi haber" süzgeci (gün): aylar önceki yayın kartta "ilgili" diye durmasın
 * (Faz 1a ile aynı kart içeriği; borsa müdürü NOT 1). Kartta sabit gün yazılmaz, en yeni 3 haber tarihli.
 */
export const KART_ILGILI_GUN = 90
/** Resmi kayıt okumasının satır sınırı; dolarsa ekran "yok" demez, "son N kayıtta yok" der. */
export const KART_HABER_SATIR = 1000

/** Dünya listeleri (Faz 1b, D6): tam görünümde kademe ve konu grubu başına en çok satır ("Konu eşleşmesi yok" dahil). */
export const GUNDEM_KADEME_SATIR = 5
export const GUNDEM_KONU_SATIR = 5
/** Kısa görünüm (Büyük resim şeridi): kademe başına satır ve gösterilen konu grubu sayısı. */
export const GUNDEM_KISA_KADEME_SATIR = 2
export const GUNDEM_KISA_KONU = 5
