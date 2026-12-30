'use client';

/**
 * K2 "Teknik" sekmesi (spec "F", kullanıcı kararı 2). Ham gösterge değerleri (EMA20, RSI14, MACD),
 * "Son 3 ayda fiyatın sık döndüğü seviyeler" (geçmiş seviye; destek/direnç adı, kırılım ya da gelecek
 * iması yok), hacim ve zaman dilimlerinde sinyal SAYILARI. Hüküm, skor, yıldız, Pozitif/Zayıf YOK (İ1;
 * dürüstlük envanteri Hisse Detay Teknik ve Zaman dilimleri satırları). Saf hesap `lib/hisse/teknik.ts`.
 * Seans sürerken son fiyat "kapanış" diye anılmaz (`fiyatAdi`, `gunEtiketi`).
 */

import { useMemo } from 'react';
import type { MtfResponse } from '@/app/api/mtf-analiz/route';
import type { PanelDurumu } from '@/lib/panel-yaniti';
import { sayiMetni } from '@/lib/k1-bicim';
import { gunAy } from '@/lib/portfoy-ozet';
import { hamGostergeler, gecmisSeviyeler } from '@/lib/hisse/teknik';
import { gunlukOzet, fiyatAdi, gunEtiketi } from '@/lib/hisse/gunluk';
import { buyukSayi, fiyatMetni, VERI_YOK } from '@/lib/hisse/bicim';
import { Kart, KartBasligi, BilgiSatiri, Dipnot, DurumKarti, Iskelet } from '@/components/new/k2/ortak';
import { ZamanDilimleriPaneli } from './ZamanDilimleriPaneli';
import type { MumDurumu } from './useHisseVerisi';

const deger = (v: number | null, d = 2) => (v == null ? VERI_YOK : sayiMetni(v, d));
/** "kapanışın %3,1 üstünde"; %0,05'ten yakınsa "<ad> ile aynı". */
const uzaklik = (pct: number, ad: string, iyelik: string) =>
  Math.abs(pct) < 0.05 ? `${ad} ile aynı` : `${iyelik} %${sayiMetni(Math.abs(pct), 1)} ${pct > 0 ? 'üstünde' : 'altında'}`;

export function TeknikSekmesi({ gunluk, mtf, an }: { gunluk: MumDurumu; mtf: PanelDurumu<MtfResponse>; an: Date }) {
  const g = useMemo(() => hamGostergeler(gunluk.mumlar), [gunluk.mumlar]);
  const sev = useMemo(() => gecmisSeviyeler(gunluk.mumlar), [gunluk.mumlar]);
  const gun = useMemo(() => gunlukOzet(gunluk.mumlar, an), [gunluk.mumlar, an]);

  if (gunluk.durum === 'yukleniyor') return <div className="flex flex-col gap-3"><Iskelet yukseklik={220} /><Iskelet yukseklik={180} /></div>;
  if (gunluk.durum === 'hata') return <DurumKarti>Günlük fiyat verisi şu an alınamadı.</DurumKarti>;
  if (!g) return <DurumKarti>Bu hisse için günlük fiyat verisi bulunamadı.</DurumKarti>;
  const ad = fiyatAdi(gun.fiyatDurumu);
  const adKucuk = ad === 'Kapanış' ? 'kapanış' : 'son fiyat';
  const iyelik = ad === 'Kapanış' ? 'kapanışın' : 'son fiyatın';

  return (
    <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
      <Kart>
        <KartBasligi ek={`günlük · ${gunEtiketi(gun.fiyatDurumu, g.tarih)}`}>Göstergeler</KartBasligi>
        <BilgiSatiri etiket={ad} deger={fiyatMetni(g.kapanis)} />
        <BilgiSatiri
          etiket="EMA 20"
          deger={deger(g.ema20)}
          alt={g.ema20FarkPct != null ? `${adKucuk} ${uzaklik(g.ema20FarkPct, 'EMA 20', 'EMA 20’nin')}` : '20 günden kısa seri'}
        />
        <BilgiSatiri etiket="RSI 14" deger={deger(g.rsi14, 1)} alt="Wilder yöntemi, 0–100 arası" />
        <BilgiSatiri etiket="MACD (12, 26, 9)" deger={deger(g.macd)} alt={g.macd == null ? '35 günden kısa seri' : undefined} />
        <BilgiSatiri etiket="MACD sinyal çizgisi" deger={deger(g.macdSinyal)} />
        <BilgiSatiri etiket="MACD histogram" deger={deger(g.macdHist)} />
        <Dipnot className="mt-2">Ham değerlerdir; yorum ya da yön bilgisi içermez.</Dipnot>
      </Kart>

      <Kart>
        <KartBasligi>Son 3 ayda fiyatın sık döndüğü seviyeler</KartBasligi>
        {sev.seviyeler.length === 0 ? (
          <p className="text-[13px] text-k2-t2">Son 3 ayın verisinde belirgin bir dönüş seviyesi bulunamadı.</p>
        ) : (
          sev.seviyeler.map((s) => (
            <BilgiSatiri
              key={`${s.fiyat}-${s.sonTarih}`}
              etiket={uzaklik(s.farkPct, adKucuk, iyelik)}
              alt={`${s.donusMetni} · son ${gunAy(s.sonTarih)}`}
              deger={fiyatMetni(s.fiyat)}
            />
          ))
        )}
        <Dipnot className="mt-2">Geçmişte fiyatın döndüğü noktalardır; ileriye dönük bir seviye ya da beklenti değildir.</Dipnot>
      </Kart>

      <Kart>
        <KartBasligi ek={gun.tarih ? (gun.fiyatDurumu === 'kapanis' ? gunAy(gun.tarih) : gunEtiketi(gun.fiyatDurumu, gun.tarih)) : undefined}>İşlem hacmi</KartBasligi>
        <BilgiSatiri etiket="Hacim (lot)" deger={gun.hacim != null ? buyukSayi(gun.hacim) : VERI_YOK} />
        <BilgiSatiri etiket="TL hacim" deger={gun.tlHacim != null ? `≈${buyukSayi(gun.tlHacim, '₺')}` : VERI_YOK} alt={`lot × ${adKucuk}, yaklaşık`} />
        <BilgiSatiri
          etiket="5 günlük ortalamaya göre"
          deger={gun.hacimKati5 != null ? `${sayiMetni(gun.hacimKati5, 1)} katı` : VERI_YOK}
          alt={gun.hacimKati5 == null ? 'seans sürerken, yarım günde ya da 5 günlük veri yokken hesaplanmaz' : undefined}
        />
      </Kart>

      <ZamanDilimleriPaneli
        durum={mtf}
        satirlar={(veri) => (
          <>
            {veri.rows.map((r) => (
              <BilgiSatiri
                key={r.tf}
                etiket={r.label}
                deger={r.totalSignals === 0 ? 'sinyal yok' : `${r.bullCount} yükseliş · ${r.bearCount} düşüş`}
                degerSinifi="text-k2-ink/90"
              />
            ))}
            <Dipnot className="mt-2">Teknik sinyal sayısıdır; bu sinyallerin geçmiş başarısı ölçülmedi.</Dipnot>
          </>
        )}
      />
    </div>
  );
}
