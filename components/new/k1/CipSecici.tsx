'use client';

/**
 * Hap süzgeç (Tarama, Fonlar, Dünya). Tek seçim; etkin hap koyu kenarlı ve kalın.
 * Yalnız mevcut veriyle karşılığı olan seçenekler verilir (spec "Veri kaynağı gerekir").
 */
export function CipSecici<K extends string>({
  secenekler,
  etkin,
  onSec,
  etiket,
}: {
  secenekler: readonly { key: K; label: string }[];
  etkin: K | null;
  onSec: (k: K) => void;
  /** Ör. "Fon türü". */
  etiket: string;
}) {
  return (
    <div role="group" aria-label={etiket} className="flex flex-wrap gap-2">
      {secenekler.map((s) => {
        const aktif = s.key === etkin;
        return (
          <button
            key={s.key}
            type="button"
            aria-pressed={aktif}
            onClick={() => onSec(s.key)}
            className={`rounded-full border px-3.5 py-1.5 text-[14px] transition-colors ${
              aktif ? 'border-k1-ink font-semibold text-k1-ink' : 'border-k1-cizgi font-medium text-k1-govde hover:border-k1-t2'
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
