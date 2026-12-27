import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { CubukSatir } from '@/components/new/k1/CubukSatir';
import { GozlemMaddesi } from '@/components/new/k1/GozlemMaddesi';
import { SatirListe, Satir } from '@/components/new/k1/SatirListe';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import { ESIK, type SatirHacim, type SatirIslem, type SektorGunluk } from '@/lib/bugun-ozet';
import { goreceZaman, gundemSec, hacimKatiMetni, tlHacimMetni } from '@/lib/bugun/gorunum';
import { sayiMetni } from '@/lib/k1-bicim';
import type { HaberItem } from '@/app/api/haber/route';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { AltBaslik, BosMetni, HataMetni, Iskelet, ListeNotu, TumuBaglantisi } from './ortak';

/**
 * Bugün · "Piyasada bugün": (a) hacmi olağandışı artanlar (son hacim ÷ son 5 günün ortalaması,
 * `relVol5` ≥ eşik; fiyat yönünden bağımsız), (b) en çok işlem görenler (TL hacim), (c) sektörler
 * (likit üyelerin günlük değişim ORTANCASI; çubuk mavi, kullanıcı kararı 1), (d) gündemden 2 başlık.
 * Her listede ilk 3 ve "Tümü →" (kullanıcı kararı 2, C seçeneği). Veri `/api/bugun` taraması + `/api/haber`.
 */
export function PiyasadaBugun({
  durum, hacimliler, traded, sectors, haberDurumu, haberler, an, tazelik = null,
}: {
  durum: SeritDurumu;
  hacimliler: readonly SatirHacim[];
  traded: readonly SatirIslem[];
  sectors: readonly SektorGunluk[];
  haberDurumu: SeritDurumu;
  haberler: readonly HaberItem[];
  an: Date;
  /** Taramanın zamanı, ör. "tarama 22 Ara 18:30". */
  tazelik?: string | null;
}) {
  const sektor3 = sectors.slice(0, 3);
  const olcek = Math.max(0.1, ...sektor3.map((s) => Math.abs(s.chg)));
  const gundem = gundemSec(haberler, an);

  return (
    <section aria-labelledby="bugun-piyasa">
      <BolumBasligi id="bugun-piyasa" not={tazelik}>Piyasada bugün</BolumBasligi>

      <AltBaslik not="5 günlük ortalamaya göre">Hacmi olağandışı artanlar</AltBaslik>
      {durum === 'yukleniyor' ? (
        <Iskelet yukseklik={150} />
      ) : durum === 'hata' ? (
        <HataMetni>Piyasa taraması şu an alınamadı.</HataMetni>
      ) : hacimliler.length === 0 ? (
        <BosMetni>Bugün hacmi son 5 günün ortalamasının {sayiMetni(ESIK.hacimKati, 1)} katını aşan likit hisse yok.</BosMetni>
      ) : (
        <>
          <SatirListe etiket="Hacmi olağandışı artanlar">
            {hacimliler.slice(0, 3).map((h) => (
              <Satir key={h.sym} ad={h.sym} aciklama="hacim / 5 günlük ortalama" href={`/hisse/${h.sym}`} deger={hacimKatiMetni(h.relVol5)} degisim={h.chg} renkli />
            ))}
          </SatirListe>
          <ListeNotu>{K1_METINLERI.bugun.hacimNotu}</ListeNotu>
        </>
      )}

      {durum !== 'hata' && (
        <>
          <AltBaslik not="TL hacim">En çok işlem görenler</AltBaslik>
          {durum === 'yukleniyor' ? (
            <Iskelet yukseklik={150} />
          ) : traded.length === 0 ? (
            <BosMetni>Taramada işlem hacmi olan likit hisse yok.</BosMetni>
          ) : (
            <SatirListe etiket="En çok işlem görenler">
              {traded.slice(0, 3).map((t) => (
                <Satir key={t.sym} ad={t.sym} aciklama="günlük TL işlem hacmi" href={`/hisse/${t.sym}`} deger={tlHacimMetni(t.tlHacim)} degisim={t.chg} renkli />
              ))}
            </SatirListe>
          )}

          <AltBaslik not="ortanca değişim">Sektörler bugün</AltBaslik>
          {durum === 'yukleniyor' ? (
            <Iskelet yukseklik={110} />
          ) : sektor3.length === 0 ? (
            <BosMetni>En az 3 likit hissesi olan sektör yok.</BosMetni>
          ) : (
            <>
              <div className="border-b border-k1-cizgi pb-2">
                {sektor3.map((s) => (
                  <CubukSatir key={s.id} ad={s.name} alt={`${s.n} likit hisse`} deger={s.chg} olcek={olcek} tur="notr" />
                ))}
              </div>
              <ListeNotu>En yüksek 3 sektör; değer, sektördeki likit hisselerin günlük değişiminin ortancası.</ListeNotu>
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
        gundem.map((h) => (
          <GozlemMaddesi
            key={h.link}
            baslik={`“${h.baslik}”`}
            meta={[h.kaynak, goreceZaman(h.tarih, an), K1_METINLERI.bugun.gundemEtkisi]}
            href={h.link}
          />
        ))
      )}
      <TumuBaglantisi href="/makro?tab=gundem">Tüm haberler</TumuBaglantisi>
    </section>
  );
}
