import Link from 'next/link';
import { degisimYonu, ilkSonYuzde } from '@/lib/bicim-cekirdek';
import { sayiMetni } from '@/lib/k1-bicim';
import { yonSinifi } from '@/lib/hisse/bicim';
import { takipNotlari, TAKIP_SPARK_GUN, type BugunPortfoyKarti } from '@/lib/bugun/gorunum';
import type { Gozlem, HacimOlcumu, SektorGunluk, YaklasanBilanco } from '@/lib/bugun-ozet';
import type { KapanisDurumu } from '@/lib/ozet-cumlesi/piyasa';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import { Degisim } from '@/components/new/k2/Degisim';
import { ListeLogosu } from '@/components/new/k2/ListeLogosu';
import { Sparkline } from '@/components/new/k2/Sparkline';
import type { RadarSatiri } from '@/components/new/bugun/Radarim';
import { BilancoSutunu, GozlemSutunu, SektorSutunu, Sutun, SutunIskeleti, SutunMetni, SutunNotu } from './SeritSutunlari';

/**
 * Bugün masaüstü alt şeridi (docs/specs/2027-01-02-bugun-sinematik-akis.md Faz A kabul 8; müdür kararı "Kaybolan
 * bloklar"): dört sütun — Radarım (takip listesinin ilk 5'i; üstünde Portföy kutusu, yalnız oturum + pozisyon varken),
 * Gözlemler, Sektörler, Bilançolar. Portföy kutusunda "bugün" (önceki işlem günü kapanışına göre) ve "maliyete göre"
 * ayrı etiketle yazılır. Oturum yoksa Radarım "Takip listesi için giriş yap" der. Hesaplar `lib/bugun/gorunum.ts`.
 */

