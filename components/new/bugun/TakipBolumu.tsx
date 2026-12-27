import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { SatirListe, Satir } from '@/components/new/k1/SatirListe';
import { degisimYonu, sayiMetni } from '@/lib/k1-bicim';
import { ilkSonYuzde } from '@/lib/piyasa/buyuk-resim';
import { TAKIP_SPARK_GUN, type TakipSatiri } from '@/lib/bugun/gorunum';
import { BosMetni, HataMetni, ListeNotu, TumuBaglantisi } from './ortak';

/**
 * Bugün · "Takip listen": ilk 3 sembol, son 20 kapanışın çizgisi (`/api/ohlcv/toplu`), son
 * fiyat ve önceki işlem gününe göre değişim. Akıllı para renk noktası YOK (spec Faz 2, İ1:
 * sicilsiz sinyali renkle ima ediyordu). Tümü → Portföy hub'ının Takip Listem sekmesi.
 */
export function TakipBolumu({ durum, satirlar, toplam }: { durum: 'hata' | 'hazir'; satirlar: readonly TakipSatiri[]; toplam: number }) {
  return (
    <section aria-labelledby="bugun-takip">
      <BolumBasligi id="bugun-takip" not={satirlar.length > 0 ? `${toplam} hisse` : null}>Takip listen</BolumBasligi>
      {durum === 'hata' ? (
        <HataMetni>Takip listen şu an alınamadı.</HataMetni>
      ) : satirlar.length === 0 ? (
        <BosMetni>Takip listen boş.</BosMetni>
      ) : (
        <>
          <SatirListe etiket="Takip listen">
            {satirlar.map((s) => (
              <Satir
                key={s.sym}
                ad={s.sym}
                aciklama={s.aciklama}
                href={`/hisse/${s.sym}`}
                spark={s.spark}
                sparkYon={degisimYonu(ilkSonYuzde(s.spark))}
                deger={s.fiyat != null ? sayiMetni(s.fiyat, 2) : null}
                degisim={s.fiyat != null ? s.chg : undefined}
                renkli
              />
            ))}
          </SatirListe>
          <ListeNotu>Çizgi son {TAKIP_SPARK_GUN} işlem günü kapanışı, rengi bu dönemdeki yönü; altındaki değişim önceki işlem günü kapanışına göre. Kaynak: Yahoo Finance.</ListeNotu>
          <TumuBaglantisi href="/portfolyo?tab=takip">Tümü ({toplam})</TumuBaglantisi>
        </>
      )}
    </section>
  );
}
