import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import type { MakroKayit } from '@/lib/piyasa/buyuk-resim';
import type { SembolOzetleri, SeritDurumu } from '@/lib/piyasa/tipler';
import { DunyaListeleri } from '../dunya/DunyaListeleri';
import { VarliklarSeridi } from './VarliklarSeridi';
import { SektorSeridi, type SeritSektoru } from './SektorSeridi';

/**
 * Piyasa › Büyük resim sekmesi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2). Üç şerit yan yana: varlık
 * fiyatları, resmi kurum yayınları, sektör fiyat hareketi. Her şerit kendi kaynağını, tarihini ve yükleme/hata durumunu
 * taşır; biri düşünce diğerleri görünür. Şeritler arasında ölçülmüş ilişki yok, iddia da edilmez.
 */
export const SAYFA_NOTU =
  'Bu sekme varlık fiyatlarını, resmi kurum yayınlarını ve sektör fiyat hareketini yan yana gösterir; her bölümün kaynağı ve tarihi kendi başlığında. Aralarında ölçülmüş bir ilişki iddia edilmez.';

export function BuyukResim({ gecmis, sektor, dunya }: {
  gecmis: { durum: SeritDurumu; satirlar: readonly MakroKayit[] };
  sektor: { durum: SeritDurumu; sektorler: readonly SeritSektoru[]; asOf: string | null; eksik: readonly string[]; semboller: SembolOzetleri };
  dunya: { durum: SeritDurumu; veri: DunyaOkumaYaniti | null };
}) {
  return (
    <div className="flex flex-col gap-3.5">
      <p className="flex gap-2 rounded-[12px] border border-hairline bg-fill px-3 py-2 text-[12.5px] leading-[1.5] text-t2">
        <span aria-hidden>ⓘ</span>
        <span>{SAYFA_NOTU}</span>
      </p>
      <VarliklarSeridi durum={gecmis.durum} satirlar={gecmis.satirlar} />
      <DunyaListeleri
        durum={dunya.durum}
        gundem={dunya.veri?.gundem ?? null}
        gorunum="kisa"
        bayat={dunya.veri?.tazelik.kaynaklar.bayat ?? false}
      />
      <SektorSeridi {...sektor} />
    </div>
  );
}
