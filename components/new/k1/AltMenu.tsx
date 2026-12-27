'use client';

import Link from 'next/link';
import { ALT_MENU, altMenuEtkin } from '@/lib/alt-menu';

/**
 * K1 mobil alt menü (docs/specs/2026-12-27-tasarim-k1.md "AltMenu"): beş düz yazı sekme,
 * üstte ince çizgi, kutusuz. Etkin sekme `altMenuEtkin(pathname)`; "Daha" pencere açar
 * (`DahaPenceresi`). Etkin sekme renkle birlikte kalınlıkla da ayrılır.
 */
export function AltMenu({
  pathname,
  dahaAcik,
  onDaha,
}: {
  pathname: string;
  dahaAcik: boolean;
  onDaha: () => void;
}) {
  const etkin = dahaAcik ? 'daha' : altMenuEtkin(pathname);
  const sinif = (aktif: boolean) =>
    `flex flex-1 items-center justify-center py-3.5 text-[14px] transition-colors ${
      aktif ? 'font-semibold text-k1-ink' : 'font-medium text-k1-t2 hover:text-k1-ink'
    }`;

  return (
    <nav
      aria-label="Ana gezinme"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-k1-cizgi bg-k1-zemin pb-[env(safe-area-inset-bottom)] font-sans lg:hidden"
    >
      <ul className="flex px-2">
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
                  {s.label}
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
                  {s.label}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
