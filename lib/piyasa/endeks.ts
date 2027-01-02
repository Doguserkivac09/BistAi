/**
 * Piyasa › BIST 100 büyük rakamı, grafiği ve özet cümlenin girdileri (docs/specs/2026-12-27-tasarim-k1.md Faz 1c).
 *
 * Kaynak `/api/ohlcv?symbol=XU100` (Yahoo, günlük mumlar; 1G için `tf=15m`). D8 (XU100 bayatlığı): değer, günlük
 * değişim ve tarih SON MUMUN kendisinden alınır — `regularMarketPrice`/`changePercent` gibi quote alanları ara sıra
 * bayat döner, kullanılmaz. Kapanış durumu ve son işlem günü `lib/portfoy-ozet.ts`'ten (tatil takvimi dahil).
 *
 * Dolar/Brent özet cümleye yalnız `macro_snapshots` kaydının GERÇEK zamanıyla (`created_at`) girer; zaman yoksa
 * cümleye girmez (sabit saat uydurulmaz). Saf; istemci bileşenleri içe aktarır.
 */
import type { OHLCVCandle } from '@/types'
import type { PiyasaOzetGirdisi } from '@/lib/ozet-cumlesi/piyasa'
import { kapanisDurumu, oncekiIslemGunu, sonIslemGunu } from '@/lib/portfoy-ozet'
import { ilkSonYuzde, kisaTarih, type MakroKayit } from '@/lib/piyasa/buyuk-resim'
import { degisimMetni, sayiMetni } from '@/lib/k1-bicim'

export type EndeksAraligi = '1G' | '1H' | '1A' | '3A' | '1Y'

/** Grafik aralıkları; hepsi `/api/ohlcv`'nin gerçekten verdiği pencereler (günlük ≤ 365 gün, gün içi 15 dk). */
export const ENDEKS_ARALIKLARI: readonly { key: EndeksAraligi; label: string; ad: string }[] = [
  { key: '1G', label: '1G', ad: 'son işlem günü, 15 dakikalık' },
  { key: '1H', label: '1H', ad: 'son 1 hafta' },
  { key: '1A', label: '1A', ad: 'son 1 ay' },
  { key: '3A', label: '3A', ad: 'son 3 ay' },
  { key: '1Y', label: '1Y', ad: 'son 1 yıl' },
]

const TAKVIM_GUNU: Record<Exclude<EndeksAraligi, '1G'>, number> = { '1H': 7, '1A': 30, '3A': 91, '1Y': 365 }
/** Bir takvim günü (ms); takvim penceresi hesaplarının tek tanımı (Piyasa + Bugün zaman çizelgesi). */
export const GUN_MS = 86_400_000

export interface EndeksOzeti {
  deger: number | null
  /** Son mumun önceki muma göre yüzde değişimi. */
  chg: number | null
  /** Son mumun tarihi, `YYYY-MM-DD`. */
  asOfDate: string | null
}

function gecerliGun(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s
}

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/**
 * Yalnız günlük (tarih metinli), kapanışı sonlu mumlar; tarihe göre sıralı. Aynı tarihli mumlar tekilleşir:
 * girdide sonra gelen tutulur (Yahoo seans içinde son günü ara sıra iki kez verir). Bugün zaman çizelgesi
 * (`lib/bugun/zaman-cizelgesi.ts`) aynı tekilleştirmeyi kullanır.
 */
export function gunlukMumlar(mumlar: readonly OHLCVCandle[]): { tarih: string; kapanis: number }[] {
  const gun = new Map<string, number>()
  for (const m of mumlar) if (gecerliGun(m.date) && sonlu(m.close)) gun.set(m.date, m.close)
  return [...gun].map(([tarih, kapanis]) => ({ tarih, kapanis })).sort((a, b) => a.tarih.localeCompare(b.tarih))
}

/**
 * `chg` yalnız önceki mum GERÇEKTEN önceki işlem günüyse (tatil takvimi: `oncekiIslemGunu`). Arada bir işlem günü
 * eksikse değişim birden çok günü kapsar ve "önceki işlem gününe göre" yazılamaz → null (ekranda "—", cümlede yok).
 */
