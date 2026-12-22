/**
 * Dünya listeleri (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md "Teknik tasarım (Faz 1b)" B3; kullanıcı kararı
 * 2026-12-22: iki liste — yayın türüne göre ve konuya göre; sabit gün penceresi yok).
 *
 * Yayın türü sırası kaynak kimliği + olay türüyle sabit kademedir (sunucuda; istemcide kaynak kimliği yok). Sıra yalnız
 * yayının TÜRÜNE göredir; piyasa etkisinin büyüklüğü ölçülmedi. Kademe içinde en yeni önce; eşit zamanda kaynak sırası
 * fed > ecb > ab_komisyonu > eia, sonra `id` (kararlı sıra). Kademe 1 her zaman döner (boşsa ekran bunu söyler), diğer
 * boş kademeler dönmez. Konu grubu = Faz 1a `konular` (okuma anında); konusuz yayınlar en sonda `grup: null`.
 * `adet` kesilmeden önceki sayıdır. Saf.
 */
import type { ResmiAciklama } from './okuma'
import type { OlayTuru } from './olay-turu'
import { VARLIK_SOZLUGU } from './varlik-sozlugu'
import { GUNDEM_KADEME_SATIR, GUNDEM_KISA_KADEME_SATIR, GUNDEM_KONU_SATIR } from './sabitler'

export type Kademe = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface GundemKademesi {
  kademe: Kademe
  baslik: string
  /** Kesilmeden önceki kayıt sayısı. */
  adet: number
  /** Tam görünüm (en çok `GUNDEM_KADEME_SATIR`). */
  haberler: ResmiAciklama[]
  /** Kısa görünüm: kademe 1'de kurum başına en son karar (Fed 1, ECB 1); diğerlerinde ilk `GUNDEM_KISA_KADEME_SATIR`. */
  kisa: ResmiAciklama[]
}

export interface GundemKonusu {
  /** Varlık grubu kimliği; null = "Konu eşleşmesi yok". */
  grup: string | null
  adet: number
  haberler: ResmiAciklama[]
}

/** Kaynak kimliği okuma anında elde; yanıta geçmez. */
export interface KimlikliAciklama {
  kimlik: string
  a: ResmiAciklama
}

export const KADEME_BASLIKLARI: Readonly<Record<Kademe, string>> = {
  1: 'Fed ve ECB para politikası kararları (TCMB bu kaynaklarda yok)',
  2: 'Fed ve ECB tutanakları',
  3: 'Diğer kurum kararları',
  4: 'Konuşmalar',
  5: 'Veri yayınları',
  6: 'Sınıflanamayan yayınlar',
  7: 'Denetim ve ceza duyuruları',
}

const MERKEZ_BANKASI = new Set(['fed', 'ecb'])
const KAYNAK_SIRASI = ['fed', 'ecb', 'ab_komisyonu', 'eia']
const kaynakSirasi = (k: string) => {
  const i = KAYNAK_SIRASI.indexOf(k)
  return i === -1 ? KAYNAK_SIRASI.length : i
}

const TUR_KADEMESI: Readonly<Record<OlayTuru, Kademe>> = { karar: 3, tutanak: 2, konusma: 4, veri: 5, diger: 6, denetim: 7 }

export function kademe(kimlik: string, tur: OlayTuru): Kademe {
  return tur === 'karar' && MERKEZ_BANKASI.has(kimlik) ? 1 : TUR_KADEMESI[tur]
}

/** En yeni önce; eşit zamanda kaynak sırası, sonra id. */
function karsilastir(x: KimlikliAciklama, y: KimlikliAciklama): number {
  return Date.parse(y.a.zaman) - Date.parse(x.a.zaman)
    || kaynakSirasi(x.kimlik) - kaynakSirasi(y.kimlik)
    || (x.a.id < y.a.id ? -1 : x.a.id > y.a.id ? 1 : 0)
}

const SOZLUK_SIRASI = new Map(VARLIK_SOZLUGU.map((g, i) => [g.id, i]))

export function turSirasi(ogeler: readonly KimlikliAciklama[]): GundemKademesi[] {
  const sirali = [...ogeler].sort(karsilastir)
  const kademeler: GundemKademesi[] = []
  for (const k of [1, 2, 3, 4, 5, 6, 7] as Kademe[]) {
    const icindekiler = sirali.filter((o) => kademe(o.kimlik, o.a.olay_turu) === k)
    if (k !== 1 && icindekiler.length === 0) continue
    // Kademe 1 kısa görünüm: kurum başına son karar (ekranda "Fed ve ECB'nin son kararı · N kayıt").
    const kisa = k === 1
      ? [...MERKEZ_BANKASI].flatMap((kurum) => icindekiler.find((o) => o.kimlik === kurum) ?? []).sort(karsilastir)
      : icindekiler.slice(0, GUNDEM_KISA_KADEME_SATIR)
    kademeler.push({
      kademe: k,
      baslik: KADEME_BASLIKLARI[k],
      adet: icindekiler.length,
      haberler: icindekiler.slice(0, GUNDEM_KADEME_SATIR).map((o) => o.a),
      kisa: kisa.map((o) => o.a),
    })
  }
  return kademeler
}

export function konuGruplari(ogeler: readonly KimlikliAciklama[]): GundemKonusu[] {
  const sirali = [...ogeler].sort(karsilastir)
  const gruplar = new Map<string, KimlikliAciklama[]>()
  const konusuz: KimlikliAciklama[] = []
  for (const o of sirali) {
    if (o.a.konular.length === 0) konusuz.push(o)
    for (const g of o.a.konular) gruplar.set(g, [...(gruplar.get(g) ?? []), o])
  }
  const adli = [...gruplar.entries()]
    .sort(([ga, a], [gb, b]) =>
      Date.parse(b[0].a.zaman) - Date.parse(a[0].a.zaman)
      || (SOZLUK_SIRASI.get(ga) ?? Infinity) - (SOZLUK_SIRASI.get(gb) ?? Infinity))
    .map(([grup, l]): GundemKonusu => ({ grup, adet: l.length, haberler: l.slice(0, GUNDEM_KONU_SATIR).map((o) => o.a) }))
  return konusuz.length
    ? [...adli, { grup: null, adet: konusuz.length, haberler: konusuz.slice(0, GUNDEM_KONU_SATIR).map((o) => o.a) }]
    : adli
}
