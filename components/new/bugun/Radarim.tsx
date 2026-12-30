import { degisimYonu } from '@/lib/k1-bicim';
import { ilkSonYuzde } from '@/lib/piyasa/buyuk-resim';
import { radarRozeti, TAKIP_SPARK_GUN, type RadarCipi, type TakipSatiri } from '@/lib/bugun/gorunum';
import { gunAy } from '@/lib/portfoy-ozet';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import { BolumBasligi, ListeLogosu } from '@/components/new/k2/Liste';
import { Degisim } from '@/components/new/k2/Degisim';
import { Sparkline } from '@/components/new/k2/Sparkline';
import Link from 'next/link';
import { BosMetni, HataMetni } from '@/components/new/k2/durum';
import { ListeNotu } from './ortak';

/**
 * Ana Sayfa · "Radarım" (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A madde 5, kabul 7–9): takip listesinin
 * ilk 3 sembolü; satırda logo, sembol, olay çipi (`radarCipi`: yalnız ölçülen olgu — hacim katı, gözlem cümlesi,
 * tahmini bilanço günü; çip yoksa fiyatın ne olduğu), değişim % ve son 20 kapanışın çizgisi.
 * Rozet "N gözlem" (çipli satır sayısı), mavi: kırmızı yalnız düşüşte (K1 kararı 1); okunma tutulmadığı için "yeni" yok.
 * "Tümünü gör →" Faz C canlıya çıkana dek Takip sekmesine GİTMEZ (sicilsiz verdict taşıyor, İ1, envanter 46):
 * bu bölüm Bugün'deki tam takip listesidir (`#takip-listen`); bağlantı listeyi yerinde açar.
 */
export interface RadarSatiri extends TakipSatiri {
  cip: RadarCipi | null;
}

export function Radarim({ durum, satirlar, toplam, genis, onGenislet, taramaGunu }: {
  durum: 'hata' | 'hazir';
  satirlar: readonly RadarSatiri[];
  /** Takip listesindeki toplam hisse. */
  toplam: number;
  /** Tam liste açık mı. */
  genis: boolean;
  onGenislet: () => void;
  /** Hacim/gözlem çiplerinin geldiği taramanın günü (`veriGunu`). */
  taramaGunu: string | null;
}) {
  const rozet = radarRozeti(satirlar.map((s) => s.cip));
  const aciklamalar = [...new Set(satirlar.filter((s) => s.fiyat != null).map((s) => s.aciklama))];
  const tumunuGor = !genis && toplam > satirlar.length;
  const turler = new Set(satirlar.map((s) => s.cip?.tur).filter(Boolean));
  const tarama = taramaGunu ? `tarama günü ${gunAy(taramaGunu)}` : null;
  const olcu = [
    turler.has('hacim') ? `Alt satır: hacim katı: son günün hacmi ÷ önceki 5 günün ortalaması (${tarama ?? 'tarama'}). ${K1_METINLERI.bugun.hacimNotu}` : null,
    turler.has('gozlem') ? `Gözlemler piyasa geneli taramasından${tarama ? ` (${tarama})` : ''}.` : null,
    turler.has('bilanco') ? 'Bilanço günü Yahoo Finance tahminidir.' : null,
  ].filter(Boolean).join(' ');
  return (
    <section id="takip-listen" aria-labelledby="bugun-radar" className="scroll-mt-4">
      <BolumBasligi
        id="bugun-radar"
        ek={rozet && <span className="rounded-full bg-k2-logo px-2.5 py-0.5 text-[12px] font-semibold text-k2-ink">{rozet}</span>}
        not={tumunuGor && (
          <a href="#takip-listen" onClick={onGenislet} className="text-[13.5px] font-semibold text-k2-ink hover:underline">
            Tümünü gör <span aria-hidden>→</span>
          </a>
        )}
      >
        Radarım
      </BolumBasligi>
      {durum === 'hata' ? (
        <HataMetni>Takip listen şu an alınamadı.</HataMetni>
      ) : satirlar.length === 0 ? (
        <BosMetni>Takip listen boş.</BosMetni>
      ) : (
        <>
          <ul className="divide-y divide-k2-cizgi" aria-label="Takip listen">
            {satirlar.map((s) => (
              <li key={s.sym}>
                <Link href={`/hisse/${s.sym}`} className="flex items-center gap-3 py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-k2-vurgu-acik">
                  <ListeLogosu sembol={s.sym} boyut={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15.5px] font-bold text-k2-ink">{s.sym}</span>
                    <span className="line-clamp-2 block text-[12.5px] leading-[1.35] text-k2-t2">{s.cip?.metin ?? s.aciklama}</span>
                  </span>
                  <Degisim deger={s.fiyat != null ? s.chg : null} renkli className="shrink-0 text-[13.5px] font-semibold" />
                  <Sparkline degerler={s.spark} genislik={86} yukseklik={36} yon={degisimYonu(ilkSonYuzde(s.spark))} className="shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
          <ListeNotu>
            Değişim önceki işlem günü kapanışına göre{aciklamalar.length > 0 ? ` (${aciklamalar.join('; ')})` : ''}; çizgi son {TAKIP_SPARK_GUN} işlem
            günü kapanışı, rengi bu dönemdeki yönü. Kaynak: Yahoo Finance.
            {genis || toplam <= satirlar.length ? ` Takip listendeki ${toplam} hissenin tamamı.` : ` İlk ${satirlar.length}; listende ${toplam} hisse var.`}
            {olcu && ` ${olcu}`}
          </ListeNotu>
        </>
      )}
    </section>
  );
}
