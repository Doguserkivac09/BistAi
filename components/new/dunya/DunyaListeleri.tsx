import Link from 'next/link';
import type { GundemListeleri, ResmiAciklama } from '@/lib/dunya-gundemi/okuma';
import { KONU_NOTU, konuAdi } from '@/lib/dunya-gundemi/konu-kart';
import { gunOnce, kararYokMetni, pencereBasligi } from '@/lib/dunya-gundemi/pencere-metni';
import { GUNDEM_KISA_KONU } from '@/lib/dunya-gundemi/sabitler';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { GozlemMaddesi } from '@/components/new/k1/GozlemMaddesi';
import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { konuRozetleri } from './KonuRozetleri';
import { tarihGun } from './bicim';

/**
 * Dünya listeleri (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2(b)–B3; kullanıcı kararı 2026-12-22): resmi
 * kurum yayınları iki listede — "Yayın türüne göre" (Fed/ECB kararları önce) ve "Konuya göre". Sabit gün penceresi
 * yok: pencere okunan en eski kayıttan yazılır. Büyük resim sekmesinde kısa görünüm (+ "Tümü → Dünya"), Dünya sayfasında
 * tam görünüm. Sıra yayının türüne göredir; piyasa etkisinin büyüklüğü ölçülmedi, yön yazılmaz, renk nötr.
 * K1 görünümü (docs/specs/2026-12-27-tasarim-k1.md Faz 1c): her yayın `GozlemMaddesi` (konu etiketi, başlık, kaynak ve
 * tarih); iki liste alt alta, tek okuma sütununda.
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
    <li>
      <GozlemMaddesi
        etiketler={rozet ? konuRozetleri(r) : null}
        baslik={`“${r.baslik}”`}
        href={r.url ?? undefined}
        meta={[r.kaynak, tarihGun(r.zaman), g !== null ? `${g} gün önce` : null]}
      />
    </li>
  );
}

/**
 * `adetBaslikta`: kayıt sayısı başlıkta zaten yazılıysa kesilme notu yalnız "en yeni N" der. `secim`: gösterilen satırlar
 * "en yeni N" değil başka bir seçimse (kademe 1 kısa görünüm) onun adı; not "<secim> · N kayıt" olur.
 */
function Baslik4({ children, adet, gosterilen, adetBaslikta = false, secim }: { children: React.ReactNode; adet: number; gosterilen: number; adetBaslikta?: boolean; secim?: string }) {
  return (
    <h4 className="mt-5 text-[15px] font-semibold text-k1-ink">
      {children}
      {adet > gosterilen && (secim ? (
        <span className="font-normal text-k1-t2">
          {` · ${secim} · `}<span className="tabular-nums">{adet}</span> kayıt
        </span>
      ) : (
        <span className="font-normal text-k1-t2">
          {' · en yeni '}<span className="tabular-nums">{gosterilen}</span>
          {!adetBaslikta && <> / <span className="tabular-nums">{adet}</span> kayıt</>}
        </span>
      ))}
    </h4>
  );
}

function TurListesi({ g, kisa, simdi }: { g: GundemListeleri; kisa: boolean; simdi: number }) {
  return (
    <div className="min-w-0">
      <h3 className="pt-4 text-[16px] font-semibold text-k1-ink">Yayın türüne göre</h3>
      <p className="text-[13px] text-k1-t2">{TUR_ALT_SATIRI}</p>
      {g.turSirasi.map((k) => {
        const liste = kisa ? k.kisa : k.haberler;
        return (
          <div key={k.kademe}>
            <Baslik4 adet={k.adet} gosterilen={liste.length} secim={kisa && k.kademe === 1 ? KADEME1_KISA_NOTU : undefined}>{k.baslik}</Baslik4>
            {liste.length === 0 ? (
              <p className="mt-1 text-[14px] text-k1-t2">{kararYokMetni(g.enEski, g.sinir)}</p>
            ) : (
              <ul>{liste.map((r) => <Satir key={r.id} r={r} simdi={simdi} rozet />)}</ul>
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
      <h3 className="pt-8 text-[16px] font-semibold text-k1-ink">Konuya göre</h3>
      <p className="text-[13px] text-k1-t2">{KONU_NOTU} · bir yayın birden çok konuda görünebilir</p>
      {gruplar.length === 0 && <p className="mt-2 text-[14px] text-k1-t2">Kayıtlı resmi yayın yok (veri yok).</p>}
      {gruplar.map((k) => {
        const liste = kisa ? k.haberler.slice(0, 1) : k.haberler;
        return (
          <div key={k.grup ?? '-'}>
            <Baslik4 adet={k.adet} gosterilen={liste.length} adetBaslikta>
              {k.grup ? konuAdi(k.grup) : 'Konu eşleşmesi yok'} <span className="font-normal tabular-nums text-k1-t2">({k.adet} kayıt)</span>
            </Baslik4>
            {k.grup === null && <p className="text-[13px] text-k1-t2">denetim ve sınıflanamayan yayınlar konu almaz</p>}
            <ul>{liste.map((r) => <Satir key={r.id} r={r} simdi={simdi} rozet={false} />)}</ul>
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
    <section aria-labelledby={`dunya-${gorunum}`} className={kisa ? undefined : 'mt-2'}>
      <div className="flex items-baseline justify-between gap-3">
        <BolumBasligi id={`dunya-${gorunum}`}>
          {kisa ? 'Dünya: resmi kurum yayınları' : 'Resmi kurum yayınları'}{hazir && bayat ? ' (bayat)' : ''}
        </BolumBasligi>
        {kisa && <Link href="/makro/dunya" className="shrink-0 text-[14px] font-medium text-k1-t2 hover:text-k1-ink">Tümü → Dünya</Link>}
      </div>
      <p className="text-[13px] leading-[1.5] text-k1-t2">
        {KAYNAK_SATIRI} · başlıklar kurumun kendi metnidir, olduğu gibi · resmi kurum yayını · EN
        {hazir && <> · {pencereBasligi(gundem.enEski, gundem.sinir)}</>}
      </p>
      {durum === 'yukleniyor' ? (
        <div className="mt-3 flex flex-col gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-[56px] animate-pulse rounded-[10px] bg-k1-fill" />)}</div>
      ) : !hazir ? (
        <p className="mt-3 text-[15px] text-k1-t2">Resmi kurum yayınları şu an alınamadı.</p>
      ) : !veriVar ? (
        <p className="mt-3 text-[15px] text-k1-t2">Henüz veri toplanmadı; resmi kurum yayınları ilk güncellemeden sonra görünür.</p>
      ) : (
        <div>
          <TurListesi g={gundem} kisa={kisa} simdi={simdi} />
          <KonuListesi g={gundem} kisa={kisa} simdi={simdi} />
        </div>
      )}
    </section>
  );
}
