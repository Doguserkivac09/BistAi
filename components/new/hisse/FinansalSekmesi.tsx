'use client';

/**
 * K2 "Finansal" sekmesi (spec "F"): net kâr (tutar, yıllık değişim; çeyreklik satır TMS-29 nedeniyle yok), satışlar, nakit akışı,
 * temel oranlar ve sektör emsalleri (sembol sırasıyla). İş Yatırım kâr verisi (`/api/earnings-quality`)
 * ekrandan gelir (özet de kullanır); banka/finansta `/api/bank-health` sekme açılınca okunur. Satır kuralları
 * saf: `lib/hisse/finansal.ts` (olmayan kalem "veri yok", hata "şu an alınamadı", evren dışı ortak metin).
 * "Ucuz/pahalı", skor ve "Sağlıklı/Zayıf" etiketi YOK (İ1, dürüstlük envanteri Hisse Detay Temel).
 */

import { useEffect, useState } from 'react';
import type { OHLCVCandle } from '@/types';
import type { YahooFundamentals } from '@/lib/yahoo-fundamentals';
import { getSector, getSectorId, SECTOR_REPRESENTATIVES } from '@/lib/sectors';
import { isBankSector } from '@/lib/bank-health';
import { panelYanitiOku } from '@/lib/panel-yaniti';
import { finansalKartlar, ALINAMADI, BANKADA_YOK, type BankaVerisi, type FinansalKart, type KarVerisi } from '@/lib/hisse/finansal';
import { buyukSayi, oranMetni, ortancaMetni, yonSinifi, yuzdeIsaretli, yuzdeMetni, VERI_YOK, type PeerDurumu } from '@/lib/hisse/bicim';
import { Kart, KartBasligi, BilgiSatiri, Dipnot, DurumKarti } from '@/components/new/k2/ortak';

interface BankaYaniti {
  available: boolean;
  lastQuarter?: string | null;
  metrics?: { netIncomeGrowthPct: number | null } | null;
}

const DURUM_METNI = new Set([VERI_YOK, ALINAMADI, BANKADA_YOK, '…', 'yüzde hesaplanmadı']);
const uyar = (ad: string, e: unknown) => console.warn(`[HisseDetay] ${ad} okunamadı:`, e instanceof Error ? e.message : e);

function useBankaVerisi(sembol: string, banka: boolean): BankaVerisi {
  const [v, setV] = useState<BankaVerisi>({ durum: 'yukleniyor', netKarYoYPct: null, sonCeyrek: null });
  useEffect(() => {
    if (!banka) return;
    let iptal = false;
    fetch(`/api/bank-health?symbol=${encodeURIComponent(sembol)}`)
      .then((r) => panelYanitiOku<BankaYaniti>(r, (d): d is BankaYaniti => !!d && typeof d === 'object' && 'available' in d))
      .then((d) => {
        if (iptal) return;
        if (d.tur === 'tamam') setV({ durum: 'tamam', netKarYoYPct: d.veri.metrics?.netIncomeGrowthPct ?? null, sonCeyrek: d.veri.lastQuarter ?? null });
        else setV({ durum: d.tur === 'evren_disi' ? 'evren_disi' : 'hata', netKarYoYPct: null, sonCeyrek: null });
      })
      .catch((e: unknown) => { uyar('banka verisi', e); if (!iptal) setV({ durum: 'hata', netKarYoYPct: null, sonCeyrek: null }); });
    return () => { iptal = true; };
  }, [sembol, banka]);
  return v;
}

export interface Emsal { sembol: string; perf20d: number | null; hata?: boolean }

/** Emsaller sembol sırasıyla (nötr): getiriye göre sıralama "kazanan" iması taşır. */
export function emsalSirala(e: readonly Emsal[]): Emsal[] {
  return [...e].sort((a, b) => a.sembol.localeCompare(b.sembol, 'tr'));
}

