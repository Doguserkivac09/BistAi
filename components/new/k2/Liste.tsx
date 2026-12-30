import Link from 'next/link';
import { degisimYonu, type DegisimYonu } from '@/lib/k1-bicim';
import { yuzdeIsaretli } from '@/lib/hisse/bicim';
import { Degisim } from './Degisim';
import { Sparkline } from './Sparkline';
import { SembolLogosu } from './SembolLogosu';

/**
 * K2 liste parçaları (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "K2 ortak parçalar"): bölüm başlığı, satır
 * listesi (referanstaki Radarım satırı: logo · sembol + açıklama · değişim · sparkline) ve yatay çubuk satırı.
 * Yalnız `k2-*` token'ları; rakamlar `tabular-nums`. Renk yalnız gerçekleşmiş fiyat değişiminde (`renkli` zorunlu).
 */

/** Bölüm başlığı: h2 (yanında isteğe bağlı rozet, `ek`), sağda küçük not ya da öğe ("Tümünü gör →"). */
export function BolumBasligi({ children, not, id, ek }: { children: React.ReactNode; not?: React.ReactNode; id?: string; ek?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 pb-2 pt-7">
      <div className="flex min-w-0 items-center gap-2.5">
        <h2 id={id} className="text-[18px] font-bold tracking-[-0.01em] text-k2-ink">{children}</h2>
        {ek}
      </div>
      {not && <span className="shrink-0 text-right text-[12px] text-k2-t3">{not}</span>}
    </div>
  );
}

/** Sembol logosu (yoksa nötr harf dairesi) — Bugün listelerinin ortak kutusu. */
export function ListeLogosu({ sembol, boyut = 36 }: { sembol: string; boyut?: number }) {
  return (
    <SembolLogosu
      sembol={sembol}
      boyut={boyut}
      kutuSinifi={boyut >= 40 ? 'h-[40px] w-[40px] rounded-[12px]' : 'h-[36px] w-[36px] rounded-[11px]'}
      harfSinifi="border border-k2-kenar bg-k2-balon text-[12px] font-bold tracking-[-0.02em] text-k2-ink"
      logoSinifi="bg-k2-ink"
    />
  );
}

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
