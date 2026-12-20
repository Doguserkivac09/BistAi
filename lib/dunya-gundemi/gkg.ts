/**
 * GDELT GKG 2.1 satır ayrıştırıcısı (spec "GKG indirme ve zip güvenliği" → `gkg.ts`). Yalnız gerçek fixture ile
 * yazıldı (`lib/__tests__/fixtures/dunya-gkg/gkg-20satir.csv`). Sekmeyle ayrılmış 27 alan; alan sayısı 27 değilse satır
 * atılır ve sayılır. Kullanılan alanlar: 1 V2.1DATE · 3 SourceCommonName · 4 DocumentIdentifier · 7 V1Themes ·
 * 9 V1Locations (ülke kodu `#` ile 3. parça; FIPS 10-4, ISO 3166 DEĞİL — ör. SP İspanya, TU Türkiye, UK Birleşik Krallık) · 26 V2ExtrasXML (`PAGE_TITLE`).
 */

export const GKG_ALAN_SAYISI = 27

/** Faz 0 24 saat ölçümündeki "ilgili tema" kümesi. */
export const ILGILI_TEMA = /^(ECON_|ENV_OIL|ENV_NATURALGAS|ENV_COAL|SANCTIONS|BLOCKADE|ARMEDCONFLICT|MILITARY|TAX_FNCACT_CENTRAL_BANK|WB_.*TRADE|CRISISLEX_C04_LOGISTICS|MARITIME)/

export interface GkgSatir {
  tarih: string
  kaynakAdi: string
  url: string
  temalar: string[]
  ulkeKodlari: string[]
  baslik: string | null
}

function tarihIso(d: string): string | null {
  if (!/^\d{14}$/.test(d)) return null
  const ms = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8), +d.slice(8, 10), +d.slice(10, 12), +d.slice(12, 14))
  if (!Number.isFinite(ms)) return null
  const iso = new Date(ms).toISOString()
  // Gidiş-dönüş: Date.UTC taşmayı sessizce düzeltir (30 Şubat → 2 Mart); takvimde olmayan tarih atılır.
  return iso.replace(/[-:T]/g, '').slice(0, 14) === d ? iso : null
}

export function gkgSatiriAyristir(satir: string): GkgSatir | null {
  const f = satir.replace(/\r$/, '').split('\t')
  if (f.length !== GKG_ALAN_SAYISI) return null
  const tarih = tarihIso(f[1])
  if (!tarih) return null
  const temalar = [...new Set(f[7].split(';').map((t) => t.trim()).filter(Boolean))]
  const ulkeKodlari = [
    ...new Set(
      f[9].split(';').map((k) => k.split('#')[2]?.trim() ?? '').filter((k) => /^[A-Z]{2}$/.test(k)),
    ),
  ]
  const baslik = /<PAGE_TITLE>([\s\S]*?)<\/PAGE_TITLE>/.exec(f[26])?.[1]?.trim() || null
  return { tarih, kaynakAdi: f[3], url: f[4], temalar, ulkeKodlari, baslik }
}

export function gkgAyristir(metin: string): { satirlar: GkgSatir[]; alanHatali: number } {
  const satirlar: GkgSatir[] = []
  let alanHatali = 0
  for (const ham of metin.split('\n')) {
    if (!ham.trim()) continue
    const s = gkgSatiriAyristir(ham)
    if (s) satirlar.push(s)
    else alanHatali++
  }
  return { satirlar, alanHatali }
}
