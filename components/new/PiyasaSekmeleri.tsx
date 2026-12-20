/**
 * Piyasa hub'ının sekme satırı (Sektörler · Emtia · Gündem · Dünya). Hub'da (`onSec` verilince) ilk üçü aynı sayfada
 * sekme değiştiren düğmedir; Dünya Gündemi ayrı sayfada (/makro/dunya) olduğundan orada hepsi bağlantıdır.
 */
import Link from 'next/link';

export type PiyasaSekme = 'sektorler' | 'emtia' | 'gundem';

export const PIYASA_SEKMELERI: { key: PiyasaSekme; label: string }[] = [
  { key: 'sektorler', label: 'Sektörler' },
  { key: 'emtia', label: 'Emtia' },
  { key: 'gundem', label: 'Gündem' },
];

const TEMEL = 'shrink-0 border-b-2 px-4 py-3 text-[14px] font-bold transition-colors';
const ETKIN = `${TEMEL} border-up text-ink`;
const PASIF = `${TEMEL} border-transparent text-t3 hover:text-ink`;

export function PiyasaSekmeleri({ aktif, onSec }: { aktif: PiyasaSekme | 'dunya'; onSec?: (s: PiyasaSekme) => void }) {
  return (
    <div className="mt-3.5 flex gap-1 overflow-x-auto border-b border-hairline">
      {PIYASA_SEKMELERI.map((t) =>
        onSec ? (
          <button key={t.key} onClick={() => onSec(t.key)} className={aktif === t.key ? ETKIN : PASIF}>
            {t.label}
          </button>
        ) : (
          <Link key={t.key} href={`/makro?tab=${t.key}`} className={aktif === t.key ? ETKIN : PASIF}>
            {t.label}
          </Link>
        ),
      )}
      {aktif === 'dunya' ? (
        <span aria-current="page" className={ETKIN}>Dünya</span>
      ) : (
        <Link href="/makro/dunya" className={PASIF}>Dünya</Link>
      )}
    </div>
  );
}
