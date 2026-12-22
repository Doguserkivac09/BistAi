import Link from 'next/link';
import type { GundemListeleri, ResmiAciklama } from '@/lib/dunya-gundemi/okuma';
import { KONU_NOTU, konuAdi } from '@/lib/dunya-gundemi/konu-kart';
import { gunOnce, kararYokMetni, pencereBasligi } from '@/lib/dunya-gundemi/pencere-metni';
import { GUNDEM_KISA_KONU } from '@/lib/dunya-gundemi/sabitler';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { KonuRozetleri } from './KonuRozetleri';
import { tarihGun } from './bicim';

/**
 * Dünya listeleri (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2(b)–B3; kullanıcı kararı 2026-12-22): resmi
 * kurum yayınları iki listede — "Yayın türüne göre" (Fed/ECB kararları önce) ve "Konuya göre". Sabit gün penceresi
 * yok: pencere okunan en eski kayıttan yazılır. Büyük resim sekmesinde kısa görünüm (+ "Tümü → Dünya"), Dünya sayfasında
 * tam görünüm. Sıra yayının türüne göredir; piyasa etkisinin büyüklüğü ölçülmedi, yön yazılmaz, renk nötr.
 * "N gün önce" istemcide `zaman`'dan hesaplanır (sunucu yanıtı önbellekte bayatlamasın).
 */
export type DunyaGorunumu = 'kisa' | 'tam';

const KAYNAK_SATIRI = 'Yalnız Fed, ECB, Avrupa Komisyonu ve ABD EIA yayın başlıkları';
const TUR_ALT_SATIRI = 'Sıra yayının türüne göredir (Fed/ECB kararları önce); piyasa etkisinin büyüklüğü ölçülmedi.';
/** Kademe 1 kısa görünüm: kurum başına son karar gösterilir (`gundem-listeleri.ts` `kisa`). */
const KADEME1_KISA_NOTU = "Fed ve ECB'nin son kararı";

function Satir({ r, simdi, rozet }: { r: ResmiAciklama; simdi: number; rozet: boolean }) {
  const g = gunOnce(r.zaman, simdi);
  return (
    <li className="flex gap-3 py-2">
      <span className="w-[56px] shrink-0 font-mono text-[12px] leading-[1.35] text-t3">
        {tarihGun(r.zaman)}
        {g !== null && <span className="block text-[10.5px]">· {g} gün önce</span>}
      </span>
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
        </span>
        {rozet && <KonuRozetleri r={r} notlu={false} />}
      </div>
    </li>
  );
}

/**
 * `adetBaslikta`: kayıt sayısı başlıkta zaten yazılıysa kesilme notu yalnız "en yeni N" der. `secim`: gösterilen satırlar
 * "en yeni N" değil başka bir seçimse (kademe 1 kısa görünüm) onun adı; not "<secim> · N kayıt" olur.
 */
function Baslik4({ children, adet, gosterilen, adetBaslikta = false, secim }: { children: React.ReactNode; adet: number; gosterilen: number; adetBaslikta?: boolean; secim?: string }) {
  return (
    <h4 className="mt-3 text-[12.5px] font-bold text-ink">
      {children}
      {adet > gosterilen && (secim ? (
        <span className="font-medium text-t3">
          {` · ${secim} · `}<span className="font-mono">{adet}</span> kayıt
        </span>
      ) : (
        <span className="font-medium text-t3">
          {' · en yeni '}<span className="font-mono">{gosterilen}</span>
          {!adetBaslikta && <> / <span className="font-mono">{adet}</span> kayıt</>}
        </span>
      ))}
    </h4>
  );
}