function useEmsaller(sembol: string): Emsal[] | null {
  const [e, setE] = useState<Emsal[] | null>(null);
  useEffect(() => {
    const reps = SECTOR_REPRESENTATIVES[getSectorId(sembol)];
    if (!reps || reps.length === 0) { setE([]); return; }
    const liste = [sembol, ...reps.filter((s) => s !== sembol)].slice(0, 5);
    let iptal = false;
    void Promise.allSettled(
      liste.map(async (s): Promise<Emsal> => {
        const r = await fetch(`/api/ohlcv?symbol=${encodeURIComponent(s)}&days=30`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const { candles = [] } = (await r.json()) as { candles?: OHLCVCandle[] };
        const td = candles.filter((c) => (c.volume ?? 0) > 0);
        if (td.length < 21) return { sembol: s, perf20d: null };
        const son = td[td.length - 1]!.close, taban = td[td.length - 21]!.close;
        return { sembol: s, perf20d: taban === 0 ? null : ((son - taban) / taban) * 100 };
      }),
    ).then((sonuc) => {
      if (iptal) return;
      sonuc.forEach((x, i) => { if (x.status === 'rejected') uyar(`emsal ${liste[i]}`, x.reason); });
      // Hata ≠ boş (M4): okunamayan emsal "alınamadı", kısa seri "veri yok".
      setE(sonuc.map((x, i) => (x.status === 'fulfilled' ? x.value : { sembol: liste[i]!, perf20d: null, hata: true })));
    });
    return () => { iptal = true; };
  }, [sembol]);
  return e;
}

/** Net kâr · Satışlar · Nakit akışı kartları (saf görünüm; test bunu çizer). */
export function FinansalKartlarGorunum({ kartlar }: { kartlar: readonly FinansalKart[] }) {
  return (
    <>
      {kartlar.map((k) => (
        <Kart key={k.baslik}>
          <KartBasligi>{k.baslik}</KartBasligi>
          {k.satirlar.map((s) => (
            <BilgiSatiri key={s.etiket} etiket={s.etiket} alt={s.dipnot} deger={s.deger} degerSinifi={DURUM_METNI.has(s.deger) ? 'font-medium text-k2-t2' : 'text-k2-ink'} />
          ))}
          {k.uyari && <p className="mt-2 text-[12.5px] text-k2-t2">{k.uyari}</p>}
          <Dipnot className="mt-2">Kaynak: {k.kaynak}</Dipnot>
        </Kart>
      ))}
    </>
  );
}

export function FinansalSekmesi({ sembol, kar, fund, fundMesaji, peer }: {
  sembol: string;
  /** İş Yatırım kâr verisi (ekran bir kez okur; özet de kullanır). */
  kar: KarVerisi;
  fund: YahooFundamentals | null;
  fundMesaji: string | null;
  peer: PeerDurumu;
}) {
  const banka = isBankSector(getSectorId(sembol));
  const bankaV = useBankaVerisi(sembol, banka);
  const emsaller = useEmsaller(sembol);
  const kartlar = finansalKartlar({ kar, fund, banka: banka ? bankaV : false });

  return (
    <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
      <FinansalKartlarGorunum kartlar={kartlar} />

      {fundMesaji ? (
        <DurumKarti>{fundMesaji}</DurumKarti>
      ) : (
        <Kart>
          <KartBasligi>Temel oranlar</KartBasligi>
          <BilgiSatiri etiket="Piyasa değeri" deger={buyukSayi(fund?.marketCap, '₺')} />
          <BilgiSatiri etiket="F/K" deger={oranMetni(fund?.peRatio)} alt={ortancaMetni(peer, 'pe') ?? undefined} />
          <BilgiSatiri etiket="PD/DD" deger={oranMetni(fund?.priceToBook)} alt={ortancaMetni(peer, 'pb') ?? undefined} />
          <BilgiSatiri etiket="Net kâr marjı" deger={yuzdeMetni(fund?.profitMargin)} />
          <BilgiSatiri etiket="Özsermaye kârlılığı (ROE)" deger={yuzdeMetni(fund?.returnOnEquity)} />
          <BilgiSatiri etiket="Temettü verimi" deger={yuzdeMetni(fund?.dividendYield)} />
          <Dipnot className="mt-2">Kaynak: Yahoo Finance; sektör ortancası haftalık hesaplanır, yalnız en az 5 emsal varken yazılır.</Dipnot>
        </Kart>
      )}

      <Kart>
        <KartBasligi ek="son 20 işlem günü">Sektör emsalleri</KartBasligi>
        <div className="-mt-1 mb-1 text-[12px] text-k2-t3">{getSector(sembol).name}</div>
        {emsaller === null ? (
          <div className="animate-pulse space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-7 rounded-[8px] bg-k2-ink/5" />)}</div>
        ) : emsaller.length === 0 ? (
          <p className="text-[13px] text-k2-t2">Bu sektör için emsal listesi yok.</p>
        ) : (
          emsalSirala(emsaller).map((p) => (
            <BilgiSatiri
              key={p.sembol}
              etiket={<span className={p.sembol === sembol ? 'font-semibold text-k2-ink' : ''}>{p.sembol}{p.sembol === sembol ? ' · bu hisse' : ''}</span>}
              deger={p.hata ? ALINAMADI : p.perf20d == null ? VERI_YOK : yuzdeIsaretli(p.perf20d, 1)}
              degerSinifi={p.perf20d == null ? 'font-medium text-k2-t2' : yonSinifi(p.perf20d, 1)}
            />
          ))
        )}
      </Kart>
    </div>
  );
}
