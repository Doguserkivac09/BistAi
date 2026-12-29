'use client';

/**
 * K2 Hisse Detay veri kancası (docs/specs/2026-12-29-k2-hisse-detay.md). Uçlar değişmez; yalnız okunur:
 *  - `/api/ohlcv?days=120` günlük seri: başlık fiyatı, istatistik, teknik, 1H/1A/3A grafiği (tek istek);
 *  - seçili aralık için ayrıca `tf=15m` (1G), `days=365` (1Y), `tf=1wk` (Tümü);
 *  - `/api/ohlcv?symbol=XU100&days=10` BIST 100 rozeti; `/api/hisse-analiz` kısa ad;
 *  - `/api/mtf-analiz` zaman dilimleri (yalnız sinyal SAYILARI gösterilir); `/api/peer-valuation` F/K ortancası.
 * Temel veri (`/api/fundamentals`) ekranın kendisinde okunur. Hata ≠ boş (M4): her okuma "hata" durumuna
 * düşer ve uyarı yazar; sessiz `catch {}` yok.
 */

import { useEffect, useState } from 'react';
import type { OHLCVCandle } from '@/types';
import type { HisseAnalizResponse } from '@/app/api/hisse-analiz/route';
import type { MtfResponse } from '@/app/api/mtf-analiz/route';
import { aralikAdresi, type HisseAraligi } from '@/lib/hisse/aralik';
import { panelYanitiOku, mtfYanitiGecerli, type PanelDurumu } from '@/lib/panel-yaniti';

export type MumDurumu = { durum: 'yukleniyor' | 'tamam' | 'hata'; mumlar: OHLCVCandle[] };

export interface PeerDegerleme {
  pe: { value: number | null; median: number | null };
  pb: { value: number | null; median: number | null };
}

const YUKLENIYOR: MumDurumu = { durum: 'yukleniyor', mumlar: [] };

function uyar(ad: string) {
  return (e: unknown) => console.warn(`[HisseDetay] ${ad} okunamadı:`, e instanceof Error ? e.message : e);
}

async function mumOku(adres: string): Promise<OHLCVCandle[]> {
  const r = await fetch(adres);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const d = (await r.json()) as { candles?: OHLCVCandle[] };
  return Array.isArray(d?.candles) ? d.candles : [];
}

/** Bir adresin mumlarını durumuyla okur; adres null ise istek yapılmaz. */
function useMumlar(adres: string | null, ad: string): MumDurumu {
  const [s, setS] = useState<MumDurumu>(YUKLENIYOR);
  useEffect(() => {
    if (!adres) return;
    let iptal = false;
    setS(YUKLENIYOR);
    mumOku(adres)
      .then((mumlar) => { if (!iptal) setS({ durum: 'tamam', mumlar }); })
      .catch((e: unknown) => { uyar(ad)(e); if (!iptal) setS({ durum: 'hata', mumlar: [] }); });
    return () => { iptal = true; };
  }, [adres, ad]);
  return s;
}

export function useHisseVerisi(sembol: string, aralik: HisseAraligi) {
  const gunluk = useMumlar(aralikAdresi(sembol, '1A'), 'günlük seri');
  const ayri = aralik === '1G' || aralik === '1Y' || aralik === 'Tümü';
  const aralikMum = useMumlar(ayri ? aralikAdresi(sembol, aralik) : null, `${aralik} grafiği`);
  const endeks = useMumlar('/api/ohlcv?symbol=XU100&days=10', 'BIST 100');

  const [analiz, setAnaliz] = useState<HisseAnalizResponse | null>(null);
  const [mtf, setMtf] = useState<PanelDurumu<MtfResponse>>({ tur: 'yukleniyor' });
  const [peer, setPeer] = useState<PeerDegerleme | null>(null);

  useEffect(() => {
    let iptal = false;
    fetch(`/api/hisse-analiz?symbol=${encodeURIComponent(sembol)}&timeframe=1d`)
      .then((r) => (r.ok ? (r.json() as Promise<HisseAnalizResponse>) : null))
      .then((d) => { if (!iptal) setAnaliz(d); })
      .catch(uyar('kısa ad'));
    return () => { iptal = true; };
  }, [sembol]);

  useEffect(() => {
    let iptal = false;
    setMtf({ tur: 'yukleniyor' });
    fetch(`/api/mtf-analiz?symbol=${encodeURIComponent(sembol)}`)
      .then((r) => panelYanitiOku<MtfResponse>(r, mtfYanitiGecerli))
      .then((d) => { if (!iptal) setMtf(d); })
      .catch((e: unknown) => { uyar('zaman dilimleri')(e); if (!iptal) setMtf({ tur: 'hata' }); });
    return () => { iptal = true; };
  }, [sembol]);

  useEffect(() => {
    let iptal = false;
    fetch(`/api/peer-valuation?symbol=${encodeURIComponent(sembol)}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ available?: boolean; peer?: PeerDegerleme }>) : null))
      .then((d) => { if (!iptal) setPeer(d?.available && d.peer ? d.peer : null); })
      .catch(uyar('sektör değerlemesi'));
    return () => { iptal = true; };
  }, [sembol]);

  const grafikMum: MumDurumu = ayri ? aralikMum : gunluk;
  return { gunluk, grafikMum, endeks, analiz, mtf, peer };
}
