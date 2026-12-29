'use client';

/**
 * "BISTAI Hisse Özeti" kartı (referans 2. telefon "E"): mor-lacivert kart, yıldız ikonu, başlık,
 * 3 satır metin, sağda ›. Metin kural tabanlı (`lib/hisse/ozet.ts`, kullanıcı kararı 1 orta yol):
 * ölçülen olgular + ilişki/bağlam, hüküm yok. › kartı açar: bütün cümleler alt alta. Kartta her zaman
 * "kural tabanlı özet · al/sat önerisi değil" (İ6, İ1). Cümle yoksa "Özet için yeterli veri bulunamadı."
 */

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { OZET_ALINAMADI, OZET_DIPNOT, OZET_YOK } from '@/lib/hisse/ozet';

function Yildiz() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden className="shrink-0" style={{ filter: 'drop-shadow(0 0 6px rgb(var(--k2-yildiz) / 0.55))' }}>
      <path
        d="M12 2.6l2.83 5.73 6.32.92-4.57 4.46 1.08 6.3L12 17.04l-5.66 2.97 1.08-6.3L2.85 9.25l6.32-.92L12 2.6z"
        fill="rgb(var(--k2-yildiz))"
        stroke="rgb(var(--k2-yildiz))"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function OzetKarti({ cumleler, yukleniyor = false, alinamadi = false }: { cumleler: readonly string[]; yukleniyor?: boolean; alinamadi?: boolean }) {
  const [acik, setAcik] = useState(false);
  const bos = !yukleniyor && cumleler.length === 0;
  const icerik = (
    <>
      <div className="flex items-center gap-5">
        <Yildiz />
        <h2 className="text-[17px] font-bold tracking-[-0.01em] text-k2-ink">BISTAI Hisse Özeti</h2>
        <span className="-ml-2.5 rounded-full border border-k2-mor-kenar/70 px-2 py-px text-[10.5px] font-medium leading-[16px] text-k2-t2">kural tabanlı</span>
      </div>
      {yukleniyor ? (
        <div className="mt-2.5 space-y-2 pr-7">
          <div className="h-3 animate-pulse rounded bg-k2-ink/10" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-k2-ink/10" />
        </div>
      ) : bos ? (
        <p className="mt-2 pr-7 text-[13.5px] leading-[1.35] text-k2-ink/90">{alinamadi ? OZET_ALINAMADI : OZET_YOK}</p>
      ) : acik ? (
        <ul className="mt-2 space-y-1.5 pr-7">
          {cumleler.map((c) => (
            <li key={c} className="text-[13.5px] leading-[1.35] text-k2-ink/90">{c}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 line-clamp-3 pr-7 text-[13.5px] leading-[1.35] text-k2-ink/90">{cumleler.join(' ')}</p>
      )}
      <p className="mt-2 text-[11px] leading-[1.3] text-k2-t2">{OZET_DIPNOT}</p>
      {!bos && !yukleniyor && (
        <ChevronRight
          aria-hidden
          className={`absolute right-[15px] top-1/2 h-[20px] w-[20px] -translate-y-1/2 text-k2-t2 transition-transform ${acik ? 'rotate-90' : ''}`}
          strokeWidth={1.8}
        />
      )}
    </>
  );
  const sinif =
    'relative overflow-hidden rounded-[15px] border border-k2-mor-kenar/55 px-[18px] pb-3 pt-3.5 text-left ' +
    'bg-[linear-gradient(100deg,rgb(var(--k2-mor))_0%,rgb(var(--k2-mor)/0.62)_38%,rgb(var(--k2-mor-koyu))_100%)] ' +
    'shadow-[inset_1px_0_0_rgb(var(--k2-mor-kenar)/0.6)]';
  return (
    <section aria-label="BISTAI Hisse Özeti" className={sinif}>
      {icerik}
      {!bos && !yukleniyor && (
        <button
          type="button"
          aria-expanded={acik}
          aria-label={acik ? 'Özeti kısalt' : 'Özetin tamamını göster'}
          onClick={() => setAcik((v) => !v)}
          className="absolute inset-0 z-10 rounded-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-k2-vurgu"
        />
      )}
    </section>
  );
}
