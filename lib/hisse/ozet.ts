/**
 * "BISTAI Hisse Özeti" kartının metni (docs/specs/2026-12-29-k2-hisse-detay.md, kullanıcı kararı 1:
 * orta yol). Kural tabanlı ve gerçek veriden: ölçülen olgular + aralarındaki ilişki/bağlam (aynı güne
 * denk gelme, sektör ortancasına göre konum, 52 haftalık aralıktaki yer, hacim katı, geçmiş seviyeye
 * uzaklık). Yön/hüküm yok (İ1, İ5): "destekliyor", "pozitif", "devam edebilir" gibi kelimeler
 * `OZET_YASAK` ile sınanır. Veri yoksa ilgili cümle düşer; hiç cümle yoksa kart `OZET_YOK` yazar.
 * LLM yok (İ6): kartta `OZET_DIPNOT` durur. Saf; istemci güvenli.
 */

import { sayiMetni } from '@/lib/k1-bicim'
import { gunAy } from '@/lib/portfoy-ozet'
import { karOlguCumlesi, type KarDegisimi } from '@/lib/hisse/ceyrek-kar'
import { tufeEki, type TufeOlgusu } from '@/lib/hisse/tufe'
import { fiyatAdi, type FiyatDurumu } from '@/lib/hisse/gunluk'
import type { PeerDurumu } from '@/lib/hisse/bicim'

export const OZET_YOK = 'Özet için yeterli veri bulunamadı.'
/** Cümle yok VE kaynaklardan biri okunamadı: "bulunamadı" denmez (hata ≠ boş, M4). */
export const OZET_ALINAMADI = 'Özet için gereken veri şu an alınamadı.'
export const OZET_DIPNOT = 'kural tabanlı özet · al/sat önerisi değil'

/** Kullanıcı kararı 1'deki yasak kelimeler (+ eşanlamlı hüküm sözcükleri). Sözcük sınırıyla aranır. */
export const OZET_YASAK: readonly string[] = [
  'destekliyor', 'destekler', 'pozitif', 'negatif', 'güçlü', 'zayıf', 'devam edebilir', 'güçleniyor',
  'zayıflıyor', 'fırsat', 'al', 'sat', 'tut', 'hedef', 'güven', 'öneri', 'tavsiye', 'kaçırma',
]

const HARF = 'a-zçğıöşüâîû0-9'
function kucuk(s: string): string {
  return s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr-TR')
}

/** Metinde yasak ifade varsa ilkini döner; yoksa null. "satışlar", "alanında" yakalanmaz. */
export function yasakIfade(metin: string): string | null {
  const m = kucuk(metin)
  for (const k of OZET_YASAK) {
    if (new RegExp(`(^|[^${HARF}])${k}([^${HARF}]|$)`).test(m)) return k
  }
  return null
}

