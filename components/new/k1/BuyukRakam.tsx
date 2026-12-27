import { Degisim } from './Degisim';
import type { DegisimBirimi } from '@/lib/k1-bicim';

/**
 * Sayfanın ana rakamı: Fraunces 48px, yanında işaretli değişim, altında "ne olduğu" satırı.
 * Serif yalnız burada ve GozlemMaddesi başlığında kullanılır (spec "Tipografi").
 */
export function BuyukRakam({
  etiket,
  deger,
  degisim,
  birim = '%',
  renkli,
  aciklama,
}: {
  /** Üst satır, ör. "BIST 100". */
  etiket: string;
  /** Biçimlenmiş değer, ör. "11.098"; eksikse `null` → "veri yok". */
  deger: string | null;
  degisim?: number | null;
  birim?: DegisimBirimi;
  /** Zorunlu: yalnız gerçekleşmiş fiyat değişiminde `true` (kullanıcı kararı 1). */
  renkli: boolean;
  /** Rakamın ne olduğunu söyleyen düz yazı, ör. "Endeks puanı, gün sonu". */
  aciklama?: string;
}) {
  return (
    <div>
      <p className="text-[14px] font-medium text-k1-t2">{etiket}</p>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
        {deger ? (
          <span className="font-k1-serif text-[48px] leading-[1.05] tracking-[-1.5px] text-k1-ink tabular-nums">{deger}</span>
        ) : (
          <span className="text-[18px] text-k1-t2">veri yok</span>
        )}
        {degisim !== undefined && <Degisim deger={degisim} birim={birim} boyut="buyuk" renkli={renkli} className="text-[20px] font-semibold" />}
      </div>
      {aciklama && <p className="mt-1 text-[13px] leading-[1.5] text-k1-t2">{aciklama}</p>}
    </div>
  );
}
