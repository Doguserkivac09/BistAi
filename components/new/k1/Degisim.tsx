import { degisimMetni, degisimYonu, type DegisimBirimi } from '@/lib/k1-bicim';

/**
 * İşaretli değişim (K1, docs/specs/2026-12-27-tasarim-k1.md kabul 3). İşaret (+/-) her zaman
 * metinde; renk ikinci kanal. Renk YALNIZ gerçekleşmiş fiyat değişiminde (kullanıcı kararı 1):
 * skor, sinyal, pay gibi değerlerde `renkli={false}` verilir. `null` → "—".
 * < 18px yazı `*-metin` tonlarıyla (AA kontrast), büyük rakamın yanında grafik tonu.
 */
const KUCUK = { artis: 'text-k1-up-metin', dusus: 'text-k1-down-metin', notr: 'text-k1-t2' } as const;
const BUYUK = { artis: 'text-k1-up', dusus: 'text-k1-down', notr: 'text-k1-t2' } as const;

export function Degisim({
  deger,
  birim = '%',
  boyut = 'kucuk',
  renkli = true,
  className = '',
}: {
  deger: number | null | undefined;
  birim?: DegisimBirimi;
  /** `buyuk`: ≥ 18px yazı (BuyukRakam yanında). */
  boyut?: 'kucuk' | 'buyuk';
  renkli?: boolean;
  className?: string;
}) {
  const yon = degisimYonu(deger, birim);
  const renk = renkli ? (boyut === 'buyuk' ? BUYUK : KUCUK)[yon] : 'text-k1-govde';
  return (
    <span className={`font-k1-rakam tabular-nums ${renk} ${className}`}>{degisimMetni(deger, birim)}</span>
  );
}
