/**
 * Resmi kurum yayınının olay türü ve konu grupları (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md, Faz 1a).
 * Saf fonksiyonlar; okuma ucunda (`okumaYaniti`) `baslik_gosterilir`'den her istekte türetilir — DB'ye yazılmaz,
 * sözlük değişince eski satırlar da yeni kuralla görünür.
 *
 * Olay türü varlık grubu kimliklerinden (ör. `faiz_karari`) AYRI bir ad alanıdır (kapalı union). Kurallar kaynak
 * başınadır (Fed, ECB, Avrupa Komisyonu, EIA); bilinmeyen kaynak ya da eşleşmeyen başlık → `diger`.
 * `denetim` ve `diger` konu rozeti almaz (banka denetimi/ceza ve sınıflanamayan yayın piyasa konusu sayılmaz).
 */
import { ulkeDisiGruplar } from './varlik-sozlugu'

export const OLAY_TURLERI = ['karar', 'tutanak', 'konusma', 'denetim', 'veri', 'diger'] as const
export type OlayTuru = (typeof OLAY_TURLERI)[number]

type Kural = [OlayTuru, RegExp]

/** Sıra önemlidir: ilk eşleşen kural kazanır. */
const KURALLAR: Record<string, Kural[]> = {
  fed: [
    ['karar', /\bFOMC statement\b|\bimplementation note\b/i],
    ['tutanak', /\bminutes\b/i],
    ['konusma', /\b(speech|testimony|remarks)\b/i],
    ['denetim', /\b(enforcement|application|applications|supervis\w*|stress tests?|regulations?|regulatory|proposal|proposed rule|final rule|invites comment|penalty|penalties|fines?|bank holding|merger)\b/i],
    ['veri', /\b(releases?|data|survey|beige book|statistics|report)\b/i],
  ],
  ecb: [
    // "Decisions taken by the Governing Council (in addition to decisions setting interest rates)" faiz kararı DEĞİL.
    ['diger', /in addition to decisions/i],
    ['karar', /\bmonetary policy (decisions?|statement)\b/i],
    ['tutanak', /\baccount of the monetary policy meeting\b/i],
    ['konusma', /\b(speech|interview|remarks|hearing|introductory statement|keynote)\b/i],
    ['denetim', /\b(supervis\w*|sanctions?|fines?|penalty|penalties|SSM)\b/i],
    ['veri', /\b(tracker|statistics|survey|data|balance of payments|monetary developments|financial statement|projections|bulletin)\b/i],
  ],
  ab_komisyonu: [
    ['denetim', /\b(state aid|antitrust|merger|infringements?|fines?|competition)\b/i],
    ['konusma', /\b(statement|speech|remarks|address|interview)\b/i],
    ['karar', /\b(adopts|adopted|decides|decision|agree|agrees|agreed|approves|imposes)\b/i],
    ['veri', /\b(forecast|Eurostat|statistics|survey|data)\b/i],
  ],
  // EIA "Today in Energy": veri/analiz yayınları.
  eia: [
    ['konusma', /\btestimony\b/i],
    ['veri', /./],
  ],
}

export function olayTuru(kaynakKimligi: string, baslik: string): OlayTuru {
  const kurallar = KURALLAR[kaynakKimligi]
  if (!kurallar) return 'diger'
  for (const [tur, kalip] of kurallar) if (kalip.test(baslik)) return tur
  return 'diger'
}

/** Başlıktaki ülke dışı varlık grupları; `denetim`/`diger` türünde boş. */
export function konular(kaynakKimligi: string, baslik: string): string[] {
  const tur = olayTuru(kaynakKimligi, baslik)
  return tur === 'denetim' || tur === 'diger' ? [] : ulkeDisiGruplar(baslik)
}
