import { BolumBasligi, CubukSatir, SatirListe, Satir } from '@/components/new/k2/Liste';
import { GozlemMaddesi } from '@/components/new/k2/GozlemMaddesi';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import { ESIK, type HacimOlcumu, type SatirHacim, type SatirIslem, type SektorGunluk } from '@/lib/bugun-ozet';
import type { KapanisDurumu } from '@/lib/ozet-cumlesi/piyasa';
import { goreceZaman, gundemSec, hacimKatiMetni, sektorSecimi, tlHacimMetni } from '@/lib/bugun/gorunum';
import { sayiMetni } from '@/lib/k1-bicim';
import type { HaberItem } from '@/app/api/haber/route';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { BosMetni, HataMetni, Iskelet } from '@/components/new/k2/durum';
import { AltBaslik, BolumKarti, ListeNotu, TumuBaglantisi } from './ortak';

/**
 * Bugün · "Piyasada bugün": (a) hacmi olağan dışı artanlar (son hacim ÷ önceki 5 günün ortalaması,
 * `relVol5` ≥ eşik; fiyat yönünden bağımsız), (b) en çok işlem görenler (TL hacim), (c) sektörler
 * (likit üyelerin günlük değişim ORTANCASI; en yüksek 2 + en düşük 1; çubuk mavi, kullanıcı kararı 1),
 * (d) gündemden 2 başlık. Listeler kısa (kullanıcı kararı 2, C seçeneği); hedef sayfası olan sektörler
 * ve gündemde "Tümü →". Tarama seans içindeyse son günün hacmi kısmidir (D38): not eklenir, boş
 * metin "şimdilik" der. `hacimliler === null` = eski/eksik yanıt → hata metni (boş sayılmaz). K2 dili (K3 Faz A).
 */
