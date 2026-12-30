import Link from 'next/link';
import { degisimYonu, type DegisimYonu } from '@/lib/bicim-cekirdek';
import { yuzdeIsaretli } from '@/lib/hisse/bicim';
import { Degisim } from './Degisim';
import { Sparkline } from './Sparkline';
import { ListeLogosu } from './ListeLogosu';

/**
 * K2 liste parçaları (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "K2 ortak parçalar"): bölüm başlığı, satır
 * listesi (referanstaki Radarım satırı: logo · sembol + açıklama · değişim · sparkline) ve yatay çubuk satırı.
 * Yalnız `k2-*` token'ları; rakamlar `tabular-nums`. Renk yalnız gerçekleşmiş fiyat değişiminde (`renkli` zorunlu).
 */

// Bölüm başlığı ve liste logosu K3 Faz B'de kendi modüllerine taşındı (Portföy, Liste modülünü taşımadan kullansın);
// mevcut içe aktarmalar için buradan da dışa açılır.
export { BolumBasligi } from './BolumBasligi';
export { ListeLogosu } from './ListeLogosu';

export function SatirListe({ children, etiket }: { children: React.ReactNode; etiket?: string }) {
  return (
    <ul className="divide-y divide-k2-cizgi" aria-label={etiket}>
      {children}
    </ul>
  );
}

export function Satir({
  ad,
  aciklama,
  href,
  logo,
  spark,
  sparkYon,
  deger,
  degisim,
  renkli,
}: {
  ad: string;
  /** Rakamın ya da satırın ne olduğu. */
  aciklama?: string | null;
  href?: string;
  /** Sembol satırında logo kutusu (yoksa harf dairesi). */
  logo?: boolean;
  spark?: readonly number[];
  /** Çizginin kendi penceresindeki yönü; verilmezse değişimin yönü. */
  sparkYon?: DegisimYonu;
  /** Biçimlenmiş değer; `null` → "veri yok"; `undefined` → sütun yok. */
  deger?: string | null;
  degisim?: number | null;
  /** Zorunlu: yalnız gerçekleşmiş fiyat değişiminde `true`. */
  renkli: boolean;
}) {
  const cizgiYonu = renkli ? (sparkYon ?? degisimYonu(degisim)) : 'notr';
  const icerik = (
    <div className="flex items-center gap-3 py-3">
      {logo && <ListeLogosu sembol={ad} />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-k2-ink">{ad}</p>
        {aciklama && <p className="truncate text-[12.5px] leading-[1.4] text-k2-t2">{aciklama}</p>}
      </div>
      {(deger !== undefined || degisim !== undefined) && (
        <div className="shrink-0 text-right">
          {deger !== undefined && (
            <p className="text-[14px] font-semibold tabular-nums text-k2-ink">
              {deger ?? <span className="text-[13px] font-normal text-k2-t2">veri yok</span>}
            </p>
          )}
          {degisim !== undefined && <Degisim deger={degisim} renkli={renkli} className="text-[13px] font-semibold" />}
        </div>
      )}
      {spark && spark.length > 1 && <Sparkline degerler={spark} genislik={84} yukseklik={34} yon={cizgiYonu} className="shrink-0" />}
    </div>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="block rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-k2-vurgu-acik">
          {icerik}
        </Link>
      ) : (
        icerik
      )}
    </li>
  );
}

/**
 * Yatay çubuk: işaretli ama yön rengi taşımayan değer (sektör ortancası…) için mavi dolum (kullanıcı kararı 1).
 * Erişilebilir metin değeri işaretiyle okur; çubuk dekoratif.
 */
export function CubukSatir({ ad, alt, deger, olcek }: { ad: string; alt?: string; deger: number | null; olcek: number }) {
  const sonlu = typeof deger === 'number' && Number.isFinite(deger);
  const oran = sonlu && olcek > 0 ? Math.min(1, Math.abs(deger) / olcek) : 0;
  const metin = sonlu ? yuzdeIsaretli(deger, 1) : 'veri yok';
  return (
    <div className="flex items-center gap-3 py-2" role="group" aria-label={`${ad}: ${metin}`}>
      <span className="w-[38%] shrink-0 truncate text-[14px] text-k2-ink" aria-hidden>
        {ad}
        {alt && <span className="block truncate text-[12px] text-k2-t3">{alt}</span>}
      </span>
      <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-k2-cizgi" aria-hidden>
        {oran > 0 && <span className="absolute inset-y-0 left-0 rounded-full bg-k2-vurgu" style={{ width: `${Math.max(oran * 100, 3)}%` }} />}
      </span>
      <span className="w-[64px] shrink-0 text-right text-[14px] font-semibold tabular-nums text-k2-ink" aria-hidden>{metin}</span>
    </div>
  );
}
