/**
 * Hisse detay panellerinin API yanıtını üç duruma ayıran saf okuyucu
 * (spec docs/specs/2026-12-22-hiz-siniri-g5.md kapsam 5, İ3): "veri", "liste dışı" ve
 * "alınamadı" ekranda ayrı görünür. 429/500/bozuk gövde sonsuz iskelete ya da çökmeye
 * dönmez.
 */

import { EVREN_DISI_KODU } from '@/lib/sembol-evreni';

export type PanelDurumu<T> =
  | { tur: 'yukleniyor' }
  | { tur: 'tamam'; veri: T }
  | { tur: 'evren_disi' }
  | { tur: 'hata' };

async function jsonOku(r: Response): Promise<unknown> {
  try {
    return await r.json();
  } catch (err) {
    console.warn('[panel-yaniti] JSON okunamadı:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function panelYanitiOku<T>(
  r: Response,
  gecerli?: (d: unknown) => d is T,
): Promise<PanelDurumu<T>> {
  if (r.status === 400) {
    const g = await jsonOku(r);
    const kod = g && typeof g === 'object' ? (g as { error?: unknown }).error : undefined;
    return kod === EVREN_DISI_KODU ? { tur: 'evren_disi' } : { tur: 'hata' };
  }
  if (!r.ok) return { tur: 'hata' };
  const veri = await jsonOku(r);
  if (veri == null || (gecerli && !gecerli(veri))) return { tur: 'hata' };
  return { tur: 'tamam', veri: veri as T };
}

/** `/api/mtf-analiz` yanıtı en azından `rows` dizisi taşıyor mu. */
export function mtfYanitiGecerli<T extends { rows: unknown[] }>(d: unknown): d is T {
  return !!d && typeof d === 'object' && Array.isArray((d as { rows?: unknown }).rows);
}

// ── "Alınamadı" metinleri (tek kaynak; İ3) ───────────────────────────────
// Veri alınamadığında (429, ağ, kaynak hatası, bozuk yanıt) gösterilir; "veri yok /
// bulunamadı" ile karışmaz.

/** Zaman dilimleri (MTF) paneli. */
export const MTF_ALINAMADI = 'Zaman dilimi verisi şu an alınamadı.';
/** Kâr Kalitesi kartı. */
export const KAR_KALITESI_ALINAMADI = "İş Yatırım'dan kâr kalitesi verisi şu an alınamadı.";
/** Temel veri (Yahoo) panelleri. */
export const TEMEL_VERI_ALINAMADI = 'Temel veri şu an alınamadı.';
