'use client';

import { useEffect, useState } from 'react';

/**
 * Masaüstü yerleşimi (≥ 1024 px, Tailwind `lg`) — ortak hook (docs/specs/2027-01-02-bugun-sinematik-akis.md, müdür
 * kararı S-4; desen Hisse Detay `GenelSekmesi`'nden taşındı). Dönüş:
 * - `null`: yerleşim henüz bilinmiyor (sunucu çizimi ve ilk istemci çizimi) → yerleşime özel hiçbir şey çizilmez,
 *   yerleşime özel istek atılmaz;
 * - `true` / `false`: `matchMedia` sonucu; pencere boyutu değişince güncellenir.
 * CSS ile iki ağaç (`hidden lg:block`) yerine bu kullanılır: görünmeyen ağaç istek atmasın.
 */
export const GENIS_EKRAN_SORGUSU = '(min-width: 1024px)';

interface SorguListesi {
  matches: boolean;
  addEventListener(tur: 'change', f: () => void): void;
  removeEventListener(tur: 'change', f: () => void): void;
}

/** Saf abonelik: ilk değeri hemen bildirir, değişimi dinler; dönen fonksiyon aboneliği kaldırır. */
export function genisEkranAboneligi(pencere: { matchMedia(q: string): SorguListesi }, bildir: (genis: boolean) => void): () => void {
  const mq = pencere.matchMedia(GENIS_EKRAN_SORGUSU);
  const uygula = () => bildir(mq.matches);
  uygula();
  mq.addEventListener('change', uygula);
  return () => mq.removeEventListener('change', uygula);
}

export function useGenisEkran(): boolean | null {
  const [genis, setGenis] = useState<boolean | null>(null);
  useEffect(() => genisEkranAboneligi(window, setGenis), []);
  return genis;
}
