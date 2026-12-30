import Link from 'next/link';
import { guvenliIcYol } from '@/lib/auth/guvenli-yol';

/**
 * K2 gözlem / haber maddesi: konu etiketi (mavi hap; yön ya da hüküm bildirmez, İ1), başlık (ölçülen olgu ya da
 * kaynaktaki başlık aynen) ve kaynak/tarih meta satırı. Bağlantı kuralı K1 `GozlemMaddesi` ile aynı (G10):
 * iç yol `guvenliIcYol`'dan geçerse `Link`, `http(s)://` yeni sekmede, başka her şey düz metin.
 */
export function KonuEtiketi({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-k2-hap-kenar/70 bg-k2-hap px-2.5 py-0.5 text-[11.5px] font-semibold leading-[1.6] text-k2-vurgu-acik">
      {children}
    </span>
  );
}

export function GozlemMaddesi({ etiket, baslik, meta, href }: {
  etiket?: string;
  baslik: string;
  /** Kaynak, tarih, kıyas; " · " ile birleşir, boş parçalar atlanır. */
  meta?: readonly (string | null | undefined)[];
  href?: string;
}) {
  const metaMetni = (meta ?? []).filter(Boolean).join(' · ');
  const dis = !!href && /^https?:\/\//i.test(href);
  const icYol = !dis && href ? guvenliIcYol(href, null) : null;
  const baslikEl = <span className="text-[15px] font-semibold leading-[1.4] text-k2-ink">{baslik}</span>;
  return (
    <article className="border-t border-k2-cizgi py-3 first:border-t-0 first:pt-1">
      {etiket && (
        <div className="mb-1.5">
          <KonuEtiketi>{etiket}</KonuEtiketi>
        </div>
      )}
      <h3>
        {href && dis ? (
          <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">{baslikEl}</a>
        ) : icYol ? (
          <Link href={icYol} className="hover:underline">{baslikEl}</Link>
        ) : (
          baslikEl
        )}
      </h3>
      {metaMetni && <p className="mt-1 text-[12.5px] leading-[1.5] text-k2-t3">{metaMetni}</p>}
    </article>
  );
}
