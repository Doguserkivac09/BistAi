import { kayitYasi, kisaTarih, varliklarGorunumu, type MakroKayit } from '@/lib/piyasa/buyuk-resim';
import type { SeritDurumu } from '@/lib/piyasa/tipler';

/**
 * Büyük resim › Varlıklar şeridi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2(a)). Kaynak `macro_snapshots`
 * günlük kaydı; hesap `lib/piyasa/buyuk-resim.ts`. Değişimler nötr renkte (yön rengi yok); "1g/20g" yerine kayıt sayısı
 * ve tarihler yazılır. Son kaydın yaşı ve bayat işareti istemcide `simdi`'den (cron durursa görünsün).
 */
const DIPNOT =
  "Kayıt 09:00 TSİ'de alınır. BIST 100, ABD 10Y ve VIX o anda önceki kapanıştır; Brent, altın, DXY ve USD/TRY kayıt anındaki işlem fiyatıdır.";
const USD_DIPNOT =
  'BIST 100 (USD bazlı): Endeks önceki kapanış, kur ertesi sabah 09:00; ikisi aynı anın fiyatı değildir. BIST tatilinde ve hafta sonundan sonra değişimin bir kısmı yalnız kurdan gelir.';

export function VarliklarSeridi({ durum, satirlar, simdi = Date.now() }: { durum: SeritDurumu; satirlar: readonly MakroKayit[]; simdi?: number }) {
  const g = durum === 'hazir' ? varliklarGorunumu(satirlar) : null;
  const yas = g?.son ? kayitYasi(g.son, simdi) : null;
  return (
    <section className="ie-glass rounded-[16px] px-4 py-3.5">
      <h2 className="text-[14px] font-extrabold text-ink">Varlıklar</h2>
      <p className="mt-0.5 text-[11.5px] font-medium text-t3">
        Günlük kayıt
        {g?.son && (
          <>
            {' · son kayıt '}<span className="font-mono">{kisaTarih(g.son)}</span> 09:00 TSİ
            {yas && <> (<span className="font-mono">{yas.metin}</span>{yas.bayat && <span className="font-semibold text-t2"> · bayat: beklenen günlük kayıt gelmedi</span>})</>}
          </>
        )}
        {g?.yirmiOnce && <> · 20 kayıt önce <span className="font-mono">{kisaTarih(g.yirmiOnce)}</span></>}
        {' · Yahoo Finance'}
      </p>
      {durum === 'yukleniyor' ? (
        <div className="mt-3 flex flex-col gap-1.5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-[28px] animate-pulse rounded-[8px] bg-fill" />)}</div>
      ) : !g ? (
        <p className="mt-3 text-[13px] text-t2">Günlük kayıtlar şu an alınamadı.</p>
      ) : !g.son ? (
        <p className="mt-3 text-[13px] text-t2">Günlük kayıt yok (veri yok).</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-[12.5px]">
            <thead>
              <tr className="text-[10px] font-bold uppercase tracking-[0.04em] text-t3">
                <th className="py-1.5 pr-2 font-bold">Gösterge</th>
                <th className="py-1.5 pr-2 text-right font-bold">Son kayıt</th>
                <th className="py-1.5 pr-2 text-right font-bold">Önceki kayda göre</th>
                <th className="py-1.5 text-right font-bold">20 kayıt önceye göre</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {g.satirlar.map((r) => (
                <tr key={r.alan}>
                  <td className="py-1.5 pr-2">
                    <span className="font-semibold text-ink">{r.etiket}</span>
                    {r.tarihNotu && <span className="block text-[10.5px] font-medium text-t3">{r.tarihNotu}</span>}
                  </td>
                  <td className="py-1.5 pr-2 text-right">
                    <span className={r.sayi ? 'font-mono font-semibold text-ink' : 'text-[11.5px] font-medium text-t2'}>{r.deger}</span>
                    {r.degerNotu && <span className="block text-[10.5px] font-medium text-t3">{r.degerNotu}</span>}
                  </td>
                  <td className="py-1.5 pr-2 text-right font-mono text-t2">{r.onceki ?? '—'}</td>
                  <td className="py-1.5 text-right font-mono text-t2">{r.yirmi ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2.5 text-[11px] font-medium leading-[1.45] text-t4">{DIPNOT}</p>
      <p className="mt-1 text-[11px] font-medium leading-[1.45] text-t4">{USD_DIPNOT}</p>
    </section>
  );
}
