/** Dünya Gündemi ekranının sabit notları (spec "Ekran" ile aynı metin; dürüstlük denetçisi D1, D-not). */

export const KAPSAM_NOTU =
  "Bu aşamada sayfada yalnız Fed, ECB, Avrupa Komisyonu ve ABD EIA'nın yayın başlıkları var; haber hikâyesi, sektörlere olası etki ve fiyat ölçümü yok."

export const TURK_BASINI_NOTU =
  "Kaynaklar çoğunlukla yabancı ve İngilizce. Türkçe yayın yapan Türk basını lisans nedeniyle dahil değil. Listedeki tek Türk yayını İngilizce Hürriyet Daily News; onun da kullanım şartı okunamadığı için başlık metni saklanmıyor, haberleri yalnız sayılıyor. Türkiye'ye özgü gelişmeler eksik kalabilir."

type Olcum = { baslangic: string | null; yediGunDoldu: boolean } | null

/** Hikâye ölçümünün durumu (Faz 1b geçiş ölçümü): başlamadı / 7 gün sürüyor / tamamlandı. */
export function olcumAsamasi(olcum: Olcum): 'baslamadi' | 'suruyor' | 'tamamlandi' {
  if (olcum?.yediGunDoldu) return 'tamamlandi'
  return olcum?.baslangic ? 'suruyor' : 'baslamadi'
}

/** Vaat taşımayan hikâye cümlesi (BM-2): eklenip eklenmeyeceği kaynak yeterliliğine bağlı. */
export const HIKAYE_TABANI = 'Haber hikâyeleri bu aşamada yok; yeterli izinli kaynak bulunursa eklenecek, bulunmazsa eklenmeyecek.'

const OLCUM_EKI = {
  baslamadi: 'Kaynak ölçümü henüz başlamadı.',
  suruyor: 'Kaynak ölçümü 7 gün sürüyor.',
  tamamlandi: '7 günlük kaynak ölçümü tamamlandı; sonuç değerlendiriliyor.',
} as const

export function hikayeDurumu(olcum: Olcum): string {
  return `${HIKAYE_TABANI} ${OLCUM_EKI[olcumAsamasi(olcum)]}`
}

export const SAYAC_YOK = 'Son 24 saatte tamamlanmış güncelleme yok (veri yok).'
