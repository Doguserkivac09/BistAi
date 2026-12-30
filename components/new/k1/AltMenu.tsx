'use client';

import Link from 'next/link';
import { BriefcaseBusiness, ChartNoAxesColumnIncreasing, House, Search, SquareMenu, type LucideIcon } from 'lucide-react';
import { ALT_MENU, altMenuEtkin, type AltMenuSekme } from '@/lib/alt-menu';

/**
 * Mobil alt menü (docs/specs/2026-12-27-tasarim-k1.md "AltMenu"; etiketler K2'de
 * `Ana Sayfa · Piyasalar · Keşfet · Portföy · Daha Fazla`). Etkin sekme `altMenuEtkin(pathname)`;
 * "Daha Fazla" pencere açar (`DahaPenceresi`).
 *  - K1 (varsayılan): düz yazı sekmeler, üstte ince çizgi, kutusuz; etkin sekme renk + kalınlık.
 *  - K2 (`k2`, K2 ekranları: hisse detay, Bugün, Portföy — lib/k2.ts `k2EkraniMi`): referanstaki ikon + etiket, seçili mavi
 *    (docs/specs/2026-12-29-k2-hisse-detay.md "G"). Token'lar `.k2` kapsamında.
 */
const IKON: Record<AltMenuSekme, LucideIcon> = {
  bugun: House,
  piyasa: ChartNoAxesColumnIncreasing,
  kesfet: Search,
  portfoy: BriefcaseBusiness,
  daha: SquareMenu,
};

export function AltMenu({
  pathname,
  dahaAcik,
  onDaha,
  k2 = false,
}: {
  pathname: string;
  dahaAcik: boolean;
  onDaha: () => void;
  k2?: boolean;
}) {
  const etkin = dahaAcik ? 'daha' : altMenuEtkin(pathname);
  const sinif = (aktif: boolean) =>
    k2
      ? `flex flex-1 flex-col items-center justify-center gap-[5px] pb-2 pt-2.5 text-[11px] leading-none transition-colors ${
          aktif ? 'font-semibold text-k2-vurgu-acik' : 'font-medium text-k2-t2 hover:text-k2-ink'
        }`
      : `flex flex-1 items-center justify-center whitespace-nowrap py-3.5 text-[14px] transition-colors ${
          aktif ? 'font-semibold text-k1-ink' : 'font-medium text-k1-t2 hover:text-k1-ink'
        }`;
  const icerik = (key: AltMenuSekme, label: string, aktif: boolean) => {
    if (!k2) return label;
    const Ikon = IKON[key];
    return (
      <>
        <span aria-hidden className={`flex h-[26px] w-[26px] items-center justify-center rounded-[8px] ${aktif && key !== 'bugun' ? 'bg-k2-vurgu-acik text-k2-ink' : ''}`}>
          <Ikon
            className={aktif && key !== 'bugun' ? 'h-[17px] w-[17px]' : 'h-[23px] w-[23px]'}
            strokeWidth={aktif ? 2.2 : 1.6}
            fill={aktif && key === 'bugun' ? 'currentColor' : 'none'}
          />
        </span>
        <span className="whitespace-nowrap">{label}</span>
      </>
    );
  };

  return (
    <nav
      aria-label="Ana gezinme"
      className={
        k2
          ? 'k2 fixed inset-x-0 bottom-0 z-40 border-t border-k2-cizgi bg-k2-zemin pb-[env(safe-area-inset-bottom)] font-sans lg:hidden'
          : 'fixed inset-x-0 bottom-0 z-40 border-t border-k1-cizgi bg-k1-zemin pb-[env(safe-area-inset-bottom)] font-sans lg:hidden'
      }
    >
      <ul className={k2 ? 'flex px-1' : 'flex px-2'}>
        {ALT_MENU.map((s) => {
          const aktif = etkin === s.key;
          return (
            <li key={s.key} className="flex flex-1">
              {s.href ? (
                <Link
                  href={s.href}
                  aria-current={aktif ? 'page' : undefined}
                  data-etkin={aktif ? 'true' : undefined}
                  className={sinif(aktif)}
                >
                  {icerik(s.key, s.label, aktif)}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onDaha}
                  aria-haspopup="dialog"
                  aria-expanded={dahaAcik}
                  data-etkin={aktif ? 'true' : undefined}
                  className={sinif(aktif)}
                >
                  {icerik(s.key, s.label, aktif)}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
