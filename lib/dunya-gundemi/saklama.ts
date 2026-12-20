/**
 * Saklama temizliği (spec "Saklama", kabul 16; açık soru 1 = (a)): hikâyeye bağlı olmayan haber 30 gün sonra silinir;
 * hikâyeye bağlı haberde `baslik_ai_girdisi` 30 gün sonra NULL'lanır (URL, yayıncı, zaman, AI satırı kalır).
 */
export const SAKLAMA_GUN = 30

export interface SaklamaAdayi {
  id: string
  haber_zamani: string
  /** Bir hikâyeye bağlı mı (dunya_hikaye_haberleri). */
  bagli: boolean
  /** `baslik_ai_girdisi` hâlâ dolu mu. */
  baslik_var: boolean
}

export function saklamaSiniri(simdi: Date): string {
  return new Date(simdi.getTime() - SAKLAMA_GUN * 24 * 3600_000).toISOString()
}

export function saklamaPlani(adaylar: SaklamaAdayi[], simdi: Date): { sil: string[]; nullla: string[] } {
  const sinir = Date.parse(saklamaSiniri(simdi))
  const eski = adaylar.filter((a) => Date.parse(a.haber_zamani) < sinir)
  return {
    sil: eski.filter((a) => !a.bagli).map((a) => a.id),
    nullla: eski.filter((a) => a.bagli && a.baslik_var).map((a) => a.id),
  }
}
