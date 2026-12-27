import Link from 'next/link';
import { altmisVerisiVar, sektorIvmesi } from '@/lib/piyasa/sektor-ivme';
import type { MoversResp, Sector, SeritDurumu } from '@/lib/piyasa/tipler';
import { degisimMetni, sayiMetni } from '@/lib/k1-bicim';
import { veriYasiMetni } from '@/lib/zaman-metni';
import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { OzetIzgara, OzetKutucuk } from '@/components/new/k1/OzetKutucuk';
import { Satir, SatirListe } from '@/components/new/k1/SatirListe';

/**
 * Piyasa › Sektörler sekmesi (spec 2026-12-22-piyasa-buyuk-resim Faz 1b B8; K1 görünümü
 * docs/specs/2026-12-27-tasarim-k1.md Faz 1c). Fiyat ivmesi `lib/piyasa/sektor-ivme.ts`'ten (Büyük resim sektör
 * şeridiyle aynı fonksiyon). `/api/sectors` ve `/api/movers` ayrı durum taşır (B4, D2): hata "alınamadı", boş "veri yok";
 * biri düşünce diğeri çizilir. Sektör tablosunda yalnızca perf20d/perf60d var — kolonlar dürüstçe "20/60 gün" etiketli.
 * Renk (kullanıcı kararı 1): sektör rakamları, güç skoru ve özet etiketleri nötr; yalnız tek hisselerin günlük
 * fiyat değişimi ("Öne çıkanlar") yön rengi alır, işaret her zaman yazılır.
 */

/** Güç skoru: ortadan iki yana nötr mavi çubuk (skor bir fiyat değişimi değil, yön rengi almaz). */
function DivergingBar({ v }: { v: number }) {
  const MAX = 60; // ±60 kompozit skor = yarı genişlik dolu
  const w = Math.min(Math.abs(v) / MAX, 1) * 50;
  const pos = v >= 0;
  return (
    <div className="relative h-2 w-full overflow-hidden rounded-full bg-k1-iz" aria-hidden>
      <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-k1-cizgi" />
      <div className="absolute top-0 h-full rounded-full bg-k1-bilgi" style={{ width: `${w}%`, left: pos ? '50%' : `${50 - w}%` }} />
    </div>
  );
}

