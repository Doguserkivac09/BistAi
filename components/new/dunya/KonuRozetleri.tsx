import type { ResmiAciklama } from '@/lib/dunya-gundemi/okuma';
import { konuAdi, konuBaglantisi } from '@/lib/dunya-gundemi/konu-kart';
import { KonuEtiketi } from '@/components/new/k1/KonuEtiketi';

/**
 * Konu rozetleri (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md; K1 `KonuEtiketi`, docs/specs/2026-12-27-tasarim-k1.md
 * Faz 1c): her zaman aynı mavi, yalnız konunun adı ("Konu: Petrol"); yön/etki yazılmaz. Konu bir Emtia kartına bağlıysa
 * rozet o sekmeye götürür, değilse düz etikettir. `denetim`/`diger` türü rozet almaz.
 */

/** Yalnız rozetler (K1 `GozlemMaddesi` `etiketler` yuvası için); rozet yoksa null. */
export function konuRozetleri(r: ResmiAciklama): React.ReactNode {
  if (r.olay_turu === 'denetim' || r.olay_turu === 'diger' || !r.konular.length) return null;
  return r.konular.map((k) => {
    const href = konuBaglantisi(k);
    return (
      <KonuEtiketi key={k} href={href ?? undefined}>
        Konu: {konuAdi(k)}
      </KonuEtiketi>
    );
  });
}
