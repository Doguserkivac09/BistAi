/**
 * Piyasa › Büyük resim "Varlıklar" şeridinin hesabı (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2(a)).
 * Kaynak: `macro_snapshots` günlük kaydı (`/api/macro?history=true`). Kayıt her iş günü sabah alınır (cron 06:00 UTC, gerçek yazım ≈ 06:47 UTC); BIST 100, ABD 10Y ve
 * VIX o anda önceki kapanış, Brent/altın/DXY/USD-TRY kayıt anındaki işlem fiyatıdır — "aynı anın fiyatı" iddia edilmez.
 *
 * Kurallar: "önceki" ve "20 kayıt önce" her gösterge için KENDİ boş olmayan kayıtlarında sayılır (D4); XU100 USD bazlı
 * seri yalnız iki alanın birlikte dolu olduğu kayıtlardan; ABD 10Y değişimi baz puan (D9 birim); ^TNX ölçek kayması
 * (0–20 dışı) "veri hatası şüphesi"; kayıt sayısı yetmezse "yetersiz kayıt (n)", hiç kayıt yoksa "veri yok" (0 değil).
 * Saf; istemci bileşenleri içe aktarır.
 */
import { veriYasiMetni } from '@/lib/zaman-metni'

export type MakroAlan = 'gold' | 'silver' | 'brent' | 'usdtry' | 'bist100' | 'eem' | 'dxy' | 'us10y' | 'vix'
/** `created_at`: kaydın gerçek yazılma anı (ISO; `/api/macro?history` döndürür). */
export type MakroKayit = { snapshot_date: string; created_at?: string | null } & Partial<Record<MakroAlan, number | null>>

export interface Nokta { tarih: string; deger: number }

export interface VarlikOzeti {
  son: Nokta | null
  onceki: Nokta | null
  yirmiOnce: Nokta | null
  /** Göstergenin boş olmayan kayıt sayısı. */
  n: number
  /** Son en çok 21 dolu kaydın değerleri (sparkline; "20 kayıt önce" penceresi). */
  seri: number[]
}

/** "20 kayıt önce" için gereken en az dolu kayıt. */
export const YIRMI_KAYIT = 20
const GUN_MS = 86_400_000

function ozetle(noktalar: readonly Nokta[]): VarlikOzeti {
  const n = noktalar.length
  return {
    son: noktalar[n - 1] ?? null,
    onceki: n >= 2 ? noktalar[n - 2]! : null,
    yirmiOnce: n > YIRMI_KAYIT ? noktalar[n - 1 - YIRMI_KAYIT]! : null,
    n,
    seri: noktalar.slice(-(YIRMI_KAYIT + 1)).map((x) => x.deger),
  }
}

const tarihSirali = <T extends { snapshot_date: string }>(s: readonly T[]) => [...s].sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date))

/** Göstergenin kendi boş olmayan kayıtlarından son / önceki / 20 kayıt önce. */
export function varlikSatiri(satirlar: readonly MakroKayit[], alan: MakroAlan): VarlikOzeti {
  return ozetle(tarihSirali(satirlar).flatMap((r) => {
    const v = r[alan]
    return typeof v === 'number' && Number.isFinite(v) ? [{ tarih: r.snapshot_date, deger: v }] : []
  }))
}

/** BIST 100 USD bazlı = bist100 / usdtry; yalnız iki alanın birlikte dolu (ve kurun > 0) olduğu kayıtlar. */
export function xu100Usd(satirlar: readonly MakroKayit[]): VarlikOzeti {
  return ozetle(tarihSirali(satirlar).flatMap((r) => {
    const b = r.bist100
    const u = r.usdtry
    return typeof b === 'number' && typeof u === 'number' && Number.isFinite(b) && Number.isFinite(u) && u > 0
      ? [{ tarih: r.snapshot_date, deger: b / u }]
      : []
  }))
}

/** Sunucu kesimiyle aynı çapa: `snapshot_date >= (UTC şimdi − gün)` (string karşılaştırma, `app/api/macro/route.ts`). */
export function sonGunler<T extends { snapshot_date: string }>(satirlar: readonly T[], gun: number, simdi: Date): T[] {
  const kesim = new Date(simdi.getTime() - gun * GUN_MS).toISOString().slice(0, 10)
  return satirlar.filter((r) => r.snapshot_date >= kesim)
}

/** "+10,0%", "0,0%", "-2,1%" — bir ondalık, virgül. */
export function yuzdeMetni(v: number): string {
  const r = Math.round(v * 10) / 10
  if (r === 0) return '0,0%'
  return `${r > 0 ? '+' : ''}${r.toFixed(1).replace('.', ',')}%`
}

/** "+15 bp", "0 bp". */
export function bpMetni(v: number): string {
  const r = Math.round(v)
  if (r === 0) return '0 bp'
  return `${r > 0 ? '+' : ''}${r} bp`
}