export function SektorlerSekmesi({ sektorDurumu, sektorler, asOf, moversDurumu, movers }: {
  sektorDurumu: SeritDurumu;
  sektorler: readonly Sector[];
  asOf: string | null;
  moversDurumu: SeritDurumu;
  movers: MoversResp | null;
}) {
  const sortedSectors = [...sektorler].sort((a, b) => b.compositeScore - a.compositeScore);
  const bestSector = sortedSectors[0] ?? null;
  const worstSector = sortedSectors.length > 1 ? sortedSectors[sortedSectors.length - 1]! : null;
  // Sektör fiyat ivmesi (D-5): FİYAT ölçüsü; sektöre giren/çıkan para ölçülmedi, ekranda öyle yazılır.
  const flow = sektorler.length > 0 ? sektorIvmesi(sektorler) : null;
  const names = (arr: { s: Sector }[], n: number) => arr.slice(0, n).map((x) => `${x.s.shortName} ${degisimMetni(x.s.perf20d)}`).join(' · ');
  const lider = bestSector?.topPerformers?.[0];
  // Sektör özeti — fiyat hareketinin etiketli betimlemesi (hüküm/yön yok).
  const sectorComment = flow && bestSector ? {
    rows: [
      flow.hizlanan.length > 0
        ? { label: 'Fiyatı hızlanan sektörler (para akışı ölçülmedi)', text: names(flow.hizlanan, 3) }
        : flow.altmisVeriYok > 0
          ? { label: 'Fiyatı hızlanan sektör', text: `Listelenecek sektör yok; ${flow.altmisVeriYok} sektörde 60 günlük ortalaması yok ya da 0,00, bunlar hızlanan listesine alınmadı.` }
          : { label: 'Fiyatı hızlanan sektör', text: 'Son 20 günde 60 günlük hızının üstüne çıkan sektör yok.' },
      flow.dusen.length > 0
        ? { label: '20 günde düşen sektörler', text: names(flow.dusen, 2) }
        : null,
      lider
        ? { label: 'Güç skoru en yüksek sektörün temsilci hisseleri içinde 20 günde en çok yükselen', text: `${bestSector.shortName}: ${lider.symbol} ${degisimMetni(lider.perf20d)}` }
        : null,
    ].filter((x): x is { label: string; text: string } => x !== null),
    sonuc: 'Bu özet yalnız fiyat hareketini betimler; sektörlere giren ya da çıkan para ölçülmedi.',
  } : null;
  const sectorYasi = veriYasiMetni(asOf, Date.now());

  return (
    <div>
      <OzetIzgara className="mt-6">
        <OzetKutucuk etiket="Güç skoru en yüksek" deger={bestSector?.shortName ?? '—'} alt={bestSector ? `${degisimMetni(bestSector.perf20d)} · 20G` : undefined} />
        <OzetKutucuk etiket="Güç skoru en düşük" deger={worstSector?.shortName ?? '—'} alt={worstSector ? `${degisimMetni(worstSector.perf20d)} · 20G` : undefined} />
        <OzetKutucuk
          etiket="20 gün fiyat ivmesi"
          deger={flow ? `${flow.hizlanan.length} hızlanan · ${flow.dusen.length} düşen` : '—'}
          alt={`${sektorler.length} sektör · para akışı ölçülmedi`}
        />
      </OzetIzgara>
      {flow && flow.altmisVeriYok > 0 && (
        <p className="mt-2 text-[13px] text-k1-t2"><span className="tabular-nums">{flow.altmisVeriYok}</span> sektörde 60 günlük ortalaması yok ya da 0,00; hızlanan listesine alınmadı.</p>
      )}

      <BolumBasligi not={sectorYasi ? `Veri ${sectorYasi}` : null}>Sektör gücü</BolumBasligi>
      {sektorDurumu === 'yukleniyor' ? (
        <div className="mt-2 flex flex-col gap-2">{[...Array(7)].map((_, i) => <div key={i} className="h-[44px] animate-pulse rounded-[10px] bg-k1-fill" />)}</div>
      ) : sektorDurumu === 'hata' ? (
        <p className="py-4 text-[15px] text-k1-t2">Sektör verisi şu an alınamadı.</p>
      ) : sortedSectors.length === 0 ? (
        <p className="py-4 text-[15px] text-k1-t2">Sektör verisi yok (veri yok).</p>
      ) : (
        <div>
          {/* Sütun başlıkları — hangi sayının ne olduğu satırın üstünde okunsun */}
          <div className="flex items-center gap-3 border-b border-k1-cizgi pb-2 pt-1 text-[13px] text-k1-t2">
            <span className="w-[112px] shrink-0">Sektör · 20 günde en çok yükselen</span>
            <span className="w-[56px] shrink-0 text-right">20 gün</span>
            <span className="hidden w-[56px] shrink-0 text-right sm:block">60 gün</span>
            <span className="min-w-0 flex-1 pl-2">Güç skoru</span>
          </div>
          <ul className="divide-y divide-k1-cizgi border-b border-k1-cizgi">
            {sortedSectors.map((s) => (
              <li key={s.sectorId}>
                <Link href={`/sektorler/${s.sectorId}`} className="flex items-center gap-3 py-3 hover:bg-k1-fill">
                  <span className="w-[112px] shrink-0">
                    <span className="block truncate text-[15px] font-semibold text-k1-ink">{s.shortName}</span>
                    <span className="block truncate text-[13px] text-k1-t2">{s.topPerformers?.[0]?.symbol ?? '—'}</span>
                  </span>
                  <span className="w-[56px] shrink-0 text-right font-k1-rakam text-[14px] tabular-nums text-k1-ink">{degisimMetni(s.perf20d)}</span>
                  <span className="hidden w-[56px] shrink-0 text-right font-k1-rakam text-[14px] tabular-nums text-k1-ink sm:block">{altmisVerisiVar(s.perf60d) ? degisimMetni(s.perf60d) : '—'}</span>
                  <div className="min-w-0 flex-1 pl-2"><DivergingBar v={s.compositeScore} /></div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[13px] leading-[1.55] text-k1-t2">
        <strong className="font-semibold text-k1-govde">20 / 60 gün</strong>: sektörün o dönemdeki ortalama getirisi.
        <strong className="font-semibold text-k1-govde"> Güç skoru</strong>: 20/60 günlük fiyat momentumu ile sektörün makro
        duyarlılığından üretilen −100…+100 arası bileşik puan; liste bu skora göre sıralı. Makro duyarlılık bileşeni
        elle atanmış varsayım, ölçülmedi. Alt satırdaki hisse: sektörün temsilci hisseleri içinde 20 günlük getirisi en yüksek olan. Satıra tıkla → sektör detayı.
      </p>

      {bestSector && (
        <section>
          <BolumBasligi>Sektör özeti</BolumBasligi>
          {sectorComment && (
            <div className="mt-1 flex flex-col gap-3">
              {sectorComment.rows.map((r) => (
                <div key={r.label}>
                  <p className="text-[15px] font-semibold leading-snug text-k1-ink">{r.label}</p>
                  <p className="text-[15px] leading-[1.55] text-k1-govde">{r.text}</p>
                </div>
              ))}
              <p className="border-t border-k1-cizgi pt-3 text-[15px] font-medium leading-[1.55] text-k1-ink">{sectorComment.sonuc}</p>
            </div>
          )}
          {flow && flow.hizlanan.length > 0 && (
            <div className="mt-5">
              <h3 className="text-[15px] font-semibold text-k1-ink">Fiyatı hızlanan sektörler <span className="font-normal text-k1-t2">(para akışı ölçülmedi)</span></h3>
              <ul className="mt-1 divide-y divide-k1-cizgi border-b border-k1-cizgi">
                {flow.hizlanan.slice(0, 4).map(({ s, ivme }) => (
                  <li key={s.sectorId}>
                    <Link href={`/sektorler/${s.sectorId}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-k1-fill">
                      <span className="truncate text-[15px] font-semibold text-k1-ink">{s.shortName}</span>
                      <span className="shrink-0 font-k1-rakam text-[14px] tabular-nums text-k1-ink">
                        {degisimMetni(s.perf20d)} <span className="text-k1-t2">· hızlanma +{sayiMetni(ivme, 1)}p</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[13px] leading-[1.55] text-k1-t2">
                <strong className="font-semibold text-k1-govde">Hızlanma</strong> = son 20 günün getirisi, aynı sektörün 60 günlük
                ortalama hızının kaç puan üstünde. Bu bir fiyat ölçüsüdür; sektöre giren para ölçülmedi.
              </p>
            </div>
          )}
        </section>
      )}

      <BolumBasligi>Öne çıkanlar</BolumBasligi>
      {moversDurumu === 'yukleniyor' ? (
        <p className="text-[14px] text-k1-t2">Yükleniyor…</p>
      ) : moversDurumu === 'hata' || !movers ? (
        <p className="text-[15px] text-k1-t2">Öne çıkanlar şu an alınamadı.</p>
      ) : (movers.gainers ?? []).length + (movers.losers ?? []).length === 0 ? (
        <p className="text-[15px] text-k1-t2">Öne çıkan hisse yok (veri yok).</p>
      ) : (
        <SatirListe etiket="Öne çıkanlar">
          {[...(movers.gainers ?? []).slice(0, 3), ...(movers.losers ?? []).slice(0, 3)].map((m) => (
            <Satir
              key={m.sembol}
              ad={m.sembol}
              aciklama={m.sectorName ?? undefined}
              href={`/hisse/${m.sembol}`}
              deger={m.lastClose != null ? sayiMetni(m.lastClose, 2) : null}
              degisim={m.changePercent}
              renkli
            />
          ))}
        </SatirListe>
      )}
    </div>
  );
}
