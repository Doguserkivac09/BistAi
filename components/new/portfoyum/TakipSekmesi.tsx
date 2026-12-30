'use client';

/**
 * Portföyüm · Takip Listem — K2 dili (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "Faz C"; dürüstlük envanteri 46).
 * Satır: logo · sembol + sektör ve fiyatın ne olduğu · fiyat ve günlük değişim · son 20 kapanışın çizgisi.
 * Hüküm sütunu ("Güçlü İzle…Uzak Dur") kalktı: akıllı para motorunun sicili yok (İ1, `lib/sicil.ts`); bilinmeyen
 * sembolün "Uzak Dur" görünmesi de böylece bitti (İ3). Fiyat ve değişim yalnız Yahoo kapanış serisinden
 * (`/api/ohlcv/toplu`, Bugün Radarım ile aynı türetim `takipSatirlari`); tarama verisine bağlı değil.
 * Veri: /api/watchlist (oturumlu) + /api/ohlcv/toplu. Hata, giriş gerekli ve boş ayrı metinler (M4).
 */

import { useCallback, useEffect, useState } from 'react';
import { getSector } from '@/lib/sectors';
import { topluKapanisGetir, type TopluKapanisSonucu } from '@/lib/toplu-kapanis';
import { takipSatirlari, TAKIP_SPARK_GUN, type TakipSatiri } from '@/lib/bugun/gorunum';
import { degisimYonu, sayiMetni } from '@/lib/bicim-cekirdek';
import { takipOzeti } from '@/lib/portfoy-sekme';
import { BolumBasligi } from '@/components/new/k2/BolumBasligi';
import { SatirListe, Satir } from '@/components/new/k2/Liste';
import { BosMetni, Iskelet } from '@/components/new/k2/durum';
import { GirisGerekli, RayKarti, SekmeHatasi, SekmeIskeleti, SekmeNotu, kayit, kisiselOku, type SekmeDurumu } from './sekmeOrtak';

/** Çizginin kendi penceresindeki yönü (ilk → son kapanış). */
function cizgiYonu(spark: readonly number[]) {
  const ilk = spark[0], son = spark[spark.length - 1];
  return ilk && son != null && spark.length > 1 ? degisimYonu(((son - ilk) / ilk) * 100) : 'notr';
}

export function TakipListesi({ durum, satirlar, onYenile }: {
  durum: SekmeDurumu;
  satirlar: readonly TakipSatiri[];
  onYenile: () => void;
}) {
  if (durum === 'yukleniyor') return <Iskelet yukseklik={260} />;
  if (durum === 'giris') return <GirisGerekli sekme="takip">Takip listeni görmek için giriş yap.</GirisGerekli>;
  if (durum === 'hata') return <SekmeHatasi onYenile={onYenile}>Takip listen şu an alınamadı.</SekmeHatasi>;
  if (satirlar.length === 0) return <BosMetni>Takip listen boş. Hisse detayındaki yıldız düğmesiyle ekleyebilirsin.</BosMetni>;
  // Fiyatın ne olduğu (kapanış günü / seans içi) notta, tekrarsız (Radarım ile aynı; mobilde satır kesilince kaybolmasın, İ2).
  const aciklamalar = [...new Set(satirlar.filter((s) => s.fiyat != null).map((s) => s.aciklama))];
  return (
    <>
      <div className="rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-0.5">
        <SatirListe etiket="Takip listem">
          {satirlar.map((s) => (
            <Satir
              key={s.sym}
              ad={s.sym}
              logo
              href={`/hisse/${s.sym}`}
              aciklama={getSector(s.sym).name}
              deger={s.fiyat != null ? `${sayiMetni(s.fiyat, 2)} ₺` : null}
              degisim={s.fiyat != null ? s.chg : null}
              renkli
              spark={s.spark}
              sparkYon={cizgiYonu(s.spark)}
            />
          ))}
        </SatirListe>
      </div>
      <SekmeNotu>
        Fiyat: Yahoo Finance{aciklamalar.length > 0 ? ` (${aciklamalar.join('; ')})` : ''}. Değişim önceki işlem günü kapanışına göre;
        çizgi son {TAKIP_SPARK_GUN} işlem günü kapanışı, rengi bu dönemdeki yönü. Fiyatı alınamayan hissede &quot;veri yok&quot; yazar.
      </SekmeNotu>
    </>
  );
}

function TakipOzetKarti({ satirlar }: { satirlar: readonly TakipSatiri[] }) {
  const o = takipOzeti(satirlar);
  const kutu = (etiket: string, n: number) => (
    <div>
      <div className="text-[12px] text-k2-t2">{etiket}</div>
      <div className="text-[18px] font-bold tabular-nums text-k2-ink">{n}</div>
    </div>
  );
  return (
    <RayKarti baslik="Takip özeti">
      <div className="flex gap-5">
        {kutu('Yükselen', o.yukselen)}
        {kutu('Düşen', o.dusen)}
        {o.degismeyen > 0 && kutu('Değişmeyen', o.degismeyen)}
        {o.verisiz > 0 && kutu('Veri yok', o.verisiz)}
      </div>
      <p className="mt-2 text-[12px] leading-[1.5] text-k2-t3">
        {satirlar.length} hisse takipte; önceki işlem günü kapanışına göre.
      </p>
    </RayKarti>
  );
}

export function TakipSekmesi() {
  const [durum, setDurum] = useState<SekmeDurumu>('yukleniyor');
  const [liste, setListe] = useState<string[]>([]);
  const [fiyat, setFiyat] = useState<TopluKapanisSonucu | null>(null);

  const yukle = useCallback(async (iptal: { v: boolean }) => {
    setDurum('yukleniyor');
    setFiyat(null);
    let semboller: string[];
    try {
      const j = await kisiselOku<unknown>('/api/watchlist');
      if (iptal.v) return;
      if (j === null) { setDurum('giris'); return; }
      if (!Array.isArray(j)) throw new Error('beklenmeyen yanıt');
      semboller = (j as Array<{ sembol: string }>).map((x) => x.sembol);
    } catch (e) {
      kayit('/api/watchlist')(e);
      if (!iptal.v) setDurum('hata');
      return;
    }
    setListe(semboller);
    if (semboller.length === 0) { setDurum('hazir'); return; }
    // Tek toplu istek (25'lik parçalar); alınamayan sembol satırda "veri yok" (fiyat uydurulmaz, İ3).
    const sonuc = await topluKapanisGetir(semboller);
    if (iptal.v) return;
    setFiyat(sonuc);
    setDurum('hazir');
  }, []);

  useEffect(() => {
    const iptal = { v: false };
    void yukle(iptal);
    return () => { iptal.v = true; };
  }, [yukle]);

  const satirlar = fiyat ? takipSatirlari(liste, fiyat.seriler, fiyat.alindi, liste.length) : [];
  const hazir = durum === 'hazir' && satirlar.length > 0;
  return (
    <SekmeIskeleti
      ana={
        <section aria-labelledby="takip-baslik">
          <BolumBasligi id="takip-baslik" not={hazir ? `${satirlar.length} hisse` : undefined}>Takip listem</BolumBasligi>
          <TakipListesi durum={durum} satirlar={satirlar} onYenile={() => { void yukle({ v: false }); }} />
        </section>
      }
      ray={hazir ? <TakipOzetKarti satirlar={satirlar} /> : undefined}
    />
  );
}
