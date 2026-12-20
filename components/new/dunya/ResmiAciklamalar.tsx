import type { ResmiAciklama } from '@/lib/dunya-gundemi/okuma';
import { tarihGun } from './bicim';

/** Resmi kurum açıklamaları (kamu malı / CC BY): başlık olduğu gibi, tırnak içinde, "resmi açıklama · EN" etiketiyle. */
export function ResmiAciklamalar({ liste }: { liste: ResmiAciklama[] }) {
  return (
    <section className="mt-5 rounded-[14px] border border-hairline bg-panel px-4 py-3.5">
      <h2 className="text-[15px] font-extrabold text-ink">Resmi açıklamalar</h2>
      <p className="mt-0.5 text-[12px] font-medium text-t3">Son 7 gün · başlıklar kurumun kendi metnidir, olduğu gibi · resmi açıklama · EN</p>
      {liste.length === 0 ? (
        <p className="mt-3 text-[13px] text-t2">Son 7 günde kayıtlı resmi açıklama yok (veri yok).</p>
      ) : (
        <ul className="mt-2.5 divide-y divide-hairline">
          {liste.map((r) => (
            <li key={r.id} className="flex gap-3 py-2.5">
              <span className="w-[52px] shrink-0 font-mono text-[12px] text-t3">{tarihGun(r.zaman)}</span>
              <div className="min-w-0 text-[13px] leading-[1.45] text-ink">
                <span>“{r.baslik}”</span>{' '}
                <span className="text-t3">
                  —{' '}
                  {r.url ? (
                    <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-t2 underline-offset-2 hover:underline">
                      {r.kaynak} ↗
                    </a>
                  ) : (
                    <span className="font-semibold text-t2">{r.kaynak}</span>
                  )}
                  {' '}· resmi açıklama · EN
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
