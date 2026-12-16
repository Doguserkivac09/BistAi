/**
 * Sinyal başarısı — `signal_performance` satırından.
 *
 * D1: `return_*` evaluate-engine'de (`calcReturn`) zaten yön-düzeltmeli yazılır
 * (asagi sinyalinde −ham getiri). Bu yüzden okurken yön ÇEVRİLMEZ:
 * başarı = return_7d > 0, yön ne olursa olsun. `direction` alanı bilinçli olarak
 * kullanılmaz; imzada durması çağıranın satırı olduğu gibi verebilmesi içindir.
 *
 * Komisyon düşülmez (ham yön-düzeltmeli getiri işareti).
 */

export interface SinyalBasariGirdisi {
  direction?: string | null;
  return_7d: number | null | undefined;
}

/** true = başarılı, false = başarısız, null = değerlendirilemez (return_7d yok). */
export function sinyalBasariliMi(r: SinyalBasariGirdisi): boolean | null {
  const ret = r.return_7d;
  if (ret == null || !Number.isFinite(ret)) return null;
  return ret > 0;
}
