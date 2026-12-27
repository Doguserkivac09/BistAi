import { degisimMetni, degisimYonu, type DegisimBirimi } from '@/lib/k1-bicim';
import { YON_METIN, YON_RENK } from './yon-renk';

/**
 * İşaretli değişim (K1, docs/specs/2026-12-27-tasarim-k1.md kabul 3). İşaret (+/-) her zaman
 * metinde; renk ikinci kanal. Renk YALNIZ gerçekleşmiş fiyat değişiminde (kullanıcı kararı 1):
 * `renkli` zorunlu — çağıran her kullanımda bilinçli seçer (skor, sinyal, pay → `false`). `null` → "—".
 * < 18px yazı `*-metin` tonlarıyla (AA kontrast), büyük rakamın yanında grafik tonu.
 */
export function Degisim({
  deger,
  birim = '%',
  boyut = 'kucuk',
  renkli,
  className = '',
}: {
  deger: number | null | undefined;
  birim?: DegisimBirimi;
  /** `buyuk`: ≥ 18px yazı (BuyukRakam yanında). */
  boyut?: 'kucuk' | 'buyuk';
  /** Yalnız gerçekleşmiş fiyat değişiminde `true`. */
  renkli: boolean;
  className?: string;
}) {
  const yon = degisimYonu(deger, birim);
  const renk = renkli ? (boyut === 'buyuk' ? YON_RENK : YON_METIN)[yon] : 'text-k1-govde';
  return (
    <span className={`font-k1-rakam tabular-nums ${renk} ${className}`}>{degisimMetni(deger, birim)}</span>
  );
}
