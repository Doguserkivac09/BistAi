import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { GozlemMaddesi } from '@/components/new/k1/GozlemMaddesi';
import { SatirListe, Satir } from '@/components/new/k1/SatirListe';
import { degisimMetni } from '@/lib/k1-bicim';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import type { Gozlem, YaklasanBilanco } from '@/lib/bugun-ozet';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { BosMetni, HataMetni, Iskelet, ListeNotu } from './ortak';

/**
 * Bugün · "Gözlemler" (piyasa genelindeki likit hisselerden ölçülen olağan dışı hareketler,
 * `buildHighlights`; takip listesine özel DEĞİL) ve "Yaklaşan bilançolar" (Yahoo tahmini tarih).
 * Gözlem başlığı ölçülen olguyu yazar; konu etiketi mavi (yön/hüküm bildirmez, İ1).
 */
export function GozlemlerBolumu({ durum, gozlemler }: { durum: SeritDurumu; gozlemler: readonly Gozlem[] }) {
  return (
    <section aria-labelledby="bugun-gozlemler">
      <BolumBasligi id="bugun-gozlemler" not="piyasa geneli, likit hisseler">Gözlemler</BolumBasligi>
      {durum === 'yukleniyor' ? (
        <Iskelet yukseklik={180} />
      ) : durum === 'hata' ? (
        <HataMetni>Gözlemler şu an alınamadı.</HataMetni>
      ) : gozlemler.length === 0 ? (
        <BosMetni>Likit hisselerde olağan dışı bir hareket görünmüyor.</BosMetni>
      ) : (
        gozlemler.slice(0, 3).map((g) => (
          <GozlemMaddesi
            key={g.sym}
            etiket={`${g.sym} · ${g.what}`}
            baslik={g.note}
            meta={[`günlük değişim ${degisimMetni(g.chg)}`]}
            href={`/hisse/${g.sym}`}
          />
        ))
      )}
    </section>
  );
}

/** `bilancolar === null`: bilanço verisi okunamadı (hata); `[]`: ufukta tahmini tarih yok. */
export function BilancolarBolumu({ durum, bilancolar }: { durum: SeritDurumu; bilancolar: readonly YaklasanBilanco[] | null }) {
  return (
    <section aria-labelledby="bugun-bilancolar">
      <BolumBasligi id="bugun-bilancolar" not="tahmini tarih">Yaklaşan bilançolar</BolumBasligi>
      {durum === 'yukleniyor' ? (
        <Iskelet yukseklik={120} />
      ) : durum === 'hata' || bilancolar == null ? (
        <HataMetni>Bilanço tarihleri şu an alınamadı.</HataMetni>
      ) : bilancolar.length === 0 ? (
        <BosMetni>Önümüzdeki 45 günde tahmini bilanço tarihi olan hisse yok.</BosMetni>
      ) : (
        <>
          <SatirListe etiket="Yaklaşan bilançolar">
            {bilancolar.slice(0, 3).map((b) => (
              <Satir key={b.sym} ad={b.sym} aciklama={b.note} href={`/hisse/${b.sym}`} deger={b.date} renkli={false} />
            ))}
          </SatirListe>
          <ListeNotu>{K1_METINLERI.bugun.bilancoNotu}</ListeNotu>
        </>
      )}
    </section>
  );
}
