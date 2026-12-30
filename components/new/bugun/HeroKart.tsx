import { useState } from 'react';
import Link from 'next/link';
import { baslikVeOzet } from '@/lib/bugun/gorunum';
import { HERO_FOTO, type VitrinFotografi } from '@/lib/gorseller';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { Iskelet } from '@/components/new/k2/durum';

/**
 * Ana Sayfa vitrin kartı (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A madde 3; kullanıcı kararı 2).
 * Metin kural tabanlı günün özeti: `/api/bugun` → `summaryParts` (`lib/ozet-cumlesi/bugun.ts`); ilk cümle başlık,
 * kalanı metin. Yalnız ölçülen olgu; yorum/hüküm dili yok (İ1, `OZET_YASAK` testi), LLM yok (İ6). Düğme
 * "Piyasa özeti →" Piyasa ekranına gider.
 * Arka plan: `HERO_FOTO` (Faz A0-b) varsa sağda sabit fotoğraf + okunabilirlik örtüsü + atıf; yoksa ya da fotoğraf
 * yüklenemezse aynı yerde aynı boyutta düz K2 kart zemini.
 */
export function HeroKart({ durum, parcalar, summary, not = null, foto = HERO_FOTO }: {
  durum: SeritDurumu;
  parcalar: readonly string[] | undefined;
  summary: string | null;
  /** Tarama zamanı ve BIST 100 kutusuyla gün farkı (`vitrinNotu`, D8/D36). */
  not?: string | null;
  /** Test için; varsayılan sabit vitrin fotoğrafı. */
  foto?: VitrinFotografi | null;
}) {
  const [fotoHatasi, setFotoHatasi] = useState(false);
  if (durum === 'yukleniyor') return <Iskelet yukseklik={178} />;
  const { baslik, ozet } = baslikVeOzet(parcalar, summary);
  const veriYok = durum === 'hazir' && baslik === 'Bugün' && !ozet;
  const fotoVar = !!foto && !fotoHatasi;

  return (
    <section aria-label="Günün özeti" className={`relative ${foto ? 'min-h-[178px]' : ''} overflow-hidden rounded-[18px] border border-k2-hap-kenar/70 bg-gradient-to-br from-k2-hap via-k2-kart to-k2-kart`}>
      {fotoVar ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={foto.yol} alt="" aria-hidden loading="eager" decoding="async" onError={() => setFotoHatasi(true)} className="absolute inset-y-0 right-0 h-full w-[62%] object-cover" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-k2-hap via-k2-hap/90 to-k2-hap/30" />
        </>
      ) : (
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-[220px] w-[220px] rounded-full bg-k2-vurgu/25 blur-[70px]" />
      )}
      <div className="relative px-5 pb-4 pt-4">
        <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-k2-vurgu-acik">Günün özeti</p>
        {durum === 'hata' ? (
          <p className="mt-2 text-[15px] leading-[1.5] text-k2-t2">Günün özeti şu an alınamadı.</p>
        ) : veriYok ? (
          <p className="mt-2 text-[15px] leading-[1.5] text-k2-t2">Günün özeti için yeterli veri bulunamadı.</p>
        ) : (
          <>
            <h2 className="mt-1.5 text-[19px] font-bold leading-[1.3] tracking-[-0.01em] text-k2-ink">{baslik}</h2>
            {ozet && <p className="mt-1.5 text-[14px] leading-[1.5] text-k2-t2">{ozet}</p>}
            {not && <p className="mt-1.5 text-[11.5px] leading-[1.4] text-k2-t3">{not}</p>}
          </>
        )}
        <Link href="/makro" className="mt-3.5 inline-flex h-9 items-center gap-1.5 rounded-full border border-k2-hap-kenar bg-k2-aralik px-4 text-[13.5px] font-semibold text-k2-ink hover:brightness-110">
          Piyasa özeti <span aria-hidden>→</span>
        </Link>
        {fotoVar && <p className="absolute bottom-2 right-3 text-[10.5px] text-k2-t3">Fotoğraf: {foto.atif}</p>}
      </div>
    </section>
  );
}
