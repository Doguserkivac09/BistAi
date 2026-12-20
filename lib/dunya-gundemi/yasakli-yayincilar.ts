/**
 * Ek B — yasaklı yayıncılar (spec "Veri kaynakları" + Ek B). Kullanım şartı okunmuş ve ticari kullanımı ya da AI
 * işlemeyi yasaklayan, izne/aboneliğe bağlayan veya yalnız kişisel kullanıma izin veren yayıncılar; şartı belirsiz
 * okunanlar "belirsiz → hayır" ile. Bu alan adlarından gelen GKG satırları saklanmaz, AI'a gitmez, sayaçlara girmez
 * (yalnız "yasaklı" toplamı tutulur). İzin alınırsa listeden çıkar, sürüm artar.
 *
 * Sürüm 2 (2026-12-20, Faz 1a sondası, koşu 50635460587): HT Media (livemint/hindustantimes "Terms of Use … RSS
 * feeds …": "strictly for personal, non-commercial use"; AI/ML için yazılı lisans), The Jerusalem Post ("personal and
 * non-commercial"), Gulf Daily News ("personal, noncommercial use"), The National ("personal, non-commercial use")
 * Ek A'dan buraya taşındı.
 */
import { alanEslesir } from './alan-adi'

export const YASAKLI_SURUMU = 2

export interface YasakliYayinci {
  alanlar: string[]
  gerekce: string
}

export const YASAKLI_YAYINCILAR: YasakliYayinci[] = [
  { alanlar: ['aa.com.tr'], gerekce: 'abonelik gerekir' },
  { alanlar: ['dunya.com'], gerekce: 'izinsiz kopyalama yasak' },
  { alanlar: ['france24.com', 'francemm.com'], gerekce: 'AI işleme yasak' },
  { alanlar: ['bbc.com', 'bbc.co.uk'], gerekce: 'ticari kullanım izne bağlı' },
  { alanlar: ['bloomberght.com'], gerekce: 'önceden yazılı izin' },
  { alanlar: ['cnbc.com'], gerekce: 'kişisel/ticari olmayan kullanım' },
  { alanlar: ['un.org'], gerekce: 'kişisel/ticari olmayan kullanım' },
  { alanlar: ['trthaber.com', 'trt.net.tr', 'trtworld.com'], gerekce: 'belirsiz → hayır' },
  { alanlar: ['aljazeera.com'], gerekce: 'belirsiz → hayır' },
  { alanlar: ['livemint.com', 'hindustantimes.com', 'livehindustan.com', 'healthshots.com'], gerekce: 'kişisel/ticari olmayan kullanım; AI/ML için yazılı lisans' },
  { alanlar: ['jpost.com'], gerekce: 'kişisel/ticari olmayan kullanım' },
  { alanlar: ['gdnonline.com'], gerekce: 'kişisel/ticari olmayan kullanım' },
  { alanlar: ['thenationalnews.com'], gerekce: 'kişisel/ticari olmayan kullanım' },
]

const ALANLAR = YASAKLI_YAYINCILAR.flatMap((y) => y.alanlar)

export function yasakliMi(host: string): boolean {
  return ALANLAR.some((a) => alanEslesir(host, a))
}
