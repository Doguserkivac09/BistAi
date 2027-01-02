/**
 * Bugün masaüstü ("sinematik", ≥ 1024 px) — BIST 100 zaman çizelgesi, saf görünüm hesapları
 * (docs/specs/2027-01-02-bugun-sinematik-akis.md Faz A kabul 4–7, S-3, "Müdür kararları"). Node API'si yok; yalnız
 * dinamik masaüstü ağacı içe aktarır. Test: lib/__tests__/bugun-zaman-cizelgesi.test.ts
 *
 * - Kaynak (yeni uç yok): 1G = A1'de bir kez çekilen 15 dk seri (kahramanla paylaşılır); 1H/1A/6A/1Y = endeks
 *   kutularının zaten çektiği XU100 günlük mumları (`days=365`). Sekme değişimi yeni istek atmaz.
 * - Dilim: son mumdan geriye N takvim günü (`takvimDilimi`, `lib/piyasa/endeks.ts`; Piyasa `gunlukDilim` de onu çağırır).
 *   6A = 182 gün; Piyasa'nın `EndeksAraligi`/`TAKVIM_GUNU`'su değişmez.
 * - Dönem kutuları aynı tabandan: günlük aralıkta dönem başı kapanışı (tarihi yazılı); 1G'de önceki işlem günü
 *   kapanışı ve değişim kahramandakiyle AYNI sayı (D36, `endeksOzeti`). 15 dk serinin günü günlük kapanışın günü
 *   değilse 1G değişimi yazılmaz, nedeni söylenir.
 * - "Son veri": serinin son noktası; 1G'de günlük kapanış 15 dk son değerinden farklıysa ya da 15 dk seri günlük
 *   seriden eski güne aitse kutu günlük kapanışı (tarihiyle) gösterir, nokta "son 15 dk mum" etiketlenir; eski günde
 *   kutuda "15 dk seri güncel değil" yazar. Bayatlık kahramandan gelir (aynı karar, iki yerde farklı söylenmez).
 * Haber işareti yok (Faz B). Hüküm/yön tahmini yok; yalnız ölçülen değerlerin biçimi.
 */

import type { OHLCVCandle } from '@/types'
import { GUN_MS, endeksOzeti, gunIciDilim, gunlukMumlar, takvimDilimi } from '@/lib/piyasa/endeks'
import { fiyatDurumu, gunAy, oncekiIslemGunu } from '@/lib/portfoy-ozet'
import { islemMumlari } from '@/lib/bugun/sinematik'
import { sayiMetni } from '@/lib/k1-bicim'
import { AY_ADI } from '@/lib/bugun/gorunum'

export type ZamanAraligi = '1G' | '1H' | '1A' | '6A' | '1Y'
type GunlukAralik = Exclude<ZamanAraligi, '1G'>

export const ZAMAN_ARALIKLARI: readonly { key: ZamanAraligi; kisa: string }[] = [
  { key: '1G', kisa: '1 gün' },
  { key: '1H', kisa: '1 hafta' },
  { key: '1A', kisa: '1 ay' },
  { key: '6A', kisa: '6 ay' },
  { key: '1Y', kisa: '1 yıl' },
]

export const VARSAYILAN_ARALIK: ZamanAraligi = '1G'

/**
 * En yüksek / en düşük kutularının adı. Uçlar kapanışlardan (1G: 15 dk mum kapanışları; diğerleri günlük kapanışlar);
 * kahramanın "gün içi" düşük–yüksek aralığı günlük mumun high/low'u — aynı ekranda iki farklı "en yüksek" karışmasın.
 */
export const KUTU_ADLARI = { yuksek: 'En yüksek kapanış', dusuk: 'En düşük kapanış' } as const

/** Günlük aralıkların takvim günü penceresi (son mum dahil, geriye). */
export const ZAMAN_TAKVIM_GUNU: Readonly<Record<GunlukAralik, number>> = { '1H': 7, '1A': 30, '6A': 182, '1Y': 365 }

/** Hangi seri: 1G A1'in 15 dk serisi, diğerleri günlük seri. İkisi de zaten çekiliyor — bu bölüm istek atmaz. */
export const ZAMAN_KAYNAGI: Readonly<Record<ZamanAraligi, 'gunIci' | 'gunluk'>> = {
  '1G': 'gunIci', '1H': 'gunluk', '1A': 'gunluk', '6A': 'gunluk', '1Y': 'gunluk',
}

/** Seri istenen pencerenin başından bu kadar gün sonra başlıyorsa kapsam notu yazılır (uzun tatil payı dahil). */
const KAPSAM_PAYI_GUN = 10
const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const SAAT = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false })
const saat = (ms: number) => SAAT.format(new Date(ms))
const kisaAy = (gun: string) => gunAy(gun).split(' ')[1] ?? ''

