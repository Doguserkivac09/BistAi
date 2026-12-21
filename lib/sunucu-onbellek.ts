/**
 * Sunucu tarafı paylaşımlı önbellek — tek sarmalayıcı (spec 2026-12-22-sunucu-onbellegi, rev.2).
 *
 * Next.js Data Cache (`unstable_cache`): Vercel'de kalıcı, fonksiyon örnekleri arasında paylaşılır;
 * süresi geçince eski sonucu hemen döner, arkada yeniler. Yalnız OKUMA uçları kullanır; cron/sicil
 * yolları (point-in-time) bu modülü kullanmaz. Next 15'e geçişte `use cache`a buradan taşınır.
 *
 * - Next çalışma ortamı yoksa (`NEXT_RUNTIME` boş → birim testler, betikler) `fn` doğrudan çağrılır.
 * - Next var ama önbellek yoksa (`Invariant: incrementalCache missing`) `fn` doğrudan çağrılır;
 *   `fn` zaten çalışmışsa ikinci kez çağrılmaz (hatası olduğu gibi iletilir).
 * - `fn` `OnbellegeYazilmaz` fırlatırsa taşıdığı sonuç döner, önbelleğe yazılmaz.
 * - Değerler her yolda JSON'dan geçer (Date → string), önbellekli ve önbelleksiz yanıt aynı biçimde.
 *
 * Test: lib/__tests__/sunucu-onbellek.test.ts
 */

import { unstable_cache } from 'next/cache';

/** Sonuç hesaplandı ama önbelleğe uygun değil (eksik/yedek veri): sonuç döner, yazılmaz. */
export class OnbellegeYazilmaz<T = unknown> extends Error {
  readonly sonuc: T;
  constructor(sonuc: T, sebep: string) {
    super(`Önbelleğe yazılmadı: ${sebep}`);
    this.name = 'OnbellegeYazilmaz';
    this.sonuc = sonuc;
  }
}

/** `fn` içinden çıkan hatayı sarar: Next'in kendi hatasından ayırmak için (fn iki kez çağrılmasın). */
class FnHatasi extends Error {
  readonly asil: unknown;
  constructor(asil: unknown) {
    super(asil instanceof Error ? asil.message : String(asil));
    this.name = 'FnHatasi';
    this.asil = asil;
  }
}

function jsondanGecir<T>(v: T): T {
  return v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T);
}

export function paylasimliOnbellek<T>(
  fn: () => Promise<T>,
  anahtar: string,
  secenek: { saniye: number },
): () => Promise<T> {
  const dogrudan = async (): Promise<T> => {
    try {
      return jsondanGecir(await fn());
    } catch (err) {
      if (err instanceof OnbellegeYazilmaz) return jsondanGecir(err.sonuc as T);
      throw err;
    }
  };

  const onbellekli = unstable_cache(
    async (): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        throw new FnHatasi(err);
      }
    },
    ['sunucu-onbellek', anahtar],
    { revalidate: secenek.saniye },
  );

  return async () => {
    if (!process.env.NEXT_RUNTIME) return dogrudan();
    try {
      return jsondanGecir(await onbellekli());
    } catch (err) {
      if (err instanceof FnHatasi) {
        if (err.asil instanceof OnbellegeYazilmaz) return jsondanGecir(err.asil.sonuc as T);
        throw err.asil;
      }
      if (err instanceof Error && err.message.includes('incrementalCache missing')) {
        // Next önbelleği bu bağlamda yok; fn henüz çalışmadı → önbelleksiz hesapla.
        console.warn(`[sunucu-onbellek] ${anahtar}: önbellek kullanılamadı, doğrudan hesaplanıyor`);
        return dogrudan();
      }
      throw err;
    }
  };
}
