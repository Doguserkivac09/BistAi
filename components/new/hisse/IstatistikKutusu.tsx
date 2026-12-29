/**
 * K2 istatistik kutusu (referans 2. telefon "D"): üç sütun, ince ayraç — Hacim · İşlem Adedi · Piyasa Değeri.
 * Hacim = son günün lot × kapanış (yaklaşık, "≈"); altında 5 günlük ortalamaya göre katı (renksiz: fiyat
 * değişimi değil). İşlem adedi verisi kaynakta yok → "veri yok" (İ3). Piyasa değeri Yahoo; altındaki
 * değişim günlük fiyat değişimidir (gerçekleşmiş → yön rengi).
 */

import type { ReactNode } from 'react';
import { sayiMetni } from '@/lib/k1-bicim';
import { buyukSayi, yuzdeIsaretli, VERI_YOK } from '@/lib/hisse/bicim';

function Sutun({ etiket, deger, alt, yok }: { etiket: string; deger: string; alt?: ReactNode; yok?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center px-1.5 text-center">
      <div className="text-[12px] font-medium leading-[16px] text-k2-ink/80">{etiket}</div>
      <div className={`mt-[3px] truncate tabular-nums ${yok ? 'text-[13.5px] font-medium leading-[20px] text-k2-t2' : 'text-[15px] font-semibold leading-[20px] tracking-[-0.01em] text-k2-ink'}`}>
        {deger}
      </div>
      <div className="mt-px h-[14px] text-[11px] font-medium leading-[14px] tabular-nums">{alt}</div>
    </div>
  );
}

export function IstatistikKutusu({
  tlHacim,
  hacimKati5,
  piyasaDegeri,
  gunlukChg,
}: {
  tlHacim: number | null;
  hacimKati5: number | null;
  piyasaDegeri: number | null;
  gunlukChg: number | null;
}) {
  const yon = gunlukChg == null ? 0 : Math.sign(Number(gunlukChg.toFixed(2)));
  return (
    <div className="flex items-stretch rounded-[13px] border border-k2-kenar bg-k2-kart py-[9px]">
      <Sutun
        etiket="Hacim"
        deger={tlHacim != null ? `≈${buyukSayi(tlHacim, '₺')}` : VERI_YOK}
        yok={tlHacim == null}
        alt={hacimKati5 != null ? <span className="text-k2-t2">5g ort. {sayiMetni(hacimKati5, 1)} katı</span> : null}
      />
      <div aria-hidden className="my-1 w-px bg-k2-cizgi" />
      <Sutun etiket="İşlem Adedi" deger={VERI_YOK} yok />
      <div aria-hidden className="my-1 w-px bg-k2-cizgi" />
      <Sutun
        etiket="Piyasa Değeri"
        deger={buyukSayi(piyasaDegeri, '₺')}
        yok={piyasaDegeri == null}
        alt={
          piyasaDegeri != null && gunlukChg != null ? (
            <span className={yon > 0 ? 'text-k2-yesil' : yon < 0 ? 'text-k2-kirmizi' : 'text-k2-t2'}>
              {yon > 0 ? '▲ ' : yon < 0 ? '▼ ' : ''}
              {yuzdeIsaretli(Math.abs(gunlukChg))}
            </span>
          ) : null
        }
      />
    </div>
  );
}
