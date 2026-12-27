import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { Degisim } from '@/components/new/k1/Degisim';
import { Sparkline } from '@/components/new/k1/Sparkline';
import { degisimYonu } from '@/lib/k1-bicim';
import { ilkSonYuzde, kayitYasi, kisaTarih, varliklarGorunumu, type MakroKayit, type VarlikSatirGorunumu } from '@/lib/piyasa/buyuk-resim';
import { kayitAniMetni } from '@/lib/piyasa/endeks';
import type { SeritDurumu } from '@/lib/piyasa/tipler';

/**
 * Büyük resim › Varlıklar (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2(a); K1 görünümü
 * docs/specs/2026-12-27-tasarim-k1.md Faz 1c). Kaynak `macro_snapshots` günlük kaydı; hesap `lib/piyasa/buyuk-resim.ts`.
 * Kutusuz liste: solda ad ve tarih notu, ortada son kayıtların çizgisi, sağda değer ve önceki kayda göre değişim.
 * Renk yalnız gerçekleşmiş fiyat değişiminde ve işaretle birlikte (kullanıcı kararı 1; 22 Ara nötr kararının yerine);
 * ABD 10Y faizi ve VIX fiyat olmadığından renksiz. Kayıt saati `created_at`'ten (canlıda ≈ 09:47 TSİ, 2026-12 SELECT).
 * "1g/20g" yerine kayıt sayısı ve tarihler yazılır. Son kaydın yaşı ve bayat işareti istemcide `simdi`'den.
 */
const DIPNOT =
  'Kayıt hafta içi her sabah bir kez alınır; saati biliniyorsa yukarıda son kaydın yanında yazar. BIST 100, ABD 10Y ve VIX o anda önceki kapanıştır; Brent, altın, DXY ve USD/TRY kayıt anındaki işlem fiyatıdır.';
const USD_DIPNOT =
  'BIST 100 (USD bazlı): Endeks önceki kapanış, kur ertesi sabahki kayıt anında; ikisi aynı anın fiyatı değildir. BIST tatilinde ve hafta sonundan sonra değişimin bir kısmı yalnız kurdan gelir.';
/** Fiyat olmayan göstergeler (faiz, oynaklık endeksi): değişim işaretle yazılır ama yön rengi almaz (kullanıcı kararı 1). */
const RENKSIZ: ReadonlySet<string> = new Set(['us10y', 'vix']);

function Satir({ r }: { r: VarlikSatirGorunumu }) {
  const renkli = !RENKSIZ.has(r.alan);
  // Çizginin rengi çizginin kendi yönünden (penceredeki ilk → son kayıt), son günlük değişimden değil.
  const yon = renkli ? degisimYonu(ilkSonYuzde(r.seri), '%') : 'notr';
  return (
    <li className="flex items-center gap-3 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-semibold leading-[1.35] text-k1-ink">{r.etiket}</p>
        {r.tarihNotu && <p className="text-[13px] text-k1-t2">{r.tarihNotu}</p>}
        {r.yirmi && <p className="text-[13px] text-k1-t2">20 kayıt önceye göre <span className="font-k1-rakam tabular-nums">{r.yirmi}</span></p>}
      </div>
      {r.seri.length > 1 && <Sparkline degerler={r.seri} genislik={72} yukseklik={28} yon={yon} className="shrink-0" />}
      <div className="shrink-0 text-right">
        {r.sayi ? (
          <p className="font-k1-rakam text-[16px] font-semibold tabular-nums text-k1-ink">{r.deger}</p>
        ) : (
          <p className="text-[13px] text-k1-t2">{r.deger}</p>
        )}
        {r.degerNotu && <p className="text-[12px] text-k1-t2">{r.degerNotu}</p>}
        {r.oncekiDeger !== null ? (
          <Degisim deger={r.oncekiDeger} birim={r.birim} renkli={renkli} className="text-[14px]" />
        ) : (
          r.onceki && <p className="text-[13px] text-k1-t2">{r.onceki}</p>
        )}
      </div>
    </li>
  );
}

export function VarliklarSeridi({ durum, satirlar, simdi = Date.now() }: { durum: SeritDurumu; satirlar: readonly MakroKayit[]; simdi?: number }) {
  const g = durum === 'hazir' ? varliklarGorunumu(satirlar) : null;
  const yas = g?.son ? kayitYasi(g.son, simdi) : null;
  // Kayıt saati gerçek yazılma anından (`created_at`); yoksa saat uydurulmaz.
  const kayitAni = g?.son ? kayitAniMetni(satirlar.find((x) => x.snapshot_date === g.son)) : null;
  return (
    <section aria-labelledby="varliklar-baslik">
      <BolumBasligi id="varliklar-baslik">Varlıklar</BolumBasligi>
      <p className="text-[13px] leading-[1.5] text-k1-t2">
        Günlük kayıt
        {g?.son && (
          <>
            {' · son kayıt '}<span className="font-k1-rakam tabular-nums">{kayitAni ?? kisaTarih(g.son)}</span>
            {!kayitAni && ', günlük sabah kaydı'}
            {yas && <> (<span className="tabular-nums">{yas.metin}</span>{yas.bayat && <span className="font-semibold text-k1-ink"> · bayat: beklenen günlük kayıt gelmedi</span>})</>}
          </>
        )}
        {g?.yirmiOnce && <> · 20 kayıt önce <span className="font-k1-rakam tabular-nums">{kisaTarih(g.yirmiOnce)}</span></>}
        {' · Yahoo Finance'}
      </p>
      {durum === 'yukleniyor' ? (
        <div className="mt-3 flex flex-col gap-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-[44px] animate-pulse rounded-[10px] bg-k1-fill" />)}</div>
      ) : !g ? (
        <p className="mt-3 text-[15px] text-k1-t2">Günlük kayıtlar şu an alınamadı.</p>
      ) : !g.son ? (
        <p className="mt-3 text-[15px] text-k1-t2">Günlük kayıt yok (veri yok).</p>
      ) : (
        <>
          <p className="mt-1 text-[13px] text-k1-t2">Çizgi: son 20 kayıt; sağdaki değişim önceki kayda göre.</p>
          <ul className="mt-1 divide-y divide-k1-cizgi border-b border-k1-cizgi">
            {g.satirlar.map((r) => <Satir key={r.alan} r={r} />)}
          </ul>
        </>
      )}
      <p className="mt-3 text-[12px] leading-[1.5] text-k1-t2">{DIPNOT}</p>
      <p className="mt-1 text-[12px] leading-[1.5] text-k1-t2">{USD_DIPNOT}</p>
    </section>
  );
}
