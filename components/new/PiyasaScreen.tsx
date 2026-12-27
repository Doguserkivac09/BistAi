'use client';

/**
 * "Piyasa" hub ekranı — K1 dili (docs/specs/2026-12-27-tasarim-k1.md Faz 1c; çerçeve `piyasa/PiyasaCercevesi`).
 * Sekmeler: Büyük resim (varsayılan) · Emtia & Döviz · Sektörler · Gündem; Dünya Gündemi ayrı sayfa (/makro/dunya).
 * Spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b.
 *
 * Bu dosya yalnız veri durumu + sekme + kompozisyon taşır (B8, kabul 13); hesap `lib/piyasa/*`, gövdeler
 * `components/new/piyasa/*`. Sekme URL'den türetilir (`?tab=`, D1): tıklama `history.replaceState` ile adresi günceller
 * (Next 14.1+ `useSearchParams` ile senkron); AppShell'den aynı sayfaya `?tab=` bağlantısı da sekmeyi değiştirir.
 *
 * Veri (B4, D2): her uç ayrı zincir, hepsinde `r.ok` kontrolü, durum 'yukleniyor' | 'hata' | 'hazir' (hata ≠ boş):
 * /api/ohlcv?symbol=XU100&days=365 (BIST 100 büyük rakam, grafik, özet cümle; 1G ayrıca `BistEndeksi` içinde) ·
 * /api/sectors · /api/movers · canlı /api/macro · /api/macro?history=true&days=40 (Emtia "son 20 gün" + Varlıklar) ·
 * /api/dunya-gundemi (Büyük resim ya da Emtia ilk açılışında bir kez) · /api/haber + /api/kap (Gündem; mevcut davranış).
 */

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { PiyasaCercevesi } from './piyasa/PiyasaCercevesi';
import { piyasaSekmesiCoz, type PiyasaSekme } from '@/lib/piyasa-sekmeleri';
import type { HaberItem } from '@/app/api/haber/route';
import type { KapDuyuru } from '@/lib/kap';
import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import type { MakroKayit } from '@/lib/piyasa/buyuk-resim';
import { endeksOzeti, endeksTazeligi } from '@/lib/piyasa/endeks';
import type { OHLCVCandle } from '@/types';
import type { MacroResp, MoversResp, SectorsResp, SeritDurumu } from '@/lib/piyasa/tipler';
import { BuyukResim } from './piyasa/BuyukResim';

// Varsayılan olmayan sekmeler ilk açıldıklarında yüklenir (First Load JS bütçesi, spec kabul 10).
const SekmeIskeleti = () => <div className="mt-6 h-[240px] animate-pulse rounded-[14px] bg-k1-fill" />;
const EmtiaSekmesi = dynamic(() => import('./piyasa/EmtiaSekmesi').then((m) => m.EmtiaSekmesi), { loading: SekmeIskeleti });
const SektorlerSekmesi = dynamic(() => import('./piyasa/SektorlerSekmesi').then((m) => m.SektorlerSekmesi), { loading: SekmeIskeleti });
const GundemSekmesi = dynamic(() => import('./piyasa/GundemSekmesi').then((m) => m.GundemSekmesi), { loading: SekmeIskeleti });

interface MacroHistResp { history?: MakroKayit[] }

/** JSON uç okuması; `r.ok` değilse hata fırlatır (500 yanıtı "veri yok" gibi görünmesin). */
async function getir<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

const kayit = (uc: string) => (e: unknown) =>
  console.error(`[piyasa] ${uc} okunamadı`, e instanceof Error ? e.message : 'bilinmeyen');

