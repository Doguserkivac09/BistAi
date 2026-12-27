'use client';

/**
 * Piyasa hub'ının sekme satırı (Büyük resim · Emtia & Döviz · Sektörler · Gündem · Dünya) — K1 `SekmeCubugu`
 * (kutusuz, etkin sekmede 2px çizgi; docs/specs/2026-12-27-tasarim-k1.md Faz 1c). Sekmeler ve sıraları
 * `lib/piyasa-sekmeleri.ts`'ten (tek kaynak). Hub'da (`onSec` verilince) ilk dördü aynı sayfada sekme değiştiren
 * düğmedir; Dünya Gündemi ayrı sayfada (/makro/dunya) olduğundan orada hepsi bağlantıdır.
 */
import { SekmeCubugu, type Sekme } from '@/components/new/k1/SekmeCubugu';
import { PIYASA_SEKMELERI, type PiyasaSekme } from '@/lib/piyasa-sekmeleri';

type Anahtar = PiyasaSekme | 'dunya';
const DUNYA = 'Dünya';

export function PiyasaSekmeleri({ aktif, onSec }: { aktif: Anahtar; onSec?: (s: PiyasaSekme) => void }) {
  const sekmeler: Sekme<Anahtar>[] = [
    ...PIYASA_SEKMELERI.map((t) => (onSec ? { key: t.key, label: t.label } : { key: t.key, label: t.label, href: `/makro?tab=${t.key}` })),
    { key: 'dunya', label: DUNYA, href: '/makro/dunya' },
  ];
  return (
    <SekmeCubugu
      sekmeler={sekmeler}
      etkin={aktif}
      etiket="Piyasa bölümleri"
      onSec={onSec ? (k) => { if (k !== 'dunya') onSec(k); } : undefined}
    />
  );
}