export function endeksOzeti(mumlar: readonly OHLCVCandle[]): EndeksOzeti {
  const g = gunlukMumlar(mumlar)
  const son = g[g.length - 1]
  if (!son) return { deger: null, chg: null, asOfDate: null }
  const onceki = g[g.length - 2]
  const ardisik = !!onceki && onceki.tarih === oncekiIslemGunu(son.tarih)
  const chg = ardisik && onceki.kapanis > 0 ? ((son.kapanis - onceki.kapanis) / onceki.kapanis) * 100 : null
  return { deger: son.kapanis, chg, asOfDate: son.tarih }
}

/**
 * Grafiğin altındaki ölçek satırı: "1H: +2,7% · en düşük kapanış 10.790 · en yüksek kapanış 11.098"; 2 değerden
 * azsa null. `yuzde` verilmezse serinin ilk → son değişimi; `null` verilirse yüzde yazılmaz (yalnız uçlar).
 * `uc` uçların neyden alındığını söyler (günlük seride kapanış).
 */
export function aralikOzeti(degerler: readonly number[], etiket: string, yuzde?: number | null, uc = 'kapanış'): string | null {
  const v = degerler.filter(sonlu)
  if (v.length < 2) return null
  const y = yuzde === undefined ? ilkSonYuzde(v) : yuzde
  const ek = uc ? ` ${uc}` : ''
  return [
    `${etiket}:`,
    y === null ? null : `${degisimMetni(y)} ·`,
    `en düşük${ek} ${sayiMetni(Math.min(...v), 0)} · en yüksek${ek} ${sayiMetni(Math.max(...v), 0)}`,
  ].filter(Boolean).join(' ')
}

/**
 * BIST 100 grafiğinin ölçek satırı. Günlük aralıklarda yüzde seçili aralığın ilk → son kapanışı, uçlar kapanış.
 * 1G'de yüzde başlıktaki değişimle AYNI tabandan (önceki işlem gününün kapanışı, `ozet.chg`): ilk 15 dk mumunun
 * kapanışı taban olsaydı başlıkla çelişirdi (D36). Gün içi dilim `ozet.asOfDate`'ten farklı günse ya da `chg` yoksa
 * yüzde yazılmaz, yalnız uçlar (15 dk mum kapanışları; "kapanış" denmez, gün kapanışı sanılmasın).
 */
export function endeksOlcekMetni(g: { aralik: EndeksAraligi; degerler: readonly number[]; gun: string | null; ozet: EndeksOzeti }): string | null {
  if (g.aralik !== '1G') return aralikOzeti(g.degerler, g.aralik)
  const ayniGun = g.gun !== null && g.gun === g.ozet.asOfDate
  return aralikOzeti(g.degerler, '1G', ayniGun ? g.ozet.chg : null, '')
}

/**
 * Son mumdan geriye `takvimGunu` takvim günü (son gün dahil) içindeki günlük kapanışlar, tarihleriyle. Piyasa
 * (`gunlukDilim`) ve Bugün zaman çizelgesi (6A = 182 gün dahil) aynı hesabı kullanır.
 */
export function takvimDilimi(mumlar: readonly OHLCVCandle[], takvimGunu: number): { tarih: string; kapanis: number }[] {
  const g = gunlukMumlar(mumlar)
  const son = g[g.length - 1]
  if (!son) return []
  const kesim = new Date(Date.parse(`${son.tarih}T00:00:00Z`) - takvimGunu * GUN_MS).toISOString().slice(0, 10)
  return g.filter((m) => m.tarih >= kesim)
}

/** Son mumdan geriye N takvim günü (son gün dahil) içindeki kapanışlar. */
export function gunlukDilim(mumlar: readonly OHLCVCandle[], aralik: Exclude<EndeksAraligi, '1G'>): number[] {
  return takvimDilimi(mumlar, TAKVIM_GUNU[aralik]).map((m) => m.kapanis)
}

