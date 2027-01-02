import { useId } from 'react';
import { sayiMetni } from '@/lib/k1-bicim';
import { alanYolu, noktaKonumu, sparkYolu } from '@/lib/grafik/yol';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import type { Breadth } from '@/lib/bugun-ozet';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { breadthMetni, breadthNotu, puanMetni, rakamParcalari, type KahramanGorunumu, type KahramanSerisi } from '@/lib/bugun/sinematik';
import type { KutuGorunumu } from '@/components/new/bugun/EndeksKutulari';
import { Degisim } from '@/components/new/k2/Degisim';

/**
 * Bugün masaüstü kahramanı (docs/specs/2027-01-02-bugun-sinematik-akis.md Faz A kabul 1–3; müdür kararları
 * "Tazelik", "Breadth"). Tam yükseklik: "Piyasa nabzı", selam, BIST 100'ün son günlük kapanışı (dev rakam), değişim +
 * puan + gün içi aralık, rakamın hemen altında tazelik satırı (İ2), Günün Özeti (kural tabanlı `summaryParts`, "AI"
 * etiketi yok), BIST 30 · USD/TRY · Artıda/Ekside kutuları (her kutu kendi zamanıyla), "Aşağı kaydır".
 *
 * Bayatsa (son mum son işlem gününden eski ya da `veriBayat`) dev rakam soluklaşır ve "bayat" etiketi değişim
 * yüzdesiyle AYNI boyutta yazılır. Sayma animasyonu ve "canlı" nabız yok. XU100 okunamazsa büyük rakam yerine metin
 * (0 ya da "—" büyük rakam olmaz, M4); arka plan grafiği yalnız gerçek 15 dk serisi varken (düz çizgi uydurulmaz).
 * Görünüm K2 token'larıyla; hesaplar `lib/bugun/sinematik.ts`.
 */

/** Değişim yüzdesi ve "bayat" etiketi aynı sınıf (müdür kararı: aynı görsel ağırlık). */
const YAN_BOYUT = 'text-[clamp(40px,4.4vw,72px)] font-light leading-none tracking-[-0.03em]';

function ArkaGrafik({ seri }: { seri: KahramanSerisi }) {
  const id = `kg-${useId().replace(/:/g, '')}`;
  const boyut = { genislik: 1200, yukseklik: 320, pay: 8 };
  const son = noktaKonumu(seri.degerler, boyut, seri.degerler.length - 1);
  return (
    <div data-kahraman-grafik="" className="pointer-events-none absolute bottom-[132px] left-0 right-10 h-[42%]">
      <svg viewBox="0 0 1200 320" preserveAspectRatio="none" className="h-full w-full text-k2-vurgu" aria-hidden focusable="false">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity={0.34} />
            <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={alanYolu(seri.degerler, boyut)} fill={`url(#${id})`} stroke="none" />
        <path d={sparkYolu(seri.degerler, boyut)} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      {/* Son nokta HTML ile (SVG esnek ölçekte daire elipse döner). */}
      {son && (
        <span
          aria-hidden
          className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-k2-ink ring-4 ring-k2-vurgu/40"
          style={{ left: `${(son[0] / boyut.genislik) * 100}%`, top: `${(son[1] / boyut.yukseklik) * 100}%` }}
        />
      )}
      <p className="absolute -top-6 right-0 text-[12px] text-k2-t3">{seri.etiket}</p>
      {/* Ölçek ipucu: çizgi esnek ölçekte; üst ve alt kenarın değeri (15 dk kapanışlarından). */}
      <p data-olcek="ust" className="absolute left-10 top-0 text-[12px] tabular-nums text-k2-t3" title="15 dk kapanışlarına göre">en yüksek {sayiMetni(seri.yuksek, 0)}</p>
      <p data-olcek="alt" className="absolute bottom-0 left-10 text-[12px] tabular-nums text-k2-t3" title="15 dk kapanışlarına göre">en düşük {sayiMetni(seri.dusuk, 0)}</p>
    </div>
  );
}

function AltKutu({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border-l border-k2-cizgi px-6 py-4 first:border-l-0 first:pl-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-k2-t2">{baslik}</p>
      {children}
    </div>
  );
}

