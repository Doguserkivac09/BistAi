/**
 * Konu grubu → varlık kartı sabit eşlemesi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md, "Teknik tasarım").
 * Yalnız doğrudan konu eşleşmesi: petrol → Brent, altın → altın, Fed → ABD 10Y/DXY… Dolaylı bağ (ör. Hürmüz → Brent)
 * kurulmaz; gümüş, USD/TRY, VIX, BIST 100 yalnız burada açıkça adı geçen gruptan bağlanır (şu an hiçbiri).
 * Eşlemesi olmayan grup ekranda bağlantısız metin rozeti olur. Tablo `piyasa-buyuk-resim.test.ts` ile kilitli.
 * İstemci bileşenleri de içe aktarır (node bağımlılığı yok). Rozet metni yalnız konunun adıdır; yön/etki yazılmaz.
 */
import type { OlayTuru } from './olay-turu'

export type KartKimligi = 'brent' | 'gold' | 'silver' | 'copper' | 'usdtry' | 'dxy' | 'us10y' | 'vix' | 'bist100'

/** Piyasa › Emtia sekmesinde görünen kartlar (DXY "Makro göstergeler" kutusunda). */
const EMTIA_SEKMESI: ReadonlySet<KartKimligi> = new Set(['brent', 'gold', 'silver', 'usdtry', 'bist100', 'dxy'])

export const GRUP_KART: Readonly<Record<string, readonly KartKimligi[]>> = {
  hurmuz: [], kizildeniz: [], suveys: [], karadeniz_tahil: [], tayvan_bogazi: [], deniz_tasimaciligi: [],
  fed: ['us10y', 'dxy'], ecb: [], boj: [], boe: [], pboc: [], opec: ['brent'], imf: [], dunya_bankasi: [],
  nato: [], g7_g20: [], brics: [],
  petrol: ['brent'], dogalgaz: [], altin: ['gold'], metal: ['copper'], tahil: [], cip: [],
  yaptirim: [], gumruk_tarife: [], faiz_karari: [], tahvil_dolar: ['us10y', 'dxy'], resesyon: [], cbam: [],
  ateskes: [], savunma_harcama: [], nukleer: [], gazze: [], euro_bolgesi: [],
}

/** Rozette görünen konu adı ("Konu: Petrol"). */
export const KONU_ADI: Readonly<Record<string, string>> = {
  hurmuz: 'Hürmüz Boğazı', kizildeniz: 'Kızıldeniz', suveys: 'Süveyş Kanalı', karadeniz_tahil: 'Karadeniz tahıl koridoru',
  tayvan_bogazi: 'Tayvan Boğazı', deniz_tasimaciligi: 'Deniz taşımacılığı',
  fed: 'Fed', ecb: 'ECB', boj: 'Japonya Merkez Bankası', boe: 'İngiltere Merkez Bankası', pboc: 'Çin Merkez Bankası',
  opec: 'OPEC', imf: 'IMF', dunya_bankasi: 'Dünya Bankası', nato: 'NATO', g7_g20: 'G7/G20', brics: 'BRICS',
  petrol: 'Petrol', dogalgaz: 'Doğalgaz', altin: 'Altın', metal: 'Sanayi metalleri', tahil: 'Tahıl ve gübre', cip: 'Yarı iletken',
  yaptirim: 'Yaptırımlar', gumruk_tarife: 'Gümrük tarifeleri', faiz_karari: 'Faiz kararı', tahvil_dolar: 'ABD tahvil faizi / dolar endeksi',
  resesyon: 'Resesyon', cbam: 'Sınırda karbon düzenlemesi', ateskes: 'Ateşkes', savunma_harcama: 'Savunma harcaması',
  nukleer: 'Nükleer anlaşma', gazze: 'Gazze', euro_bolgesi: 'Euro bölgesi',
}

export function konuAdi(grup: string): string {
  return KONU_ADI[grup] ?? grup
}

/** Bu karta bağlanan konu grupları (tablo sırasıyla). */
export function kartaBagliGruplar(kart: KartKimligi): string[] {
  return Object.keys(GRUP_KART).filter((g) => GRUP_KART[g].includes(kart))
}

/** Rozetin bağlantısı: grup Emtia sekmesinde görünen bir karta bağlıysa o sekme, değilse null (düz metin rozeti). */
export function konuBaglantisi(grup: string): string | null {
  return (GRUP_KART[grup] ?? []).some((k) => EMTIA_SEKMESI.has(k)) ? '/makro?tab=emtia' : null
}

interface KonuluHaber {
  zaman: string
  olay_turu: OlayTuru
  konular: string[]
}

/** Karta bağlı konulu resmi haberlerin en yenileri (en çok `n`). `denetim`/`diger` türü bağlanmaz. */
export function kartIcinHaberler<T extends KonuluHaber>(liste: readonly T[], kart: KartKimligi, n = 3): T[] {
  return liste
    .filter((r) => r.olay_turu !== 'denetim' && r.olay_turu !== 'diger' && r.konular.some((k) => GRUP_KART[k]?.includes(kart)))
    .sort((a, b) => Date.parse(b.zaman) - Date.parse(a.zaman))
    .slice(0, n)
}
