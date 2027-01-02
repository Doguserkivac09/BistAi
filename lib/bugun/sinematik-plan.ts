/**
 * Bugün — yerleşime göre istek planı (docs/specs/2027-01-02-bugun-sinematik-akis.md, müdür kararı S-4). Ayrı küçük
 * modül: `BugunScreen` (mobil paketi) yalnız bunu içe aktarır; masaüstü görünüm hesapları `lib/bugun/sinematik.ts`'te
 * ve yalnız dinamik masaüstü ağacında. Saf; test: lib/__tests__/bugun-sinematik-a1.test.ts
 */

// ── İstek planı ─────────────────────────────────────────────────────────────

/** Radarım satır sayısı: mobil (K3 Faz A) ve masaüstü (Faz A1). */
export const RADAR_ADET = { mobil: 3, genis: 5 } as const

export interface IstekPlani {
  /** `/api/ohlcv?symbol=XU100&tf=15m` yalnız masaüstünde. */
  gunIci: boolean
  /** Takip listesinden kaç sembolün fiyatı istenir (ve kaç satır çizilir). */
  radarAdet: number
}

/** `null` (yerleşim henüz bilinmiyor) → plan yok: yerleşime özel hiçbir istek atılmaz. */
export function bugunIstekPlani(genis: boolean | null): IstekPlani | null {
  if (genis === null) return null
  return genis ? { gunIci: true, radarAdet: RADAR_ADET.genis } : { gunIci: false, radarAdet: RADAR_ADET.mobil }
}
