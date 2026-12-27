import { cubukErisilebilirMetin, degisimMetni, degisimYonu } from '@/lib/k1-bicim';

/**
 * Yatay çubuk satırı: ad, `k1-iz` üstünde dolum, sağda değer. Fiyat değişimi yön rengiyle
 * (kullanıcı kararı 1), pay/dağılım `k1-bilgi` mavisiyle. Erişilebilir metin değeri işaretiyle
 * okur (kabul 3); çubuk dekoratif.
 */
export function CubukSatir({
  ad,
  deger,
  olcek,
  tur = 'fiyat',
}: {
  ad: string;
  /** Yüzde; eksikse `null` → "veri yok". */
  deger: number | null;
  /** Tam çubuğa karşılık gelen mutlak değer (listedeki en büyük |değer|). */
  olcek: number;
  /** `fiyat`: gerçekleşmiş fiyat değişimi; `pay`: dağılım (mavi, işaretsiz). */
  tur?: 'fiyat' | 'pay';
}) {
  const var_ = typeof deger === 'number' && Number.isFinite(deger);
  const oran = var_ && olcek > 0 ? Math.min(1, Math.abs(deger) / olcek) : 0;
  const yon = degisimYonu(deger);
  const dolum = tur === 'pay' ? 'bg-k1-bilgi' : yon === 'artis' ? 'bg-k1-up' : yon === 'dusus' ? 'bg-k1-down' : 'bg-k1-t2';
  const metinRengi = tur === 'pay' ? 'text-k1-ink' : yon === 'artis' ? 'text-k1-up-metin' : yon === 'dusus' ? 'text-k1-down-metin' : 'text-k1-t2';
  const metin = !var_ ? 'veri yok' : tur === 'pay' ? `%${Math.round(deger).toLocaleString('tr-TR')}` : degisimMetni(deger);
  const erisim = tur === 'pay' ? `${ad}: ${metin}` : cubukErisilebilirMetin(ad, deger);

  return (
    <div className="flex items-center gap-3 py-2" role="group" aria-label={erisim}>
      <span className="w-[38%] shrink-0 truncate text-[15px] text-k1-ink" aria-hidden>
        {ad}
      </span>
      <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-k1-iz" aria-hidden>
        {oran > 0 && <span className={`absolute inset-y-0 left-0 rounded-full ${dolum}`} style={{ width: `${Math.max(oran * 100, 3)}%` }} />}
      </span>
      <span className={`w-[64px] shrink-0 text-right font-k1-rakam text-[15px] font-semibold tabular-nums ${metinRengi}`} aria-hidden>
        {metin}
      </span>
    </div>
  );
}