const TR_GUN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
const TR_SAAT = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** "22 Ara 18:10" (İstanbul saati). */
export function trSaatMetni(ms: number): string {
  return TR_SAAT.format(new Date(ms))
}

/**
 * Son TR gününün gün içi kapanışları; `gun` o gün (YYYY-MM-DD, Europe/Istanbul). `zamanlar[i]` `degerler[i]`'nin
 * mum zamanı (ms) — eksen etiketleri ve ilk/son mumun saati için.
 */
export function gunIciDilim(mumlar: readonly OHLCVCandle[]): { degerler: number[]; zamanlar: number[]; sonZaman: number | null; gun: string | null } {
  const g = mumlar
    .flatMap((m) => (sonlu(m.date) && sonlu(m.close) ? [{ ms: m.date * 1000, kapanis: m.close }] : []))
    .sort((a, b) => a.ms - b.ms)
  const son = g[g.length - 1]
  if (!son) return { degerler: [], zamanlar: [], sonZaman: null, gun: null }
  const gun = TR_GUN.format(new Date(son.ms))
  const gunun = g.filter((m) => TR_GUN.format(new Date(m.ms)) === gun)
  return { degerler: gunun.map((m) => m.kapanis), zamanlar: gunun.map((m) => m.ms), sonZaman: son.ms, gun }
}

/** Kaydın GERÇEK yazılma anı (`created_at`), İstanbul saatiyle "22 Ara 09:47"; yoksa ya da bozuksa null. */
export function kayitAniMetni(r: MakroKayit | null | undefined): string | null {
  const t = typeof r?.created_at === 'string' ? Date.parse(r.created_at) : Number.NaN
  return Number.isFinite(t) ? trSaatMetni(t) : null
}

/** Dolar/Brent: Dolar ya da Brent'i dolu son kaydın değerleri ve GERÇEK kayıt zamanı (`created_at`); yoksa zaman null. */
export function kayitZamani(gecmis: readonly MakroKayit[]): { usdtry: number | null; brent: number | null; zaman: string | null } {
  const sirali = [...gecmis].sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date))
  for (let i = sirali.length - 1; i >= 0; i--) {
    const r = sirali[i]!
    const usdtry = sonlu(r.usdtry) ? r.usdtry : null
    const brent = sonlu(r.brent) ? r.brent : null
    if (usdtry === null && brent === null) continue
    return { usdtry, brent, zaman: kayitAniMetni(r) }
  }
  return { usdtry: null, brent: null, zaman: null }
}

/** Özet cümlenin bütün girdileri gerçek kaynaklardan (`lib/ozet-cumlesi/piyasa.ts`). */
export function piyasaOzetGirdisi({ mumlar, gecmis, an }: {
  mumlar: readonly OHLCVCandle[]
  gecmis: readonly MakroKayit[]
  an: Date
}): PiyasaOzetGirdisi {
  const e = endeksOzeti(mumlar)
  const k = kayitZamani(gecmis)
  return {
    bist100: e.deger,
    chg: e.chg,
    kapanis: kapanisDurumu(an),
    asOfDate: e.asOfDate,
    sonIslemGunu: sonIslemGunu(an),
    usdtry: k.usdtry,
    brent: k.brent,
    kurZamani: k.zaman,
  }
}

/**
 * Başlıktaki tazelik (İ2): "gün sonu" yalnız kapanış oturduysa ve son mum son işlem gününe aitse; seans içinde
 * "gecikmeli"; son mum eskiyse "son kayıt <tarih>". Tarih yoksa null.
 */
export function endeksTazeligi(asOfDate: string | null, an: Date): string | null {
  if (!gecerliGun(asOfDate)) return null
  const tarih = kisaTarih(asOfDate)
  if (asOfDate !== sonIslemGunu(an)) return `son kayıt ${tarih}`
  const d = kapanisDurumu(an)
  if (d === 'seans') return `${tarih} · seans içi, gecikmeli`
  if (d === 'seans_sonu') return `${tarih} · kapanış kesinleşmedi`
  return `${tarih} · gün sonu`
}
