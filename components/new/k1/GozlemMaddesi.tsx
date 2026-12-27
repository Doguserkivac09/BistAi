import Link from 'next/link';
import { guvenliIcYol } from '@/lib/auth/guvenli-yol';
import { KonuEtiketi } from './KonuEtiketi';

/**
 * Gözlem / haber maddesi: konu etiketi, Fraunces 18px başlık, kaynak ve tarih meta satırı.
 * Serif yalnız burada ve BuyukRakam'da (spec "Tipografi"). Başlık ölçülen olguyu yazar.
 */
export function GozlemMaddesi({
  etiket,
  etiketler,
  baslik,
  meta,
  href,
}: {
  /** Konu, ör. "THYAO · İşlem hacmi". */
  etiket?: string;
  /** Birden çok ya da bağlantılı konu etiketi (`KonuEtiketi` öğeleri); verilirse `etiket` yerine çizilir. */
  etiketler?: React.ReactNode;
  baslik: string;
  /** Kaynak, tarih, kıyas; " · " ile birleşir. Boş parçalar atlanır. */
  meta?: readonly (string | null | undefined)[];
  /**
   * İç yol (`guvenliIcYol` kabul ederse; dönen yol kullanılır) → `Link`; `http(s)://` → yeni sekmede dış bağlantı; başka her şey
   * (`javascript:`, `data:`, `//host` …) bağlantısız düz metin.
   */
  href?: string;
}) {
  const metaMetni = (meta ?? []).filter(Boolean).join(' · ');
  const dis = !!href && /^https?:\/\//i.test(href);
  // İç yol: açık yönlendirme korumasıyla aynı kural (G10; `/\\evil.com`, kontrol karakteri, `//host` düşer).
  const icYol = !dis && href ? guvenliIcYol(href, null) : null;
  const baslikEl = <span className="font-k1-serif text-[18px] leading-[1.35] text-k1-ink">{baslik}</span>;
  return (
    <article className="border-b border-k1-cizgi py-4">
      {etiketler ? (
        <div className="mb-1.5 flex flex-wrap gap-1.5">{etiketler}</div>
      ) : (
        etiket && (
          <div className="mb-1.5">
            <KonuEtiketi>{etiket}</KonuEtiketi>
          </div>
        )
      )}
      <h3>
        {href && (dis || icYol) ? (
          dis ? (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">
              {baslikEl}
            </a>
          ) : (
            <Link href={icYol ?? '/'} className="hover:underline">
              {baslikEl}
            </Link>
          )
        ) : (
          baslikEl
        )}
      </h3>
      {metaMetni && <p className="mt-1 text-[13px] leading-[1.5] text-k1-t2">{metaMetni}</p>}
    </article>
  );
}
