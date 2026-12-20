/**
 * Ağ aileleri (spec "Kimlik birleştirme" b): aynı içeriği çok alan adıyla yayımlayan ağlar tek kimliktir.
 * Ağ aileleri tanınmış listeye girmez (Ek A ölçüt 2). Faz 0 GKG ölçümünde Hürmüz haberi bu alan adlarında birebir
 * aynı başlıkla göründü.
 */
import { alanEslesir } from './alan-adi'

export const AG_AILELERI: Record<string, string[]> = {
  'ag:bignewsnetwork': [
    'bignewsnetwork.com', 'middleeaststar.com', 'russiaherald.com', 'floridastatesman.com', 'heraldglobe.com',
    'greekherald.com', 'kenyastar.com', 'indiagazette.com', 'calcuttanews.net', 'arabherald.com', 'shanghainews.net',
    'japanherald.com', 'chinanationalnews.com', 'laosnews.net', 'europesun.com',
  ],
}

export function agAilesi(host: string): string | null {
  for (const [kimlik, alanlar] of Object.entries(AG_AILELERI)) {
    if (alanlar.some((a) => alanEslesir(host, a))) return kimlik
  }
  return null
}
