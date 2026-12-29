'use client';

/**
 * K2 "Genel" sekmesi (referans 2. telefon C–E + kısa temel veri kartları, spec "F"): fiyat grafiği,
 * istatistik kutusu, BISTAI Hisse Özeti, F/K · PD/DD · temettü · 52 hafta kutuları. F/K ve PD/DD'nin
 * yanında sektör ortancası yazar; "ucuz/pahalı" etiketi YOK (dürüstlük envanteri, Hisse Detay Temel).
 * Masaüstünde iki sütun. Alt kısım (`children`) ekranın eylemleri ve feragat.
 */

import { useEffect, useState, type ReactNode } from 'react';
import type { YahooFundamentals } from '@/lib/yahoo-fundamentals';
import { sayiMetni } from '@/lib/k1-bicim';
import { aralikKonumu } from '@/lib/hisse/ozet';
import { VERI_YOK } from '@/lib/hisse/bicim';
import { FiyatGrafigi } from './FiyatGrafigi';
import { IstatistikKutusu } from './IstatistikKutusu';
import { OzetKarti } from './OzetKarti';
import { DurumKarti } from './ortak';
import type { PeerDegerleme } from './useHisseVerisi';

type GrafikProps = Parameters<typeof FiyatGrafigi>[0];
type IstatistikProps = Parameters<typeof IstatistikKutusu>[0];

const sonlu = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function Kutucuk({ etiket, deger, alt, children }: { etiket: string; deger: string; alt?: string | null; children?: ReactNode }) {
  const yok = deger === VERI_YOK;
  return (
    <div className="rounded-[13px] border border-k2-kenar bg-k2-kart px-3.5 py-3">
      <div className="text-[12.5px] font-medium text-k2-t2">{etiket}</div>
      <div className={`mt-1 tabular-nums ${yok ? 'text-[14px] font-medium text-k2-t2' : 'text-[17px] font-semibold text-k2-ink'}`}>{deger}</div>
      {children}
      {alt && <div className="mt-0.5 text-[11.5px] leading-[1.35] text-k2-t3">{alt}</div>}
    </div>
  );
}

function TemelKutular({ fund, peer, fiyat }: { fund: YahooFundamentals | null; peer: PeerDegerleme | null; fiyat: number | null }) {
  const oran = (v: number | null | undefined) => (sonlu(v) ? sayiMetni(v, 1) : VERI_YOK);
  const ortanca = (v: number | null | undefined) => (sonlu(v) ? `sektör ortancası ${sayiMetni(v, 1)}` : null);
  const konum = aralikKonumu(fiyat, fund?.week52Low, fund?.week52High);
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Kutucuk etiket="F/K" deger={oran(fund?.peRatio)} alt={ortanca(peer?.pe.median)} />
      <Kutucuk etiket="PD/DD" deger={oran(fund?.priceToBook)} alt={ortanca(peer?.pb.median)} />
      <Kutucuk etiket="Temettü verimi" deger={sonlu(fund?.dividendYield) ? `%${sayiMetni(fund!.dividendYield * 100, 1)}` : VERI_YOK} />
      <Kutucuk
        etiket="52 hafta aralığı"
        deger={sonlu(fund?.week52Low) && sonlu(fund?.week52High) ? `${sayiMetni(fund!.week52Low, 2)}–${sayiMetni(fund!.week52High, 2)}` : VERI_YOK}
        alt={konum ? `fiyat aralığın ${konum.bolge}` : null}
      >
        {konum && (
          <div className="relative mt-2 h-[4px] rounded-full bg-k2-cizgi" aria-hidden>
            <span className="absolute top-1/2 h-[10px] w-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-k2-kart bg-k2-ink" style={{ left: `${konum.oran * 100}%` }} />
          </div>
        )}
      </Kutucuk>
    </div>
  );
}

export function GenelSekmesi({
  grafik,
  istatistik,
  ozet,
  ozetYukleniyor,
  fund,
  fundMesaji,
  peer,
  fiyat,
  children,
}: {
  grafik: GrafikProps;
  istatistik: IstatistikProps;
  ozet: readonly string[];
  ozetYukleniyor: boolean;
  fund: YahooFundamentals | null;
  /** Temel veri okunamadıysa ya da sembol liste dışındaysa tek satır (İ3). */
  fundMesaji: string | null;
  peer: PeerDegerleme | null;
  fiyat: number | null;
  children?: ReactNode;
}) {
  // Masaüstünde grafik daha yüksek (referans mobil; geniş ekranda 168 px basık kalıyordu).
  const [genis, setGenis] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const uygula = () => setGenis(mq.matches);
    uygula();
    mq.addEventListener('change', uygula);
    return () => mq.removeEventListener('change', uygula);
  }, []);
  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-7">
      <div className="min-w-0">
        <FiyatGrafigi {...grafik} yukseklik={genis ? 300 : 168} />
        <div className="mt-4">
          <IstatistikKutusu {...istatistik} />
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-3 lg:mt-0">
        <OzetKarti cumleler={ozet} yukleniyor={ozetYukleniyor} />
        {fundMesaji ? <DurumKarti>{fundMesaji}</DurumKarti> : <TemelKutular fund={fund} peer={peer} fiyat={fiyat} />}
        {children}
      </div>
    </div>
  );
}
