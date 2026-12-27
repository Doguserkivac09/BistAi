'use client';

import Link from 'next/link';

/**
 * Kutusuz sekmeler: etkin sekmenin altında 2px `k1-up` çizgi, dar ekranda yatay kaydırma.
 * Sekme `href` taşıyorsa bağlantı (URL'den türeyen sekme, ör. Piyasa `?tab=`), yoksa düğme.
 * Liste kaynağı çağıranda kalır (ör. `lib/piyasa-sekmeleri.ts`).
 */
export interface Sekme<K extends string> {
  key: K;
  label: string;
  href?: string;
}

export function SekmeCubugu<K extends string>({
  sekmeler,
  etkin,
  onSec,
  etiket,
}: {
  sekmeler: readonly Sekme<K>[];
  etkin: K;
  onSec?: (k: K) => void;
  /** Gezinme bölgesinin adı, ör. "Piyasa bölümleri". */
  etiket: string;
}) {
  return (
    <nav aria-label={etiket} className="-mx-5 overflow-x-auto border-b border-k1-cizgi px-5 [scrollbar-width:none]">
      <ul className="flex gap-6 whitespace-nowrap">
        {sekmeler.map((s) => {
          const aktif = s.key === etkin;
          const sinif = `relative block pb-2.5 pt-1 text-[16px] transition-colors ${
            aktif ? 'font-semibold text-k1-ink' : 'font-medium text-k1-t2 hover:text-k1-ink'
          }`;
          const cizgi = aktif ? <span className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-k1-up" aria-hidden /> : null;
          return (
            <li key={s.key}>
              {s.href ? (
                <Link href={s.href} aria-current={aktif ? 'page' : undefined} className={sinif} onClick={() => onSec?.(s.key)}>
                  {s.label}
                  {cizgi}
                </Link>
              ) : (
                <button type="button" aria-pressed={aktif} className={sinif} onClick={() => onSec?.(s.key)}>
                  {s.label}
                  {cizgi}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
