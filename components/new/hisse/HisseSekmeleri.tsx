'use client';

/**
 * K2 hap sekmeler (referans 2. telefon: Genel · Finansal · Takas · Teknik · Haberler). Seçili sekme
 * lacivert hap + ince mavi kenar; diğerleri düz gri yazı. Dar ekranda yatay kaydırma.
 */

export type HisseSekmesi = 'genel' | 'finansal' | 'takas' | 'teknik' | 'haberler';

export const HISSE_SEKMELERI: readonly { key: HisseSekmesi; label: string }[] = [
  { key: 'genel', label: 'Genel' },
  { key: 'finansal', label: 'Finansal' },
  { key: 'takas', label: 'Takas' },
  { key: 'teknik', label: 'Teknik' },
  { key: 'haberler', label: 'Haberler' },
];

export function HisseSekmeleri({ etkin, onSec }: { etkin: HisseSekmesi; onSec: (k: HisseSekmesi) => void }) {
  return (
    <nav aria-label="Hisse bölümleri" className="overflow-x-auto [scrollbar-width:none]">
      <ul className="flex min-w-max items-center justify-between gap-1 lg:justify-start lg:gap-4">
        {HISSE_SEKMELERI.map((s) => {
          const aktif = s.key === etkin;
          return (
            <li key={s.key}>
              <button
                type="button"
                aria-pressed={aktif}
                onClick={() => onSec(s.key)}
                className={`flex h-[27px] items-center rounded-full text-[13.5px] transition-colors ${
                  aktif
                    ? 'border border-k2-hap-kenar/80 bg-k2-hap px-[13px] font-semibold text-k2-ink shadow-[0_2px_10px_-2px_rgb(var(--k2-vurgu)/0.45)]'
                    : 'border border-transparent px-1.5 font-medium text-k2-t2 hover:text-k2-ink'
                }`}
              >
                {s.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