export function PiyasaScreen() {
  const tab = piyasaSekmesiCoz(useSearchParams()?.get('tab'));
  const sec = (k: PiyasaSekme) => window.history.replaceState(null, '', `?tab=${k}`);

  // Kapanış durumu, son işlem günü ve kayıt yaşı bu ana göre (açılışta bir kez).
  const [an] = useState(() => new Date());
  const [endeks, setEndeks] = useState<{ durum: SeritDurumu; mumlar: OHLCVCandle[] }>({ durum: 'yukleniyor', mumlar: [] });
  const [sektor, setSektor] = useState<{ durum: SeritDurumu; veri: SectorsResp | null }>({ durum: 'yukleniyor', veri: null });
  const [movers, setMovers] = useState<{ durum: SeritDurumu; veri: MoversResp | null }>({ durum: 'yukleniyor', veri: null });
  const [makro, setMakro] = useState<{ durum: SeritDurumu; veri: MacroResp | null }>({ durum: 'yukleniyor', veri: null });
  const [gecmis, setGecmis] = useState<{ durum: SeritDurumu; satirlar: MakroKayit[] }>({ durum: 'yukleniyor', satirlar: [] });
  const [dunya, setDunya] = useState<{ durum: SeritDurumu; veri: DunyaOkumaYaniti | null }>({ durum: 'yukleniyor', veri: null });
  const [dunyaIstendi, setDunyaIstendi] = useState(false);
  const [gundem, setGundem] = useState<{ yukleniyor: boolean; haberler: HaberItem[]; kap: KapDuyuru[] }>({ yukleniyor: true, haberler: [], kap: [] });

  useEffect(() => {
    getir<{ candles?: OHLCVCandle[] }>('/api/ohlcv?symbol=XU100&days=365')
      .then((v) => setEndeks({ durum: 'hazir', mumlar: v.candles ?? [] }))
      .catch((e: unknown) => { kayit('/api/ohlcv XU100')(e); setEndeks({ durum: 'hata', mumlar: [] }); });
    getir<SectorsResp>('/api/sectors')
      .then((v) => setSektor({ durum: 'hazir', veri: v }))
      .catch((e: unknown) => { kayit('/api/sectors')(e); setSektor({ durum: 'hata', veri: null }); });
    getir<MoversResp>('/api/movers')
      .then((v) => setMovers({ durum: 'hazir', veri: v }))
      .catch((e: unknown) => { kayit('/api/movers')(e); setMovers({ durum: 'hata', veri: null }); });
    getir<MacroResp>('/api/macro')
      .then((v) => setMakro({ durum: 'hazir', veri: v }))
      .catch((e: unknown) => { kayit('/api/macro')(e); setMakro({ durum: 'hata', veri: null }); });
    getir<MacroHistResp>('/api/macro?history=true&days=40')
      .then((v) => setGecmis({ durum: 'hazir', satirlar: v.history ?? [] }))
      .catch((e: unknown) => { kayit('/api/macro?history')(e); setGecmis({ durum: 'hata', satirlar: [] }); });

    // Gündem: mevcut davranış (biri düşerse diğeri gösterilir; hata boş liste sayılır — tembel yükleme ayrı iş).
    let bekleyen = 2;
    const bitti = () => { bekleyen -= 1; if (bekleyen === 0) setGundem((g) => ({ ...g, yukleniyor: false })); };
    getir<{ haberler?: HaberItem[] }>('/api/haber')
      .then((v) => setGundem((g) => ({ ...g, haberler: v.haberler ?? [] })))
      .catch(kayit('/api/haber'))
      .finally(bitti);
    getir<{ duyurular?: KapDuyuru[] }>('/api/kap')
      .then((v) => setGundem((g) => ({ ...g, kap: v.duyurular ?? [] })))
      .catch(kayit('/api/kap'))
      .finally(bitti);
  }, []);

  // Resmi kurum yayınları: Büyük resim ya da Emtia ilk açıldığında bir kez (iki sekme paylaşır).
  useEffect(() => {
    if ((tab !== 'buyuk' && tab !== 'emtia') || dunyaIstendi) return;
    setDunyaIstendi(true);
    getir<DunyaOkumaYaniti>('/api/dunya-gundemi')
      .then((v) => setDunya({ durum: 'hazir', veri: v }))
      .catch((e: unknown) => { kayit('/api/dunya-gundemi')(e); setDunya({ durum: 'hata', veri: null }); });
  }, [tab, dunyaIstendi]);

  const tazelik = tab === 'buyuk' && endeks.durum === 'hazir' ? endeksTazeligi(endeksOzeti(endeks.mumlar).asOfDate, an) : null;

  return (
    <PiyasaCercevesi aktif={tab} onSec={sec} tazelik={tazelik}>
      {tab === 'buyuk' && (
        <BuyukResim
          endeks={endeks}
          gecmis={gecmis}
          sektor={{
            durum: sektor.durum,
            sektorler: sektor.veri?.sectors ?? [],
            asOf: sektor.veri?.asOf ?? null,
            eksik: sektor.veri?.eksik ?? [],
            semboller: sektor.veri?.semboller ?? {},
          }}
          dunya={dunya}
          an={an}
        />
      )}
      {tab === 'emtia' && (
        <EmtiaSekmesi
          makro={makro.veri}
          makroDurumu={makro.durum}
          gecmis={gecmis.satirlar}
          gecmisDurumu={gecmis.durum}
          dunya={dunya.veri}
          dunyaDurumu={dunya.durum}
          simdi={an}
        />
      )}
      {tab === 'sektorler' && (
        <SektorlerSekmesi
          sektorDurumu={sektor.durum}
          sektorler={sektor.veri?.sectors ?? []}
          asOf={sektor.veri?.asOf ?? null}
          moversDurumu={movers.durum}
          movers={movers.veri}
        />
      )}
      {tab === 'gundem' && <GundemSekmesi haberler={gundem.haberler} kap={gundem.kap} yukleniyor={gundem.yukleniyor} />}
    </PiyasaCercevesi>
  );
}
