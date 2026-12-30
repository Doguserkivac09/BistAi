import type { ReactNode } from 'react';
import { HataMetni } from '@/components/new/k2/durum';

/**
 * Portföy hub sekmelerinin (Takip Listem, Alarmlar, Sinyal Takip) ortak küçük parçaları — K2 dili
 * (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "Faz C"). Yalnız `k2-*` token'ları.
 * M4: okuma hatası sessiz geçilmez; hata, giriş gerekli ve boş ayrı metinlerle gösterilir.
 */

/** Sekme verisinin durumu: oturum yok (401) ayrı, okuma hatası ayrı. */
export type SekmeDurumu = 'yukleniyor' | 'hata' | 'giris' | 'hazir';

/** Oturum gerektiren uç: 401 → `null` (oturum yok), diğer hata → fırlatır (Bugün ekranıyla aynı sözleşme). */
export async function kisiselOku<T>(url: string): Promise<T | null> {
  const r = await fetch(url);
  if (r.status === 401) return null;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

export const kayit = (uc: string) => (e: unknown) =>
  console.error(`[portfoy] ${uc} okunamadı`, e instanceof Error ? e.message : 'bilinmeyen');

/** Sekme kökü: masaüstünde ana sütun + sağ ray (Özet ile aynı genişlik). */
export function SekmeIskeleti({ ana, ray, alt }: { ana: ReactNode; ray?: ReactNode; /** Her iki sütunun altında (ör. yasal feragat). */ alt?: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-5 pb-10 pt-2 lg:px-7">
      <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
        <div className="min-w-0 lg:flex-[1.7]">{ana}</div>
        {ray && <aside className="flex flex-col gap-4 lg:w-[300px] lg:shrink-0 lg:pt-7">{ray}</aside>}
      </div>
      {alt}
    </div>
  );
}

/** Okuma hatası + "Tekrar dene". */
export function SekmeHatasi({ children, onYenile }: { children: ReactNode; onYenile: () => void }) {
  return (
    <HataMetni>
      {children}{' '}
      <button type="button" onClick={onYenile} className="font-semibold text-k2-ink underline">Tekrar dene</button>
    </HataMetni>
  );
}

/** Oturum yok (401): giriş bağlantısı, geri dönüş bu sekmeye. */
export function GirisGerekli({ children, sekme }: { children: ReactNode; sekme: string }) {
  return (
    <div className="rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-8 text-center">
      <p className="text-[15px] font-semibold text-k2-ink">{children}</p>
      <a
        href={`/giris?redirect=${encodeURIComponent(`/portfolyo?tab=${sekme}`)}`}
        className="mt-3 inline-block rounded-full border border-k2-vurgu/80 bg-k2-aralik px-5 py-2 text-[14px] font-semibold text-k2-ink"
      >
        Giriş yap
      </a>
    </div>
  );
}

/** Sağ raydaki küçük kart (başlık + içerik). */
export function RayKarti({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <section className="rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-3.5">
      <h2 className="mb-2 text-[15px] font-semibold text-k2-ink">{baslik}</h2>
      {children}
    </section>
  );
}

/** Listenin altındaki küçük açıklama (ölçü tanımı, kaynak, tarih). */
export function SekmeNotu({ children }: { children: ReactNode }) {
  return <p className="pt-2 text-[12px] leading-[1.5] text-k2-t3">{children}</p>;
}