/** Serinin ilk ve son değeri arasındaki yüzde değişim; 2 değerden kısa ya da ilk değer 0 ise null. */
export function ilkSonYuzde(seri: readonly number[]): number | null {
  if (seri.length < 2 || seri[0] === 0) return null
  return ((seri[seri.length - 1]! - seri[0]!) / seri[0]!) * 100
}

/** ^TNX ölçek kaymasına karşı: ABD 10Y faizi 0–20 aralığında değilse değer şüphelidir. */
export const us10yGecerli = (v: number) => v >= 0 && v <= 20

/**
 * `cron/macro` kayıt saati (`vercel.json` "0 6 * * 1-5": 06:00 UTC = 09:00 TSİ, yalnız hafta içi). Gerçek yazım anı
 * daha geç: canlı `created_at` her gün ≈ 06:47 UTC (2026-12 SELECT). Bayat kapısı için yeterli: pay 3 saat
 * (`KAYIT_PAYI_SAAT`) bu gecikmeyi kapsar. Ekranda saat buradan değil `created_at`'ten yazılır.
 */
const KAYIT_SAATI_UTC = 6
/**
 * Kayıt anından sonra bu kadar saat geçmeden o günün kaydı "gelmedi" sayılmaz: cron kayması (~1 sa) + geçmiş yanıtının
 * CDN önbelleği (`MACRO_GECMIS_CACHE_CONTROL` s-maxage 1800 + swr 1800 = 1 sa) + pay. Önbellek süresi uzarsa bu da uzamalı.
 */
const KAYIT_PAYI_SAAT = 3