// ── Dönem kutuları ──────────────────────────────────────────────────────────

/** En yüksek / en düşük serinin değerlerinden; değişim `taban`dan son değere. < 2 nokta → null. */
export function donemKutulari(degerler: readonly number[], taban: number | null): { taban: number | null; yuksek: number; dusuk: number; degisim: number | null } | null {
  const v = degerler.filter(sonlu)
  if (v.length < 2) return null
  const son = v[v.length - 1]!
  const degisim = taban != null && taban > 0 ? ((son - taban) / taban) * 100 : null
  return { taban, yuksek: Math.max(...v), dusuk: Math.min(...v), degisim }
}

// ── Görünüm ─────────────────────────────────────────────────────────────────

export type ZamanDurumu = 'yukleniyor' | 'hata' | 'yok' | 'tamam'
type Seri = { durum: 'yukleniyor' | 'hata' | 'hazir'; mumlar: readonly OHLCVCandle[] }

export interface ZamanGorunumu {
  aralik: ZamanAraligi
  durum: ZamanDurumu
  /** Serinin son günü (YYYY-MM-DD); bölüm başlığı için. */
  gun: string | null
  /** "BIST 100 · gün içi, 15 dk" / "BIST 100 · 131 işlem günü". */
  ust: string
  /** "22 Ara · 10:00 – 18:00" / "23 Haz – 22 Ara 2026 · günlük kapanış". */
  baslik: string | null
  degerler: number[]
  /** Serinin en düşük ve en yüksek değeri (grafiğin ölçeği). */
  olcek: { dusuk: number; yuksek: number } | null
  xEtiketleri: { i: number; metin: string }[]
  kutular: {
    tabanAdi: 'Önceki kapanış' | 'Dönem başı'
    taban: number | null
    /** "21 Ara kapanışı". */
    tabanNotu: string | null
    yuksek: number
    dusuk: number
    degisim: number | null
    /** Değişim yazılmadıysa nedeni. */
    degisimNotu: string | null
  } | null
  sonVeri: {
    deger: number
    /** "22 Ara kapanış" / "22 Ara 18:00" / "22 Ara 18:00 · kapanış kesinleşmedi" / "22 Ara · seans içi, gecikmeli". */
    zaman: string
    noktaIndeks: number
    /** 1G: kutu günlük kapanışı gösterirken serinin son noktası ("son 15 dk mum · 18:00 · 11.830,10"). */
    noktaEtiketi: string | null
    /** 1G: 15 dk seri günlük kapanıştan eski güne aitse "15 dk seri güncel değil" (kutu günlük kapanışı gösterir). */
    not: string | null
    bayat: boolean
  } | null
  /** En yüksek / en düşük neyden: "15 dk mum kapanışları" / "günlük kapanışlar". */
  ucNotu: string
  /** Seri istenen aralığın başını kapsamıyorsa (İ3). */
  kapsamNotu: string | null
}

const UST_1G = 'BIST 100 · gün içi, 15 dk'
const UC_1G = 'en yüksek / en düşük: 15 dk mum kapanışları'
const UC_GUNLUK = 'en yüksek / en düşük: günlük kapanışlar'

function bos(aralik: ZamanAraligi, durum: ZamanDurumu): ZamanGorunumu {
  return {
    aralik, durum, gun: null, ust: aralik === '1G' ? UST_1G : 'BIST 100 · günlük kapanış', baslik: null, degerler: [], olcek: null,
    xEtiketleri: [], kutular: null, sonVeri: null, ucNotu: aralik === '1G' ? UC_1G : UC_GUNLUK, kapsamNotu: null,
  }
}

/** Günlük kapanışın zaman metni: seans içi / seans sonu / kapanış (verinin alındığı ana göre, D33/D35). */
function gunlukZaman(tarih: string, alindi: Date | null): string {
  const d = alindi ? fiyatDurumu(alindi.toISOString(), tarih) : 'kapanis'
  if (d === 'seans') return `${gunAy(tarih)} · seans içi, gecikmeli`
  if (d === 'seans_sonu') return `${gunAy(tarih)} · kapanış kesinleşmedi`
  return `${gunAy(tarih)} kapanış`
}

