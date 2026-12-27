'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { dahaMenusu, type DahaGrubu } from '@/lib/alt-menu';

/**
 * K1 "Daha" penceresi (docs/specs/2026-12-27-tasarim-k1.md "Daha penceresi"): alttan açılan,
 * kutusuz gruplu liste — Analiz · Kişisel · Bakımda. Liste ve bakım bilgisi `lib/alt-menu.ts`
 * `dahaMenusu()` (tek kaynak: `lib/maintenance.ts`); AI Portföyleri bakımdayken hiç yok.
 *
 * Portal KULLANMAZ: kabuğun içinde çizilir ki `app/(uygulama)/layout.tsx` sarmalayıcısındaki
 * K1 font değişkenleri (Inter Display, Fraunces) bu pencereye de ulaşsın.
 */
export function DahaPenceresi({
  open,
  onClose,
  gruplar,
}: {
  open: boolean;
  onClose: () => void;
  /** Test için; verilmezse bugünkü bakım bayraklarıyla `dahaMenusu()`. */
  gruplar?: DahaGrubu[];
}) {
  // Escape kapatır; açıkken arka sayfa kaymaz (iOS'ta pencere içi kaydırma sayfayı sürüklemesin).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onceki = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = onceki;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const liste = gruplar ?? dahaMenusu();

  return (
    <div className="fixed inset-0 z-[70] font-sans lg:hidden" role="dialog" aria-modal="true" aria-labelledby="daha-baslik">
      <button aria-label="Pencereyi kapat" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="absolute inset-x-0 bottom-0 top-[52px] flex flex-col overflow-hidden rounded-t-[16px] bg-k1-zemin">
        <div className="flex items-center justify-between border-b border-k1-cizgi px-5 pb-3 pt-4">
          <h2 id="daha-baslik" className="font-k1-baslik text-[22px] font-bold tracking-[-0.3px] text-k1-ink">
            Daha
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="-mr-2 flex h-10 w-10 items-center justify-center text-[22px] leading-none text-k1-t2 hover:text-k1-ink"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {liste.map((g) => (
            <section key={g.baslik} className="pt-5">
              <h3 className="pb-1 text-[13px] font-medium text-k1-t2">{g.baslik}</h3>
              <ul className="divide-y divide-k1-cizgi border-b border-k1-cizgi">
                {g.satirlar.map((s) => (
                  <li key={s.href}>
                    <Link
                      href={s.href}
                      onClick={onClose}
                      className={`flex items-center justify-between py-3.5 text-[16px] ${
                        s.not ? 'font-medium text-k1-t2' : 'font-semibold text-k1-ink'
                      }`}
                    >
                      <span>{s.label}</span>
                      {s.not && <span className="text-[13px] font-normal text-k1-t2">{s.not}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
