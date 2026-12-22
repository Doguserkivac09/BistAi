import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import { kartaBagliGruplar, type KartKimligi } from '@/lib/dunya-gundemi/konu-kart';
import { fiyatDurumu, type FiyatNoktasi } from '@/lib/piyasa/fiyat-durumu';
import { ilkSonYuzde, sonGunler, type MakroAlan, type MakroKayit } from '@/lib/piyasa/buyuk-resim';
import type { MacroResp, Quote, SeritDurumu } from '@/lib/piyasa/tipler';
import { veriYasiMetni } from '@/lib/zaman-metni';
import { IlgiliResmiHaber, type IlgiliHaberDurumu } from './IlgiliResmiHaber';

/**
 * Piyasa › Emtia & Döviz sekmesi (PiyasaScreen'den taşındı, spec 2026-12-22-piyasa-buyuk-resim Faz 1b B8). Görünüm Faz 1a
 * ile aynı; yalnız durumlar ayrıldı (B4, D2): canlı `/api/macro` ve günlük kayıt (`?history`) ayrı yüklenir, biri hata
 * verince diğeri görünür. "Son 20 gün" süzmesi sunucu kesimiyle aynı çapada (`sonGunler`, D3).
 *
 * Dürüstlük notu: /api/macro'da EUR/TRY ve Bitcoin YOK (gerçek kaynak yok, uydurma veri yasak) — mevcut 6 gerçek
 * enstrüman (Altın/Gümüş/Brent/USD-TRY/BIST100/EM ETF) gösterilir.
 */
const fmtNum = (v: number | null | undefined, d = 2) =>
  v == null ? '—' : v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (v: number | null | undefined) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`);
const col = (v: number | null | undefined) => (v == null ? '#9aa0ad' : v >= 0 ? '#16a35b' : '#e5484d');

function AreaSpark({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return <div className="h-[46px]" />;
  const w = 200, h = 46;
  const min = Math.min(...values), max = Math.max(...values), rng = max - min || 1;
  const pts = values.map((v, i) => [((i / (values.length - 1)) * w), (h - ((v - min) / rng) * (h - 6) - 3)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w} ${h} L0 ${h} Z`;
  const gid = `grad-${color.replace('#', '')}`;
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="mt-2">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} stroke="none" />
      <path d={line} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Gosterge({ deger, etiket }: { deger: string; etiket: string }) {
  return (
    <div className="rounded-[10px] bg-fill px-2.5 py-2 text-center">
      <div className="font-mono text-[14px] font-bold text-ink">{deger}</div>
      <div className="mt-0.5 text-[10px] font-medium text-t3">{etiket}</div>
    </div>
  );
}

