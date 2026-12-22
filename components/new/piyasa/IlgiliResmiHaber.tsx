import type { ResmiAciklama } from '@/lib/dunya-gundemi/okuma';
import { RESMI_GUN } from '@/lib/dunya-gundemi/sabitler';
import { tarihGun } from '../dunya/bicim';

/**
 * Emtia kartının altındaki "İlgili resmi haber" bölümü (spec 2026-12-22-piyasa-buyuk-resim, Faz 1a, kabul 5 ve 9).
 * Karta konu eşlemesiyle bağlanan en yeni en çok 3 resmi kurum yayını, her biri tarihli (eski haberin tarihi açıkça
 * görünür). Yalnız konu eşleşmesidir: yayının fiyata etkisi ölçülmedi, yön yazılmaz. Okuma başarısızsa "yok" denmez.
 */
export type IlgiliHaberDurumu = 'yukleniyor' | 'hazir' | 'hata';

export function IlgiliResmiHaber({ haberler, durum, bayat }: { haberler: ResmiAciklama[]; durum: IlgiliHaberDurumu; bayat: boolean }) {
  return (
    <div className="mt-2.5 border-t border-hairline pt-2">
      <div className="text-[11px] font-bold text-t3">
        İlgili resmi haber{bayat && durum === 'hazir' ? ' (bayat)' : ''}
      </div>
      {durum === 'yukleniyor' ? (
        <div className="mt-1 h-[14px] w-2/3 animate-pulse rounded bg-fill" />
      ) : durum === 'hata' ? (
        <p className="mt-0.5 text-[11px] font-medium text-t3">Resmi kurum yayınları şu an alınamadı.</p>
      ) : haberler.length === 0 ? (
        <p className="mt-0.5 text-[11px] font-medium text-t3">
          İlgili resmi haber yok · yalnız Fed, ECB, Avrupa Komisyonu ve EIA yayınlarına bakılır (son {RESMI_GUN} gün).
        </p>
      ) : (
        <ul className="mt-1 flex flex-col gap-1">
          {haberler.map((r) => (
            <li key={r.id} className="flex gap-2 text-[11px] leading-[1.4]">
              <span className="w-[44px] shrink-0 font-mono text-t3">{tarihGun(r.zaman)}</span>
              <span className="min-w-0 text-t2">
                <span className="font-semibold">{r.kaynak}</span>
                {' · '}
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="underline-offset-2 hover:underline">
                    “{r.baslik}”
                  </a>
                ) : (
                  <span>“{r.baslik}”</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
