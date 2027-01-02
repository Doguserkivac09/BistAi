import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import type { OHLCVCandle } from '@/types';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { sayiMetni } from '@/lib/k1-bicim';
import { alanYolu, sparkYolu } from '@/lib/grafik/yol';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import {
  KUTU_ADLARI, VARSAYILAN_ARALIK, ZAMAN_ARALIKLARI, zamanBasligi, zamanCizelgesiGorunumu, type ZamanAraligi, type ZamanGorunumu,
} from '@/lib/bugun/zaman-cizelgesi';
import { Degisim } from '@/components/new/k2/Degisim';

/**
 * Bugün masaüstü — BIST 100 zaman çizelgesi (docs/specs/2027-01-02-bugun-sinematik-akis.md Faz A kabul 4–7, S-3).
 * Kahramanın altında; sekmeler 1G · 1H · 1A · 6A · 1Y, varsayılan 1G. Veri `BugunScreen`'den gelir (1G = A1'in 15 dk
 * serisi, diğerleri endeks kutularının günlük serisi): bu bileşen istek atmaz, sekme değişimi yalnız dilimi değiştirir.
 *
 * Her aralıkta: dönem kutuları (taban · en yüksek kapanış · en düşük kapanış · değişim, aynı tipografi — İ4), ölçek (en düşük / orta /
 * en yüksek) görünür, "Son veri" noktası + dikey kesikli çizgi + tarih/saatli kutu; bayatsa "bayat". Haber işareti ve
 * efsanesi yok (Faz B), AI baloncuğu yok (Faz C). Hesaplar `lib/bugun/zaman-cizelgesi.ts`; görünüm K2 token'larıyla.
 */

type Mumlar = { durum: SeritDurumu; mumlar: OHLCVCandle[] };

const KUTU_DEGER = 'mt-1 text-[17px] font-medium leading-none tracking-[-0.01em] tabular-nums text-k2-ink';
const KUTU_ETIKET = 'text-[11px] font-semibold uppercase tracking-[0.14em] text-k2-t3';
const yuzde = (i: number, n: number) => (n > 1 ? (i / (n - 1)) * 100 : 0);

function DonemKutusu({ etiket, children, not }: { etiket: string; children: React.ReactNode; not?: string | null }) {
  return (
    <div className="min-w-[112px] text-right">
      <p className={KUTU_ETIKET}>{etiket}</p>
      <p className={KUTU_DEGER}>{children}</p>
      {not ? <p className="mt-1 max-w-[220px] text-[11px] leading-[1.35] text-k2-t3">{not}</p> : null}
    </div>
  );
}

