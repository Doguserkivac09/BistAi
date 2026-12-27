'use client';

/**
 * Grafik aralığı seçici (1G · 1H · 1A …): etkin aralık koyu hap. Yalnız gerçekten
 * desteklenen aralıklar verilir (kapsam dışı: fon aralık seçici).
 */
export function AralikSecici<K extends string>({
  secenekler,
  etkin,
  onSec,
  etiket,
}: {
  secenekler: readonly { key: K; label: string }[];
  etkin: K;
  onSec: (k: K) => void;
  /** Ör. "Grafik aralığı". */
  etiket: string;
}) {
  return (
    <div role="group" aria-label={etiket} className="flex items-center justify-between gap-1">
      {secenekler.map((s) => {
        const aktif = s.key === etkin;
        return (
          <button
            key={s.key}
            type="button"
            aria-pressed={aktif}
            onClick={() => onSec(s.key)}
            className={`min-w-[44px] rounded-full px-3 py-1.5 font-k1-rakam text-[14px] font-semibold tabular-nums transition-colors ${
              aktif ? 'bg-k1-ink text-k1-zemin' : 'text-k1-t2 hover:text-k1-ink'
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