function gunIciGorunum(g: { gunluk: Seri; gunIci: Seri; alindi: Date | null; bayat: boolean }): ZamanGorunumu {
  if (g.gunIci.durum !== 'hazir') return bos('1G', g.gunIci.durum)
  const d = gunIciDilim(g.gunIci.mumlar)
  if (!d.gun || d.degerler.length < 2 || d.sonZaman == null) return bos('1G', 'yok')
  const zamanlar = d.zamanlar
  const islem = g.gunluk.durum === 'hazir' ? islemMumlari(g.gunluk.mumlar) : []
  const o = endeksOzeti(islem)
  const ayniGun = o.asOfDate === d.gun
  // Taban ve değişim kahramanla aynı (D36): önceki işlem gününün kapanışı, `endeksOzeti.chg`.
  const oncekiGun = ayniGun ? oncekiIslemGunu(d.gun) : null
  const onceki = oncekiGun ? gunlukMumlar(islem).find((m) => m.tarih === oncekiGun)?.kapanis ?? null : null
  const degisim = ayniGun && onceki != null && onceki > 0 ? o.chg : null
  const degisimNotu = degisim != null
    ? null
    : !o.asOfDate
      ? 'günlük kapanış alınamadı; değişim yazılmadı'
      : !ayniGun
        ? `15 dk seri ${gunAy(d.gun)} gününe ait, günlük kapanış ${gunAy(o.asOfDate)}; değişim yazılmadı`
        : onceki != null && onceki <= 0
          ? 'önceki işlem günü kapanışı sıfır ya da negatif; değişim yazılmadı'
          : 'önceki işlem günü kapanışı yok; değişim yazılmadı'
  const k = donemKutulari(d.degerler, null)!
  const sonSeri = d.degerler[d.degerler.length - 1]!
  // "Son veri" kutusu: aynı günün günlük kapanışı 15 dk son değerinden farklıysa günlük kapanış (S-3). 15 dk seri
  // günlük seriden eski güne aitse en son veri günlük kapanıştır (tarihiyle); eski 15 dk değeri "son veri" sayılmaz.
  const seriEski = o.asOfDate != null && o.deger != null && d.gun < o.asOfDate
  const gunlukFarkli = ayniGun && o.deger != null && Math.abs(o.deger - sonSeri) >= 0.005
  // Saatli kutunun eki: seans içi "gecikmeli"; seans bitti ama kapanış oturmadıysa "kapanış kesinleşmedi" (D33/D35).
  const fd = g.alindi ? fiyatDurumu(g.alindi.toISOString(), d.gun) : null
  const ek = fd === 'seans' ? ' · gecikmeli' : fd === 'seans_sonu' ? ' · kapanış kesinleşmedi' : ''
  const sonVeri = seriEski
    ? {
        deger: o.deger!, zaman: gunlukZaman(o.asOfDate!, g.alindi),
        noktaEtiketi: `son 15 dk mum · ${gunAy(d.gun)} ${saat(d.sonZaman)} · ${sayiMetni(sonSeri, 2)}`, not: '15 dk seri güncel değil',
      }
    : gunlukFarkli
      ? { deger: o.deger!, zaman: gunlukZaman(d.gun, g.alindi), noktaEtiketi: `son 15 dk mum · ${saat(d.sonZaman)} · ${sayiMetni(sonSeri, 2)}`, not: null }
      : { deger: sonSeri, zaman: `${gunAy(d.gun)} ${saat(d.sonZaman)}${ek}`, noktaEtiketi: null, not: null }
  return {
    aralik: '1G',
    durum: 'tamam',
    gun: d.gun,
    ust: UST_1G,
    baslik: `${gunAy(d.gun)} · ${saat(zamanlar[0] ?? d.sonZaman)} – ${saat(d.sonZaman)}`,
    degerler: d.degerler,
    olcek: { dusuk: k.dusuk, yuksek: k.yuksek },
    xEtiketleri: zamanlar.flatMap((ms, i) => (saat(ms).endsWith(':00') ? [{ i, metin: saat(ms) }] : [])),
    kutular: {
      tabanAdi: 'Önceki kapanış', taban: degisim != null ? onceki : null,
      tabanNotu: degisim != null && oncekiGun ? `${gunAy(oncekiGun)} kapanışı` : null,
      yuksek: k.yuksek, dusuk: k.dusuk, degisim, degisimNotu,
    },
    sonVeri: { ...sonVeri, noktaIndeks: d.degerler.length - 1, bayat: g.bayat },
    ucNotu: UC_1G,
    kapsamNotu: null,
  }
}

