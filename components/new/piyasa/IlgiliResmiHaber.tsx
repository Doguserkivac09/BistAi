import type { KartHaberleri, ResmiAciklama } from '@/lib/dunya-gundemi/okuma';
import { KONU_NOTU } from '@/lib/dunya-gundemi/konu-kart';
import { gunOnce, uzunTarihten } from '@/lib/dunya-gundemi/pencere-metni';
import { tarihGun } from '../dunya/bicim';

/**
 * Emtia kartının altındaki "İlgili resmi haber" bölümü (spec 2026-12-22-piyasa-buyuk-resim, Faz 1a, kabul 5 ve 9;
 * kullanıcı kararı 2: sabit gün penceresi gösterilmez). Karta konu eşlemesiyle bağlanan en yeni en çok 3 resmi kurum
 * yayını, her biri tarihli ve kaç gün önce olduğu yazılı (eski haber okunaklı biçimde eski görünür). Yalnız konu
 * eşleşmesidir: yayının fiyata etkisi ölçülmedi, yön yazılmaz. Okuma başarısızsa "yok" denmez; boşsa yalnız gerçekten
 * taranan pencere söylenir — sabit gün sayısı değil, taranan en eski kayıt (Faz 1b B3a); satır sınırına takıldıysa
 * "son N kayıtta yok".
 */
export type IlgiliHaberDurumu = 'yukleniyor' | 'hazir' | 'hata';

const KAYNAKLAR = 'yalnız Fed, ECB, Avrupa Komisyonu ve EIA yayınlarına bakılır';

function bosMetin(enEski: string | null, sinir: KartHaberleri['sinir']): string {
  if (sinir) return `Son ${sinir.kayit} resmi kayıtta ilgili haber yok (en eskisi ${tarihGun(sinir.enEski)}) · ${KAYNAKLAR}.`;
  return enEski
    ? `İlgili resmi haber yok (${uzunTarihten(enEski)} bu yana kaydedilen yayınlar tarandı) · ${KAYNAKLAR}.`
    : `İlgili resmi haber yok (kayıtlı resmi yayın yok) · ${KAYNAKLAR}.`;
}

export function IlgiliResmiHaber({
  haberler, durum, bayat, enEski = null, sinir = null, simdi = Date.now(),
}: {
  haberler: ResmiAciklama[];
  durum: IlgiliHaberDurumu;
  bayat: boolean;
  /** Taranan pencerenin başı (`kartHaberleri.enEski`). */
  enEski?: string | null;
  sinir?: KartHaberleri['sinir'];
  simdi?: number;
}) {
  return (
    <div className="mt-2.5 border-t border-hairline pt-2">
      <div className="text-[11px] font-bold text-t3">
        İlgili resmi haber{bayat && durum === 'hazir' ? ' (bayat)' : ''}
      </div>
      <div className="text-[10px] font-medium text-t4">{KONU_NOTU}</div>
      {durum === 'yukleniyor' ? (
        <div className="mt-1 h-[14px] w-2/3 animate-pulse rounded bg-fill" />
      ) : durum === 'hata' ? (
        <p className="mt-0.5 text-[11px] font-medium text-t3">Resmi kurum yayınları şu an alınamadı.</p>
      ) : haberler.length === 0 ? (
        <p className="mt-0.5 text-[11px] font-medium text-t3">{bosMetin(enEski, sinir)}</p>
      ) : (
        <ul className="mt-1 flex flex-col gap-1">
          {haberler.map((r) => {
            const gun = gunOnce(r.zaman, simdi);
            return (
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
                  {gun !== null && <span className="font-mono text-t3"> · {gun} gün önce</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
