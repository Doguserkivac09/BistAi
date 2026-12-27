import YasalFeragat from '@/components/new/YasalFeragat';
import { SayfaBasligi } from '@/components/new/k1/SayfaBasligi';
import { PiyasaSekmeleri } from '@/components/new/PiyasaSekmeleri';
import type { PiyasaSekme } from '@/lib/piyasa-sekmeleri';

/**
 * Piyasa ekranlarının (hub ve /makro/dunya) ortak K1 çerçevesi (docs/specs/2026-12-27-tasarim-k1.md Faz 1c):
 * tek okuma sütunu (en fazla 760px), başlık + sağda tazelik, sekme çubuğu, gövde ve sonda feragat (İ8).
 * Tazelik veri zamanından türetilir (`lib/piyasa/endeks.ts` `endeksTazeligi`); bilinmiyorsa yazılmaz.
 */
export function PiyasaCercevesi({ aktif, onSec, tazelik = null, children }: {
  aktif: PiyasaSekme | 'dunya';
  onSec?: (s: PiyasaSekme) => void;
  tazelik?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pb-10 text-[15px] leading-[1.55] text-k1-govde">
      <SayfaBasligi baslik="Piyasa" tazelik={tazelik} />
      <PiyasaSekmeleri aktif={aktif} onSec={onSec} />
      {children}
      <YasalFeragat gorunum="k1" className="mt-10 border-t border-k1-cizgi pt-5" />
    </div>
  );
}