function TurListesi({ g, kisa, simdi }: { g: GundemListeleri; kisa: boolean; simdi: number }) {
  return (
    <div className="min-w-0">
      <h3 className="text-[14px] font-extrabold text-ink">Yayın türüne göre</h3>
      <p className="mt-0.5 text-[11.5px] font-medium text-t3">{TUR_ALT_SATIRI}</p>
      {g.turSirasi.map((k) => {
        const liste = kisa ? k.kisa : k.haberler;
        return (
          <div key={k.kademe}>
            <Baslik4 adet={k.adet} gosterilen={liste.length} secim={kisa && k.kademe === 1 ? KADEME1_KISA_NOTU : undefined}>{k.baslik}</Baslik4>
            {liste.length === 0 ? (
              <p className="mt-1 text-[12.5px] text-t2">{kararYokMetni(g.enEski, g.sinir)}</p>
            ) : (
              <ul className="divide-y divide-hairline">{liste.map((r) => <Satir key={r.id} r={r} simdi={simdi} rozet />)}</ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function KonuListesi({ g, kisa, simdi }: { g: GundemListeleri; kisa: boolean; simdi: number }) {
  const gruplar = kisa ? g.konular.slice(0, GUNDEM_KISA_KONU) : g.konular;
  return (
    <div className="min-w-0">
      <h3 className="text-[14px] font-extrabold text-ink">Konuya göre</h3>
      <p className="mt-0.5 text-[11.5px] font-medium text-t3">{KONU_NOTU} · bir yayın birden çok konuda görünebilir</p>
      {gruplar.length === 0 && <p className="mt-2 text-[12.5px] text-t2">Kayıtlı resmi yayın yok (veri yok).</p>}
      {gruplar.map((k) => {
        const liste = kisa ? k.haberler.slice(0, 1) : k.haberler;
        return (
          <div key={k.grup ?? '-'}>
            <Baslik4 adet={k.adet} gosterilen={liste.length} adetBaslikta>
              {k.grup ? konuAdi(k.grup) : 'Konu eşleşmesi yok'} <span className="font-mono font-medium text-t3">({k.adet} kayıt)</span>
            </Baslik4>
            {k.grup === null && <p className="text-[11px] font-medium text-t3">denetim ve sınıflanamayan yayınlar konu almaz</p>}
            <ul className="divide-y divide-hairline">{liste.map((r) => <Satir key={r.id} r={r} simdi={simdi} rozet={false} />)}</ul>
          </div>
        );
      })}
    </div>
  );
}

export function DunyaListeleri({
  durum, gundem, gorunum, simdi = Date.now(), veriVar = true, bayat = false,
}: {
  durum: SeritDurumu;
  /** `/api/dunya-gundemi` `gundem`; null = resmi kayıt okuması başarısız. */
  gundem: GundemListeleri | null;
  gorunum: DunyaGorunumu;
  simdi?: number;
  /** Hiç başarılı toplama olmadıysa false (Dünya sayfası, D3). */
  veriVar?: boolean;
  bayat?: boolean;
}) {
  const kisa = gorunum === 'kisa';
  const hazir = durum === 'hazir' && gundem !== null;
  return (
    <section className={kisa ? 'ie-glass rounded-[16px] px-4 py-3.5' : 'mt-5 rounded-[14px] border border-hairline bg-panel px-4 py-3.5'}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={kisa ? 'text-[14px] font-extrabold text-ink' : 'text-[15px] font-extrabold text-ink'}>
          {kisa ? 'Dünya: resmi kurum yayınları' : 'Resmi kurum yayınları'}{hazir && bayat ? ' (bayat)' : ''}
        </h2>
        {kisa && <Link href="/makro/dunya" className="text-[12px] font-bold text-ink underline-offset-2 hover:underline">Tümü → Dünya</Link>}
      </div>
      <p className="mt-0.5 text-[12px] font-medium text-t3">
        {KAYNAK_SATIRI} · başlıklar kurumun kendi metnidir, olduğu gibi · resmi kurum yayını · EN
        {hazir && <> · {pencereBasligi(gundem.enEski, gundem.sinir)}</>}
      </p>
      {durum === 'yukleniyor' ? (
        <div className="mt-3 flex flex-col gap-2">{[0, 1, 2].map((i) => <div key={i} className="h-[38px] animate-pulse rounded-[10px] bg-fill" />)}</div>
      ) : !hazir ? (
        <p className="mt-3 text-[13px] text-t2">Resmi kurum yayınları şu an alınamadı.</p>
      ) : !veriVar ? (
        <p className="mt-3 text-[13px] text-t2">Henüz veri toplanmadı; resmi kurum yayınları ilk güncellemeden sonra görünür.</p>
      ) : (
        <div className="mt-2 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <TurListesi g={gundem} kisa={kisa} simdi={simdi} />
          <KonuListesi g={gundem} kisa={kisa} simdi={simdi} />
        </div>
      )}
    </section>
  );
}