function Grafik({ g }: { g: ZamanGorunumu }) {
  const id = `zc-${useId().replace(/:/g, '')}`;
  const { degerler, olcek, sonVeri } = g;
  if (!olcek) return null;
  const n = degerler.length;
  const boyut = { genislik: 1000, yukseklik: 300, pay: 0 };
  const aralik = olcek.yuksek - olcek.dusuk;
  const y = (v: number) => (aralik === 0 ? 50 : (1 - (v - olcek.dusuk) / aralik) * 100);
  const ondalik = aralik < 20 ? 2 : 0;
  const cizgiler = [olcek.yuksek, (olcek.yuksek + olcek.dusuk) / 2, olcek.dusuk];
  const son = sonVeri ? { x: yuzde(sonVeri.noktaIndeks, n), y: y(degerler[sonVeri.noktaIndeks]!) } : null;
  return (
    <div className="relative mt-4 h-[360px]">
      <div className="absolute bottom-9 left-[76px] right-[264px] top-3">
        {/* Ölçek: serinin en yüksek, orta ve en düşük değeri (çizgi esnek ölçekte; etiketler gerçek değer). */}
        <div
          data-olcek=""
          role="img"
          aria-label={`BIST 100 grafik ölçeği: en düşük ${sayiMetni(olcek.dusuk, 2)}, orta ${sayiMetni(cizgiler[1]!, 2)}, en yüksek ${sayiMetni(olcek.yuksek, 2)}`}
        >
          {cizgiler.map((v, i) => (
            <div key={i} className="absolute left-0 right-0 border-t border-k2-cizgi" style={{ top: `${y(v)}%` }}>
              <span className="absolute right-full mr-3 -translate-y-1/2 text-[11px] tabular-nums text-k2-t3">{sayiMetni(v, ondalik)}</span>
            </div>
          ))}
        </div>
        <svg viewBox="0 0 1000 300" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible text-k2-vurgu" aria-hidden focusable="false">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.3} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={alanYolu(degerler, boyut)} fill={`url(#${id})`} stroke="none" />
          <path d={sparkYolu(degerler, boyut)} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <div aria-hidden className="absolute left-0 right-0 top-full border-t border-k2-kenar" />
        {g.xEtiketleri.map((e) => (
          <span key={e.i} className="absolute top-full mt-2 -translate-x-1/2 whitespace-nowrap text-[11px] tabular-nums text-k2-t3" style={{ left: `${yuzde(e.i, n)}%` }}>
            {e.metin}
          </span>
        ))}
        {son && sonVeri && (
          <>
            <div aria-hidden className="absolute bottom-0 top-0 border-l border-dashed border-k2-vurgu-acik/70" style={{ left: `${son.x}%` }} />
            <span
              aria-hidden
              className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-k2-ink ring-4 ring-k2-vurgu/40"
              style={{ left: `${son.x}%`, top: `${son.y}%` }}
            />
            <div
              data-son-veri={sonVeri.bayat ? 'bayat' : 'taze'}
              className="absolute w-[232px] -translate-y-1/2 rounded-[12px] border border-k2-vurgu/40 bg-k2-zemin/90 px-4 py-3"
              style={{ left: `calc(${son.x}% + 18px)`, top: `${Math.min(Math.max(son.y, 14), 86)}%` }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-k2-vurgu-acik">Son veri</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
                <span className="text-[17px] font-semibold text-k2-ink">Son: {sayiMetni(sonVeri.deger, 2)}</span>
                <span className="text-[12px] text-k2-t2">· {sonVeri.zaman}</span>
              </p>
              {sonVeri.bayat && <p data-bayat="" className="mt-1 text-[17px] font-semibold text-k2-sari">bayat</p>}
              {sonVeri.not && <p data-seri-notu="" className="mt-1 text-[12px] font-semibold text-k2-sari">{sonVeri.not}</p>}
              {sonVeri.noktaEtiketi && <p className="mt-1.5 text-[11px] leading-[1.35] text-k2-t3">nokta: {sonVeri.noktaEtiketi}</p>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Seçili aralığın paneli (başlık + dönem kutuları + grafik + notlar); durumlar ayrı metin taşır (hata ≠ boş). */
export function ZamanPaneli({ gorunum: g, id, etiketId }: { gorunum: ZamanGorunumu; id?: string; etiketId?: string }) {
  return (
    <div role="tabpanel" id={id} aria-labelledby={etiketId} tabIndex={0} data-zaman-panel={g.aralik}>
      {g.durum === 'yukleniyor' ? (
        <div aria-hidden className="mt-4 h-[420px] animate-pulse rounded-[14px] bg-k2-zemin/40" />
      ) : g.durum === 'hata' ? (
        <p className="py-24 text-center text-[16px] text-k2-t2">
          BIST 100 {g.aralik === '1G' ? 'gün içi (15 dk)' : 'günlük'} serisi şu an alınamadı.
        </p>
      ) : g.durum === 'yok' || !g.kutular ? (
        <p className="py-24 text-center text-[16px] text-k2-t2">Bu aralık için yeterli veri yok.</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-k2-t2">{g.ust}</p>
              {g.baslik && <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.01em] text-k2-ink">{g.baslik}</p>}
            </div>
            <div className="flex flex-wrap items-start justify-end gap-x-8 gap-y-3">
              <DonemKutusu etiket={g.kutular.tabanAdi} not={g.kutular.tabanNotu}>
                {g.kutular.taban != null ? sayiMetni(g.kutular.taban, 2) : '—'}
              </DonemKutusu>
              <DonemKutusu etiket={KUTU_ADLARI.yuksek}>{sayiMetni(g.kutular.yuksek, 2)}</DonemKutusu>
              <DonemKutusu etiket={KUTU_ADLARI.dusuk}>{sayiMetni(g.kutular.dusuk, 2)}</DonemKutusu>
              <DonemKutusu etiket="Değişim" not={g.kutular.degisimNotu}>
                <Degisim deger={g.kutular.degisim} renkli ok={false} className="" />
              </DonemKutusu>
            </div>
          </div>
          <Grafik g={g} />
          <p className="mt-1 text-[12px] leading-[1.5] text-k2-t3">
            {[g.ucNotu, g.kapsamNotu, 'Kaynak: Yahoo · gecikmeli olabilir'].filter(Boolean).join(' · ')}
          </p>
        </>
      )}
    </div>
  );
}

export function ZamanCizelgesi({ gunluk, gunIci, alindi, bayat, tazelik }: {
  /** XU100 günlük mumları (`days=365`, endeks kutularıyla aynı istek). */
  gunluk: Mumlar;
  /** XU100 15 dk mumları (A1, kahramanla aynı istek). */
  gunIci: Mumlar;
  /** Günlük verinin alındığı an (seans içi / kapanış metni). */
  alindi: Date | null;
  /** Kahramanın bayatlık kararı. */
  bayat: boolean;
  /** Kahramanın tazelik satırı ("22 Ara kapanışı · Yahoo · gecikmeli olabilir"). */
  tazelik: string | null;
}) {
  const [aralik, setAralik] = useState<ZamanAraligi>(VARSAYILAN_ARALIK);
  const kok = useId().replace(/:/g, '');
  const gorunum = useMemo(() => zamanCizelgesiGorunumu({ aralik, gunluk, gunIci, alindi, bayat }), [aralik, gunluk, gunIci, alindi, bayat]);
  const baslik = zamanBasligi(aralik, gorunum.gun);
  const sekmeId = (k: ZamanAraligi) => `${kok}-sekme-${k}`;

  // Sol/sağ ok, Home/End: sekmeler arasında gezinme (WAI-ARIA tabs); seçim odakla birlikte değişir.
  const tus = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = ZAMAN_ARALIKLARI.findIndex((a) => a.key === aralik);
    const n = ZAMAN_ARALIKLARI.length;
    const hedef = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (hedef < 0) return;
    e.preventDefault();
    const k = ZAMAN_ARALIKLARI[hedef]!.key;
    setAralik(k);
    document.getElementById(sekmeId(k))?.focus();
  };

  return (
    <section aria-labelledby={`${kok}-baslik`} data-zaman-cizelgesi="" className="mb-8">
      <div className="flex flex-wrap items-end justify-between gap-6 pb-6">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.3em] text-k2-vurgu-acik">Zaman çizelgesi</p>
          <h2 id={`${kok}-baslik`} className="mt-2 text-[40px] font-light leading-[1.15] tracking-[-0.02em] text-k2-ink">
            {baslik.ince} <span className="font-bold">{baslik.kalin}</span>
          </h2>
        </div>
        <div className="text-right text-[13px] leading-[1.7] text-k2-t2">
          <p className="font-semibold text-k2-ink" title={K1_METINLERI.bugun.gozlemCercevesi}>{K1_METINLERI.bugun.gozlemNotu}</p>
          {tazelik && <p>{tazelik}</p>}
        </div>
      </div>

      <div className="rounded-[18px] border border-k2-kenar bg-k2-kart px-8 pb-5 pt-5">
        <div className="flex flex-wrap items-center gap-6">
          <div role="tablist" aria-label="Zaman aralığı" className="flex gap-1 rounded-[12px] border border-k2-kenar bg-k2-zemin/50 p-1">
            {ZAMAN_ARALIKLARI.map((a) => {
              const secili = a.key === aralik;
              return (
                <button
                  key={a.key}
                  type="button"
                  role="tab"
                  id={sekmeId(a.key)}
                  data-zaman-sekme={a.key}
                  aria-selected={secili}
                  aria-controls={`${kok}-panel`}
                  tabIndex={secili ? 0 : -1}
                  onClick={() => setAralik(a.key)}
                  onKeyDown={tus}
                  className={`rounded-[9px] px-4 py-2 text-[14px] font-semibold tabular-nums ${secili ? 'bg-k2-vurgu text-k2-ink' : 'text-k2-t2 hover:text-k2-ink'}`}
                >
                  {a.key}
                  <span className="ml-1.5 text-[11px] font-medium opacity-75">{a.kisa}</span>
                </button>
              );
            })}
          </div>
          <div className="ml-auto flex items-center gap-5 text-[12px] text-k2-t2">
            <span className="inline-flex items-center gap-2"><span aria-hidden className="h-2 w-2 rounded-full bg-k2-vurgu" />BIST 100</span>
            <span className="inline-flex items-center gap-2"><span aria-hidden className="h-2 w-2 rounded-full bg-k2-ink" />Son veri</span>
          </div>
        </div>
        <ZamanPaneli gorunum={gorunum} id={`${kok}-panel`} etiketId={sekmeId(aralik)} />
      </div>
    </section>
  );
}
