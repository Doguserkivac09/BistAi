/**
 * K2 istatistik kutusu (referans 2. telefon "D"): üç sütun, ince ayraç — Hacim · İşlem Adedi · Piyasa Değeri.
 * Hacim = son günün lot × kapanış (yaklaşık, "≈"); altında 5 günlük ortalamaya göre katı, kısa "5 g. ort. ×1,8" (renksiz: fiyat
 * değişimi değil), seans sürerken "seans içi". İşlem adedi verisi kaynakta yok → "veri yok" (İ3). Piyasa
 * değeri Yahoo (ayrı zamanlı, önbellekli) — altına günlük fiyat değişimi YAZILMAZ (DÜZELT 1, D39).
 */

import type { ReactNode } from 'react';
import { sayiMetni } from '@/lib/k1-bicim';
import { buyukSayi, VERI_YOK } from '@/lib/hisse/bicim';

function Sutun({ etiket, deger, alt, yok }: { etiket: string; deger: string; alt?: ReactNode; yok?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center px-1.5 text-center">
      <div className="text-[12px] font-medium leading-[16px] text-k2-ink/80">{etiket}</div>
      <div className={`mt-[3px] truncate tabular-nums ${yok ? 'text-[13.5px] font-medium leading-[20px] text-k2-t2' : 'text-[15px] font-semibold leading-[20px] tracking-[-0.01em] text-k2-ink'}`}>
        {deger}
      </div>
      <div className="mt-px min-h-[14px] text-[11px] font-medium leading-[14px] tabular-nums">{alt}</div>
    </div>
  );
}

export function IstatistikKutusu({
  tlHacim,
  hacimKati5,
  piyasaDegeri,
  seansSuruyor,
}: {
  tlHacim: number | null;
  hacimKati5: number | null;
  piyasaDegeri: number | null;
  /** Bugünün seansı sürüyor (ya da kapanış kesinleşmedi): hacim tamamlanmadı. */
  seansSuruyor: boolean;
}) {
  const hacimAlt = hacimKati5 != null
    ? <span className="whitespace-nowrap text-k2-t2" title={`5 günlük ortalamanın ${sayiMetni(hacimKati5, 1)} katı`}>5 g. ort. ×{sayiMetni(hacimKati5, 1)}</span>
    : seansSuruyor && tlHacim != null ? <span className="text-k2-t2">seans içi</span> : null;
  return (
    <div className="flex items-stretch rounded-[13px] border border-k2-kenar bg-k2-kart py-[9px]">
      <Sutun etiket="Hacim" deger={tlHacim != null ? `≈${buyukSayi(tlHacim, '₺')}` : VERI_YOK} yok={tlHacim == null} alt={hacimAlt} />
      <div aria-hidden className="my-1 w-px bg-k2-cizgi" />
      <Sutun etiket="İşlem Adedi" deger={VERI_YOK} yok />
      <div aria-hidden className="my-1 w-px bg-k2-cizgi" />
      <Sutun etiket="Piyasa Değeri" deger={buyukSayi(piyasaDegeri, '₺')} yok={piyasaDegeri == null} />
    </div>
  );
}
