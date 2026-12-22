/** İstemci bileşenlerinin de içe aktarabildiği sabitler (node modülü bağımlılığı yok). */

/** Ekranda listelenen resmi açıklamaların geriye dönük gün sayısı. */
export const RESMI_GUN = 7

/**
 * Piyasa › Emtia kartındaki "İlgili resmi haber" okumasının geriye dönük penceresi (gün). Ana listenin (RESMI_GUN, en
 * yeni 60) KESİLMESİNDEN ÖNCE, ayrı bir okumadan seçilir; kartta sabit gün penceresi gösterilmez, en yeni 3 haber tarihli.
 */
export const KART_HABER_GUN = 90
/** Kart okumasının satır sınırı; dolarsa ekran "yok" demez, "son N kayıtta yok" der. */
export const KART_HABER_SATIR = 1000
