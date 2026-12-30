import { yonOku, yonSinifi, yuzdeIsaretli } from '@/lib/hisse/bicim';

/**
 * K2 işaretli yüzde değişim: "▲ +%1,87" (referans biçimi; `lib/hisse/bicim.ts` tek kaynak, D39). İşaret metinde,
 * ok ve renk ikinci kanal. Renk YALNIZ gerçekleşmiş fiyat değişiminde: `renkli` zorunlu. Eksik → "—".
 */
export function Degisim({
  deger,
  renkli,
  ok = true,
  ondalik = 2,
  className = '',
}: {
  deger: number | null | undefined;
  /** Yalnız gerçekleşmiş fiyat değişiminde `true`. */
  renkli: boolean;
  /** ▲/▼ oku (referans); satır içi kullanımda kapatılabilir. */
  ok?: boolean;
  /** Ondalık hane (varsayılan 2; portföy getirisi 1). */
  ondalik?: number;
  className?: string;
}) {
  const renk = renkli ? yonSinifi(deger, ondalik) : 'text-k2-t2';
  return (
    <span className={`whitespace-nowrap tabular-nums ${renk} ${className}`}>
      {ok && renkli ? yonOku(deger, ondalik) : ''}
      {yuzdeIsaretli(deger, ondalik)}
    </span>
  );
}
