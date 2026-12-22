/**
 * Portföyüm "Özet" kartları — modül düzeyinde sunum bileşenleri (spec 2026-12-22-portfoy-hizi rev.2 C).
 *
 * Fiyatlar gelene kadar (`ozet`/`dagilim` = null) fiyata bağlı hiçbir sayı gösterilmez (iskelet).
 * Eksik fiyatta toplam maliyetle doldurulmaz; kapsam "n/N pozisyon" yazılır (İ3). Fiyatın kaynağı
 * ve yaşı değer kartında tek satırdır (İ2). Hesaplar: lib/portfoy-ozet.ts.
 * Test: lib/__tests__/portfoy-hizi.test.ts
 */

import Link from 'next/link';
import type { Dagilim, PortfoyOzeti } from '@/lib/portfoy-ozet';

export interface Pozisyon {
  id: string;
  sembol: string;
  miktar: number;
  alis_fiyati: number;
  alis_tarihi: string;
  notlar: string | null;
  hedef_fiyat: number | null;
}
export interface Grup {
  sembol: string;
  sektor: string;
  totalLot: number;
  avgCost: number;
  maliyet: number;
  price: number | null;
  deger: number | null;
  kar: number | null;
  karPct: number | null;
  positions: Pozisyon[];
}

export const SECTOR_COLORS = ['#16a35b', '#6b6ff5', '#c98a00', '#9aa0ad', '#4aa84a', '#e5484d', '#3fce8a', '#8b8fff'];

