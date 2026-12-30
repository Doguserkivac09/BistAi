import { degisimYonu } from '@/lib/bicim-cekirdek';
import { gunAy } from '@/lib/portfoy-ozet';
import { PORTFOY_ARALIKLARI, type AralikGorunumu, type PortfoyAraligi } from '@/lib/portfoy-aralik';
import { Degisim } from '@/components/new/k2/Degisim';
import { Sparkline } from '@/components/new/k2/Sparkline';
import { Dipnot } from '@/components/new/k2/ortak';

/**
 * Portföy değer kartının grafik parçaları (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz B madde 3, kabul 13):
 * eğri (K2 sparkline; alış günleri nokta işaretli), yalnız verisi olan aralık hapları (1H, 1A) ve grafik altı notlar.
 * Eğri bugünkü lotların geçmiş kapanışlarla çarpımıdır: geçmiş alım/satım yansımaz, aralıkta alınmış pozisyonun alım
 * öncesi değeri varsayımsaldır (notta yazılı). Aralık değişimi grafiğin ilk ve son noktasından (D36); maliyete göre
 * getiriden ayrı etiketlenir. Hesap: lib/portfoy-aralik.ts. Yalnız `k2-*` token'ları.
 */

export function PortfoyEgrisi({ gorunum, genislik = 112, yukseklik = 44 }: { gorunum: AralikGorunumu; genislik?: number; yukseklik?: number }) {
  return (
    <Sparkline
      degerler={gorunum.seri.map((p) => p.deger)}
      genislik={genislik}
      yukseklik={yukseklik}
      yon={degisimYonu(gorunum.degisim)}
      isaretler={gorunum.alim.isaretler}
      className="shrink-0"
    />
  );
}

export function AralikHaplari({ gorunum, onSec }: { gorunum: AralikGorunumu; onSec: (a: PortfoyAraligi) => void }) {
  if (gorunum.araliklar.length === 0) return null;
  return (
    <div role="group" aria-label="Grafik aralığı" className="mt-3 flex items-center gap-2">
      {PORTFOY_ARALIKLARI.filter((a) => gorunum.araliklar.includes(a.key)).map((a) => {
        const secili = a.key === gorunum.secili;
        return (
          <button
            key={a.key}
            type="button"
            data-aralik={a.key}
            aria-pressed={secili}
            aria-label={`${a.key}: ${a.ad}`}
            onClick={() => onSec(a.key)}
            className={`flex h-[27px] min-w-[52px] items-center justify-center rounded-full px-3 text-[14px] tabular-nums transition-colors ${
              secili
                ? 'border border-k2-vurgu/80 bg-k2-aralik font-semibold text-k2-ink shadow-[0_0_14px_-3px_rgb(var(--k2-vurgu)/0.75)]'
                : 'border border-k2-kenar font-medium text-k2-t2 hover:text-k2-ink'
            }`}
          >
            {a.key}
          </button>
        );
      })}
    </div>
  );
}

export function AralikNotlari({ gorunum }: { gorunum: AralikGorunumu }) {
  const ilk = gorunum.seri[0]!.tarih;
  const son = gorunum.seri[gorunum.seri.length - 1]!.tarih;
  const n = gorunum.alim.sayi;
  return (
    <div className="mt-2">
      <p className="text-[13px] text-k2-t2">
        {gorunum.secili ?? 'Grafik'} değişimi <Degisim deger={gorunum.degisim} renkli className="font-semibold" />{' '}
        <span className="text-k2-t3">· {gunAy(ilk)} → {gunAy(son)}, grafiğin ilk ve son noktası</span>
      </p>
      <Dipnot className="mt-0.5">{gorunum.seyirNotu}</Dipnot>
      {n > 0 && (
        <Dipnot className="mt-0.5">
          {n} pozisyon bu aralıkta alındı; alım öncesi fiyatlar varsayımsaldır
          {gorunum.alim.isaretler.length > 0 && <span> (eğrideki nokta: alış günü)</span>}
        </Dipnot>
      )}
    </div>
  );
}
