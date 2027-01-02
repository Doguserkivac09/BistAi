import Link from 'next/link';
import { yuzdeIsaretli } from '@/lib/hisse/bicim';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import type { Gozlem, HacimOlcumu, SektorGunluk, YaklasanBilanco } from '@/lib/bugun-ozet';
import type { KapanisDurumu } from '@/lib/ozet-cumlesi/piyasa';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { BILANCO_SUTUN } from '@/lib/bugun/sinematik';
import { Degisim } from '@/components/new/k2/Degisim';
import { ListeLogosu } from '@/components/new/k2/ListeLogosu';

/**
 * Bugün masaüstü alt şeridinin sütun parçaları (docs/specs/2027-01-02-bugun-sinematik-akis.md Faz A kabul 8):
 * ortak sütun kartı, Gözlemler (mevcut 4 tür, `buildHighlights`), Sektörler (üst 3 + alt 3; çubuk mavi, renk yalnız
 * gerçekleşmiş değişimde), Bilançolar (Yahoo tahmini; her satırda "tahmini", başlıkta kaynak). Her sütun kendi
 * hata/boş metnini taşır (hata ≠ boş, M4). Hüküm yok (İ1).
 */

/** Alt şerit sütun kartı: büyük harf başlık + sağda kısa not. */
export function Sutun({ baslik, not, id, children }: { baslik: string; not?: React.ReactNode; id: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col rounded-[18px] border border-k2-kenar bg-k2-kart px-5 pb-4 pt-4">
      <div className="flex items-baseline justify-between gap-3 border-b border-k2-cizgi pb-3">
        <h2 id={id} className="text-[12.5px] font-semibold uppercase tracking-[0.18em] text-k2-ink">{baslik}</h2>
        {not && <span className="min-w-0 text-right text-[12px] leading-[1.35] text-k2-t3">{not}</span>}
      </div>
      {children}
    </section>
  );
}

export function SutunIskeleti() {
  return <div aria-hidden className="mt-3 h-[180px] animate-pulse rounded-[12px] bg-k2-zemin/60" />;
}

export function SutunMetni({ children, hata = false }: { children: React.ReactNode; hata?: boolean }) {
  return <p className={`pt-3 text-[14px] leading-[1.5] ${hata ? 'text-k2-t2' : 'text-k2-ink'}`}>{children}</p>;
}

export function SutunNotu({ children }: { children: React.ReactNode }) {
  return <p className="mt-auto pt-3 text-[12px] leading-[1.5] text-k2-t3">{children}</p>;
}

