/**
 * Emtia/döviz kartının fiyat durumu (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md, D-5; müdür DÜZELT 2).
 * Kartın KENDİ günlük kayıt serisinden (`macro_snapshots`) betimlenir: son kayıt, serideki kayıtların ortalamasının
 * üstünde/altında + 5 kayıt önceye göre değişim. Pencere gerçek gözlem sayısı ve tarihleriyle yazılır (eksik günler atlandığı
 * için "5 gün" denmez). Son kayıt tarihi yazılır: kartın büyük rakamı canlı fiyattır, bu etiket o tarihteki kayda göredir.
 * Hüküm (güçlü/zayıf) ve yön rengi yok. İstemci bileşenleri içe aktarır (node bağımlılığı yok).
 */

export interface FiyatNoktasi {
  /** `YYYY-MM-DD` kayıt tarihi. */
  tarih: string
  deger: number
}

export interface FiyatDurumu {
  etiket: string
  not: string
}

const AY = new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' })
const gunAy = (tarih: string) => {
  const d = new Date(`${tarih}T00:00:00Z`)
  return { gun: d.getUTCDate(), ay: AY.format(d), yil: d.getUTCFullYear(), ayNo: d.getUTCMonth() }
}

/** "2–19 Ara" ya da ay/yıl farklıysa "28 Kas–19 Ara". */
function aralik(a: string, b: string, ayrac: string): string {
  const x = gunAy(a)
  const y = gunAy(b)
  return x.ayNo === y.ayNo && x.yil === y.yil ? `${x.gun}${ayrac}${y.gun} ${y.ay}` : `${x.gun} ${x.ay}${ayrac}${y.gun} ${y.ay}`
}

const yuzde = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')}%`

/** Seri 6 kayıttan kısaysa null (gösterilmez). Girdi tarihe göre artan sıralı olmalı. */
export function fiyatDurumu(noktalar: readonly FiyatNoktasi[]): FiyatDurumu | null {
  const n = noktalar.length
  if (n < 6) return null
  const son = noktalar[n - 1]!
  const ref = noktalar[n - 6]!
  const ort = noktalar.reduce((s, p) => s + p.deger, 0) / n
  const yer = son.deger > ort ? 'üstünde' : son.deger < ort ? 'altında' : 'düzeyinde'
  const sonGun = gunAy(son.tarih)
  // Başlangıç kaydı 0 ise yüzde tanımsız: uydurma "+0,0%" yerine parça hiç yazılmaz (İ3).
  const degisim =
    ref.deger !== 0
      ? ` · 5 kayıt önceye göre (${aralik(ref.tarih, son.tarih, '→')}) ${yuzde(((son.deger - ref.deger) / ref.deger) * 100)}`
      : ''
  return {
    etiket: `Son ${n} kaydın ort. ${yer}`,
    not: `ort. ${aralik(noktalar[0]!.tarih, son.tarih, '–')}${degisim} · son kayıt ${sonGun.gun} ${sonGun.ay}`,
  }
}
