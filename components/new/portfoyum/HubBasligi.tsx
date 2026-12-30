'use client';

import { ChartNoAxesCombined } from 'lucide-react';
import { HUB_TABS, type HubTab } from '@/lib/portfolyo-sekmeleri';

/**
 * Portföy hub başlığı (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz B madde 1; referans alt satır 1. telefon
 * "Portföyüm"). Referanstaki "Tümü ⌄" varlık sınıfı seçicisinin yerine hub sekmeleri (Özet · Takip Listem · Alarmlar ·
 * Sinyal Takip) hap biçiminde: bizde yalnız hisse pozisyonu var, fon/nakit verisi yok. Seçili sekme lacivert hap
 * (Hisse Detay sekmeleriyle aynı dil). `?tab=` derin bağlantısı sunucu sayfasında çözülür (`hubSekmesiCoz`).
 * Yalnız `k2-*` token'ları (lib/k2.ts `K2_DOSYALAR`).
 */
export function HubBasligi({ etkin, onSec }: { etkin: HubTab; onSec: (k: HubTab) => void }) {
  return (
    <header className="pb-1 pt-3 lg:pt-6">
      <h1 className="flex items-center gap-2 text-[22px] font-bold tracking-[-0.02em] text-k2-ink">
        <ChartNoAxesCombined aria-hidden className="h-[22px] w-[22px] text-k2-vurgu-acik" strokeWidth={2} />
        Portföyüm
      </h1>
      <nav aria-label="Portföy bölümleri" className="mt-3 overflow-x-auto [scrollbar-width:none]">
        <ul className="flex min-w-max items-center gap-1.5">
          {HUB_TABS.map((t) => {
            const aktif = t.key === etkin;
            return (
              <li key={t.key}>
                <button
                  type="button"
                  aria-pressed={aktif}
                  onClick={() => onSec(t.key)}
                  className={`flex h-[30px] items-center rounded-full px-3.5 text-[13.5px] transition-colors ${
                    aktif
                      ? 'border border-k2-hap-kenar/80 bg-k2-hap font-semibold text-k2-ink shadow-[0_2px_10px_-2px_rgb(var(--k2-vurgu)/0.45)]'
                      : 'border border-k2-kenar font-medium text-k2-t2 hover:text-k2-ink'
                  }`}
                >
                  {t.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
