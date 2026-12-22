/**
 * Saklama temizliği (dünya spec "Saklama", kabul 16; açık soru 1 = (a)): hikâyeye bağlı olmayan haber saklama süresi
 * dolunca silinir; hikâyeye bağlı haberde `baslik_ai_girdisi` aynı sınırda NULL'lanır (URL, yayıncı, zaman, AI satırı kalır).
 * Süre: GDELT/yayıncı 30 gün; resmi kurum kaydı (`kaynak_turu='resmi'`) 365 gün — piyasa spec 2026-12-22 B3a, kullanıcı
 * kararı (b) "1 yıl sakla" (Fed/ECB kararları yılda ~8 kez; 30 günlük pencerede çoğu zaman bulunmuyordu). Resmi
 * başlıkta `baslik_ai_girdisi` = `baslik_gosterilir` olduğu için erken NULL'lamanın gizlilik getirisi yok; tek sınır.
 */
export const SAKLAMA_GUN = 30
export const SAKLAMA_GUN_RESMI = 365

export type SaklamaTuru = 'resmi' | 'diger'

export interface SaklamaAdayi {
  id: string
  haber_zamani: string
  /** Bir hikâyeye bağlı mı (dunya_hikaye_haberleri). */
  bagli: boolean
  /** `baslik_ai_girdisi` hâlâ dolu mu. */
  baslik_var: boolean
  /** Resmi kurum kaydı mı (365 gün); verilmemiş = GDELT/yayıncı (30 gün). */
  resmi?: boolean
}

/** Depo okumasının iki ayrı sınırı (iki sorgu, her biri kendi penceresiyle). */
export interface SaklamaSinirlari {
  diger: string
  resmi: string
}

export function saklamaSiniri(simdi: Date, tur: SaklamaTuru): string {
  const gun = tur === 'resmi' ? SAKLAMA_GUN_RESMI : SAKLAMA_GUN
  return new Date(simdi.getTime() - gun * 24 * 3600_000).toISOString()
}

export function saklamaSinirlari(simdi: Date): SaklamaSinirlari {
  return { diger: saklamaSiniri(simdi, 'diger'), resmi: saklamaSiniri(simdi, 'resmi') }
}

export function saklamaPlani(adaylar: SaklamaAdayi[], simdi: Date): { sil: string[]; nullla: string[] } {
  const sinir = { resmi: Date.parse(saklamaSiniri(simdi, 'resmi')), diger: Date.parse(saklamaSiniri(simdi, 'diger')) }
  const eski = adaylar.filter((a) => Date.parse(a.haber_zamani) < sinir[a.resmi ? 'resmi' : 'diger'])
  return {
    sil: eski.filter((a) => !a.bagli).map((a) => a.id),
    nullla: eski.filter((a) => a.bagli && a.baslik_var).map((a) => a.id),
  }
}
