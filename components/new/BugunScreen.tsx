'use client';

/**
 * "Bugün" ekranı — K1 dili (docs/specs/2026-12-27-tasarim-k1.md Faz 2; kullanıcı kararı 2
 * "C seçeneği": bloklar kalır ama kısa, ilk 3 + "Tümü →"; onaylı görsel
 * docs/tasarim/2026-12-k1/01-bugun-c.png, rakamlar temsili).
 *
 * Tek okuma sütunu (≤ 760px). Sıra: başlık (`buildSummary` cümleleri; ilk cümle h1) → Portföyün
 * (oturumlu + pozisyon varsa) → Takip listen → Gözlemler → Piyasada bugün (hacmi olağandışı
 * artanlar · en çok işlem görenler · sektörler bugün · gündemden) → Yaklaşan bilançolar → feragat.
 *
 * ⚠️ HÜKÜM YOK: her satır ölçülen olguyu yazar (İ1, İ7). Akıllı para renk noktası kalktı (spec
 * Faz 2). Bakımdaki/gizli özellikler (Fırsatlar, AI Portföyleri) burada hiç istenmez ve görünmez.
 * "Takvim" bloğu YOK (spec "Veri kaynağı gerekir"); yerine Yaklaşan bilançolar.
 *
 * Veri (her uç ayrı durum; hata ≠ boş): /api/bugun (tarama blokları + özet) · /api/portfolyo ve
 * /api/watchlist (401 → oturum yok, blok gizli) · /api/ohlcv/toplu (`topluKapanisGetir`: portföy
 * değeri + takip listesinin ilk 3'ü için tek toplu istek) · /api/haber (gündem).
 * Hesaplar saf modülde: `lib/bugun/gorunum.ts`.
 */

import { useEffect, useMemo, useState } from 'react';
import type { Gozlem, HacimOlcumu, SatirHacim, SatirIslem, SektorGunluk, YaklasanBilanco } from '@/lib/bugun-ozet';
import { borsaDurumu } from '@/lib/bugun-ozet';
import { taramaDurumu } from '@/lib/bugun/zaman';
import type { HaberItem } from '@/app/api/haber/route';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { topluKapanisGetir, type TopluKapanisSonucu } from '@/lib/toplu-kapanis';
import {
  baslikVeOzet, bugunPortfoyKarti, bugunUstSatiri, eskiVeriGunu, takipSatirlari, taramaNotu, type BugunPozisyon,
} from '@/lib/bugun/gorunum';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import YasalFeragat from '@/components/new/YasalFeragat';
import { SayfaBasligi } from '@/components/new/k1/SayfaBasligi';
import { PortfoyBolumu } from './bugun/PortfoyBolumu';
import { TakipBolumu } from './bugun/TakipBolumu';
import { GozlemlerBolumu, BilancolarBolumu } from './bugun/GozlemBolumleri';
import { PiyasadaBugun } from './bugun/PiyasadaBugun';

interface BugunResp {
  asOf: string | null;
  /** Taramadaki verinin günü (son mum; YYYY-MM-DD, İstanbul) — tarama günü değil (D37). */
  veriGunu: string | null;
  highlights: Gozlem[];
  hacimliler?: SatirHacim[];
  traded: SatirIslem[];
  sectors: SektorGunluk[];
  summary: string | null;
  summaryParts?: string[];
  /** null: bilanço verisi okunamadı (hata ≠ boş). */
  earnings: YaklasanBilanco[] | null;
  earningsDurum?: 'hazir' | 'hazirlanmadi' | 'hata';
  /** D38: yarım gün / ölçülemeyen hacim katı. */
  hacimOlcumu?: HacimOlcumu;
}

/** Kişisel uç durumu: 'yok' = oturum yok (401) → blok gizli. */
type KisiselDurum = 'yukleniyor' | 'yok' | 'hata' | 'hazir';

async function getir<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

/** Oturum gerektiren uç: 401 → null (oturum yok), diğer hata → fırlatır. */
async function kisiselGetir<T>(url: string): Promise<T[] | null> {
  const r = await fetch(url);
  if (r.status === 401) return null;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j: unknown = await r.json();
  if (!Array.isArray(j)) throw new Error('beklenmeyen yanıt');
  return j as T[];
}

const kayit = (uc: string) => (e: unknown) =>
  console.error(`[bugun] ${uc} okunamadı`, e instanceof Error ? e.message : 'bilinmeyen');