const isaretliTl = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${sayiMetni(Math.abs(v), 0)} ₺`;

export function PortfoyKutusu({ durum, kart }: { durum: 'hata' | 'hazir'; kart: BugunPortfoyKarti | null }) {
  const g = kart?.gunluk ?? null;
  const m = kart?.maliyet ?? null;
  return (
    <Sutun id="bugun-g-portfoy" baslik="Portföyün" not={<Link href="/portfolyo" className="font-semibold text-k2-vurgu-acik hover:underline">Portföy <span aria-hidden>→</span></Link>}>
      {durum === 'hata' || !kart ? (
        <SutunMetni hata>Portföyün şu an alınamadı.</SutunMetni>
      ) : kart.deger == null ? (
        <SutunMetni hata>Portföyündeki hisselerin fiyatları şu an alınamadı.</SutunMetni>
      ) : (
        <>
          <p className="pt-3 text-[26px] font-light leading-none tracking-[-0.02em] tabular-nums text-k2-ink">{sayiMetni(kart.deger, 0)} ₺</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
            <div>
              <dt className="text-k2-t3">bugün</dt>
              <dd className="font-semibold">
                {g ? (
                  <>
                    <Degisim deger={g.pct} renkli /> <span className={`tabular-nums ${yonSinifi(g.pct)}`}>{isaretliTl(g.kar)}</span>
                  </>
                ) : <span className="font-normal text-k2-t2">hesaplanamadı</span>}
              </dd>
            </div>
            <div>
              <dt className="text-k2-t3">maliyete göre</dt>
              <dd className="font-semibold">
                {m ? (
                  <>
                    <Degisim deger={m.pct} renkli ondalik={1} /> <span className={`tabular-nums ${yonSinifi(m.pct, 1)}`}>{isaretliTl(m.kar)}</span>
                  </>
                ) : <span className="font-normal text-k2-t2">alış fiyatı eksik</span>}
              </dd>
            </div>
          </dl>
          <SutunNotu>
            {g ? `"Bugün": ${g.etiket}. ` : ''}
            {K1_METINLERI.bugun.portfoyNotuGenis}
            {kart.fiyatliPozisyon < kart.toplamPozisyon ? ` Değer ${kart.fiyatliPozisyon}/${kart.toplamPozisyon} pozisyondan.` : ''}
            {kart.bayat > 0 ? ` ${kart.bayat} pozisyonun fiyatı bayat.` : ''}
          </SutunNotu>
        </>
      )}
    </Sutun>
  );
}

export function RadarSutunu({ durum, satirlar, toplam }: {
  durum: 'yukleniyor' | 'yok' | 'hata' | 'hazir';
  satirlar: readonly RadarSatiri[];
  toplam: number;
}) {
  const not = takipNotlari(satirlar);
  return (
    <Sutun
      id="bugun-g-radar"
      baslik="Radarım"
      not={durum === 'hazir' && toplam > satirlar.length ? (
        <Link href="/portfolyo?tab=takip" className="font-semibold text-k2-ink hover:underline">Tümünü gör <span aria-hidden>→</span></Link>
      ) : `son ${TAKIP_SPARK_GUN} gün`}
    >
      {durum === 'yukleniyor' ? (
        <SutunIskeleti />
      ) : durum === 'yok' ? (
        <SutunMetni>
          <Link href="/giris" className="font-semibold text-k2-vurgu-acik hover:underline">Takip listesi için giriş yap <span aria-hidden>→</span></Link>
        </SutunMetni>
      ) : durum === 'hata' ? (
        <SutunMetni hata>Takip listen şu an alınamadı.</SutunMetni>
      ) : satirlar.length === 0 ? (
        <SutunMetni>Takip listen boş.</SutunMetni>
      ) : (
        <>
          <ul className="divide-y divide-k2-cizgi" aria-label="Takip listen">
            {satirlar.map((s) => (
              <li key={s.sym}>
                <Link href={`/hisse/${s.sym}`} className="flex items-center gap-3 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-k2-vurgu-acik">
                  <ListeLogosu sembol={s.sym} boyut={36} />
                  <span className="min-w-[72px] flex-1">
                    <span className="block truncate text-[14px] font-bold text-k2-ink">{s.sym}</span>
                    <span className="block truncate text-[12px] text-k2-t3" title={s.cip?.metin}>{[not.satir.get(s.sym) ?? s.aciklama, s.cip?.metin].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Sparkline degerler={s.spark} genislik={56} yukseklik={28} yon={degisimYonu(ilkSonYuzde(s.spark))} className="shrink-0" />
                  <span className="w-[72px] shrink-0 text-right">
                    <span className="block text-[13.5px] font-semibold tabular-nums text-k2-ink">{s.fiyat != null ? sayiMetni(s.fiyat, 2) : 'veri yok'}</span>
                    <Degisim deger={s.fiyat != null ? s.chg : null} renkli ok={false} className="block text-[12px] font-semibold" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <SutunNotu>
            Değişim önceki işlem günü kapanışına göre; çizgi son {TAKIP_SPARK_GUN} işlem günü kapanışı. Kaynak: Yahoo Finance.
            {toplam <= satirlar.length ? ` Takip listendeki ${toplam} hissenin tamamı.` : ` İlk ${satirlar.length}; listende ${toplam} hisse var.`}
          </SutunNotu>
        </>
      )}
    </Sutun>
  );
}

export function AltSerit({ portfoy, radar, gozlem, sektor, bilanco }: {
  /** null: oturum yok ya da pozisyon yok → kutu çizilmez. */
  portfoy: { durum: 'hata' | 'hazir'; kart: BugunPortfoyKarti | null } | null;
  radar: { durum: 'yukleniyor' | 'yok' | 'hata' | 'hazir'; satirlar: readonly RadarSatiri[]; toplam: number };
  gozlem: { durum: SeritDurumu; gozlemler: readonly Gozlem[]; not: string | null; tarama: KapanisDurumu; hacimOlcumu: HacimOlcumu };
  sektor: { durum: SeritDurumu; sektorler: readonly SektorGunluk[]; not: string | null };
  bilanco: { durum: SeritDurumu; bilancolar: readonly YaklasanBilanco[] | null; bilancoDurum: 'hazir' | 'hazirlanmadi' | 'hata' };
}) {
  return (
    <div className="grid grid-cols-2 items-stretch gap-5 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
      <div className="flex min-w-0 flex-col gap-5">
        {portfoy && <PortfoyKutusu durum={portfoy.durum} kart={portfoy.kart} />}
        <RadarSutunu durum={radar.durum} satirlar={radar.satirlar} toplam={radar.toplam} />
      </div>
      <GozlemSutunu {...gozlem} />
      <SektorSutunu {...sektor} />
      <BilancoSutunu {...bilanco} />
    </div>
  );
}
