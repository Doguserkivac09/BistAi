import { sayiMetni } from '@/lib/k1-bicim';
import type { EndeksKutusu } from '@/lib/bugun/endeks-kutulari';
import { Degisim } from '@/components/new/k2/Degisim';

/**
 * Ana Sayfa endeks kutuları: BIST 100 · BIST 30 · USD/TRY (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A
 * madde 4, kabul 5). Her kutu kendi durumunu taşır (istekler `Promise.allSettled` ile bağımsız): boş veri
 * "veri bulunamadı", okuma hatası "şu an alınamadı" (M4); sıfır ya da sabit değer gösterilmez (İ3). Kutuda değer,
 * ▲/▼ günlük % ve tarih/tazelik notu (İ2); kaynak ve kıyas tabanı `title`'da. Hesap `lib/bugun/endeks-kutulari.ts`.
 */
export type KutuGorunumu =
  | ({ ad: string } & EndeksKutusu)
  | { ad: string; durum: 'yukleniyor' | 'hata'; deger?: null; chg?: null; not?: null; kaynak?: string; tarih?: null };

function Kutu({ k }: { k: KutuGorunumu }) {
  if (k.durum === 'yukleniyor') {
    return <div aria-hidden className="h-[96px] animate-pulse rounded-[14px] border border-k2-kenar bg-k2-kart" />;
  }
  return (
    <div title={k.kaynak} className="min-w-0 rounded-[14px] border border-k2-kenar bg-k2-kart px-3 py-2.5">
      <p className="truncate text-[12.5px] font-medium text-k2-t2">{k.ad}</p>
      {k.durum === 'tamam' && k.deger != null ? (
        <>
          <p className="mt-0.5 truncate text-[17px] font-bold leading-[1.25] tracking-[-0.01em] tabular-nums text-k2-ink">{sayiMetni(k.deger, 2)}</p>
          <Degisim deger={k.chg} renkli className="text-[13px] font-semibold" />
          {k.not && <p className="mt-0.5 text-[10.5px] leading-[1.3] text-k2-t3">{k.not}</p>}
        </>
      ) : (
        <p className="mt-1.5 text-[13px] leading-[1.35] text-k2-t2">{k.durum === 'hata' ? 'şu an alınamadı' : 'veri bulunamadı'}</p>
      )}
    </div>
  );
}

export function EndeksKutulari({ kutular }: { kutular: readonly KutuGorunumu[] }) {
  return (
    <section aria-label="Endeksler ve döviz" className="grid grid-cols-3 gap-2 sm:gap-3">
      {kutular.map((k) => <Kutu key={k.ad} k={k} />)}
    </section>
  );
}