/** Günlük eksen: 1H her gün; 1A ~6 eşit aralık; 6A/1Y ay başları (ilk noktanın ayı hariç). */
function gunlukEtiketler(aralik: GunlukAralik, tarihler: readonly string[]): { i: number; metin: string }[] {
  if (aralik === '1H') return tarihler.map((t, i) => ({ i, metin: gunAy(t) }))
  if (aralik === '1A') {
    const n = tarihler.length
    const sira = [...new Set(Array.from({ length: 6 }, (_, k) => Math.round((k * (n - 1)) / 5)))]
    return sira.map((i) => ({ i, metin: gunAy(tarihler[i]!) }))
  }
  return tarihler.flatMap((t, i) => (i > 0 && t.slice(0, 7) !== tarihler[i - 1]!.slice(0, 7) ? [{ i, metin: kisaAy(t) }] : []))
}

function gunlukGorunum(aralik: GunlukAralik, g: { gunluk: Seri; alindi: Date | null; bayat: boolean }): ZamanGorunumu {
  if (g.gunluk.durum !== 'hazir') return bos(aralik, g.gunluk.durum)
  const dilim = takvimDilimi(islemMumlari(g.gunluk.mumlar), ZAMAN_TAKVIM_GUNU[aralik])
  if (dilim.length < 2) return bos(aralik, 'yok')
  const ilk = dilim[0]!
  const son = dilim[dilim.length - 1]!
  const degerler = dilim.map((m) => m.kapanis)
  const k = donemKutulari(degerler, ilk.kapanis)!
  const yil = (t: string) => t.slice(0, 4)
  const baslik = yil(ilk.tarih) === yil(son.tarih)
    ? `${gunAy(ilk.tarih)} – ${gunAy(son.tarih)} ${yil(son.tarih)} · günlük kapanış`
    : `${gunAy(ilk.tarih)} ${yil(ilk.tarih)} – ${gunAy(son.tarih)} ${yil(son.tarih)} · günlük kapanış`
  const istenenBas = Date.parse(`${son.tarih}T00:00:00Z`) - ZAMAN_TAKVIM_GUNU[aralik] * GUN_MS
  const eksik = Date.parse(`${ilk.tarih}T00:00:00Z`) - istenenBas > KAPSAM_PAYI_GUN * GUN_MS
  const ad = ZAMAN_ARALIKLARI.find((a) => a.key === aralik)!.kisa
  return {
    aralik,
    durum: 'tamam',
    gun: son.tarih,
    ust: `BIST 100 · ${dilim.length} işlem günü`,
    baslik,
    degerler,
    olcek: { dusuk: k.dusuk, yuksek: k.yuksek },
    xEtiketleri: gunlukEtiketler(aralik, dilim.map((m) => m.tarih)),
    kutular: {
      tabanAdi: 'Dönem başı', taban: ilk.kapanis, tabanNotu: `${gunAy(ilk.tarih)} kapanışı`,
      yuksek: k.yuksek, dusuk: k.dusuk, degisim: k.degisim,
      degisimNotu: k.degisim == null ? 'dönem başı kapanışı sıfır ya da negatif; değişim yazılmadı' : null,
    },
    sonVeri: { deger: son.kapanis, zaman: gunlukZaman(son.tarih, g.alindi), noktaIndeks: degerler.length - 1, noktaEtiketi: null, not: null, bayat: g.bayat },
    ucNotu: UC_GUNLUK,
    kapsamNotu: eksik ? `veri ${gunAy(ilk.tarih)} ${yil(ilk.tarih)} tarihinden başlıyor; ${ad} penceresinin başı veride yok` : null,
  }
}

/**
 * Seçili aralığın görünümü. `gunluk`: XU100 günlük mumları (`days=365`); `gunIci`: 15 dk mumlar; `alindi`: günlük
 * verinin alındığı an; `bayat`: kahramanın bayatlık kararı (`KahramanGorunumu.bayat`).
 */
export function zamanCizelgesiGorunumu(g: {
  aralik: ZamanAraligi
  gunluk: Seri
  gunIci: Seri
  alindi: Date | null
  bayat: boolean
}): ZamanGorunumu {
  return g.aralik === '1G' ? gunIciGorunum(g) : gunlukGorunum(g.aralik, g)
}

/** Bölüm başlığı: "22 Aralık, saat saat" / "Son 6 ay, günlük kapanış". */
export function zamanBasligi(aralik: ZamanAraligi, gun: string | null): { ince: string; kalin: string } {
  if (aralik === '1G') {
    if (!gun) return { ince: 'Son işlem günü,', kalin: 'saat saat' }
    return { ince: `${Number(gun.slice(8, 10))} ${AY_ADI[Number(gun.slice(5, 7)) - 1] ?? ''},`, kalin: 'saat saat' }
  }
  const ad = ZAMAN_ARALIKLARI.find((a) => a.key === aralik)!.kisa
  return { ince: `Son ${ad},`, kalin: 'günlük kapanış' }
}