export interface OzetGirdisi {
  /** Son çeyrek (İş Yatırım kümülatif tablolarından türetilen çeyrek özeti) ve geçen yılın aynı çeyreğine göre değişimi; nominal.
   *  `tufe`: yüzdenin yanına olgu olarak yıllık TÜFE (null → "TÜFE şu an alınamadı"; verilmezse yazılmaz). */
  kar?: { etiket: string; yillik: KarDegisimi | null; tufe?: TufeOlgusu | null } | null
  /** Seans sürerken fiyat "kapanış" diye anılmaz. */
  fiyatDurumu?: FiyatDurumu
  /** Son işlem günü: fiyat değişimi (%), 5 günlük ortalamaya göre hacim katı, gün (YYYY-MM-DD). */
  gunluk?: { chg: number | null; hacimKati5: number | null; tarih: string | null } | null
  fiyat?: number | null
  hafta52?: { dusuk: number | null; yuksek: number | null } | null
  /** Yalnız güvenilir emsal sayısında (`fkGirdisi`); `adet` = ortancaya giren şirket sayısı. */
  fk?: { deger: number | null; ortanca: number | null; adet?: number } | null
  /** Son 3 ayda fiyatın sık döndüğü en yakın seviye; `uzaklikPct` = (seviye − fiyat) / fiyat × 100. */
  seviye?: { fiyat: number; uzaklikPct: number } | null
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** |x| ≥ 10 → tam sayı, değilse tek ondalık: 38 → "38", 1.82 → "1,8". */
function buyuklukMetni(v: number): string {
  const a = Math.abs(v)
  return sayiMetni(a, a >= 10 ? 0 : 1)
}

export type AralikBolgesi = 'alt çeyreğinde' | 'alt yarısında' | 'üst yarısında' | 'üst çeyreğinde'

/** Fiyatın [düşük, yüksek] aralığındaki yeri (0–1, sınıra kırpılır) ve bölgesi; geçersiz aralık → null. */
export function aralikKonumu(
  fiyat: number | null | undefined,
  dusuk: number | null | undefined,
  yuksek: number | null | undefined,
): { oran: number; bolge: AralikBolgesi } | null {
  if (!sonlu(fiyat) || !sonlu(dusuk) || !sonlu(yuksek) || !(yuksek > dusuk)) return null
  const oran = Math.min(1, Math.max(0, (fiyat - dusuk) / (yuksek - dusuk)))
  const bolge: AralikBolgesi = oran < 0.25 ? 'alt çeyreğinde' : oran < 0.5 ? 'alt yarısında' : oran < 0.75 ? 'üst yarısında' : 'üst çeyreğinde'
  return { oran, bolge }
}

/** Fiyata en yakın seviye (uzaklık ≤ `sinirPct`); yoksa null. */
export function enYakinSeviye(seviyeler: readonly number[], fiyat: number | null | undefined, sinirPct = 5): { fiyat: number; uzaklikPct: number } | null {
  if (!sonlu(fiyat) || fiyat <= 0) return null
  let en: { fiyat: number; uzaklikPct: number } | null = null
  for (const s of seviyeler) {
    if (!sonlu(s)) continue
    const u = ((s - fiyat) / fiyat) * 100
    if (Math.abs(u) <= sinirPct && (!en || Math.abs(u) < Math.abs(en.uzaklikPct))) en = { fiyat: s, uzaklikPct: u }
  }
  return en
}

function karCumlesi(k: OzetGirdisi['kar']): string | null {
  const y = k?.yillik
  if (!k || !y) return null
  if (y.oran == null) return y.olgu ? karOlguCumlesi(y.olgu, k.etiket) : null
  const bas = `${k.etiket}te net kâr, geçen yılın aynı çeyreğine göre`
  const pct = y.oran * 100
  // Reel yüzde hesaplanmaz (TMS-29 çift çevirme riski); TÜFE yalnız bağlam olarak yanında.
  const not = k.tufe === undefined ? '(nominal)' : `(nominal; ${tufeEki(k.tufe)})`
  if (Math.abs(pct) < 0.5) return `${bas} hemen hemen aynı kaldı ${not}.`
  return `${bas} %${buyuklukMetni(pct)} ${pct > 0 ? 'arttı' : 'azaldı'} ${not}.`
}

function fiyatEki(chg: number): string {
  if (Math.abs(chg) < 0.05) return 'fiyat aynı gün yatay kaldı'
  return `fiyat aynı gün %${buyuklukMetni(chg)} ${chg > 0 ? 'yükseldi' : 'geriledi'}`
}

/** Hacim + fiyat aynı güne denk gelir (ilişki). Hacim katı yoksa yazılmaz: fiyat değişimi başlıkta zaten var. */
function gunlukCumlesi(g: OzetGirdisi['gunluk']): string | null {
  if (!g || !sonlu(g.hacimKati5) || !g.tarih) return null
  const kat = sayiMetni(g.hacimKati5, 1)
  const ek = sonlu(g.chg) ? `; ${fiyatEki(g.chg)}` : ''
  return `Son işlem gününde (${gunAy(g.tarih)}) hacim 5 günlük ortalamanın ${kat} katıydı${ek}.`
}

function seviyeCumlesi(s: OzetGirdisi['seviye'], d: FiyatDurumu = 'kapanis'): string | null {
  if (!s || !sonlu(s.fiyat) || !sonlu(s.uzaklikPct)) return null
  const seviye = `${sayiMetni(s.fiyat, 2)} ₺`
  const ad = fiyatAdi(d)
  if (Math.abs(s.uzaklikPct) < 0.05) return `${ad}, son 3 ayda fiyatın sık döndüğü ${seviye} seviyesinde (geçmiş seviye).`
  // uzaklikPct > 0: seviye fiyatın üstünde → fiyat seviyenin altında.
  return `${ad}, son 3 ayda fiyatın sık döndüğü ${seviye} seviyesinin (geçmiş seviye) %${buyuklukMetni(s.uzaklikPct)} ${s.uzaklikPct > 0 ? 'altında' : 'üstünde'}.`
}

/** Özette yalnız en az 2 kez dönülmüş geçmiş seviyeler (tek dokunuş tesadüf olabilir); en yakını %5 içinde. */
export function ozetSeviyesi(seviyeler: readonly { fiyat: number; donus: number }[], fiyat: number | null | undefined): { fiyat: number; uzaklikPct: number } | null {
  return enYakinSeviye(seviyeler.filter((s) => s.donus >= 2).map((s) => s.fiyat), fiyat)
}

/** F/K kıyası yalnız güvenilir emsal sayısında (`reliable`, ≥ 5 şirket); değilse cümle düşer. */
export function fkGirdisi(p: PeerDurumu): { deger: number | null; ortanca: number | null; adet: number } | null {
  if (p.durum !== 'tamam' || !p.veri?.reliable) return null
  return { deger: p.veri.pe.value, ortanca: p.veri.pe.median, adet: p.veri.count }
}

function hafta52Cumlesi(fiyat: number | null | undefined, h: OzetGirdisi['hafta52']): string | null {
  const k = aralikKonumu(fiyat, h?.dusuk, h?.yuksek)
  if (!k || !h) return null
  return `Fiyat 52 haftalık aralığının (${sayiMetni(h.dusuk!, 2)}–${sayiMetni(h.yuksek!, 2)} ₺) ${k.bolge}.`
}

function fkCumlesi(f: OzetGirdisi['fk']): string | null {
  if (!f || !sonlu(f.deger) || !sonlu(f.ortanca) || f.deger <= 0 || f.ortanca <= 0) return null
  const fark = (f.deger - f.ortanca) / f.ortanca
  const konum = Math.abs(fark) <= 0.05 ? 'ortancaya yakın' : fark < 0 ? 'ortancanın altında' : 'ortancanın üstünde'
  const adet = sonlu(f.adet) ? `${f.adet} şirket; ` : ''
  return `F/K ${sayiMetni(f.deger, 1)}; sektör ortancası ${sayiMetni(f.ortanca, 1)} (${adet}${konum}).`
}

/**
 * Özet cümleleri, kartta görünme sırasıyla (ilk üçü kapalı kartta, hepsi açıkta). Her cümle yasak
 * ifade içeriyorsa düşer (savunma; kurallar zaten üretmez).
 */
export function hisseOzeti(g: OzetGirdisi): string[] {
  return [
    karCumlesi(g.kar),
    gunlukCumlesi(g.gunluk),
    seviyeCumlesi(g.seviye, g.fiyatDurumu),
    hafta52Cumlesi(g.fiyat, g.hafta52),
    fkCumlesi(g.fk),
  ].filter((c): c is string => c !== null && yasakIfade(c) === null)
}
