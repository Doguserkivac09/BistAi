import { cubukErisilebilirMetin, cubukMetni, degisimYonu, type CubukTuru } from '@/lib/k1-bicim';
import { YON_DOLUM, YON_METIN } from './yon-renk';

/**
 * Yatay çubuk satırı: ad, `k1-iz` üstünde dolum, sağda değer. `tur` zorunlu:
 *  - `fiyat`: gerçekleşmiş fiyat değişimi → yön rengi (kullanıcı kararı 1)
 *  - `notr`: işaretli ama yön rengi taşımayan değer (skor, sektör gücü…) → `k1-bilgi` mavisi
 *  - `pay`: dağılım payı → `k1-bilgi` mavisi, "%34" / "-%3"
 * Erişilebilir metin değeri işaretiyle okur (kabul 3); çubuk dekoratif.
 */
export function CubukSatir({
  ad,
  alt,
  deger,
  olcek,
  tur,
}: {
  ad: string;
  /** Adın altında küçük açıklama, ör. "6 hisse". */
  alt?: string;
  /** Yüzde; eksikse `null` → "veri yok". */
  deger: number | null;
  /** Tam çubuğa karşılık gelen mutlak değer (listedeki en büyük |değer|). */
  olcek: number;
  tur: CubukTuru;
}) {
  const sonlu = typeof deger === 'number' && Number.isFinite(deger);
  const oran = sonlu && olcek > 0 ? Math.min(1, Math.abs(deger) / olcek) : 0;
  const fiyat = tur === 'fiyat';
  const yon = degisimYonu(deger);
  const dolum = fiyat ? YON_DOLUM[yon] : 'bg-k1-bilgi';
  const metinRengi = !sonlu ? 'text-k1-t2' : fiyat ? YON_METIN[yon] : 'text-k1-ink';

  return (
    <div className="flex items-center gap-3 py-2" role="group" aria-label={cubukErisilebilirMetin(ad, deger, tur)}>
      <span className="w-[38%] shrink-0 truncate text-[15px] text-k1-ink" aria-hidden>
        {ad}
        {alt && <span className="block truncate text-[13px] text-k1-t2">{alt}</span>}
      </span>
      <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-k1-iz" aria-hidden>
        {oran > 0 && <span className={`absolute inset-y-0 left-0 rounded-full ${dolum}`} style={{ width: `${Math.max(oran * 100, 3)}%` }} />}
      </span>
      <span className={`w-[64px] shrink-0 text-right font-k1-rakam text-[15px] font-semibold tabular-nums ${metinRengi}`} aria-hidden>
        {cubukMetni(deger, tur)}
      </span>
    </div>
  );
}
