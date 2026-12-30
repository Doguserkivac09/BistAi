'use client';

/**
 * Sembol logosu — K3 Faz A0 (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md madde 8; K2 karar 4'teki harf dairesinin yerine).
 * Logo yalnız `public/logolar/<SEMBOL>.webp` (kendi alan adımız; üçüncü taraf logo servisi yok). Sembol
 * `/^[A-Z0-9]+$/`'a uymuyorsa ya da `lib/logolar.ts` listesinde değilse `<img>` hiç çizilmez; dosya yüklenemezse
 * (`onError`) aynı kutuda harf dairesine düşer. Logolu ve logosuz kutu aynı boyuttadır (`kutuSinifi` ortak).
 * Düz `<img>`: next/image yok, `next.config` `images` değişmez.
 */

import { useState } from 'react';
import { LOGOLU_SEMBOLLER } from '@/lib/logolar';

const SEMBOL_KALIBI = /^[A-Z0-9]+$/;

/** Saf: logo çizilsin mi? (kalıp + liste + bu sembol için yükleme hatası yok) */
export function logoGosterilsinMi(sembol: string, liste: ReadonlySet<string>, hataliSembol: string | null): boolean {
  return SEMBOL_KALIBI.test(sembol) && liste.has(sembol) && hataliSembol !== sembol;
}

interface Props {
  sembol: string;
  /** Piksel; `<img>` width/height. Kutunun boyutu `kutuSinifi` ile aynı olmalı. */
  boyut: number;
  /** Logolu ve logosuz ortak kutu: boyut, biçim, kenar/gölge. */
  kutuSinifi: string;
  /** Yalnız harf dairesinde: zemin ve yazı (tek renk, sembolden bağımsız). */
  harfSinifi: string;
  /** Yalnız logoda: zemin. Varsayılan `bg-k2-ink` — onay betiğinin kontrastı ölçtüğü zemin (scripts/logolar/kontrast-saf.ts). */
  logoSinifi?: string;
  /** Test için; varsayılan üretilmiş liste. */
  liste?: ReadonlySet<string>;
}

export function SembolLogosu({ sembol, boyut, kutuSinifi, harfSinifi, logoSinifi = 'bg-k2-ink', liste = LOGOLU_SEMBOLLER }: Props) {
  const [hataliSembol, setHataliSembol] = useState<string | null>(null);

  if (!logoGosterilsinMi(sembol, liste, hataliSembol)) {
    return (
      <span aria-hidden className={`flex shrink-0 items-center justify-center ${kutuSinifi} ${harfSinifi}`}>
        {sembol.slice(0, 2)}
      </span>
    );
  }
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden ${kutuSinifi} ${logoSinifi}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/logolar/${sembol}.webp`}
        width={boyut}
        height={boyut}
        loading="lazy"
        decoding="async"
        alt=""
        className="h-full w-full object-contain"
        onError={() => setHataliSembol(sembol)}
      />
    </span>
  );
}
