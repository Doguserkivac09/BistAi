'use client';

/**
 * Hisse Detay v2 "Teknik" sekmesindeki "Zaman dilimleri" kartının çerçevesi ve durumları
 * (HisseDetayScreen'den ayrıldı). Satırları çağıran çizer.
 * Yükleniyor → iskelet; 400 evren dışı → ortak liste dışı metni; 429/hata → "alınamadı"
 * (eskiden `!r.ok` sonsuz iskelette kalıyordu — spec 2026-12-22-hiz-siniri-g5 kapsam 5).
 */

import type { ReactNode } from 'react';
import type { MtfResponse } from '@/app/api/mtf-analiz/route';
import type { PanelDurumu } from '@/lib/panel-yaniti';
import { LISTE_DISI_METNI } from '@/lib/sembol-evreni';
import { MTF_ALINAMADI } from '@/components/MtfSinyalTablosu';

export function ZamanDilimleriPaneli({
  durum,
  satirlar,
}: {
  durum: PanelDurumu<MtfResponse>;
  /** Veri geldiğinde satırlar (çağıran çizer; satır etiketleri HisseDetayScreen'de kalır). */
  satirlar: (veri: MtfResponse) => ReactNode;
}) {
  return (
    <div className="ie-glass flex-1 rounded-[16px] px-[17px] py-[15px]">
      <div className="mb-2 text-[14px] font-extrabold text-ink">Zaman dilimleri</div>
      {durum.tur === 'tamam' ? (
        satirlar(durum.veri)
      ) : durum.tur === 'yukleniyor' ? (
        <div className="animate-pulse space-y-2">{[1, 2, 3, 4].map((i) => <div key={i} className="h-9 rounded-[8px] bg-fill" />)}</div>
      ) : (
        <p className="text-[12px] font-medium text-t3">{durum.tur === 'evren_disi' ? LISTE_DISI_METNI : MTF_ALINAMADI}</p>
      )}
    </div>
  );
}
