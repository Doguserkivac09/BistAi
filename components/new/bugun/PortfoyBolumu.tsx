import Link from 'next/link';
import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { BuyukRakam } from '@/components/new/k1/BuyukRakam';
import { Degisim } from '@/components/new/k1/Degisim';
import { YON_METIN } from '@/components/new/k1/yon-renk';
import { degisimYonu, sayiMetni } from '@/lib/k1-bicim';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import type { BugunPortfoyKarti } from '@/lib/bugun/gorunum';
import { HataMetni } from './ortak';

/**
 * Bugün · "Portföyün" (yalnız oturumlu ve pozisyonu olan kullanıcıda; ekran karar verir).
 * Değer ve günlük değişim ortak `portfoyOzeti` hesabından (`lib/bugun/gorunum.ts`). Değişim
 * etiketi veri gününden türetilir ("bugün, gecikmeli" / "son işlem günü (22 Ara)", İ2); fiyatı
 * alınamayan pozisyon varsa "n/N pozisyon" yazılır (İ3). Fiyat yaşı satırı ve bayat sayısı Portföy ekranıyla
 * aynı fonksiyonlardan (`fiyatYasiSatiri`, `bayatSayisi`). Renk yalnız gerçekleşmiş fiyat değişiminde.
 */
const tl = (v: number) => `${sayiMetni(v, 0)} ₺`;
const isaretliTl = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${sayiMetni(Math.abs(v), 0)} ₺`;

function Hisse({ etiket, h }: { etiket: string; h: { sym: string; pct: number } }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="text-[15px] text-k1-govde">{etiket}</span>
      <span className="text-[15px]">
        <Link href={`/hisse/${h.sym}`} className="font-semibold text-k1-ink hover:underline">{h.sym}</Link>{' '}
        <Degisim deger={h.pct} renkli />
      </span>
    </div>
  );
}

export function PortfoyBolumu({ durum, kart }: { durum: 'hata' | 'hazir'; kart: BugunPortfoyKarti | null }) {
  const g = kart?.gunluk ?? null;
  // Tek payda: sembol bazında toplam pozisyon (İ3).
  const N = kart?.toplamPozisyon ?? 0;
  const kapsam: string[] = [];
  if (kart && kart.deger != null && kart.fiyatliPozisyon < N) kapsam.push(`değer ${kart.fiyatliPozisyon}/${N}`);
  if (kart && g && g.kapsam < N) kapsam.push(`günlük değişim ${g.kapsam}/${N}`);
  const kapsamNotu = kapsam.length
    ? `Hesap: ${kapsam.join(', ')} pozisyondan${kart!.eksik.length ? `; fiyatı alınamayan: ${kart!.eksik.join(', ')}` : ''}.`
    : null;
  const bayatNotu = kart && kart.bayat > 0 ? `${kart.bayat} pozisyonun fiyatı bayat (son işlem gününden eski).` : null;

  return (
    <section aria-labelledby="bugun-portfoy">
      <BolumBasligi id="bugun-portfoy" not={g ? 'günlük değişim' : null}>Portföyün</BolumBasligi>
      {durum === 'hata' || !kart ? (
        <HataMetni>Portföyün şu an alınamadı.</HataMetni>
      ) : kart.deger == null ? (
        <HataMetni>Portföyündeki hisselerin fiyatları şu an alınamadı.</HataMetni>
      ) : (
        <>
          <div className="mt-3 rounded-[14px] border border-k1-cizgi px-5 py-4">
            <BuyukRakam etiket="Toplam değer" deger={tl(kart.deger)} renkli={false} aciklama={kart.fiyatYasi ?? undefined} />
            {g ? (
              <p className="mt-1 text-[15px] font-semibold">
                <Degisim deger={g.pct} renkli /> <span className="text-k1-t2">·</span>{' '}
                <span className={`font-k1-rakam tabular-nums ${YON_METIN[degisimYonu(g.pct)]}`}>{isaretliTl(g.kar)}</span>{' '}
                <span className="font-normal text-k1-t2">{g.etiket}</span>
              </p>
            ) : (
              <p className="mt-1 text-[14px] text-k1-t2">Günlük değişim hesaplanamadı (önceki işlem günü kapanışı yok).</p>
            )}
            {(kart.enCokArtan || kart.enCokDusen) && (
              <div className="mt-3 border-t border-k1-cizgi pt-2">
                {kart.enCokArtan && <Hisse etiket="En çok artan" h={kart.enCokArtan} />}
                {kart.enCokDusen && <Hisse etiket="En çok düşen" h={kart.enCokDusen} />}
              </div>
            )}
          </div>
          <p className="pt-2 text-[13px] leading-[1.5] text-k1-t2">
            {K1_METINLERI.bugun.portfoyNotu}
            {kapsamNotu && ` ${kapsamNotu}`}
            {bayatNotu && ` ${bayatNotu}`}
          </p>
        </>
      )}
    </section>
  );
}
