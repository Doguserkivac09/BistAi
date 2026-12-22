/**
 * CDN önbellek başlıkları — tek kaynak (spec 2026-12-21-sayfa-hizi, rev.2 A/B/C).
 *
 * Bayatlık üst sınırı: seans içinde/öncesinde en çok ~6 dk (60 + 300 sn), seans dışında
 * günlük veri ~1 saat (fiyat değişmez). Boş/hata yanıtı hiç önbelleklenmez.
 * Saf: zamanı parametre olarak alır. Test: lib/__tests__/sayfa-hizi.test.ts
 */

import { getBISTMarketStatus } from '@/lib/time-align';

export const KISA_ONBELLEK = 'public, s-maxage=60, stale-while-revalidate=300';
export const UZUN_ONBELLEK = 'public, s-maxage=300, stale-while-revalidate=3600';
export const ONBELLEK_YOK = 'no-store';
/** Sektörler: bazı semboller eksikken kısa önbellek, swr yok (eksik hızla tamamlansın). */
export const EKSIK_ONBELLEK = 'public, s-maxage=60';

/** /api/macro güncel yanıt — kısmi/yedek değerli yanıt en çok ~11 dk kalabilir (`fetchedAt` gösteriliyor). */
export const MACRO_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=600';
/** /api/fonlar başarılı yanıt — veri günde 1 cron (`scannedAt` gösteriliyor). */
/** /api/macro?history — macro_snapshots günde bir kez yazılır (cron/macro). */
export const MACRO_GECMIS_CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400';
export const FONLAR_CACHE_CONTROL = 'public, s-maxage=1800, stale-while-revalidate=86400';

const GUN_ICI_TF = new Set(['15m', '30m', '1h']);

/**
 * Seans 18:10'da biter ama kapanış fiyatı (kapanış seansı + Yahoo ~15 dk gecikmesi) ancak sonra oturur.
 * Bu saate (TR) kadar seans sonrası da kısa önbellek kullanılır. Türkiye 2016'dan beri sabit UTC+3.
 * Fiyat yaşı etiketi de bu eşiği kullanır (`lib/portfoy-ozet.ts`).
 */
export const KAPANIS_OTURMA_DK = 18 * 60 + 45;
/**
 * Yarım gün (arife) eşdeğeri: seans 12:40'ta biter (`lib/portfoy-ozet.ts` `seansIci`), aynı ~15 dk payla 12:55.
 * Önbellek kuralı yarım günde değişmez (`getBISTMarketStatus` 18:10'a kadar 'open' der → zaten kısa önbellek).
 */
export const YARIM_GUN_KAPANIS_OTURMA_DK = 12 * 60 + 55;

function trDakika(d: Date): number {
  return ((d.getUTCHours() + 3) % 24) * 60 + d.getUTCMinutes();
}

/** Fiyat değişebilir mi: seans açık, seans öncesi ya da kapanış oturana kadar (18:45 TR). */
function fiyatDegisebilir(simdi: Date): boolean {
  const durum = getBISTMarketStatus(simdi);
  if (durum === 'open' || durum === 'pre_market') return true;
  return durum === 'after_hours' && trDakika(simdi) < KAPANIS_OTURMA_DK;
}

/** Seansa duyarlı kural: açık/seans öncesi/kapanış oturana kadar veya gün içi tf → kısa; aksi halde uzun. */
function seansKurali(tf: string | null, simdi: Date): string {
  if (tf && GUN_ICI_TF.has(tf.toLowerCase())) return KISA_ONBELLEK;
  return fiyatDegisebilir(simdi) ? KISA_ONBELLEK : UZUN_ONBELLEK;
}

/**
 * Sunucu önbelleğinden (lib/sunucu-onbellek.ts) gelen sonucun en çok kaç ms yaşında sunulabileceği
 * (spec 2026-12-22-sunucu-onbellegi): fiyat değişebilirken 10 dk, aksi halde 2 saat. Seans kuralı CDN ile ortak.
 */
export function onbellekYasSiniriMs(simdi: Date): number {
  return fiyatDegisebilir(simdi) ? 10 * 60_000 : 2 * 60 * 60_000;
}

/**
 * Hesap anı (`asOf` / `fetchedAt`) yaş sınırını aşmış mı. Geçersiz/eksik zaman bayat sayılır.
 * Fiyat oturmadan hesaplanmış kayıt, fiyat oturduktan sonra bayattır (kapanış öncesi sayı uzun yaşamasın).
 */
export function onbellekBayatMi(hesapAni: string | null | undefined, simdi: Date): boolean {
  const t = hesapAni ? Date.parse(hesapAni) : NaN;
  if (!Number.isFinite(t)) return true;
  if (fiyatDegisebilir(new Date(t)) && !fiyatDegisebilir(simdi)) return true;
  return simdi.getTime() - t > onbellekYasSiniriMs(simdi);
}

/** /api/ohlcv yanıt başlığı. `bos` → no-store (boş/hatalı yanıt CDN'de kalmasın). */
export function ohlcvCacheHeader(tf: string | null, bos: boolean, simdi: Date): string {
  if (bos) return ONBELLEK_YOK;
  return seansKurali(tf, simdi);
}

/**
 * /api/sectors tüm-sektörler yanıt başlığı.
 * Veri yok → no-store; eksik sembol var → kısa (swr yok); tam → seans kuralı (günlük veri).
 */
export function sektorlerCacheHeader(veriVar: boolean, eksikVar: boolean, simdi: Date): string {
  if (!veriVar) return ONBELLEK_YOK;
  if (eksikVar) return EKSIK_ONBELLEK;
  return seansKurali(null, simdi);
}