export function EmtiaSekmesi({ makro, makroDurumu, gecmis, gecmisDurumu, dunya, dunyaDurumu, simdi = new Date() }: {
  makro: MacroResp | null;
  makroDurumu: SeritDurumu;
  /** `/api/macro?history=true&days=40` kayıtları; burada son 20 güne süzülür. */
  gecmis: readonly MakroKayit[];
  gecmisDurumu: SeritDurumu;
  dunya: DunyaOkumaYaniti | null;
  dunyaDurumu: IlgiliHaberDurumu;
  simdi?: Date;
}) {
  const son20 = sonGunler(gecmis, 20, simdi);
  const ind = makro?.indicators ?? {};
  // Hesap anı (sunucu önbelleğinden gelse de) — "Veri X önce"; tarayıcı saatinden üretilmez.
  const makroYasi = veriYasiMetni(makro?.fetchedAt, simdi.getTime());
  const tr = makro?.turkey;
  const seriesOf = (key: MakroAlan) => son20.map((r) => r[key]).filter((v): v is number => v != null);
  // Fiyat durumu için tarihli noktalar: boş kayıt atlansa da pencere gerçek tarihleriyle yazılır.
  const pointsOf = (key: MakroAlan): FiyatNoktasi[] =>
    son20.flatMap((r) => (r[key] != null ? [{ tarih: r.snapshot_date, deger: r[key] as number }] : []));

  const EMTIA_CARDS: { key: MakroAlan; kart: KartKimligi | null; label: string; q: Quote | null | undefined }[] = [
    { key: 'gold', kart: 'gold', label: 'Altın (ons $)', q: ind.gold },
    { key: 'brent', kart: 'brent', label: 'Brent ($)', q: ind.brent },
    { key: 'usdtry', kart: 'usdtry', label: 'USD/TRY', q: ind.usdtry },
    { key: 'bist100', kart: 'bist100', label: 'BIST 100', q: ind.bist100 },
    { key: 'silver', kart: 'silver', label: 'Gümüş (ons $)', q: ind.silver },
    { key: 'eem', kart: null, label: 'Gelişen Piyasalar (EEM)', q: ind.eem },
  ];
  const ikisiYukleniyor = makroDurumu === 'yukleniyor' && gecmisDurumu === 'yukleniyor';

  return (
    <div className="flex flex-col gap-3.5 lg:flex-row lg:gap-6">
      <div className="min-w-0 lg:flex-[1.7]">
        {makroYasi && (
          <p className="mb-2 text-[11px] font-medium text-t3">
            Fiyatlar · hesaplandı <span className="font-mono">{makroYasi}</span> · gecikmeli olabilir
          </p>
        )}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ikisiYukleniyor ? (
            [...Array(6)].map((_, i) => <div key={i} className="ie-glass h-[130px] animate-pulse rounded-[16px]" />)
          ) : (
            EMTIA_CARDS.map(({ key, kart, label, q }) => {
              const fd = gecmisDurumu === 'hazir' ? fiyatDurumu(pointsOf(key)) : null;
              return (
                <div key={key} className="ie-glass rounded-[16px] px-4 py-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-t3">{label}</span>
                    {q && <span className="rounded-[7px] px-2 py-0.5 font-mono text-[11px] font-bold" style={{ background: `${col(q.changePercent)}1f`, color: col(q.changePercent) }}>{fmtPct(q.changePercent)}</span>}
                  </div>
                  {makroDurumu === 'hata' ? (
                    <div className="mt-1 text-[12px] font-medium text-t2">Canlı fiyat şu an alınamadı.</div>
                  ) : makroDurumu === 'yukleniyor' ? (
                    <div className="mt-1 h-[28px] w-2/3 animate-pulse rounded bg-fill" />
                  ) : (
                    <div className="mt-1 font-mono text-[21px] font-bold tracking-[-0.02em] text-ink">{fmtNum(q?.price)}</div>
                  )}
                  {fd && (
                    <div className="mt-1.5">
                      <span className="rounded-[7px] bg-fill px-2 py-0.5 text-[11px] font-semibold text-t2">{fd.etiket}</span>
                      <div className="mt-1 font-mono text-[10px] font-medium leading-[1.4] text-t3">{fd.not}</div>
                    </div>
                  )}
                  <AreaSpark values={gecmisDurumu === 'hazir' ? seriesOf(key) : []} color={q && q.changePercent < 0 ? '#e5484d' : '#16a35b'} />
                  {kart && kartaBagliGruplar(kart).length > 0 && (
                    <IlgiliResmiHaber
                      haberler={dunya?.kartHaberleri?.kartlar[kart] ?? []}
                      durum={dunyaDurumu === 'hazir' && !dunya?.kartHaberleri ? 'hata' : dunyaDurumu}
                      bayat={dunya?.tazelik.kaynaklar.bayat ?? false}
                      enEski={dunya?.kartHaberleri?.enEski ?? null}
                      sinir={dunya?.kartHaberleri?.sinir ?? null}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
      <div className="mt-1 flex flex-col gap-3.5 lg:mt-0 lg:w-[300px] lg:shrink-0">
        <div className="ie-glass rounded-[16px] px-[17px] py-[15px]">
          <div className="mb-2.5 text-[14px] font-extrabold text-ink">Makro göstergeler</div>
          {makroDurumu === 'hata' ? (
            <p className="text-[12px] font-medium text-t2">Makro göstergeler şu an alınamadı.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Gosterge deger={tr?.policyRate?.value != null ? `%${fmtNum(tr.policyRate.value, 0)}` : '—'} etiket="TCMB Faizi" />
              <Gosterge deger={tr?.inflation?.value != null ? `%${fmtNum(tr.inflation.value, 1)}` : '—'} etiket="Enflasyon" />
              <Gosterge deger={tr?.cds5y?.value != null ? fmtNum(tr.cds5y.value, 0) : '—'} etiket="CDS 5Y" />
              <Gosterge deger={fmtNum(ind.dxy?.price, 1)} etiket="DXY" />
            </div>
          )}
        </div>
        <div className="ie-glass-flat rounded-[16px] px-[17px] py-[15px]">
          {gecmisDurumu === 'hata' ? (
            <p className="text-[12px] font-medium leading-[1.5] text-t2">Son 20 günün kaydı şu an alınamadı.</p>
          ) : gecmisDurumu === 'yukleniyor' ? (
            <div className="h-[18px] w-3/4 animate-pulse rounded bg-fill" />
          ) : (
            <p className="text-[12px] font-medium leading-[1.5] text-t2">
              USD/TRY {fmtPct(ilkSonYuzde(seriesOf('usdtry')))} ·
              {' '}Altın {fmtPct(ilkSonYuzde(seriesOf('gold')))} (son 20 gün).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
