'use client';

/**
 * Dünya Gündemi (spec docs/specs/2026-12-20-dunya-gundemi.md, Faz 1a) — Piyasa hub'ının "Dünya" sekmesi.
 * Faz 1a: yalnız resmi akış listesi + parça bazlı tazelik + iki sabit not + "Nasıl çalışır" sayaçları. AI yok,
 * hikâye yok. Piyasa Faz 1b (spec 2026-12-22-piyasa-buyuk-resim B2(b)): 7 günlük düz liste yerine iki liste (yayın türüne
 * göre, konuya göre), pencere okunan en eski kayıttan. K1 görünümü: ortak `PiyasaCercevesi` (docs/specs/2026-12-27-tasarim-k1.md Faz 1c). Veri: /api/dunya-gundemi (çerezsiz anon okuma; yayıncı başlıkları API'de de yok).
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BolumBasligi } from './k1/BolumBasligi';
import { PiyasaCercevesi } from './piyasa/PiyasaCercevesi';
import { DunyaListeleri } from './dunya/DunyaListeleri';
import { NasilCalisir } from './dunya/NasilCalisir';
import { DurumSatiri } from './dunya/DurumSatiri';
import { KAPSAM_NOTU, TURK_BASINI_NOTU } from './dunya/metinler';
import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';

function Not({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex gap-2 text-[14px] leading-[1.55] text-k1-t2">
      <span aria-hidden>ⓘ</span>
      <span>{children}</span>
    </p>
  );
}

const BAGLANTI = 'font-medium text-k1-ink underline underline-offset-2';

export function DunyaGundemiScreen() {
  const [veri, setVeri] = useState<DunyaOkumaYaniti | null>(null);
  const [hata, setHata] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    let iptal = false;
    fetch('/api/dunya-gundemi')
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return (await r.json()) as DunyaOkumaYaniti;
      })
      .then((d) => { if (!iptal) setVeri(d); })
      .catch((e: unknown) => {
        console.error('[dunya-gundemi] okuma başarısız', e instanceof Error ? e.message : 'bilinmeyen');
        if (!iptal) setHata(true);
      })
      .finally(() => { if (!iptal) setYukleniyor(false); });
    return () => { iptal = true; };
  }, []);

  return (
    <PiyasaCercevesi aktif="dunya">
      <div className="flex items-baseline justify-between gap-3">
        <BolumBasligi>Dünya Gündemi</BolumBasligi>
        <span className="shrink-0 text-[13px] text-k1-t2">günde 3 kez güncellenir</span>
      </div>
      <p className="text-[15px] leading-[1.55] text-k1-govde">{KAPSAM_NOTU}</p>

      <div className="mt-2 text-[14px] leading-[1.55] text-k1-t2">
        <DurumSatiri veri={veri} hata={hata} yukleniyor={yukleniyor} />
      </div>

      <Not>
        Bu sayfa yalnız dünya gündemini izler; BIST&apos;in başlıca sürücüleri olan TCMB kararları, iç siyaset ve ülke
        risk primi burada yok. <Link href="/makro?tab=gundem" className={BAGLANTI}>→ Gündem sekmesi</Link>
      </Not>
      <Not>
        {TURK_BASINI_NOTU} <Link href="/makro?tab=gundem" className={BAGLANTI}>→ Gündem sekmesi</Link>
      </Not>

      {!yukleniyor && !hata && veri && (
        <DunyaListeleri durum="hazir" gundem={veri.gundem} gorunum="tam" veriVar={veri.tazelik.kaynaklar.zaman !== null} bayat={veri.tazelik.kaynaklar.bayat} />
      )}

      <NasilCalisir sayaclar={veri?.sayaclar ?? null} olcum={veri?.olcum ?? null} />

      <p className="mt-4 text-[13px] text-k1-t2">
        Veri:{' '}
        <a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer nofollow" className="underline-offset-2 hover:underline">
          GDELT Project (gdeltproject.org ↗)
        </a>{' '}
        · Fed · ECB · Avrupa Komisyonu · ABD EIA
      </p>
    </PiyasaCercevesi>
  );
}
