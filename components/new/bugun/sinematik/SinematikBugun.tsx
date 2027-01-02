import type { OHLCVCandle } from '@/types';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { borsaDurumu } from '@/lib/bugun-ozet';
import { gozlemSutunNotu, kahramanDurumSatiri, kahramanGorunumu, kahramanSerisi, uzunTarih } from '@/lib/bugun/sinematik';
import YasalFeragat from '@/components/new/YasalFeragat';
import { PiyasadaBugun } from '@/components/new/bugun/PiyasadaBugun';
import { Kahraman } from './Kahraman';
import { AltSerit } from './AltSerit';
import { ZamanCizelgesi } from './ZamanCizelgesi';

/**
 * Bugün masaüstü ağacı (≥ 1024 px; docs/specs/2027-01-02-bugun-sinematik-akis.md Faz A1). `BugunScreen` yalnız
 * `useGenisEkran() === true` iken `next/dynamic` ile yükler (mobil paketine girmez, iki ağaç aynı anda istek atmaz).
 * Veri durumu `BugunScreen`'de tek yerde; masaüstüne özel görünüm hesapları (`lib/bugun/sinematik.ts`) burada yapılır ki
 * mobil paketine girmesin.
 *
 * Sıra: tam yükseklik kahraman (piyasa nabzı) → zaman çizelgesi (A2: BIST 100 1G · 1H · 1A · 6A · 1Y; 1G kahramanın
 * 15 dk serisini, diğerleri kutuların günlük serisini paylaşır — yeni istek yok) → alt şerit (Portföy + Radarım ·
 * Gözlemler · Sektörler · Bilançolar) → "Piyasada bugün" ikinci satır (hacim · işlem · gündem; sektörler alt şeritte
 * olduğu için burada tekrar edilmez, gündem RSS'i anlık ve saklanmaz) → feragat. Haber işaretleri B'de, AI baloncuğu
 * C'de gelir.
 */
type KahramanProps = Parameters<typeof Kahraman>[0];
type AltSeritProps = Parameters<typeof AltSerit>[0];
type Mumlar = { durum: SeritDurumu; mumlar: OHLCVCandle[] };

export interface SinematikBugunProps {
  kahraman: Omit<KahramanProps, 'endeks' | 'seri' | 'tarihSatiri' | 'durumSatiri'> & {
    /** Ekran saati (istemci); null iken tarih/durum satırı yok. */
    an: Date | null;
    veriGunu: string | null;
    veriBayat: boolean;
    /** BIST 100 günlük mumları (`days=365`) ve alındığı an. */
    xu100: Mumlar;
    alindi: Date | null;
    /** BIST 100 15 dk serisi (tek kaynak `BugunScreen`). */
    gunIci: Mumlar;
  };
  altSerit: Omit<AltSeritProps, 'gozlem'> & { gozlem: Omit<AltSeritProps['gozlem'], 'not'> & { taramaNotu: string | null; veriGunu: string | null; bayat: boolean } };
  piyasa: Omit<Parameters<typeof PiyasadaBugun>[0], 'sutunlu' | 'sektorGoster' | 'gundemNotu'>;
}

export default function SinematikBugun({ kahraman, altSerit, piyasa }: SinematikBugunProps) {
  const { an, veriGunu, veriBayat, xu100, alindi, gunIci, ...kalan } = kahraman;
  const { taramaNotu, veriGunu: gozlemGunu, bayat, ...gozlem } = altSerit.gozlem;
  const endeks = kahramanGorunumu({ durum: xu100.durum, mumlar: xu100.mumlar, alindi, an, veriBayat });
  return (
    <>
      <Kahraman
        {...kalan}
        tarihSatiri={an ? uzunTarih(an) : null}
        durumSatiri={an ? kahramanDurumSatiri(borsaDurumu(an).etiket, veriGunu) : null}
        endeks={endeks}
        seri={gunIci.durum === 'hazir' ? kahramanSerisi(gunIci.mumlar, endeks.tarih) : null}
      />
      <div id="bugun-alt" className="relative scroll-mt-16 px-10 pb-12 pt-10">
        <ZamanCizelgesi gunluk={xu100} gunIci={gunIci} alindi={alindi} bayat={endeks.bayat} tazelik={endeks.tazelik} />
        <AltSerit {...altSerit} gozlem={{ ...gozlem, not: gozlemSutunNotu(taramaNotu, gozlem.tarama, gozlemGunu, bayat) }} />
        <div className="mt-6 rounded-[18px] border border-k2-kenar bg-k2-kart px-6 pb-6">
          <PiyasadaBugun {...piyasa} sutunlu sektorGoster={false} gundemNotu="başlıklar kaynaktan aynen · anlık, arşivlenmez" />
        </div>
        <YasalFeragat gorunum="k2" className="mt-10 border-t border-k2-cizgi pt-5" />
      </div>
    </>
  );
}
