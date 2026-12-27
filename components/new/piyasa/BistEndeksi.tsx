'use client';

import { useEffect, useState } from 'react';
import type { OHLCVCandle } from '@/types';
import { AlanGrafik } from '@/components/new/k1/AlanGrafik';
import { AralikSecici } from '@/components/new/k1/AralikSecici';
import { BuyukRakam } from '@/components/new/k1/BuyukRakam';
import { degisimYonu, sayiMetni } from '@/lib/k1-bicim';
import { ilkSonYuzde, kisaTarih } from '@/lib/piyasa/buyuk-resim';
import {
  ENDEKS_ARALIKLARI, endeksOlcekMetni, endeksOzeti, gunIciDilim, gunlukDilim, trSaatMetni, type EndeksAraligi,
} from '@/lib/piyasa/endeks';
import { kapanisDurumu } from '@/lib/portfoy-ozet';
import type { SeritDurumu } from '@/lib/piyasa/tipler';

/**
 * Piyasa › Büyük resim: BIST 100 büyük rakamı ve alan grafiği (docs/specs/2026-12-27-tasarim-k1.md Faz 1c).
 * Değer ve günlük değişim son günlük mumun kendisinden (D8; `lib/piyasa/endeks.ts`). Renk yalnız gerçekleşmiş
 * fiyat değişiminde, işaret her zaman yazılır (kullanıcı kararı 1). Grafiğin altında kaynak ve son veri zamanı;
 * seans içinde "gecikmeli" (İ2). Günlük aralıklar tek günlük seriden kesilir; 1G (15 dk) ilk seçildiğinde bir kez
 * `/api/ohlcv?symbol=XU100&tf=15m`'den okunur.
 */
type GunIci = { durum: SeritDurumu; mumlar: OHLCVCandle[] };

export function BistEndeksi({ durum, mumlar, an }: { durum: SeritDurumu; mumlar: readonly OHLCVCandle[]; an: Date }) {
  const [aralik, setAralik] = useState<EndeksAraligi>('1H');
  const [gunIci, setGunIci] = useState<GunIci | null>(null);

  useEffect(() => {
    if (aralik !== '1G' || gunIci) return;
    setGunIci({ durum: 'yukleniyor', mumlar: [] });
    fetch('/api/ohlcv?symbol=XU100&tf=15m')
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return ((await r.json()) as { candles?: OHLCVCandle[] }).candles ?? [];
      })
      .then((m) => setGunIci({ durum: 'hazir', mumlar: m }))
      .catch((e: unknown) => {
        console.error('[piyasa] /api/ohlcv 15m okunamadı', e instanceof Error ? e.message : 'bilinmeyen');
        setGunIci({ durum: 'hata', mumlar: [] });
      });
  }, [aralik, gunIci]);

  if (durum === 'yukleniyor') {
    return (
      <div className="pt-6" aria-busy>
        <div className="h-[20px] w-24 animate-pulse rounded bg-k1-fill" />
        <div className="mt-2 h-[50px] w-48 animate-pulse rounded bg-k1-fill" />
        <div className="mt-4 h-[180px] animate-pulse rounded-[14px] bg-k1-fill" />
      </div>
    );
  }
  if (durum === 'hata') {
    return <p className="pt-6 text-[15px] text-k1-t2">BIST 100 verisi şu an alınamadı.</p>;
  }

  const ozet = endeksOzeti(mumlar);
  const seansAcik = kapanisDurumu(an) === 'seans';
  const gi = aralik === '1G' && gunIci?.durum === 'hazir' ? gunIciDilim(gunIci.mumlar) : null;
  const degerler = aralik === '1G' ? gi?.degerler ?? [] : gunlukDilim(mumlar, aralik);
  const sonVeri = aralik === '1G'
    ? gi?.sonZaman != null ? trSaatMetni(gi.sonZaman) : null
    : ozet.asOfDate ? kisaTarih(ozet.asOfDate) : null;
  const ad = ENDEKS_ARALIKLARI.find((a) => a.key === aralik)?.ad ?? '';
  const olcek = endeksOlcekMetni({ aralik, degerler, gun: gi?.gun ?? null, ozet });

  return (
    <section aria-label="BIST 100" className="pt-6">
      <BuyukRakam
        etiket="BIST 100"
        deger={ozet.deger !== null ? sayiMetni(ozet.deger, 0) : null}
        degisim={ozet.chg}
        renkli
        aciklama={ozet.deger !== null && ozet.chg === null
          ? 'Endeks puanı; önceki işlem gününün kaydı eksik, değişim yazılmadı'
          : 'Endeks puanı; değişim önceki işlem gününün kapanışına göre'}
      />
      <div className="mt-4">
        {aralik === '1G' && gunIci?.durum === 'yukleniyor' ? (
          <div className="h-[180px] animate-pulse rounded-[14px] bg-k1-fill" />
        ) : aralik === '1G' && gunIci?.durum === 'hata' ? (
          <p className="flex h-[180px] items-center text-[14px] text-k1-t2">Gün içi veri şu an alınamadı.</p>
        ) : (
          <AlanGrafik
            degerler={degerler}
            yon={degisimYonu(ilkSonYuzde(degerler))}
            kaynak="Yahoo Finance"
            sonVeri={sonVeri}
            seansAcik={seansAcik}
            etiket={`BIST 100, ${ad}`}
          />
        )}
        {/* Grafik ölçeksiz: seçili aralığın değişimi ve uçları rakamla (veriden; seri yetersizse yazılmaz). */}
        {!(aralik === '1G' && gunIci?.durum !== 'hazir') && olcek && (
          <p className="mt-1 font-k1-rakam text-[13px] tabular-nums text-k1-govde">{olcek}</p>
        )}
      </div>
      <div className="mt-3">
        <AralikSecici secenekler={ENDEKS_ARALIKLARI} etkin={aralik} onSec={setAralik} etiket="Grafik aralığı" />
      </div>
    </section>
  );
}
