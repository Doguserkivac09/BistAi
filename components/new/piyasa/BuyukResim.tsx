import type { OHLCVCandle } from '@/types';
import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import type { MakroKayit } from '@/lib/piyasa/buyuk-resim';
import { piyasaOzetGirdisi } from '@/lib/piyasa/endeks';
import { piyasaOzetCumlesi } from '@/lib/ozet-cumlesi/piyasa';
import type { SembolOzetleri, SeritDurumu } from '@/lib/piyasa/tipler';
import { DunyaListeleri } from '../dunya/DunyaListeleri';
import { BistEndeksi } from './BistEndeksi';
import { VarliklarSeridi } from './VarliklarSeridi';
import { SektorSeridi, type SeritSektoru } from './SektorSeridi';

/**
 * Piyasa › Büyük resim sekmesi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2; K1 görünümü
 * docs/specs/2026-12-27-tasarim-k1.md Faz 1c, görsel 00). Sırayla: tek özet cümle (kural tabanlı şablon,
 * `lib/ozet-cumlesi/piyasa.ts`; girdiler `lib/piyasa/endeks.ts`), BIST 100 büyük rakamı ve grafiği, varlık fiyatları,
 * resmi kurum yayınları, sektör fiyat hareketi. Her bölüm kendi kaynağını, tarihini ve yükleme/hata durumunu taşır;
 * biri düşünce diğerleri görünür. Bölümler arasında ölçülmüş ilişki yok, iddia da edilmez.
 */
export const SAYFA_NOTU =
  'Bu sekme varlık fiyatlarını, resmi kurum yayınlarını ve sektör fiyat hareketini yan yana gösterir; her bölümün kaynağı ve tarihi kendi başlığında. Aralarında ölçülmüş bir ilişki iddia edilmez.';

function OzetCumlesi({ endeks, gecmis, an }: {
  endeks: { durum: SeritDurumu; mumlar: readonly OHLCVCandle[] };
  gecmis: { durum: SeritDurumu; satirlar: readonly MakroKayit[] };
  an: Date;
}) {
  if (endeks.durum === 'yukleniyor' || gecmis.durum === 'yukleniyor') {
    return <div className="mt-6 h-[48px] animate-pulse rounded-[10px] bg-k1-fill" />;
  }
  const cumle = piyasaOzetCumlesi(piyasaOzetGirdisi({ mumlar: endeks.mumlar, gecmis: gecmis.satirlar, an }));
  return cumle ? <p className="mt-6 text-[17px] leading-[1.55] text-k1-govde">{cumle}</p> : null;
}

const ENDEKS_YUKLENIYOR = { durum: 'yukleniyor' as const, mumlar: [] };

export function BuyukResim({ endeks = ENDEKS_YUKLENIYOR, gecmis, sektor, dunya, an = new Date() }: {
  /** `/api/ohlcv?symbol=XU100&days=365` günlük mumları. */
  endeks?: { durum: SeritDurumu; mumlar: readonly OHLCVCandle[] };
  gecmis: { durum: SeritDurumu; satirlar: readonly MakroKayit[] };
  sektor: { durum: SeritDurumu; sektorler: readonly SeritSektoru[]; asOf: string | null; eksik: readonly string[]; semboller: SembolOzetleri };
  dunya: { durum: SeritDurumu; veri: DunyaOkumaYaniti | null };
  /** Kapanış durumu, son işlem günü ve kayıt yaşı bu ana göre. */
  an?: Date;
}) {
  return (
    <div>
      <OzetCumlesi endeks={endeks} gecmis={gecmis} an={an} />
      <BistEndeksi durum={endeks.durum} mumlar={endeks.mumlar} an={an} />
      <VarliklarSeridi durum={gecmis.durum} satirlar={gecmis.satirlar} simdi={an.getTime()} />
      <DunyaListeleri
        durum={dunya.durum}
        gundem={dunya.veri?.gundem ?? null}
        gorunum="kisa"
        simdi={an.getTime()}
        bayat={dunya.veri?.tazelik.kaynaklar.bayat ?? false}
      />
      <SektorSeridi {...sektor} />
      <p className="mt-8 flex gap-2 text-[13px] leading-[1.55] text-k1-t2">
        <span aria-hidden>ⓘ</span>
        <span>{SAYFA_NOTU}</span>
      </p>
    </div>
  );
}