/** Şu ana göre en son gelmiş olması gereken hafta içi kaydın tarihi (`YYYY-MM-DD`). */
function beklenenSonKayit(simdiMs: number): string {
  const d = new Date(simdiMs - (KAYIT_SAATI_UTC + KAYIT_PAYI_SAAT) * 3600_000)
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

/**
 * Son kaydın yaşı (Emtia/Sektörler `veriYasiMetni` mantığı; kayıt anı `son` günü 09:00 TSİ): 1 günden yeniyse "3 sa önce",
 * değilse "N gün önce". `bayat`: son hafta içi kayıt vakti (+ pay) geçtiği halde o kayıt yok (cron durursa görünsün).
 * Hafta sonu boşluğu bayat sayılmaz. Geçersiz tarih → null.
 */
export function kayitYasi(son: string, simdiMs: number): { metin: string; bayat: boolean } | null {
  const t = Date.parse(`${son}T${String(KAYIT_SAATI_UTC).padStart(2, '0')}:00:00Z`)
  if (!Number.isFinite(t)) return null
  const gun = Math.floor((simdiMs - t) / GUN_MS)
  const metin = gun >= 1 ? `${gun} gün önce` : veriYasiMetni(new Date(t), simdiMs)
  if (metin === null) return null
  return { metin, bayat: son < beklenenSonKayit(simdiMs) }
}

const AY = new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' })
/** `YYYY-MM-DD` → "22 Kas". */
export function kisaTarih(tarih: string): string {
  const d = new Date(`${tarih}T00:00:00Z`)
  return `${d.getUTCDate()} ${AY.format(d)}`
}

const sayiMetni = (v: number) => v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

type SatirAlani = 'brent' | 'gold' | 'usdtry' | 'dxy' | 'us10y' | 'vix' | 'bist100' | 'xu100usd'

const SATIRLAR: readonly { alan: SatirAlani; etiket: string; degerNotu: string | null }[] = [
  { alan: 'brent', etiket: 'Brent ($, yakın vade kontrat)', degerNotu: null },
  { alan: 'gold', etiket: 'Altın (ons $, yakın vade kontrat)', degerNotu: null },
  { alan: 'usdtry', etiket: 'USD/TRY', degerNotu: null },
  { alan: 'dxy', etiket: 'DXY (dolar endeksi)', degerNotu: null },
  { alan: 'us10y', etiket: 'ABD 10Y faizi (%)', degerNotu: null },
  { alan: 'vix', etiket: 'VIX', degerNotu: null },
  { alan: 'bist100', etiket: 'BIST 100 (TL)', degerNotu: 'önceki kapanış' },
  { alan: 'xu100usd', etiket: 'BIST 100 (USD bazlı)', degerNotu: null },
]

export interface VarlikSatirGorunumu {
  alan: SatirAlani
  etiket: string
  /** Biçimli değer; "veri yok", "veri hatası şüphesi" ya da "XU100 ÷ USD/TRY". */
  deger: string
  /** `deger` bir sayı mı (font-mono); değilse açıklama metni. */
  sayi: boolean
  degerNotu: string | null
  /** Önceki kayda göre; gösterilmeyecekse null. */
  onceki: string | null
  /** `onceki`nin sayısal hâli (yüzde ya da baz puan, `birim`); metin değilse ya da yoksa null. */
  oncekiDeger: number | null
  birim: '%' | 'bp'
  /** Sparkline değerleri (son en çok 21 dolu kayıt); şüpheli faizde boş. */
  seri: number[]
  /** 20 kayıt önceye göre ya da "yetersiz kayıt (n)"; gösterilmeyecekse null. */
  yirmi: string | null
  /** Satırın tarihleri şerit başlığındaki ortak tarihten farklıysa "son 22 Kas · 20 kayıt önce 1 Kas". */
  tarihNotu: string | null
}

export interface VarliklarGorunumu {
  /** Ortak (çoğunluğun) son kayıt tarihi, `YYYY-MM-DD`. */
  son: string | null
  /** Ortak "20 kayıt önce" tarihi. */
  yirmiOnce: string | null
  satirlar: VarlikSatirGorunumu[]
}

/** Sayısal değişim: ABD 10Y baz puan, diğerleri yüzde; şüpheli faiz → 'supheli'; hesaplanamazsa null. */
function degisimSayi(alan: SatirAlani, ref: Nokta | null, son: Nokta | null): number | 'supheli' | null {
  if (!ref || !son) return null
  if (alan === 'us10y') {
    if (!us10yGecerli(ref.deger) || !us10yGecerli(son.deger)) return 'supheli'
    return (son.deger - ref.deger) * 100
  }
  if (ref.deger === 0) return null
  return ((son.deger - ref.deger) / ref.deger) * 100
}

function degisim(alan: SatirAlani, ref: Nokta | null, son: Nokta | null): string | null {
  const v = degisimSayi(alan, ref, son)
  if (v === null) return null
  if (v === 'supheli') return 'veri hatası şüphesi'
  return alan === 'us10y' ? bpMetni(v) : yuzdeMetni(v)
}

/** En sık görülen değer; eşitlikte daha yeni tarih. */
function cogunluk(tarihler: readonly string[]): string | null {
  const say = new Map<string, number>()
  for (const t of tarihler) say.set(t, (say.get(t) ?? 0) + 1)
  let en: string | null = null
  for (const [t, n] of say) {
    const m = en === null ? -1 : say.get(en)!
    if (n > m || (n === m && t > en!)) en = t
  }
  return en
}

export function varliklarGorunumu(satirlar: readonly MakroKayit[]): VarliklarGorunumu {
  const ozetler = SATIRLAR.map((s) => ({ ...s, o: s.alan === 'xu100usd' ? xu100Usd(satirlar) : varlikSatiri(satirlar, s.alan) }))
  const son = cogunluk(ozetler.flatMap((x) => (x.o.son ? [x.o.son.tarih] : [])))
  const yirmiOnce = cogunluk(ozetler.flatMap((x) => (x.o.yirmiOnce ? [x.o.yirmiOnce.tarih] : [])))

  const gorunum = ozetler.map(({ alan, etiket, degerNotu, o }): VarlikSatirGorunumu => {
    const birim: '%' | 'bp' = alan === 'us10y' ? 'bp' : '%'
    const bos = { oncekiDeger: null, birim, seri: [] as number[] }
    if (!o.son) return { alan, etiket, deger: 'veri yok', sayi: false, degerNotu: null, onceki: null, yirmi: null, tarihNotu: null, ...bos }
    const farkli = o.son.tarih !== son || (o.yirmiOnce !== null && o.yirmiOnce.tarih !== yirmiOnce)
    const tarihNotu = farkli
      ? `son ${kisaTarih(o.son.tarih)}${o.yirmiOnce ? ` · 20 kayıt önce ${kisaTarih(o.yirmiOnce.tarih)}` : ''}`
      : null
    if (alan === 'us10y' && !us10yGecerli(o.son.deger)) {
      return { alan, etiket, deger: 'veri hatası şüphesi', sayi: false, degerNotu: null, onceki: null, yirmi: null, tarihNotu, ...bos }
    }
    const oncekiSayi = degisimSayi(alan, o.onceki, o.son)
    return {
      alan,
      etiket,
      deger: alan === 'xu100usd' ? 'XU100 ÷ USD/TRY' : sayiMetni(o.son.deger),
      sayi: alan !== 'xu100usd',
      degerNotu,
      onceki: degisim(alan, o.onceki, o.son),
      oncekiDeger: typeof oncekiSayi === 'number' ? oncekiSayi : null,
      birim,
      seri: alan === 'us10y' && !o.seri.every(us10yGecerli) ? [] : o.seri,
      yirmi: o.yirmiOnce ? degisim(alan, o.yirmiOnce, o.son) : `yetersiz kayıt (${o.n})`,
      tarihNotu,
    }
  })
  return { son, yirmiOnce, satirlar: gorunum }
}
