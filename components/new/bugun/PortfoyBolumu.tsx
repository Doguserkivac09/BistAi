import Link from 'next/link';
import { sayiMetni } from '@/lib/k1-bicim';
import { yonSinifi } from '@/lib/hisse/bicim';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import type { BugunPortfoyKarti } from '@/lib/bugun/gorunum';
import { BolumBasligi } from '@/components/new/k2/Liste';
import { Degisim } from '@/components/new/k2/Degisim';
import { HataMetni } from '@/components/new/k2/durum';
import { ListeNotu } from './ortak';

/**
 * Ana Sayfa · "Portföyün" (yalnız oturumlu ve pozisyonu olan kullanıcıda; ekran karar verir). K3 Faz A: Radarım'ın
 * altında tek kart, "Portföy →" bağlantısıyla (spec tablosu). Değer ve günlük değişim ortak `portfoyOzeti`
 * hesabından (`lib/bugun/gorunum.ts`). Değişim etiketi veri gününden türetilir ("bugün, gecikmeli" / "son işlem
 * günü (22 Ara)", İ2); fiyatı alınamayan pozisyon varsa "n/N pozisyon" yazılır (İ3). Fiyat yaşı satırı ve bayat
 * sayısı Portföy ekranıyla aynı fonksiyonlardan. Renk yalnız gerçekleşmiş fiyat değişiminde.
 */
const tl = (v: number) => `${sayiMetni(v, 0)} ₺`;
const isaretliTl = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${sayiMetni(Math.abs(v), 0)} ₺`;

function Hisse({ etiket, h }: { etiket: string; h: { sym: string; pct: number } }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-[13.5px]">
      <span className="text-k2-t2">{etiket}</span>
      <span>
        <Link href={`/hisse/${h.sym}`} className="font-bold text-k2-ink hover:underline">{h.sym}</Link>{' '}
        <Degisim deger={h.pct} renkli ok={false} className="font-semibold" />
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
          <div className="rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-3.5">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12.5px] text-k2-t2">Toplam değer</p>
                <p className="text-[22px] font-bold leading-[1.2] tracking-[-0.01em] tabular-nums text-k2-ink">{tl(kart.deger)}</p>
              </div>
              <Link href="/portfolyo" className="shrink-0 pb-1 text-[14px] font-semibold text-k2-vurgu-acik hover:underline">
                Portföy <span aria-hidden>→</span>
              </Link>
            </div>
            {g ? (
              <p className="mt-1 text-[14px] font-semibold">
                <Degisim deger={g.pct} renkli /> <span className="text-k2-t3">·</span>{' '}
                <span className={`tabular-nums ${yonSinifi(g.pct)}`}>{isaretliTl(g.kar)}</span>{' '}
                <span className="font-normal text-k2-t2">{g.etiket}</span>
              </p>
            ) : (
              <p className="mt-1 text-[13px] text-k2-t2">Günlük değişim hesaplanamadı (önceki işlem günü kapanışı yok).</p>
            )}
            {kart.fiyatYasi && <p className="mt-0.5 text-[12px] text-k2-t3">{kart.fiyatYasi}</p>}
            {(kart.enCokArtan || kart.enCokDusen) && (
              <div className="mt-2.5 border-t border-k2-cizgi pt-2">
                {kart.enCokArtan && <Hisse etiket="En çok artan" h={kart.enCokArtan} />}
                {kart.enCokDusen && <Hisse etiket="En çok düşen" h={kart.enCokDusen} />}
              </div>
            )}
          </div>
          <ListeNotu>
            {K1_METINLERI.bugun.portfoyNotu}
            {kapsamNotu && ` ${kapsamNotu}`}
            {bayatNotu && ` ${bayatNotu}`}
          </ListeNotu>
        </>
      )}
    </section>
  );
}
