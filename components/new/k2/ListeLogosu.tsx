import { SembolLogosu } from './SembolLogosu';

// K2 liste logo kutusu (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "K2 ortak parçalar"); eskiden k2/Liste.tsx içinde.

/** Sembol logosu (yoksa nötr harf dairesi) — Bugün ve Portföy listelerinin ortak kutusu. */
export function ListeLogosu({ sembol, boyut = 36 }: { sembol: string; boyut?: number }) {
  return (
    <SembolLogosu
      sembol={sembol}
      boyut={boyut}
      kutuSinifi={boyut >= 40 ? 'h-[40px] w-[40px] rounded-[12px]' : 'h-[36px] w-[36px] rounded-[11px]'}
      harfSinifi="border border-k2-kenar bg-k2-balon text-[12px] font-bold tracking-[-0.02em] text-k2-ink"
      logoSinifi="bg-k2-ink"
    />
  );
}