function EndeksAltKutu({ k }: { k: KutuGorunumu }) {
  return (
    <AltKutu baslik={k.ad}>
      {k.durum === 'yukleniyor' ? (
        <div aria-hidden className="mt-2 h-[52px] animate-pulse rounded-[10px] bg-k2-kart" />
      ) : k.durum === 'tamam' && k.deger != null ? (
        <div title={k.kaynak}>
          <p className="mt-1.5 flex items-baseline gap-3">
            <span className="text-[30px] font-light leading-none tracking-[-0.02em] tabular-nums text-k2-ink">{sayiMetni(k.deger, 2)}</span>
            <Degisim deger={k.chg} renkli className="text-[14px] font-semibold" />
          </p>
          {k.not && <p className="mt-1.5 text-[12px] leading-[1.35] text-k2-t3">{k.not}</p>}
        </div>
      ) : (
        <p className="mt-2 text-[14px] text-k2-t2">{k.durum === 'hata' ? 'şu an alınamadı' : 'veri bulunamadı'}</p>
      )}
    </AltKutu>
  );
}

/**
 * `zaman`: taramanın durumu ve saati (`taramaNotu`: "seans içi tarama 14:05, gecikmeli" / "seans sonu taraması; kapanış
 * kesinleşmedi" / "gün sonu, 22 Ara"). Sayım taramanın anına aittir; seans içinde kesinleşmiş sayım gibi görünmesin (İ2).
 */
function BreadthKutu({ durum, veri, zaman }: { durum: SeritDurumu; veri: Breadth | null | undefined; zaman: string | null }) {
  const m = breadthMetni(veri);
  return (
    <AltKutu baslik="Artıda / ekside">
      <div data-breadth-kutu="">
        {durum === 'yukleniyor' ? (
          <div aria-hidden className="mt-2 h-[52px] animate-pulse rounded-[10px] bg-k2-kart" />
        ) : durum === 'hata' || veri == null ? (
          <p className="mt-2 text-[14px] text-k2-t2">Artıda / ekside şu an alınamadı.</p>
        ) : m ? (
          <>
            <p className="mt-2 text-[16px] font-medium leading-[1.35] tabular-nums text-k2-ink">{m}</p>
            <p className="mt-1.5 text-[12px] leading-[1.35] text-k2-t3">
              {zaman ? <span className="text-k2-t2">{zaman} · </span> : null}
              {breadthNotu(veri)}
            </p>
          </>
        ) : (
          <p className="mt-2 text-[14px] text-k2-t2">Bu taramada son işlem günü verisiyle sayılabilen hisse yok ({veri.disarida} hisse sayılmadı).</p>
        )}
      </div>
    </AltKutu>
  );
}

function DevRakam({ e }: { e: KahramanGorunumu }) {
  if (e.durum === 'yukleniyor') return <div aria-hidden className="mt-3 h-[150px] w-[60%] animate-pulse rounded-[18px] bg-k2-kart" />;
  if (e.durum !== 'tamam' || e.deger == null) {
    return <p className="mt-4 text-[28px] font-light text-k2-t2">{e.durum === 'hata' ? 'BIST 100 şu an alınamadı.' : 'BIST 100 verisi bulunamadı.'}</p>;
  }
  const { tam, kesir } = rakamParcalari(e.deger);
  const puan = puanMetni(e.puan);
  const alt = [puan, e.aralik ? `gün içi ${sayiMetni(e.aralik.dusuk, 0)} – ${sayiMetni(e.aralik.yuksek, 0)}` : null].filter(Boolean).join(' · ');
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <p
          data-dev-rakam={e.bayat ? 'bayat' : 'taze'}
          className={`text-[clamp(96px,10.5vw,188px)] font-extralight leading-[0.92] tracking-[-0.045em] tabular-nums ${e.bayat ? 'opacity-45' : ''}`}
        >
          <span className="text-k2-ink">{tam}</span>
          <span className="text-k2-vurgu-acik">{kesir}</span>
        </p>
        <div className="pb-3 text-right">
          <p className="flex flex-wrap items-baseline justify-end gap-x-5">
            <span data-degisim="" className={`${YAN_BOYUT}`}>
              <Degisim deger={e.chg} renkli ok={false} className="" />
            </span>
            {e.bayat && <span data-bayat="" className={`${YAN_BOYUT} text-k2-sari`}>bayat</span>}
          </p>
          {alt && <p className="mt-2 text-[17px] tabular-nums text-k2-t2">{alt}</p>}
        </div>
      </div>
      <p className="mt-3 text-[15px] text-k2-t2">
        {e.tazelik}
        {e.bayat && e.bayatNedeni && <span className="font-semibold text-k2-sari"> · bayat · {e.bayatNedeni}</span>}
      </p>
    </>
  );
}

