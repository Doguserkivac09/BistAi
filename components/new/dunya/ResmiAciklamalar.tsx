import type { ResmiAciklama } from '@/lib/dunya-gundemi/okuma';
import { RESMI_GUN } from '@/lib/dunya-gundemi/sabitler';
import { KonuRozetleri } from './KonuRozetleri';
import { tarihGun, tarihSaat } from './bicim';

/**
 * Resmi kurum açıklamaları (kamu malı / CC BY): başlık olduğu gibi, tırnak içinde, "resmi kurum yayını · EN"
 * etiketiyle. Liste boşsa: hiç başarılı toplama yoksa "henüz veri toplanmadı" (D3); kaynak bayatsa son başarılı
 * güncellemenin tarihi; aksi halde "veri yok".
 * Konu rozetleri `KonuRozetleri.tsx`'te. Faz 1b'den sonra ekranda tüketicisi yok (Dünya sayfası `DunyaListeleri` kullanır);
 * silinmesi spec B9 envanterinde.
 */
export function ResmiAciklamalar({ liste, veriVar, sonGuncelleme = null, bayat = false }: { liste: ResmiAciklama[]; veriVar: boolean; sonGuncelleme?: string | null; bayat?: boolean }) {
  const bosMetin = !veriVar
    ? 'Henüz veri toplanmadı; resmi kurum yayınları ilk güncellemeden sonra görünür.'
    : bayat && sonGuncelleme
      ? `Son başarılı güncelleme ${tarihSaat(sonGuncelleme)}; o tarihten sonra veri toplanmadı.`
      : `Son ${RESMI_GUN} günde kayıtlı resmi kurum yayını yok (veri yok).`;
  return (
    <section className="mt-5 rounded-[14px] border border-hairline bg-panel px-4 py-3.5">
      <h2 className="text-[15px] font-extrabold text-ink">Resmi kurum yayınları</h2>
      <p className="mt-0.5 text-[12px] font-medium text-t3">Son {RESMI_GUN} gün · başlıklar kurumun kendi metnidir, olduğu gibi · resmi kurum yayını · EN</p>
      {liste.length === 0 ? (
        <p className="mt-3 text-[13px] text-t2">
          {bosMetin}
        </p>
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
                  {' '}· resmi kurum yayını · EN
                </span>
                <KonuRozetleri r={r} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
