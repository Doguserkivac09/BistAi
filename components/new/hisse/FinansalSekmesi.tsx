'use client';

/**
 * K2 "Finansal" sekmesi (spec "F"): net kâr (tutar, yıllık ve çeyreklik değişim), satışlar, nakit akışı,
 * temel oranlar ve sektör emsalleri. Sekme açılınca okunur (uçlar değişmez): sanayide
 * `/api/earnings-quality`, banka/finansta `/api/bank-health`; temel veri ve sektör ortancası ekrandan gelir.
 * Satır kuralları saf: `lib/hisse/finansal.ts` (olmayan kalem "veri yok", hata "şu an alınamadı").
 * "Ucuz/pahalı", skor ve "Sağlıklı/Zayıf" etiketi YOK (İ1, dürüstlük envanteri Hisse Detay Temel).
 */

import { useEffect, useState } from 'react';
import type { OHLCVCandle } from '@/types';
import type { YahooFundamentals } from '@/lib/yahoo-fundamentals';
import { getSector, getSectorId, SECTOR_REPRESENTATIVES } from '@/lib/sectors';
import { isBankSector } from '@/lib/bank-health';
import { panelYanitiOku } from '@/lib/panel-yaniti';
import { sayiMetni } from '@/lib/k1-bicim';
import { finansalKartlar, ALINAMADI, BANKADA_YOK, type BankaVerisi, type KarVerisi } from '@/lib/hisse/finansal';
import { buyukSayi, yuzdeIsaretli, VERI_YOK } from '@/lib/hisse/bicim';
import { Kart, KartBasligi, BilgiSatiri, Dipnot, DurumKarti } from './ortak';
import type { PeerDegerleme } from './useHisseVerisi';

interface EqYaniti {
  applicable: boolean;
  reason?: string;
  netIncome?: number | null;
  periodBasis?: 'ttm' | 'quarter';
  lastQuarter?: string;
  bridge?: { key: string; amount: number }[];
  revenueYoY?: number | null;
  fcfConversion?: number | null;
}
interface BankaYaniti {
  available: boolean;
  lastQuarter?: string | null;
  metrics?: { netIncomeGrowthPct: number | null } | null;
}

const DURUM_METNI = new Set([VERI_YOK, ALINAMADI, BANKADA_YOK, '…']);
const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const uyar = (ad: string, e: unknown) => console.warn(`[HisseDetay] ${ad} okunamadı:`, e instanceof Error ? e.message : e);

function useKarVerisi(sembol: string, banka: boolean) {
  const [kar, setKar] = useState<KarVerisi>({ durum: 'yukleniyor' });
  const [bankaV, setBankaV] = useState<BankaVerisi>({ durum: 'yukleniyor', netKarYoYPct: null, sonCeyrek: null });
  useEffect(() => {
    let iptal = false;
    const s = encodeURIComponent(sembol);
    if (banka) {
      fetch(`/api/bank-health?symbol=${s}`)
        .then((r) => panelYanitiOku<BankaYaniti>(r, (d): d is BankaYaniti => !!d && typeof d === 'object' && 'available' in d))
        .then((d) => {
          if (iptal) return;
          if (d.tur === 'tamam') setBankaV({ durum: 'tamam', netKarYoYPct: d.veri.metrics?.netIncomeGrowthPct ?? null, sonCeyrek: d.veri.lastQuarter ?? null });
          else setBankaV({ durum: d.tur === 'evren_disi' ? 'evren_disi' : 'hata', netKarYoYPct: null, sonCeyrek: null });
        })
        .catch((e: unknown) => { uyar('banka verisi', e); if (!iptal) setBankaV({ durum: 'hata', netKarYoYPct: null, sonCeyrek: null }); });
    } else {
      fetch(`/api/earnings-quality?symbol=${s}`)
        .then((r) => panelYanitiOku<EqYaniti>(r, (d): d is EqYaniti => !!d && typeof d === 'object' && 'applicable' in d))
        .then((d) => {
          if (iptal) return;
          if (d.tur !== 'tamam') return setKar({ durum: d.tur === 'evren_disi' ? 'evren_disi' : 'hata' });
          const v = d.veri;
          setKar({
            durum: v.reason === 'error' ? 'hata' : 'tamam',
            netKar: v.netIncome ?? null,
            donem: v.periodBasis,
            sonCeyrek: v.lastQuarter ?? null,
            hasilat: v.bridge?.find((b) => b.key === 'revenue')?.amount ?? null,
            hasilatYoY: v.revenueYoY ?? null,
            fcfDonusum: v.fcfConversion ?? null,
          });
        })
        .catch((e: unknown) => { uyar('kâr verisi', e); if (!iptal) setKar({ durum: 'hata' }); });
    }
    return () => { iptal = true; };
  }, [sembol, banka]);
  return { kar, bankaV };
}