export const fmtTL = (v: number | null, d = 2) =>
  v == null ? '—' : v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtPct = (v: number | null) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`);
export const pnlColor = (v: number | null) => (v == null ? '#9aa0ad' : v >= 0 ? '#16a35b' : '#e5484d');
const isaretli = (v: number) => `${v >= 0 ? '+' : ''}${fmtTL(v, 0)}`;

function buildSpark(vals: number[], w: number, h: number, pad = 4) {
  if (vals.length < 2) return { line: '', area: '' };
  const min = Math.min(...vals), max = Math.max(...vals), rng = max - min || 1;
  const pts = vals.map((v, i) => {
    const x = pad + (i * (w - 2 * pad)) / (vals.length - 1);
    const y = pad + (h - 2 * pad) * (1 - (v - min) / rng);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  const line = 'M' + pts.join(' L');
  return { line, area: `${line} L ${(w - pad).toFixed(1)} ${(h - pad).toFixed(1)} L ${pad.toFixed(1)} ${(h - pad).toFixed(1)} Z` };
}

/** SVG donut dilimleri — stroke-dasharray/dashoffset. */
function makeDonut(items: { pct: number; color: string }[], r: number) {
  const C = 2 * Math.PI * r;
  let acc = 0;
  return items.map((a) => {
    const frac = a.pct / 100;
    const dash = frac * C;
    const offset = -acc * C;
    acc += frac;
    return { color: a.color, dashArray: `${dash.toFixed(2)} ${(C - dash).toFixed(2)}`, offset: offset.toFixed(2) };
  });
}

const Iskelet = ({ className }: { className: string }) => <span className={`block animate-pulse rounded-[6px] bg-fill ${className}`} />;

/** "(8/9 pozisyon)" — tam kapsamda boş. */
export function kapsamMetni(n: number, toplam: number): string {
  return n < toplam ? ` (${n}/${toplam} pozisyon)` : '';
}

function eksikMetni(eksik: string[]): string {
  if (eksik.length === 0) return '';
  const ilk = eksik.slice(0, 3).join(', ');
  return ` · ${ilk}${eksik.length > 3 ? ` +${eksik.length - 3}` : ''} fiyatı alınamadı`;
}

export function DegerKarti({ ozet, fiyatYasi, gunlukEtiket, bayatSayisi = 0 }: {
  ozet: PortfoyOzeti | null;
  fiyatYasi: string | null;
  gunlukEtiket: string | null;
  /** Son fiyatı beklenen son işlem gününden eski sembol sayısı; > 0 ise fiyat yaşı satırına eklenir. */
  bayatSayisi?: number;
}) {
  const kutu = 'ie-glass-feature rounded-[22px] px-5 py-[18px] lg:rounded-[20px] lg:p-[18px]';
  if (!ozet) {
    return (
      <div className={kutu} aria-busy="true">
        <div className="text-[12px] font-medium text-t3">Toplam değer</div>
        <Iskelet className="mt-1.5 h-[30px] w-[160px]" />
        <Iskelet className="mt-3 h-[52px] w-full" />
        <div className="mt-3 flex gap-5 border-t border-[rgba(80,90,120,0.14)] pt-3">
          <Iskelet className="h-[30px] w-[70px]" />
          <Iskelet className="h-[30px] w-[60px]" />
          <Iskelet className="h-[30px] w-[70px]" />
        </div>
      </div>
    );
  }
  const vals = ozet.egri.map((x) => x.deger);
  const spark = buildSpark(vals, 300, 52);
  const curveUp = vals.length < 2 || vals[vals.length - 1]! >= vals[0]!;
  const kapsam = kapsamMetni(ozet.fiyatliPozisyon, ozet.toplamPozisyon);
  const g = ozet.gunluk;
  return (
    <div className={kutu}>
      <div className="text-[12px] font-medium text-t3">
        Toplam değer{kapsam}{eksikMetni(ozet.eksik)}
      </div>
      <div className="flex items-end justify-between">
        <div className="mt-0.5 font-mono text-[30px] font-bold tracking-[-0.02em] text-ink lg:text-[28px]">
          {fmtTL(ozet.toplamDeger, 0)} {ozet.toplamDeger != null && <span className="text-[16px] text-t3">₺</span>}
        </div>
        {g && (
          <div className="text-right">
            <div className="font-mono text-[14px] font-semibold" style={{ color: pnlColor(g.pct) }}>{fmtPct(g.pct)}</div>
            <div className="font-mono text-[11px] font-medium text-t3">{isaretli(g.kar)} ₺ {gunlukEtiket}</div>
            {g.kapsam < ozet.toplamPozisyon && (
              <div className="font-mono text-[10px] font-medium text-t3">{g.kapsam}/{ozet.toplamPozisyon} pozisyon</div>
            )}
          </div>
        )}
      </div>
      {ozet.toplamDeger == null && <p className="mt-1 text-[12px] font-medium text-t3">fiyatlar şu an alınamadı</p>}
      {spark.line ? (
        <>
          <svg width="100%" height="52" viewBox="0 0 300 52" preserveAspectRatio="none" className="mt-2.5">
            <defs>
              <linearGradient id="pf-curve" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={curveUp ? 'rgba(22,163,91,0.24)' : 'rgba(229,72,77,0.22)'} />
                <stop offset="1" stopColor="rgba(22,163,91,0)" />
              </linearGradient>
            </defs>
            <path d={spark.area} fill="url(#pf-curve)" />
            <path d={spark.line} fill="none" stroke={curveUp ? '#16a35b' : '#e5484d'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="text-[10px] font-medium text-t3">bugünkü pozisyonların son 30 gündeki seyri</p>
        </>
      ) : (
        <div className="mt-2.5 h-[52px]" />
      )}
      <div className="mt-1.5 flex gap-5 border-t border-[rgba(80,90,120,0.14)] pt-3">
        <div>
          <div className="text-[10px] font-medium text-t3">Toplam K/Z{kapsam}</div>
          <div className="mt-0.5 font-mono text-[14px] font-semibold" style={{ color: pnlColor(ozet.kar) }}>
            {ozet.kar == null ? '—' : `${isaretli(ozet.kar)} ₺`}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-medium text-t3">Getiri{kapsam}</div>
          <div className="mt-0.5 font-mono text-[14px] font-semibold" style={{ color: pnlColor(ozet.karPct) }}>{fmtPct(ozet.karPct)}</div>
        </div>
        <div>
          <div className="text-[10px] font-medium text-t3">Maliyet (tümü)</div>
          <div className="mt-0.5 font-mono text-[14px] font-semibold text-ink">{fmtTL(ozet.toplamMaliyet, 0)} ₺</div>
        </div>
      </div>
      {fiyatYasi && (
        <p className="mt-2.5 text-[10px] font-medium text-t3">
          {fiyatYasi}{bayatSayisi > 0 && ` · ${bayatSayisi} fiyat bayat`}
        </p>
      )}
      <p className="mt-0.5 text-[10px] font-medium text-t4">brüt; komisyon ve temettü hariç</p>
    </div>
  );
}

/** Masaüstü 3 özet kutu. `ozet` null → K/Z ve getiri iskelet; maliyet fiyattan bağımsız. */
export function OzetKutulari({ ozet, toplamMaliyet }: { ozet: PortfoyOzeti | null; toplamMaliyet: number }) {
  const kutu = 'ie-glass-flat flex-1 rounded-[14px] px-4 py-3';
  const kapsam = ozet ? kapsamMetni(ozet.fiyatliPozisyon, ozet.toplamPozisyon) : '';
  return (
    <div className="hidden gap-3 lg:flex">
      <div className={kutu}>
        <div className="text-[11px] font-medium text-t3">Toplam K/Z{kapsam}</div>
        {ozet ? (
          <div className="mt-0.5 font-mono text-[18px] font-bold" style={{ color: pnlColor(ozet.kar) }}>{ozet.kar == null ? '—' : `${isaretli(ozet.kar)} ₺`}</div>
        ) : <Iskelet className="mt-1 h-[24px] w-[90px]" />}
      </div>
      <div className={kutu}>
        <div className="text-[11px] font-medium text-t3">Getiri{kapsam}</div>
        {ozet ? (
          <div className="mt-0.5 font-mono text-[18px] font-bold" style={{ color: pnlColor(ozet.karPct) }}>{fmtPct(ozet.karPct)}</div>
        ) : <Iskelet className="mt-1 h-[24px] w-[70px]" />}
      </div>
      <div className={kutu}>
        <div className="text-[11px] font-medium text-t3">Maliyet (tümü)</div>
        <div className="mt-0.5 font-mono text-[18px] font-bold text-ink">{fmtTL(toplamMaliyet, 0)} ₺</div>
      </div>
    </div>
  );
}

/** Sektör dağılımı. `dagilim` null → iskelet (değer bazlı yüzde fiyat gelmeden gösterilmez). */
export function DagilimKarti({ dagilim }: { dagilim: Dagilim | null }) {
  const kutu = 'ie-glass rounded-[18px] px-[17px] py-[15px]';
  if (!dagilim) {
    return (
      <div className={kutu} aria-busy="true">
        <div className="text-[14px] font-extrabold tracking-[-0.01em] text-ink">Dağılım</div>
        <Iskelet className="mt-3 h-[84px] w-full" />
      </div>
    );
  }
  if (dagilim.dilimler.length === 0) return null;
  const renkli = dagilim.dilimler.map((d, i) => ({ ...d, color: SECTOR_COLORS[i % SECTOR_COLORS.length]! }));
  const donut = makeDonut(renkli, 30);
  return (
    <div className={kutu}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[14px] font-extrabold tracking-[-0.01em] text-ink">Dağılım</span>
        <span className="text-[11px] font-medium text-t3">
          {dagilim.baz === 'maliyet' ? 'maliyet bazlı · bazı fiyatlar alınamadı' : 'güncel değer bazlı'}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <svg width="84" height="84" viewBox="0 0 84 84" className="shrink-0">
          {donut.map((d, i) => (
            <circle key={i} cx="42" cy="42" r="30" fill="none" stroke={d.color} strokeWidth="11" strokeDasharray={d.dashArray} strokeDashoffset={d.offset} transform="rotate(-90 42 42)" />
          ))}
          <text x="42" y="39" textAnchor="middle" className="fill-ink font-mono" style={{ fontSize: 15, fontWeight: 700 }}>{renkli.length}</text>
          <text x="42" y="52" textAnchor="middle" className="fill-t3" style={{ fontSize: 8, fontWeight: 600, letterSpacing: '0.06em' }}>SEKTÖR</text>
        </svg>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {renkli.slice(0, 5).map((d) => (
            <div key={d.ad} className="flex items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: d.color }} />
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-t2">{d.ad}</span>
              <span className="font-mono text-[12px] font-semibold text-ink">%{d.pct.toFixed(0)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Varlık satırı (mobil kart / masaüstü tablo). Modül düzeyinde: üst bileşen yeniden çizince sökülüp takılmaz. */
export function HoldingCard({ g, acik, fiyatYukleniyor, bayat, onToggle, onEdit, onRemove }: {
  g: Grup;
  acik: boolean;
  fiyatYukleniyor: boolean;
  bayat: string | null;
  onToggle: () => void;
  onEdit: (p: Pozisyon) => void;
  onRemove: (id: string) => void;
}) {
  const deger = fiyatYukleniyor ? <Iskelet className="ml-auto h-[14px] w-[64px]" /> : <>{fmtTL(g.deger, 0)}{g.deger != null && ' ₺'}</>;
  const durum = !fiyatYukleniyor && g.price == null ? 'fiyat alınamadı' : bayat;
  return (
    <div className="ie-glass overflow-hidden rounded-[16px]">
      <div className="flex items-center gap-3 px-3.5 py-3 lg:px-4">
        <Link href={`/hisse/${g.sembol}`} className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-white/70 bg-white/70 font-mono text-[11px] font-semibold text-ink">{g.sembol.slice(0, 2)}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold text-ink">{g.sembol}</span>
            <span className="block font-mono text-[11px] font-medium text-t3 lg:hidden">{fmtTL(g.totalLot, 0)} lot · ort. {fmtTL(g.avgCost)}</span>
            <span className="hidden truncate text-[11px] font-medium text-t3 lg:block">{g.sektor}</span>
            {durum && <span className="block text-[10px] font-semibold text-t3">{durum}</span>}
          </span>
          {/* Masaüstü tablo sütunları */}
          <span className="hidden w-[70px] text-right font-mono text-[13px] font-semibold text-t2 lg:block">{fmtTL(g.totalLot, 0)}</span>
          <span className="hidden w-[90px] text-right font-mono text-[13px] font-semibold text-t2 lg:block">{fmtTL(g.avgCost)}</span>
          <span className="hidden w-[110px] text-right font-mono text-[13px] font-semibold text-ink lg:block">{deger}</span>
          <span className="w-[92px] text-right">
            <span className="block font-mono text-[13px] font-semibold text-ink lg:hidden">{deger}</span>
            {fiyatYukleniyor ? (
              <Iskelet className="ml-auto mt-1 h-[14px] w-[50px]" />
            ) : (
              <span className="block font-mono text-[13px] font-semibold" style={{ color: pnlColor(g.karPct) }}>{fmtPct(g.karPct)}</span>
            )}
          </span>
        </Link>
        <button
          onClick={onToggle}
          className="shrink-0 rounded-[8px] px-2 py-1 text-[16px] leading-none text-t3 hover:bg-white/60"
          aria-label="Yönet"
          aria-expanded={acik}
        >
          ⋯
        </button>
      </div>
      {acik && (
        <div className="border-t border-white/50 bg-white/30 px-4 py-2">
          {g.positions.map((p) => {
            const kalan = p.hedef_fiyat && g.price ? ((p.hedef_fiyat - g.price) / g.price) * 100 : null;
            return (
              <div key={p.id} className="flex items-center justify-between gap-2 py-1.5 text-[12px]">
                <span className="min-w-0">
                  <span className="font-mono text-t2">{fmtTL(p.miktar, 0)} lot × {fmtTL(p.alis_fiyati)} ₺ · {p.alis_tarihi}</span>
                  {p.hedef_fiyat && (
                    <span className="ml-2 font-mono text-[11px] text-ai">
                      🎯 {fmtTL(p.hedef_fiyat)} ₺{kalan != null ? ` (${kalan >= 0 ? '+' : ''}${kalan.toFixed(1)}%)` : ''}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 gap-2">
                  <button onClick={() => onEdit(p)} className="font-semibold text-ai hover:underline">Düzenle</button>
                  <button onClick={() => onRemove(p.id)} className="font-semibold text-down hover:underline">Sil</button>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
