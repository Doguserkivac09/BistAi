/** Dünya Gündemi ekranının sabit notları (spec "Ekran" ile aynı metin; dürüstlük denetçisi D1, D-not). */

export const KAPSAM_NOTU =
  "Bu aşamada sayfada yalnız Fed, ECB, Avrupa Komisyonu ve ABD EIA'nın yayın başlıkları var; haber hikâyesi, sektörlere olası etki ve fiyat ölçümü yok."

export const TURK_BASINI_NOTU =
  "Kaynaklar çoğunlukla yabancı ve İngilizce. Türkçe yayın yapan Türk basını lisans nedeniyle dahil değil (listede yalnız İngilizce yayımlanan Hürriyet Daily News var); Türkiye'ye özgü gelişmeler eksik kalabilir."

type Olcum = { baslangic: string | null; yediGunDoldu: boolean } | null

/** Hikâye ölçümünün durumu (Faz 1b geçiş ölçümü): başlamadı / 7 gün sürüyor / tamamlandı. */
export function olcumAsamasi(olcum: Olcum): 'baslamadi' | 'suruyor' | 'tamamlandi' {
  if (olcum?.yediGunDoldu) return 'tamamlandi'
  return olcum?.baslangic ? 'suruyor' : 'baslamadi'
}

const OLCUM_PARANTEZ = {
  baslamadi: 'kaynak yeterliliği ölçümü henüz başlamadı',
  suruyor: 'kaynak yeterliliği 7 gün ölçülüyor',
  tamamlandi: '7 günlük kaynak ölçümü tamamlandı, sonuç değerlendiriliyor',
} as const

export function hikayeDurumu(olcum: Olcum): string {
  return `Hikâyeler: henüz yayında değil (${OLCUM_PARANTEZ[olcumAsamasi(olcum)]})`
}

export const SAYAC_YOK = 'Son 24 saatte tamamlanmış güncelleme yok (veri yok).'
