import Link from 'next/link';
import { Degisim } from './Degisim';
import { Sparkline } from './Sparkline';
import type { DegisimBirimi } from '@/lib/k1-bicim';

/**
 * Kutusuz liste: satırlar ince `k1-cizgi` ile ayrılır. Satır: solda ad + "ne olduğu"
 * açıklaması, ortada isteğe bağlı sparkline, sağda değer ve işaretli değişim.
 */
export function SatirListe({ children, etiket }: { children: React.ReactNode; etiket?: string }) {
  return (
    <ul className="divide-y divide-k1-cizgi border-b border-k1-cizgi" aria-label={etiket}>
      {children}
    </ul>
  );
}

export function Satir({
  ad,
  aciklama,
  href,
  spark,
  deger,
  degisim,
  birim = '%',
  renkli = true,
}: {
  ad: string;
  /** Rakamın ne olduğu, ör. "Kur" ya da "$ / varil". */
  aciklama?: string;
  href?: string;
  /** Sparkline değerleri; yön rengi `degisim`in işaretinden (yalnız `renkli` iken). */
  spark?: readonly number[];
  /** Biçimlenmiş değer; eksikse `null` → "veri yok". */
  deger: string | null;
  degisim?: number | null;
  birim?: DegisimBirimi;
  /** Gerçekleşmiş fiyat değişimi değilse `false` (kullanıcı kararı 1). */
  renkli?: boolean;
}) {
  const yon = !renkli || degisim == null || degisim === 0 ? 'notr' : degisim > 0 ? 'artis' : 'dusus';
  const icerik = (
    <div className="flex items-center gap-3 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-semibold text-k1-ink">{ad}</p>
        {aciklama && <p className="truncate text-[14px] text-k1-t2">{aciklama}</p>}
      </div>
      {spark && spark.length > 1 && <Sparkline degerler={spark} genislik={96} yukseklik={28} yon={yon} className="shrink-0" />}
      <div className="shrink-0 text-right">
        <p className="font-k1-rakam text-[16px] font-semibold tabular-nums text-k1-ink">
          {deger ?? <span className="text-[14px] font-normal text-k1-t2">veri yok</span>}
        </p>
        {degisim !== undefined && <Degisim deger={degisim} birim={birim} renkli={renkli} className="text-[14px]" />}
      </div>
    </div>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-k1-bilgi">
          {icerik}
        </Link>
      ) : (
        icerik
      )}
    </li>
  );
}
