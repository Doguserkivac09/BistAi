'use client';

/**
 * Hisse Detay → Temel → Gelişmiş: "Sahiplik yapısı (Yahoo)" kartı.
 * Kaynak: Yahoo Finance kurumsal / içeriden payı (`/api/fundamentals/[sembol]`).
 * Takas verisi değildir; eşik, renk ve yorum yoktur, yalnız sayı + kaynak gösterilir
 * (spec docs/specs/2026-12-22-takas-verisi.md, A yolu; metinler `lib/sahiplik-yapisi.ts`).
 * Liste dışı / alınamadı / veri yok ayrı metin gösterir (İ3).
 */

import { useEffect, useState } from 'react';
import type { YahooFundamentals } from '@/lib/yahoo-fundamentals';
import { panelYanitiOku, TEMEL_VERI_ALINAMADI, type PanelDurumu } from '@/lib/panel-yaniti';
import { LISTE_DISI_METNI } from '@/lib/sembol-evreni';
import {
  SAHIPLIK_BASLIK,
  SAHIPLIK_NOTU,
  SAHIPLIK_VERI_YOK,
  SAHIPLIK_KAYNAK,
  sahiplikSatirlari,
} from '@/lib/sahiplik-yapisi';

interface Props {
  sembol: string;
}

/** Görünüm (saf): duruma göre başlık + not + sayılar ya da tek satır mesaj. */
export function SahiplikKartiGorunum({ durum }: { durum: PanelDurumu<YahooFundamentals> }) {
  if (durum.tur === 'yukleniyor') return <SahiplikSkeleton />;

  const satirlar = durum.tur === 'tamam' ? sahiplikSatirlari(durum.veri) : null;
  const mesaj =
    durum.tur === 'evren_disi' ? LISTE_DISI_METNI
    : durum.tur === 'hata' ? TEMEL_VERI_ALINAMADI
    : satirlar === null ? SAHIPLIK_VERI_YOK
    : null;

  return (
    <div className="rounded-xl border border-border bg-background/60 overflow-hidden">
      <div className="px-4 py-3 border-b border-border/40 space-y-1">
        <p className="text-xs font-semibold text-text-secondary">{SAHIPLIK_BASLIK}</p>
        <p className="text-[11px] text-text-muted leading-relaxed">{SAHIPLIK_NOTU}</p>
      </div>

      <div className="p-4 space-y-3">
        {mesaj !== null || satirlar === null ? (
          <p className="text-sm text-text-secondary">{mesaj}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {satirlar.map((s) => (
              <div key={s.etiket} className="rounded-lg border border-border/40 bg-surface/30 p-3 text-center">
                <p className="text-xl font-bold font-mono text-text-primary">{s.deger}</p>
                <p className="text-[10px] text-text-muted mt-1">{s.etiket}</p>
              </div>
            ))}
          </div>
        )}
        {durum.tur === 'tamam' && (
          <p className="text-[10px] text-text-muted">{SAHIPLIK_KAYNAK}</p>
        )}
      </div>
    </div>
  );
}

export function SahiplikKarti({ sembol }: Props) {
  const [durum, setDurum] = useState<PanelDurumu<YahooFundamentals>>({ tur: 'yukleniyor' });

  useEffect(() => {
    let cancelled = false;
    setDurum({ tur: 'yukleniyor' });

    fetch(`/api/fundamentals/${encodeURIComponent(sembol)}`)
      .then((r) => panelYanitiOku<YahooFundamentals>(r))
      .then((d) => { if (!cancelled) setDurum(d); })
      .catch((err) => {
        console.warn('[SahiplikKarti] istek başarısız:', err instanceof Error ? err.message : err);
        if (!cancelled) setDurum({ tur: 'hata' });
      });

    return () => { cancelled = true; };
  }, [sembol]);

  return <SahiplikKartiGorunum durum={durum} />;
}

function SahiplikSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-background/60 p-4 space-y-4 animate-pulse">
      <div className="h-4 w-40 rounded bg-surface" />
      <div className="h-3 w-full rounded bg-surface" />
      <div className="grid grid-cols-2 gap-3">
        {[1, 2].map((i) => <div key={i} className="h-16 rounded-lg bg-surface" />)}
      </div>
    </div>
  );
}