interface Emsal { sembol: string; perf20d: number | null }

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
      setE(sonuc.map((x, i) => (x.status === 'fulfilled' ? x.value : { sembol: liste[i]!, perf20d: null })));
    });
    return () => { iptal = true; };
  }, [sembol]);
  return e;
}

export function FinansalSekmesi({ sembol, fund, fundMesaji, peer }: {
  sembol: string;
  fund: YahooFundamentals | null;
  fundMesaji: string | null;
  peer: PeerDegerleme | null;
}) {
  const banka = isBankSector(getSectorId(sembol));
  const { kar, bankaV } = useKarVerisi(sembol, banka);
  const emsaller = useEmsaller(sembol);
  const kartlar = finansalKartlar({ kar, fund, banka: banka ? bankaV : false });
  const oran = (v: number | null | undefined, d = 1) => (sonlu(v) ? sayiMetni(v, d) : VERI_YOK);
  const yuzde = (v: number | null | undefined) => (sonlu(v) ? `%${sayiMetni(v * 100, 1)}` : VERI_YOK);
  const ortanca = (v: number | null | undefined) => (sonlu(v) ? `sektör ortancası ${sayiMetni(v, 1)}` : undefined);

  return (
    <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
      {kartlar.map((k) => (
        <Kart key={k.baslik}>
          <KartBasligi>{k.baslik}</KartBasligi>
          {k.satirlar.map((s) => (
            <BilgiSatiri key={s.etiket} etiket={s.etiket} alt={s.dipnot} deger={s.deger} degerSinifi={DURUM_METNI.has(s.deger) ? 'font-medium text-k2-t2' : 'text-k2-ink'} />
          ))}
          <Dipnot className="mt-2">Kaynak: {k.kaynak}</Dipnot>
        </Kart>
      ))}

      {fundMesaji ? (
        <DurumKarti>{fundMesaji}</DurumKarti>
      ) : (
        <Kart>
          <KartBasligi>Temel oranlar</KartBasligi>
          <BilgiSatiri etiket="Piyasa değeri" deger={buyukSayi(fund?.marketCap, '₺')} />
          <BilgiSatiri etiket="F/K" deger={oran(fund?.peRatio)} alt={ortanca(peer?.pe.median)} />
          <BilgiSatiri etiket="PD/DD" deger={oran(fund?.priceToBook)} alt={ortanca(peer?.pb.median)} />
          <BilgiSatiri etiket="Net kâr marjı" deger={yuzde(fund?.profitMargin)} />
          <BilgiSatiri etiket="Özsermaye kârlılığı (ROE)" deger={yuzde(fund?.returnOnEquity)} />
          <BilgiSatiri etiket="Temettü verimi" deger={yuzde(fund?.dividendYield)} />
          <Dipnot className="mt-2">Kaynak: Yahoo Finance; sektör ortancası haftalık hesaplanır.</Dipnot>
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
          [...emsaller]
            .sort((a, b) => (b.perf20d ?? -Infinity) - (a.perf20d ?? -Infinity))
            .map((p) => {
              const yon = p.perf20d == null ? 0 : Math.sign(Number(p.perf20d.toFixed(1)));
              return (
                <BilgiSatiri
                  key={p.sembol}
                  etiket={<span className={p.sembol === sembol ? 'font-semibold text-k2-ink' : ''}>{p.sembol}{p.sembol === sembol ? ' · bu hisse' : ''}</span>}
                  deger={p.perf20d == null ? VERI_YOK : yuzdeIsaretli(p.perf20d, 1)}
                  degerSinifi={yon > 0 ? 'text-k2-yesil' : yon < 0 ? 'text-k2-kirmizi' : 'text-k2-t2'}
                />
              );
            })
        )}
      </Kart>
    </div>
  );
}