export function PiyasadaBugun({
  durum, hacimliler, hacimOlcumu = 'olculdu', traded, sectors, haberDurumu, haberler, an, tazelik = null, tarama = 'kapali',
}: {
  durum: SeritDurumu;
  /** null: yanıtta alan yok (eski/eksik yanıt) — boş değil, hata. */
  hacimliler: readonly SatirHacim[] | null;
  /** D38: yarım gün ya da ölçülemeyen kat — boş liste "yok" demek değildir. */
  hacimOlcumu?: HacimOlcumu;
  traded: readonly SatirIslem[];
  sectors: readonly SektorGunluk[];
  haberDurumu: SeritDurumu;
  haberler: readonly HaberItem[];
  an: Date;
  /** Bölüm notu, `taramaNotu` (ör. "gün sonu, 22 Ara"). */
  tazelik?: string | null;
  /** Taramanın anındaki kapanış durumu (`taramaDurumu`); seans içi = kısmi gün hacmi. */
  tarama?: KapanisDurumu;
}) {
  const kismi = tarama === 'seans';
  const sektor3 = sektorSecimi(sectors);
  const olcek = Math.max(0.1, ...sektor3.map((s) => Math.abs(s.chg)));
  const gundem = gundemSec(haberler, an);

  return (
    <section aria-labelledby="bugun-piyasa">
      <BolumBasligi id="bugun-piyasa" not={tazelik}>Piyasada bugün</BolumBasligi>

      <AltBaslik not="5 günlük ortalamaya göre">Hacmi olağan dışı artanlar</AltBaslik>
      {durum === 'yukleniyor' ? (
        <Iskelet yukseklik={150} />
      ) : durum === 'hata' ? (
        <HataMetni>Piyasa taraması şu an alınamadı.</HataMetni>
      ) : hacimliler == null ? (
        <HataMetni>Hacim listesi şu an alınamadı.</HataMetni>
      ) : hacimOlcumu !== 'olculdu' ? (
        <BosMetni>{K1_METINLERI.bugun.hacimOlculemedi[hacimOlcumu]}</BosMetni>
      ) : hacimliler.length === 0 ? (
        <BosMetni>
          {kismi ? 'Şimdilik' : 'Bu taramada'} hacmi son 5 günün ortalamasının {sayiMetni(ESIK.hacimKati, 1)} katını aşan likit hisse yok
          {kismi ? ` (${K1_METINLERI.bugun.kismiGunNotu}).` : '.'}
        </BosMetni>
      ) : (
        <>
          <BolumKarti>
            <SatirListe etiket="Hacmi olağan dışı artanlar">
              {hacimliler.slice(0, 3).map((h) => (
                <Satir key={h.sym} ad={h.sym} logo aciklama="hacim / 5 günlük ortalama" href={`/hisse/${h.sym}`} deger={hacimKatiMetni(h.relVol5)} degisim={h.chg} renkli />
              ))}
            </SatirListe>
          </BolumKarti>
          <ListeNotu>
            {K1_METINLERI.bugun.hacimNotu}
            {kismi && ` Not: ${K1_METINLERI.bugun.kismiGunNotu}.`}
          </ListeNotu>
        </>
      )}

      {durum !== 'hata' && (
        <>
          <AltBaslik not={kismi ? 'TL hacim, kısmi gün' : 'TL hacim'}>En çok işlem görenler</AltBaslik>
          {durum === 'yukleniyor' ? (
            <Iskelet yukseklik={150} />
          ) : traded.length === 0 ? (
            <BosMetni>Taramada işlem hacmi olan likit hisse yok.</BosMetni>
          ) : (
            <BolumKarti>
              <SatirListe etiket="En çok işlem görenler">
                {traded.slice(0, 3).map((t) => (
                  <Satir key={t.sym} ad={t.sym} logo aciklama="günlük TL işlem hacmi" href={`/hisse/${t.sym}`} deger={tlHacimMetni(t.tlHacim)} degisim={t.chg} renkli />
                ))}
              </SatirListe>
            </BolumKarti>
          )}

          <AltBaslik not="ortanca değişim">Sektörler</AltBaslik>
          {durum === 'yukleniyor' ? (
            <Iskelet yukseklik={110} />
          ) : sektor3.length === 0 ? (
            <BosMetni>En az 3 likit hissesi olan sektör yok.</BosMetni>
          ) : (
            <>
              <BolumKarti>
                {sektor3.map((s) => (
                  <CubukSatir key={s.id} ad={s.name} alt={`${s.n} likit hisse`} deger={s.chg} olcek={olcek} />
                ))}
              </BolumKarti>
              <ListeNotu>
                {sektor3.length === 3 && sectors.length > 3 ? 'En yüksek 2 ve en düşük sektör' : 'Sektörler'}; değer, sektördeki likit hisselerin günlük değişiminin ortancası.
              </ListeNotu>
            </>
          )}
          <TumuBaglantisi href="/makro?tab=sektorler">Tüm sektörler</TumuBaglantisi>
        </>
      )}

      <AltBaslik not="başlıklar kaynaktan aynen">Gündemden</AltBaslik>
      {haberDurumu === 'yukleniyor' ? (
        <Iskelet yukseklik={120} />
      ) : haberDurumu === 'hata' ? (
        <HataMetni>Haberler şu an alınamadı.</HataMetni>
      ) : gundem.length === 0 ? (
        <BosMetni>Son 7 günde haber başlığı yok.</BosMetni>
      ) : (
        <BolumKarti>
          {gundem.map((h) => (
            <GozlemMaddesi
              key={h.link}
              baslik={`“${h.baslik}”`}
              meta={[h.kaynak, goreceZaman(h.tarih, an), K1_METINLERI.bugun.gundemEtkisi]}
              href={h.link}
            />
          ))}
        </BolumKarti>
      )}
      <TumuBaglantisi href="/makro?tab=gundem">Tüm haberler</TumuBaglantisi>
    </section>
  );
}
