import { BolumBasligi, SatirListe, Satir } from '@/components/new/k2/Liste';
import { GozlemMaddesi } from '@/components/new/k2/GozlemMaddesi';
import { yuzdeIsaretli } from '@/lib/hisse/bicim';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import type { Gozlem, HacimOlcumu, YaklasanBilanco } from '@/lib/bugun-ozet';
import type { KapanisDurumu } from '@/lib/ozet-cumlesi/piyasa';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { BosMetni, HataMetni, Iskelet } from '@/components/new/k2/durum';
import { BolumKarti, ListeNotu } from './ortak';

/**
 * Bugün · "Gözlemler" (piyasa genelindeki likit hisselerden ölçülen olağan dışı hareketler,
 * `buildHighlights`; takip listesine özel DEĞİL) ve "Yaklaşan bilançolar" (Yahoo tahmini tarih).
 * Gözlem başlığı ölçülen olguyu yazar; konu etiketi mavi (yön/hüküm bildirmez, İ1). K2 dili (K3 Faz A).
 */
export function GozlemlerBolumu({
  durum, gozlemler, tazelik = null, tarama = 'kapali', hacimOlcumu = 'olculdu',
}: {
  durum: SeritDurumu;
  gozlemler: readonly Gozlem[];
  /** Taramanın anı ve verinin günü (`taramaNotu`). */
  tazelik?: string | null;
  /** Taramanın anındaki kapanış durumu; seans içi = kısmi gün (D38). */
  tarama?: KapanisDurumu;
  /** Hacim katı ölçülemediyse hacim gözlemleri yoktur; boş liste "hareket yok" demek değildir. */
  hacimOlcumu?: HacimOlcumu;
}) {
  const kismi = tarama === 'seans';
  const olculemedi = hacimOlcumu !== 'olculdu' ? K1_METINLERI.bugun.hacimOlculemedi[hacimOlcumu] : null;
  const notlar = [
    'Piyasa genelindeki likit hisselerden; takip listene özel değil.',
    kismi ? `Not: ${K1_METINLERI.bugun.kismiGunNotu}.` : null,
    olculemedi ? `Hacim gözlemleri bu taramada yok: ${olculemedi}` : null,
  ].filter(Boolean).join(' ');
  return (
    <section aria-labelledby="bugun-gozlemler">
      <BolumBasligi id="bugun-gozlemler" not={tazelik}>Gözlemler</BolumBasligi>
      {durum === 'yukleniyor' ? (
        <Iskelet yukseklik={180} />
      ) : durum === 'hata' ? (
        <HataMetni>Gözlemler şu an alınamadı.</HataMetni>
      ) : (
        <>
          {gozlemler.length === 0 ? (
            <BosMetni>
              {kismi ? 'Şimdilik likit' : 'Likit'} hisselerde olağan dışı bir {olculemedi ? 'fiyat hareketi' : 'hareket'} görünmüyor.
            </BosMetni>
          ) : (
            <BolumKarti>
              {gozlemler.slice(0, 3).map((g) => (
                <GozlemMaddesi
                  key={g.sym}
                  etiket={`${g.sym} · ${g.what}`}
                  baslik={g.note}
                  meta={[`günlük değişim ${yuzdeIsaretli(g.chg, 1)}`]}
                  href={`/hisse/${g.sym}`}
                />
              ))}
            </BolumKarti>
          )}
          <ListeNotu>{notlar}</ListeNotu>
        </>
      )}
    </section>
  );
}

/**
 * `bilancolar === null`: bilanço verisi okunamadı (hata); `bilancoDurum === 'hazirlanmadi'`: kayıt yok ya da
 * süresi dolmuş; `[]` + hazır: ufukta tahmini tarih yok.
 */
export function BilancolarBolumu({ durum, bilancolar, bilancoDurum = 'hazir' }: {
  durum: SeritDurumu;
  bilancolar: readonly YaklasanBilanco[] | null;
  bilancoDurum?: 'hazir' | 'hazirlanmadi' | 'hata';
}) {
  return (
    <section aria-labelledby="bugun-bilancolar">
      <BolumBasligi id="bugun-bilancolar" not="tahmini tarih">Yaklaşan bilançolar</BolumBasligi>
      {durum === 'yukleniyor' ? (
        <Iskelet yukseklik={120} />
      ) : durum === 'hata' || bilancolar == null || bilancoDurum === 'hata' ? (
        <HataMetni>Bilanço tarihleri şu an alınamadı.</HataMetni>
      ) : bilancoDurum === 'hazirlanmadi' ? (
        <BosMetni>{K1_METINLERI.bugun.bilancoHazirlanmadi}</BosMetni>
      ) : bilancolar.length === 0 ? (
        <BosMetni>Önümüzdeki 45 günde tahmini bilanço tarihi olan hisse yok.</BosMetni>
      ) : (
        <>
          <BolumKarti>
            <SatirListe etiket="Yaklaşan bilançolar">
              {bilancolar.slice(0, 3).map((b) => (
                <Satir key={b.sym} ad={b.sym} logo aciklama={b.note} href={`/hisse/${b.sym}`} deger={b.date} renkli={false} />
              ))}
            </SatirListe>
          </BolumKarti>
          <ListeNotu>{K1_METINLERI.bugun.bilancoNotu}</ListeNotu>
        </>
      )}
    </section>
  );
}
