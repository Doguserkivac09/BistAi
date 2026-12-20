/**
 * Ek A — tanınmış yayın listesi (spec "Veri kaynakları" + Ek A). Yalnız bu listedeki yayıncıların GKG satırları
 * saklanır ve AI kuyruğuna girer; diğerleri yalnız sayılır. Aynı kuruluşun alan adları tek kimliktir (yayıncı grubu).
 * Ekleme/çıkarma gerekçesiyle spec Ek A'ya yazılır, sürüm artar, borsa müdürü görüşü alınır.
 *
 * Sürüm 1 (2026-12-20, Faz 1a sondası, koşular 50635460587 · 50635856562 · 50636808464): şart sayfası okunup
 * "yalnız kişisel/ticari olmayan kullanım" ya da "önceden yazılı izin" çıkan 9 yayıncı Ek B'ye taşındı (HT Media,
 * The Jerusalem Post, Gulf Daily News, The National, The Hindu, The Times of India, Business Standard, The Express
 * Tribune, The Manila Times, Business Today). Moneycontrol (sınırda; ayrıca AI eğitimi yazılı izne bağlı) çıkarıldı.
 * Kalan 7 kimliğin şart sayfası bulunamadı/okunamadı ya da okunan metinde kullanım maddesi yok → `okunmadi`.
 */
import { alanEslesir } from './alan-adi'

export const LISTE_SURUMU = 1

export interface TaninmisYayin {
  kimlik: string
  ad: string
  alanlar: string[]
  dil: string
  ulke: string
  sart: 'okunmadi' | 'okundu_uygun'
}

export const TANINMIS_YAYINLAR: TaninmisYayin[] = [
  { kimlik: 'srmg', ad: 'SRMG (Arab News, Asharq Al-Awsat)', alanlar: ['arabnews.com', 'aawsat.com'], dil: 'en', ulke: 'Suudi Arabistan', sart: 'okunmadi' },
  { kimlik: 'dailystar_bd', ad: 'The Daily Star', alanlar: ['thedailystar.net'], dil: 'en', ulke: 'Bangladeş', sart: 'okunmadi' },
  { kimlik: 'fmt', ad: 'Free Malaysia Today', alanlar: ['freemalaysiatoday.com'], dil: 'en', ulke: 'Malezya', sart: 'okunmadi' },
  { kimlik: 'tribune_in', ad: 'The Tribune', alanlar: ['tribuneindia.com'], dil: 'en', ulke: 'Hindistan', sart: 'okunmadi' },
  { kimlik: 'middleeasteye', ad: 'Middle East Eye', alanlar: ['middleeasteye.net'], dil: 'en', ulke: 'Birleşik Krallık', sart: 'okunmadi' },
  { kimlik: 'almonitor', ad: 'Al-Monitor', alanlar: ['al-monitor.com'], dil: 'en', ulke: 'ABD', sart: 'okunmadi' },
  { kimlik: 'hurriyetdaily', ad: 'Hürriyet Daily News', alanlar: ['hurriyetdailynews.com'], dil: 'en', ulke: 'Türkiye', sart: 'okunmadi' },
]

export function taninmisKimlik(host: string): TaninmisYayin | null {
  return TANINMIS_YAYINLAR.find((y) => y.alanlar.some((a) => alanEslesir(host, a))) ?? null
}
