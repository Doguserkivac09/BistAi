'use client';

/**
 * K2 Hisse Detay veri kancası (docs/specs/2026-12-29-k2-hisse-detay.md). Uçlar değişmez; yalnız okunur:
 *  - `/api/ohlcv?days=120` günlük seri: başlık fiyatı, istatistik, teknik, 1H/1A/3A grafiği (tek istek);
 *  - seçili aralık için ayrıca `tf=15m` (1G), `days=365` (1Y), `tf=1wk` (Tümü);
 *  - `/api/ohlcv?symbol=XU100&days=10` BIST 100 rozeti; `/api/hisse-analiz` kısa ad;
 *  - `/api/mtf-analiz` zaman dilimleri (yalnız sinyal SAYILARI gösterilir); `/api/peer-valuation` F/K ortancası
 *    (emsal sayısı ve güvenilirliğiyle);
 *  - `/api/earnings-quality` (banka/finans dışı) İş Yatırım kâr verisi: Finansal sekmesi ve özetin kâr cümlesi.
 * Temel veri (`/api/fundamentals`) ekranın kendisinde okunur. Hata ≠ boş (M4): her okuma "hata" durumuna
 * düşer ve uyarı yazar; sessiz `catch {}` yok.
 */

import { useEffect, useState } from 'react';
import type { OHLCVCandle } from '@/types';
import type { HisseAnalizResponse } from '@/app/api/hisse-analiz/route';
import type { MtfResponse } from '@/app/api/mtf-analiz/route';
import { aralikAdresi, type HisseAraligi } from '@/lib/hisse/aralik';
import { panelYanitiOku, mtfYanitiGecerli, type PanelDurumu } from '@/lib/panel-yaniti';
import type { PeerDegerleme, PeerDurumu } from '@/lib/hisse/bicim';
import { karVerisiOku, type KarVerisi } from '@/lib/hisse/finansal';
import { getSectorId } from '@/lib/sectors';
import { isBankSector } from '@/lib/bank-health';

export type MumDurumu = { durum: 'yukleniyor' | 'tamam' | 'hata'; mumlar: OHLCVCandle[] };

/** Kısa ad okuması: hata ≠ boş (başlıkta "şirket adı alınamadı"). */
export type AnalizDurumu = { durum: 'yukleniyor' | 'tamam' | 'hata'; veri: HisseAnalizResponse | null };

function peerMi(x: unknown): x is PeerDegerleme {
  const p = x as PeerDegerleme | null;
  return !!p && typeof p === 'object' && !!p.pe && !!p.pb && typeof p.reliable === 'boolean' && typeof p.count === 'number';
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

  const [analiz, setAnaliz] = useState<AnalizDurumu>({ durum: 'yukleniyor', veri: null });
  const [mtf, setMtf] = useState<PanelDurumu<MtfResponse>>({ tur: 'yukleniyor' });
  const [peer, setPeer] = useState<PeerDurumu>({ durum: 'yukleniyor', veri: null });
  const [kar, setKar] = useState<KarVerisi>({ durum: 'yukleniyor' });

  useEffect(() => {
    let iptal = false;
    setAnaliz({ durum: 'yukleniyor', veri: null });
    fetch(`/api/hisse-analiz?symbol=${encodeURIComponent(sembol)}&timeframe=1d`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<HisseAnalizResponse>;
      })
      .then((d) => { if (!iptal) setAnaliz({ durum: 'tamam', veri: d }); })
      .catch((e: unknown) => { uyar('kısa ad')(e); if (!iptal) setAnaliz({ durum: 'hata', veri: null }); });
    return () => { iptal = true; };
  }, [sembol]);

  useEffect(() => {
    // Banka/finansta İş Yatırım sanayi tablosu yok; Finansal sekmesi bank-health okur.
    if (isBankSector(getSectorId(sembol))) { setKar({ durum: 'tamam' }); return; }
    let iptal = false;
    setKar({ durum: 'yukleniyor' });
    fetch(`/api/earnings-quality?symbol=${encodeURIComponent(sembol)}`)
      .then(karVerisiOku)
      .then((d) => { if (!iptal) setKar(d); })
      .catch((e: unknown) => { uyar('kâr verisi')(e); if (!iptal) setKar({ durum: 'hata' }); });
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
    setPeer({ durum: 'yukleniyor', veri: null });
    fetch(`/api/peer-valuation?symbol=${encodeURIComponent(sembol)}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ available?: boolean; peer?: unknown }>;
      })
      .then((d) => {
        if (iptal) return;
        // available:false = ortanca henüz hesaplanmadı (boş, hata değil).
        setPeer(d?.available && peerMi(d.peer) ? { durum: 'tamam', veri: d.peer } : { durum: 'yok', veri: null });
      })
      .catch((e: unknown) => { uyar('sektör değerlemesi')(e); if (!iptal) setPeer({ durum: 'hata', veri: null }); });
    return () => { iptal = true; };
  }, [sembol]);

  const grafikMum: MumDurumu = ayri ? aralikMum : gunluk;
  return { gunluk, grafikMum, endeks, analiz, mtf, peer, kar };
}
