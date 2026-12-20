/**
 * Ek A — tanınmış yayın listesi (spec "Veri kaynakları" + Ek A). Yalnız bu listedeki yayıncıların GKG satırları
 * saklanır ve AI kuyruğuna girer; diğerleri yalnız sayılır. Aynı kuruluşun alan adları tek kimliktir (yayıncı grubu).
 * Ekleme/çıkarma gerekçesiyle spec Ek A'ya yazılır, sürüm artar, borsa müdürü görüşü alınır.
 *
 * Sürüm 1 (2026-12-20, Faz 1a sondası): şartı okunup "yalnız kişisel/ticari olmayan" çıkan HT Media, The Jerusalem
 * Post, Gulf Daily News, The National Ek B'ye taşındı. Moneycontrol (sınırda: yatırım tavsiyesi içeriği yoğun) spec'teki
 * seçenekle listeden çıkarıldı. Kalanların şart sayfası okunamadı ya da okunan metinde kullanım maddesi bulunmadı →
 * `okunmadi` (ekranda "Nasıl çalışır"da adıyla listelenir).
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
  { kimlik: 'thehindu', ad: 'The Hindu', alanlar: ['thehindu.com', 'thehindubusinessline.com'], dil: 'en', ulke: 'IN', sart: 'okunmadi' },
  { kimlik: 'toi', ad: 'The Times of India', alanlar: ['indiatimes.com'], dil: 'en', ulke: 'IN', sart: 'okunmadi' },
  { kimlik: 'business_standard', ad: 'Business Standard', alanlar: ['business-standard.com'], dil: 'en', ulke: 'IN', sart: 'okunmadi' },
  { kimlik: 'srmg', ad: 'SRMG (Arab News, Asharq Al-Awsat)', alanlar: ['arabnews.com', 'aawsat.com'], dil: 'en', ulke: 'SA', sart: 'okunmadi' },
  { kimlik: 'dailystar_bd', ad: 'The Daily Star', alanlar: ['thedailystar.net'], dil: 'en', ulke: 'BD', sart: 'okunmadi' },
  { kimlik: 'fmt', ad: 'Free Malaysia Today', alanlar: ['freemalaysiatoday.com'], dil: 'en', ulke: 'MY', sart: 'okunmadi' },
  { kimlik: 'tribune_in', ad: 'The Tribune', alanlar: ['tribuneindia.com'], dil: 'en', ulke: 'IN', sart: 'okunmadi' },
  { kimlik: 'tribune_pk', ad: 'The Express Tribune', alanlar: ['tribune.com.pk'], dil: 'en', ulke: 'PK', sart: 'okunmadi' },
  { kimlik: 'manilatimes', ad: 'The Manila Times', alanlar: ['manilatimes.net'], dil: 'en', ulke: 'PH', sart: 'okunmadi' },
  { kimlik: 'businesstoday', ad: 'Business Today', alanlar: ['businesstoday.in'], dil: 'en', ulke: 'IN', sart: 'okunmadi' },
  { kimlik: 'middleeasteye', ad: 'Middle East Eye', alanlar: ['middleeasteye.net'], dil: 'en', ulke: 'GB', sart: 'okunmadi' },
  { kimlik: 'almonitor', ad: 'Al-Monitor', alanlar: ['al-monitor.com'], dil: 'en', ulke: 'US', sart: 'okunmadi' },
  { kimlik: 'hurriyetdaily', ad: 'Hürriyet Daily News', alanlar: ['hurriyetdailynews.com'], dil: 'en', ulke: 'TR', sart: 'okunmadi' },
]

export function taninmisKimlik(host: string): TaninmisYayin | null {
  return TANINMIS_YAYINLAR.find((y) => y.alanlar.some((a) => alanEslesir(host, a))) ?? null
}
