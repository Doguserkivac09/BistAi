import Link from 'next/link';
import type { ResmiAciklama } from '@/lib/dunya-gundemi/okuma';
import { KONU_NOTU, konuAdi, konuBaglantisi } from '@/lib/dunya-gundemi/konu-kart';

/**
 * Konu rozetleri (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md): nötr renk, yalnız konunun adı ("Konu: Petrol"); yön/etki
 * yazılmaz. Konu bir Emtia kartına bağlıysa rozet o sekmeye götürür, değilse düz metindir. `denetim`/`diger` türü rozet almaz.
 */
const ROZET = 'rounded-[6px] bg-fill px-1.5 py-0.5 text-[11px] font-semibold text-t2';

/** `DunyaListeleri`'nde not liste başında bir kez yazılır (`notlu={false}`). */
export function KonuRozetleri({ r, notlu = true }: { r: ResmiAciklama; notlu?: boolean }) {
  if (r.olay_turu === 'denetim' || r.olay_turu === 'diger' || !r.konular.length) return null;
  return (
    <>
      <span className="mt-1 flex flex-wrap gap-1">
        {r.konular.map((k) => {
          const href = konuBaglantisi(k);
          return href ? (
            <Link key={k} href={href} className={`${ROZET} hover:text-ink`}>Konu: {konuAdi(k)}</Link>
          ) : (
            <span key={k} className={ROZET}>Konu: {konuAdi(k)}</span>
          );
        })}
      </span>
      {notlu && <span className="mt-0.5 block text-[11px] font-medium text-t3">{KONU_NOTU}</span>}
    </>
  );
}