export function Kahraman({
  selam, ad, tarihSatiri, durumSatiri, endeks, seri, ozetDurum, ozet, ozetNotu, bist30, usd, breadth,
}: {
  selam: string | null;
  ad: string | null;
  /** "Perşembe, 31 Aralık 2026" (ekran saati). */
  tarihSatiri: string | null;
  /** Seans durumu + veri günü + "gecikmeli olabilir". */
  durumSatiri: string | null;
  endeks: KahramanGorunumu;
  seri: KahramanSerisi | null;
  ozetDurum: SeritDurumu;
  ozet: string | null;
  /** Tarama zamanı / bayat notu (`vitrinNotu`). */
  ozetNotu: string | null;
  bist30: KutuGorunumu;
  usd: KutuGorunumu;
  /** `zaman`: tarama durumu + saati (`taramaNotu`); kutu kendi zamanını taşır. */
  breadth: { durum: SeritDurumu; veri: Breadth | null | undefined; zaman: string | null };
}) {
  return (
    <section aria-label="Piyasa nabzı" className="relative flex min-h-[calc(100svh-64px)] flex-col overflow-hidden px-10 pb-5 pt-8">
      {/* Işık: radyal degrade (filtre bulanıklığı değil — tam sayfa görüntüde kenar pikselleri oynamasın). */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_35%,rgb(var(--k2-isik)/0.32),transparent_62%)]" />
      {seri && <ArkaGrafik seri={seri} />}

      <div className="relative flex items-end justify-between gap-6 border-b border-k2-cizgi pb-5">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.28em] text-k2-vurgu-acik">Piyasa nabzı</p>
          <h1 className="mt-2 min-h-[48px] text-[40px] font-light leading-[1.15] tracking-[-0.02em] text-k2-ink">
            {selam ?? ' '}
            {selam && ad ? <span className="font-bold"> {ad}</span> : null}
          </h1>
        </div>
        <div className="text-right">
          {tarihSatiri && <p className="text-[15px] font-semibold text-k2-ink">{tarihSatiri}</p>}
          {durumSatiri && <p className="mt-1 text-[13px] text-k2-t2">{durumSatiri}</p>}
        </div>
      </div>

      <div className="relative pt-6">
        <p className="text-[14px] font-medium uppercase tracking-[0.3em] text-k2-t2">BIST 100</p>
        <DevRakam e={endeks} />
      </div>

      <div className="relative mt-8 max-w-[680px]">
        {ozetDurum === 'yukleniyor' ? (
          <div aria-hidden className="h-[64px] animate-pulse rounded-[14px] bg-k2-kart" />
        ) : ozetDurum === 'hata' ? (
          <p className="text-[19px] text-k2-t2">Günün özeti şu an alınamadı.</p>
        ) : ozet ? (
          <p className="text-[20px] font-light leading-[1.55] text-k2-ink">{ozet}</p>
        ) : (
          <p className="text-[19px] text-k2-t2">Günün özeti için yeterli veri bulunamadı.</p>
        )}
        <p className="mt-2 text-[12px] uppercase tracking-[0.16em] text-k2-t3">
          Günün özeti{ozetNotu ? <span className="normal-case tracking-normal"> · {ozetNotu}</span> : null}
        </p>
      </div>

      <div className="flex-1" />

      <div className="relative mt-8 grid grid-cols-[1fr_1fr_1.3fr_auto] border-t border-k2-cizgi">
        <EndeksAltKutu k={bist30} />
        <EndeksAltKutu k={usd} />
        <BreadthKutu durum={breadth.durum} veri={breadth.veri} zaman={breadth.zaman} />
        <div className="flex flex-col items-end justify-between border-l border-k2-cizgi py-4 pl-6">
          <a href="#bugun-alt" className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.2em] text-k2-t2 hover:text-k2-ink">
            Aşağı kaydır <span aria-hidden>↓</span>
          </a>
          <p className="text-[12px] text-k2-t3" title={K1_METINLERI.bugun.gozlemCercevesi}>{K1_METINLERI.bugun.gozlemNotu}</p>
        </div>
      </div>
    </section>
  );
}
