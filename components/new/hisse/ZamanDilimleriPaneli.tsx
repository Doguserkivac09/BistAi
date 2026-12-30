'use client';

/**
 * Hisse Detay "Teknik" sekmesindeki "Zaman dilimleri" kartının çerçevesi ve durumları (K2 kart dili).
 * Satırları çağıran çizer (K2'de yalnız sinyal SAYILARI; Pozitif/Zayıf etiketi yok — İ1).
 * Yükleniyor → iskelet; 400 evren dışı → ortak liste dışı metni; 429/hata → "alınamadı"
 * (eskiden `!r.ok` sonsuz iskelette kalıyordu — spec 2026-12-22-hiz-siniri-g5 kapsam 5).
 */

import type { ReactNode } from 'react';
import type { MtfResponse } from '@/app/api/mtf-analiz/route';
import { LISTE_DISI_METNI } from '@/lib/sembol-evreni';
import { MTF_ALINAMADI, type PanelDurumu } from '@/lib/panel-yaniti';
import { Kart, KartBasligi } from '@/components/new/k2/ortak';

export function ZamanDilimleriPaneli({
  durum,
  satirlar,
}: {
  durum: PanelDurumu<MtfResponse>;
  /** Veri geldiğinde satırlar (çağıran çizer). */
  satirlar: (veri: MtfResponse) => ReactNode;
}) {
  return (
    <Kart>
      <KartBasligi>Zaman dilimleri</KartBasligi>
      {durum.tur === 'tamam' ? (
        satirlar(durum.veri)
      ) : durum.tur === 'yukleniyor' ? (
        <div className="animate-pulse space-y-2">{[1, 2, 3, 4].map((i) => <div key={i} className="h-8 rounded-[8px] bg-k2-ink/5" />)}</div>
      ) : (
        <p className="text-[13px] text-k2-t2">{durum.tur === 'evren_disi' ? LISTE_DISI_METNI : MTF_ALINAMADI}</p>
      )}
    </Kart>
  );
}