export function GozlemSutunu({ durum, gozlemler, not, tarama, hacimOlcumu }: {
  durum: SeritDurumu;
  gozlemler: readonly Gozlem[];
  /** "gün sonu taraması · 22 Ara" ya da `taramaNotu` (`gozlemSutunNotu`). */
  not: string | null;
  tarama: KapanisDurumu;
  hacimOlcumu: HacimOlcumu;
}) {
  const kismi = tarama === 'seans';
  const olculemedi = hacimOlcumu !== 'olculdu' ? K1_METINLERI.bugun.hacimOlculemedi[hacimOlcumu] : null;
  return (
    <Sutun id="bugun-g-gozlemler" baslik="Gözlemler" not={not}>
      {durum === 'yukleniyor' ? (
        <SutunIskeleti />
      ) : durum === 'hata' ? (
        <SutunMetni hata>Gözlemler şu an alınamadı.</SutunMetni>
      ) : gozlemler.length === 0 ? (
        <SutunMetni>{kismi ? 'Şimdilik likit' : 'Likit'} hisselerde olağan dışı bir {olculemedi ? 'fiyat hareketi' : 'hareket'} görünmüyor.</SutunMetni>
      ) : (
        <ul className="divide-y divide-k2-cizgi" aria-label="Gözlemler">
          {gozlemler.map((g) => (
            <li key={g.sym}>
              <Link href={`/hisse/${g.sym}`} className="flex items-start gap-3 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-k2-vurgu-acik">
                <ListeLogosu sembol={g.sym} boyut={36} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-bold text-k2-ink">
                    {g.sym} <span className="ml-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-k2-vurgu-acik">{g.what}</span>
                  </span>
                  <span className="block text-[13px] leading-[1.4] text-k2-t2">{g.note}</span>
                  <span className="block text-[12px] tabular-nums text-k2-t3">günlük değişim {yuzdeIsaretli(g.chg, 1)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {durum === 'hazir' && (
        <SutunNotu>
          Piyasa genelindeki likit hisselerden; takip listene özel değil.
          {kismi && ` Not: ${K1_METINLERI.bugun.kismiGunNotu}.`}
          {olculemedi && ` Hacim gözlemleri bu taramada yok: ${olculemedi}`}
        </SutunNotu>
      )}
    </Sutun>
  );
}

export function SektorSutunu({ durum, sektorler, not }: { durum: SeritDurumu; sektorler: readonly SektorGunluk[]; not: string | null }) {
  const olcek = Math.max(0.1, ...sektorler.map((s) => Math.abs(s.chg)));
  return (
    <Sutun id="bugun-g-sektorler" baslik="Sektörler" not={not}>
      {durum === 'yukleniyor' ? (
        <SutunIskeleti />
      ) : durum === 'hata' ? (
        <SutunMetni hata>Sektörler şu an alınamadı.</SutunMetni>
      ) : sektorler.length === 0 ? (
        <SutunMetni>En az 3 likit hissesi olan sektör yok.</SutunMetni>
      ) : (
        <ul className="pt-1" aria-label="Sektörler">
          {sektorler.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2" aria-label={`${s.name}: ${yuzdeIsaretli(s.chg, 1)}`}>
              <span className="w-[42%] shrink-0 truncate text-[14px] text-k2-ink" aria-hidden>
                {s.name}
                <span className="block text-[11.5px] text-k2-t3">{s.n} likit hisse</span>
              </span>
              <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-k2-cizgi" aria-hidden>
                <span className="absolute inset-y-0 left-0 rounded-full bg-k2-vurgu" style={{ width: `${Math.max((Math.abs(s.chg) / olcek) * 100, 3)}%` }} />
              </span>
              <Degisim deger={s.chg} renkli={false} ok={false} ondalik={1} className="w-[58px] shrink-0 text-right text-[13.5px] font-semibold" />
            </li>
          ))}
        </ul>
      )}
      {durum === 'hazir' && sektorler.length > 0 && (
        <SutunNotu>
          {sektorler.length === 6 ? 'En yüksek 3 ve en düşük 3 sektör' : 'Sektörler'}; değer, sektördeki likit hisselerin günlük değişiminin
          ortancası.{' '}
          <Link href="/makro?tab=sektorler" className="font-semibold text-k2-ink hover:underline">Tüm sektörler <span aria-hidden>→</span></Link>
        </SutunNotu>
      )}
    </Sutun>
  );
}

export function BilancoSutunu({ durum, bilancolar, bilancoDurum }: {
  durum: SeritDurumu;
  bilancolar: readonly YaklasanBilanco[] | null;
  bilancoDurum: 'hazir' | 'hazirlanmadi' | 'hata';
}) {
  return (
    <Sutun id="bugun-g-bilancolar" baslik="Bilançolar" not={BILANCO_SUTUN.kaynak}>
      {durum === 'yukleniyor' ? (
        <SutunIskeleti />
      ) : durum === 'hata' || bilancolar == null || bilancoDurum === 'hata' ? (
        <SutunMetni hata>Bilanço tarihleri şu an alınamadı.</SutunMetni>
      ) : bilancoDurum === 'hazirlanmadi' ? (
        <SutunMetni>{K1_METINLERI.bugun.bilancoHazirlanmadi}</SutunMetni>
      ) : bilancolar.length === 0 ? (
        <SutunMetni>Önümüzdeki 45 günde tahmini bilanço tarihi olan hisse yok.</SutunMetni>
      ) : (
        <ul className="divide-y divide-k2-cizgi" aria-label="Yaklaşan bilançolar">
          {bilancolar.map((b) => {
            const [gun, ay] = b.date.split(' ');
            return (
              <li key={b.sym}>
                <Link href={`/hisse/${b.sym}`} className="flex items-center gap-4 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-k2-vurgu-acik">
                  <span className="w-[44px] shrink-0 text-center">
                    <span className="block text-[22px] font-light leading-none tabular-nums text-k2-ink">{gun}</span>
                    <span className="block text-[11px] uppercase tracking-[0.14em] text-k2-t3">{ay}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold text-k2-ink">{b.sym}</span>
                    <span className="block text-[12.5px] text-k2-t2">{BILANCO_SUTUN.satir}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Sutun>
  );
}
