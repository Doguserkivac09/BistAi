import Link from 'next/link';
import { altmisVerisiVar, sektorIvmesi } from '@/lib/piyasa/sektor-ivme';
import type { MoversResp, Sector, SeritDurumu } from '@/lib/piyasa/tipler';
import { veriYasiMetni } from '@/lib/zaman-metni';

/**
 * Piyasa › Sektörler sekmesi (PiyasaScreen'den taşındı, spec 2026-12-22-piyasa-buyuk-resim Faz 1b B8). Görünüm Faz 1a ile
 * aynı; fiyat ivmesi artık `lib/piyasa/sektor-ivme.ts`'ten (Büyük resim sektör şeridiyle aynı fonksiyon). `/api/sectors`
 * ve `/api/movers` ayrı durum taşır (B4, D2): hata "alınamadı", boş "veri yok"; biri düşünce diğeri çizilir.
 * Sektör analizi verisi `/api/sectors` (sektör rotasyonu) + `/api/movers` (öne çıkanlar). Sektör tablosunda yalnızca
 * perf20d/perf60d var — kolonlar dürüstçe "20/60 gün" etiketli.
 */
const fmtPct = (v: number | null | undefined) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`);
const col = (v: number | null | undefined) => (v == null ? '#9aa0ad' : v >= 0 ? '#16a35b' : '#e5484d');

function DivergingBar({ v }: { v: number }) {
  const MAX = 60; // ±60 kompozit skor = yarı genişlik dolu
  const w = Math.min(Math.abs(v) / MAX, 1) * 50;
  const pos = v >= 0;
  return (
    <div className="relative h-[7px] w-full overflow-hidden rounded-full bg-fill">
      <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-hairline" />
      <div className="absolute top-0 h-full rounded-full" style={{ background: pos ? '#16a35b' : '#e5484d', width: `${w}%`, left: pos ? '50%' : `${50 - w}%` }} />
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
  const names = (arr: { s: Sector }[], n: number) => arr.slice(0, n).map((x) => `${x.s.shortName} ${fmtPct(x.s.perf20d)}`).join(' · ');
  const lider = bestSector?.topPerformers?.[0];
  // Sektör özeti — fiyat hareketinin etiketli betimlemesi (hüküm/yön yok).
  const sectorComment = flow && bestSector ? {
    rows: [
      flow.hizlanan.length > 0
        ? { label: 'Fiyatı hızlanan sektörler (para akışı ölçülmedi)', text: names(flow.hizlanan, 3), tone: 'up' as const }
        : flow.altmisVeriYok > 0
          ? { label: 'Fiyatı hızlanan sektör', text: `Listelenecek sektör yok; ${flow.altmisVeriYok} sektörde 60 günlük ortalaması yok ya da 0,00, bunlar hızlanan listesine alınmadı.`, tone: 'flat' as const }
          : { label: 'Fiyatı hızlanan sektör', text: 'Son 20 günde 60 günlük hızının üstüne çıkan sektör yok.', tone: 'flat' as const },
      flow.dusen.length > 0
        ? { label: '20 günde düşen sektörler', text: names(flow.dusen, 2), tone: 'down' as const }
        : null,
      lider
        ? { label: 'Lider sektörü taşıyan hisse', text: `${bestSector.shortName}: ${lider.symbol} ${fmtPct(lider.perf20d)}`, tone: 'flat' as const }
        : null,
    ].filter((x): x is { label: string; text: string; tone: 'up' | 'down' | 'flat' } => x !== null),
    sonuc: 'Bu özet yalnız fiyat hareketini betimler; sektörlere giren ya da çıkan para ölçülmedi.',
  } : null;
  const sectorYasi = veriYasiMetni(asOf, Date.now());

  return (
    <div className="flex flex-col gap-3.5 lg:flex-row lg:gap-6">
      <div className="flex min-w-0 flex-col gap-3.5 lg:flex-[1.7]">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="ie-glass-flat rounded-[14px] px-4 py-3">
            <div className="text-[11px] font-medium text-t3">Güç skoru en yüksek</div>
            <div className="mt-0.5 text-[15px] font-bold text-ink">{bestSector?.shortName ?? '—'}</div>
            {bestSector && <div className="font-mono text-[12px] font-semibold" style={{ color: col(bestSector.perf20d) }}>{fmtPct(bestSector.perf20d)} · 20G</div>}
          </div>
          <div className="ie-glass-flat rounded-[14px] px-4 py-3">
            <div className="text-[11px] font-medium text-t3">Güç skoru en düşük</div>
            <div className="mt-0.5 text-[15px] font-bold text-ink">{worstSector?.shortName ?? '—'}</div>
            {worstSector && <div className="font-mono text-[12px] font-semibold" style={{ color: col(worstSector.perf20d) }}>{fmtPct(worstSector.perf20d)} · 20G</div>}
          </div>
          <div className="ie-glass-flat rounded-[14px] px-4 py-3">
            <div className="text-[11px] font-medium text-t3">20 gün fiyat ivmesi</div>
            <div className="mt-0.5 text-[15px] font-bold text-ink">
              {flow ? <><span className="font-mono text-up">{flow.hizlanan.length}</span> hızlanan · <span className="font-mono text-down">{flow.dusen.length}</span> düşen</> : '—'}
            </div>
            <div className="text-[11px] font-medium text-t3"><span className="font-mono">{sektorler.length}</span> sektör · para akışı ölçülmedi</div>
            {flow && flow.altmisVeriYok > 0 && (
              <div className="text-[11px] font-medium text-t3"><span className="font-mono">{flow.altmisVeriYok}</span> sektörde 60 günlük ortalaması yok ya da 0,00; hızlanan listesine alınmadı.</div>
            )}
          </div>
        </div>

        <div className="ie-glass flex flex-col rounded-[18px] px-4 py-3.5 lg:px-5">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className="text-[14px] font-extrabold text-ink">Sektör gücü</span>
            {sectorYasi && <span className="text-[11px] font-medium text-t3">Veri <span className="font-mono">{sectorYasi}</span></span>}
          </div>
          {sektorDurumu === 'yukleniyor' ? (
            <div className="flex flex-col gap-2">{[...Array(7)].map((_, i) => <div key={i} className="h-[42px] animate-pulse rounded-[10px] bg-fill" />)}</div>
          ) : sektorDurumu === 'hata' ? (
            <p className="py-6 text-center text-[13px] font-medium text-t3">Sektör verisi şu an alınamadı.</p>
          ) : sortedSectors.length === 0 ? (
            <p className="py-6 text-center text-[13px] font-medium text-t3">Sektör verisi yok (veri yok).</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {/* Sütun başlıkları — hangi sayının ne olduğu satırın üstünde okunsun */}
              <div className="flex items-center gap-3 px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.04em] text-t3">
                <span className="w-[110px] shrink-0 lg:w-[130px]">Sektör</span>
                <span className="hidden w-[64px] shrink-0 sm:block">Lider hisse</span>
                <span className="hidden w-[54px] shrink-0 text-right sm:block">20 gün</span>
                <span className="hidden w-[54px] shrink-0 text-right lg:block">60 gün</span>
                <span className="min-w-0 flex-1 pl-2">Güç skoru</span>
              </div>
              {sortedSectors.map((s, i) => (
                <Link
                  key={s.sectorId}
                  href={`/sektorler/${s.sectorId}`}
                  className={`flex items-center gap-3 rounded-[12px] px-2.5 py-2.5 transition-colors hover:bg-fill ${i >= 7 ? 'hidden lg:flex' : 'flex'}`}
                >
                  <span className="w-[110px] shrink-0 truncate text-[13px] font-bold text-ink lg:w-[130px]">{s.shortName}</span>
                  <span className="hidden w-[64px] shrink-0 truncate text-[11px] font-semibold text-t3 sm:block">{s.topPerformers?.[0]?.symbol ?? '—'}</span>
                  <span className="hidden w-[54px] shrink-0 text-right font-mono text-[12px] font-semibold sm:block" style={{ color: col(s.perf20d) }}>{fmtPct(s.perf20d)}</span>
                  <span className="hidden w-[54px] shrink-0 text-right font-mono text-[12px] font-semibold lg:block" style={{ color: altmisVerisiVar(s.perf60d) ? col(s.perf60d) : undefined }}>{altmisVerisiVar(s.perf60d) ? fmtPct(s.perf60d) : '—'}</span>
                  <div className="min-w-0 flex-1"><DivergingBar v={s.compositeScore} /></div>
                </Link>
              ))}
            </div>
          )}
          <p className="mt-3 text-[11px] font-medium leading-[1.45] text-t4">
            <strong className="font-bold text-t3">20 / 60 gün</strong>: sektörün o dönemdeki ortalama getirisi.
            <strong className="font-bold text-t3"> Güç skoru</strong>: 20/60 günlük fiyat momentumu ile sektörün makro
            duyarlılığından üretilen −100…+100 arası bileşik puan; liste bu skora göre sıralı. Makro duyarlılık bileşeni
            elle atanmış varsayım, ölçülmedi. Satıra tıkla → sektör detayı.
          </p>
        </div>
      </div>

      <div className="mt-1 flex flex-col gap-3.5 lg:mt-0 lg:w-[300px] lg:shrink-0">
        {bestSector && (
          <div className="ie-glass rounded-[16px] px-[17px] py-[15px]">
            <div className="text-[13px] font-bold text-ink">Sektör özeti</div>
            {sectorComment && (
              <div className="mt-2.5 flex flex-col gap-2">
                {sectorComment.rows.map((r) => (
                  <div key={r.label}>
                    <div
                      className="text-[13px] font-extrabold leading-snug"
                      style={{ color: r.tone === 'up' ? '#16a35b' : r.tone === 'down' ? '#e5484d' : undefined }}
                    >
                      {r.label}
                    </div>
                    <div className="text-[13px] font-medium leading-[1.5] text-t2">{r.text}</div>
                  </div>
                ))}
                <p className="border-t border-hairline pt-2 text-[13px] font-semibold leading-[1.5] text-ink">{sectorComment.sonuc}</p>
              </div>
            )}
            {flow && flow.hizlanan.length > 0 && (
              <div className="mt-3 border-t border-hairline pt-2.5">
                <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.05em] text-t3">Fiyatı hızlanan sektörler <span className="normal-case tracking-normal">(para akışı ölçülmedi)</span></div>
                <div className="flex flex-col gap-1">
                  {flow.hizlanan.slice(0, 4).map(({ s, ivme }) => (
                    <Link key={s.sectorId} href={`/sektorler/${s.sectorId}`} className="flex items-center justify-between rounded-[8px] px-1.5 py-1 hover:bg-fill">
                      <span className="truncate text-[13px] font-bold text-ink">{s.shortName}</span>
                      <span className="ml-2 shrink-0 font-mono text-[12px] font-semibold text-up">
                        {fmtPct(s.perf20d)} <span className="text-t3">· hızlanma +{ivme.toFixed(1)}p</span>
                      </span>
                    </Link>
                  ))}
                </div>
                <p className="mt-2 text-[11px] font-medium leading-[1.45] text-t4">
                  <strong className="font-bold text-t3">Hızlanma</strong> = son 20 günün getirisi, aynı sektörün 60 günlük
                  ortalama hızının kaç puan üstünde. Bu bir fiyat ölçüsüdür; sektöre giren para ölçülmedi.
                </p>
              </div>
            )}
          </div>
        )}
        <div className="ie-glass flex-1 rounded-[16px] px-[17px] py-[15px]">
          <div className="mb-2 text-[14px] font-extrabold text-ink">Öne çıkanlar</div>
          {moversDurumu === 'yukleniyor' ? (
            <p className="text-[12px] text-t3">Yükleniyor…</p>
          ) : moversDurumu === 'hata' || !movers ? (
            <p className="text-[12px] text-t3">Öne çıkanlar şu an alınamadı.</p>
          ) : (movers.gainers ?? []).length + (movers.losers ?? []).length === 0 ? (
            <p className="text-[12px] text-t3">Öne çıkan hisse yok (veri yok).</p>
          ) : (
            <div className="flex flex-col gap-1">
              {[...(movers.gainers ?? []).slice(0, 3), ...(movers.losers ?? []).slice(0, 3)].map((m) => (
                <Link key={m.sembol} href={`/hisse/${m.sembol}`} className="flex items-center justify-between rounded-[8px] px-1.5 py-1.5 hover:bg-fill">
                  <span className="text-[13px] font-bold text-ink">{m.sembol}</span>
                  <span className="font-mono text-[12px] font-semibold" style={{ color: col(m.changePercent) }}>{fmtPct(m.changePercent)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
