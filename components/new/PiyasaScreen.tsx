'use client';

/**
 * "Piyasa" hub ekranı (design_handoff_piyasa_hub, liquid glass). Sekmeler: Büyük resim (varsayılan) · Emtia & Döviz ·
 * Sektörler · Gündem; Dünya Gündemi ayrı sayfa (/makro/dunya). Spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b.
 *
 * Bu dosya yalnız veri durumu + sekme + kompozisyon taşır (B8, kabul 13); hesap `lib/piyasa/*`, gövdeler
 * `components/new/piyasa/*`. Sekme URL'den türetilir (`?tab=`, D1): tıklama `history.replaceState` ile adresi günceller
 * (Next 14.1+ `useSearchParams` ile senkron); AppShell'den aynı sayfaya `?tab=` bağlantısı da sekmeyi değiştirir.
 *
 * Veri (B4, D2): her uç ayrı zincir, hepsinde `r.ok` kontrolü, durum 'yukleniyor' | 'hata' | 'hazir' (hata ≠ boş):
 * /api/sectors · /api/movers · canlı /api/macro · /api/macro?history=true&days=40 (Emtia "son 20 gün" + Varlıklar) ·
 * /api/dunya-gundemi (Büyük resim ya da Emtia ilk açılışında bir kez) · /api/haber + /api/kap (Gündem; mevcut davranış).
 */

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PiyasaSekmeleri } from './PiyasaSekmeleri';
import { piyasaSekmesiCoz, type PiyasaSekme } from '@/lib/piyasa-sekmeleri';
import type { HaberItem } from '@/app/api/haber/route';
import type { KapDuyuru } from '@/lib/kap';
import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import type { MakroKayit } from '@/lib/piyasa/buyuk-resim';
import type { MacroResp, MoversResp, SectorsResp, SeritDurumu } from '@/lib/piyasa/tipler';
import { BuyukResim } from './piyasa/BuyukResim';
import { EmtiaSekmesi } from './piyasa/EmtiaSekmesi';
import { SektorlerSekmesi } from './piyasa/SektorlerSekmesi';
import { GundemSekmesi } from './piyasa/GundemSekmesi';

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

  const [sektor, setSektor] = useState<{ durum: SeritDurumu; veri: SectorsResp | null }>({ durum: 'yukleniyor', veri: null });
  const [movers, setMovers] = useState<{ durum: SeritDurumu; veri: MoversResp | null }>({ durum: 'yukleniyor', veri: null });
  const [makro, setMakro] = useState<{ durum: SeritDurumu; veri: MacroResp | null }>({ durum: 'yukleniyor', veri: null });
  const [gecmis, setGecmis] = useState<{ durum: SeritDurumu; satirlar: MakroKayit[] }>({ durum: 'yukleniyor', satirlar: [] });
  const [dunya, setDunya] = useState<{ durum: SeritDurumu; veri: DunyaOkumaYaniti | null }>({ durum: 'yukleniyor', veri: null });
  const [dunyaIstendi, setDunyaIstendi] = useState(false);
  const [gundem, setGundem] = useState<{ yukleniyor: boolean; haberler: HaberItem[]; kap: KapDuyuru[] }>({ yukleniyor: true, haberler: [], kap: [] });

  useEffect(() => {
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

  return (
    <div className="ie-ambient relative min-h-full overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-[50px] -top-[50px] h-[250px] w-[280px] blur-[24px]" style={{ background: 'radial-gradient(circle,rgba(107,111,245,0.2),rgba(107,111,245,0) 68%)' }} />
        <div className="absolute -right-[60px] -top-[30px] h-[230px] w-[280px] blur-[26px]" style={{ background: 'radial-gradient(circle,rgba(22,163,91,0.18),rgba(22,163,91,0) 66%)' }} />
      </div>

      <div className="relative px-6 py-5 lg:px-7 lg:py-[22px]">
        <h1 className="text-[25px] font-extrabold tracking-[-0.03em] text-ink lg:text-[27px]">Piyasa</h1>
        <p className="mt-0.5 text-[13px] font-medium text-t3">Büyük resim · emtia/döviz · sektörler · gündem</p>

        <PiyasaSekmeleri aktif={tab} onSec={sec} />

        <div className="mt-4">
          {tab === 'buyuk' && (
            <BuyukResim
              gecmis={gecmis}
              sektor={{
                durum: sektor.durum,
                sektorler: sektor.veri?.sectors ?? [],
                asOf: sektor.veri?.asOf ?? null,
                eksik: sektor.veri?.eksik ?? [],
                semboller: sektor.veri?.semboller ?? {},
              }}
              dunya={dunya}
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
        </div>
      </div>
    </div>
  );
}