export function BugunScreen() {
  // Tarih, borsa durumu ve göreli zamanlar bu ana göre; yalnız istemcide (hydration uyuşmazlığı olmasın).
  const [an, setAn] = useState<Date | null>(null);
  const [ozet, setOzet] = useState<{ durum: SeritDurumu; veri: BugunResp | null }>({ durum: 'yukleniyor', veri: null });
  const [haber, setHaber] = useState<{ durum: SeritDurumu; liste: HaberItem[] }>({ durum: 'yukleniyor', liste: [] });
  const [portfoy, setPortfoy] = useState<{ durum: KisiselDurum; liste: BugunPozisyon[] }>({ durum: 'yukleniyor', liste: [] });
  const [takip, setTakip] = useState<{ durum: KisiselDurum; liste: string[] }>({ durum: 'yukleniyor', liste: [] });
  const [fiyat, setFiyat] = useState<TopluKapanisSonucu | null>(null);

  useEffect(() => {
    setAn(new Date());
    const t = setInterval(() => setAn(new Date()), 60_000);

    getir<BugunResp>('/api/bugun')
      .then((v) => setOzet({ durum: 'hazir', veri: v }))
      .catch((e: unknown) => { kayit('/api/bugun')(e); setOzet({ durum: 'hata', veri: null }); });
    getir<{ haberler?: HaberItem[] }>('/api/haber')
      .then((v) => setHaber({ durum: 'hazir', liste: v.haberler ?? [] }))
      .catch((e: unknown) => { kayit('/api/haber')(e); setHaber({ durum: 'hata', liste: [] }); });

    // Portföy ve takip listesi ayrı durum taşır; fiyatlar ikisinin sembolleri için TEK toplu istekte.
    const pf = kisiselGetir<BugunPozisyon>('/api/portfolyo')
      .then((l) => { setPortfoy(l ? { durum: 'hazir', liste: l } : { durum: 'yok', liste: [] }); return l ?? []; })
      .catch((e: unknown) => { kayit('/api/portfolyo')(e); setPortfoy({ durum: 'hata', liste: [] }); return [] as BugunPozisyon[]; });
    const wl = kisiselGetir<{ sembol: string }>('/api/watchlist')
      .then((l) => { const s = (l ?? []).map((x) => x.sembol); setTakip(l ? { durum: 'hazir', liste: s } : { durum: 'yok', liste: [] }); return s; })
      .catch((e: unknown) => { kayit('/api/watchlist')(e); setTakip({ durum: 'hata', liste: [] }); return [] as string[]; });
    void Promise.all([pf, wl]).then(async ([pozisyonlar, semboller]) => {
      const istenen = [...pozisyonlar.map((p) => p.sembol), ...semboller.slice(0, 3)];
      if (istenen.length === 0) return;
      setFiyat(await topluKapanisGetir(istenen));
    });

    return () => clearInterval(t);
  }, []);

  const veri = ozet.veri;
  const { baslik, ozet: ozetCumlesi } = baslikVeOzet(veri?.summaryParts, veri?.summary ?? null);
  const ust = an ? bugunUstSatiri(an, borsaDurumu(an).etiket, eskiVeriGunu(veri?.veriGunu ?? null, an)) : 'Bugün';

  const kart = useMemo(
    () => (fiyat && portfoy.liste.length > 0 ? bugunPortfoyKarti(portfoy.liste, fiyat) : null),
    [fiyat, portfoy.liste],
  );
  const takipSatir = useMemo(
    () => (fiyat ? takipSatirlari(takip.liste, fiyat.seriler, fiyat.alindi) : []),
    [fiyat, takip.liste],
  );
  const notu = an ? taramaNotu(veri?.asOf ?? null, veri?.veriGunu ?? null, an) : null;
  const tarama = taramaDurumu(veri?.asOf ?? null, veri?.veriGunu ?? null);
  const portfoyGoster = portfoy.durum === 'hata' || (portfoy.durum === 'hazir' && portfoy.liste.length > 0 && fiyat != null);
  const takipHazir = takip.durum === 'hazir' && (takip.liste.length === 0 || fiyat != null);

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 pb-10 text-[15px] leading-[1.55] text-k1-govde">
      <SayfaBasligi ust={ust} baslik={ozet.durum === 'yukleniyor' ? 'Bugün' : baslik} ozet={ozetCumlesi} />
      <p className="text-[15px] leading-[1.55] text-k1-t2">{K1_METINLERI.bugun.gozlemCercevesi}</p>

      {portfoyGoster && <PortfoyBolumu durum={portfoy.durum === 'hata' ? 'hata' : 'hazir'} kart={kart} />}
      {(takip.durum === 'hata' || takipHazir) && (
        <TakipBolumu durum={takip.durum === 'hata' ? 'hata' : 'hazir'} satirlar={takipSatir} toplam={takip.liste.length} />
      )}

      <GozlemlerBolumu
        durum={ozet.durum}
        gozlemler={veri?.highlights ?? []}
        tazelik={notu}
        tarama={tarama}
        hacimOlcumu={veri?.hacimOlcumu ?? 'olculdu'}
      />

      <PiyasadaBugun
        durum={ozet.durum}
        hacimliler={veri ? (veri.hacimliler ?? null) : []}
        traded={veri?.traded ?? []}
        sectors={veri?.sectors ?? []}
        haberDurumu={an ? haber.durum : 'yukleniyor'}
        haberler={haber.liste}
        an={an ?? new Date(0)}
        hacimOlcumu={veri?.hacimOlcumu ?? 'olculdu'}
        tazelik={notu}
        tarama={tarama}
      />

      <BilancolarBolumu durum={ozet.durum} bilancolar={veri ? (veri.earnings ?? null) : []} bilancoDurum={veri?.earningsDurum ?? 'hazir'} />

      <YasalFeragat gorunum="k1" className="mt-10 border-t border-k1-cizgi pt-5" />
    </div>
  );
}

export default BugunScreen;
