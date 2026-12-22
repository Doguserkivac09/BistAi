'use client';

/**
 * "Hisse Detay" v2 (design_handoff_hisse_detay_v2, liquid glass, sekmeli).
 * 4 sekme: Genel · Teknik · Temel · Haberler. Genel = fiyat + GERÇEK mum grafiği
 * (OHLC + EMA20 + S/R çizgileri) + hacim şeridi + alım/satım baskısı + AI sinyal
 * kartı + en güvenilir sinyal (backtest) rozeti + istatistikler + AI Analiz alt
 * paneli. Teknik/Temel/Haberler = mevcut HisseDetailClient'in ilgili sekmesi
 * (controlledTab), DEĞİŞMEDEN — fonksiyon envanteri korunur, yalnız kabuk yeni.
 *
 * Veri: /api/ohlcv (aralık grafiği + günlük istatistikler + sinyal tespiti için
 * ~120 günlük seri) + /api/hisse-analiz (AI karar/güven/hedef) + /api/signal-stats
 * (backtest kazanma oranı). S/R: lib/support-resistance. Sinyaller: lib/signals.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getSector, getSectorId, SECTOR_REPRESENTATIVES } from '@/lib/sectors';
import { calculateSRLevels } from '@/lib/support-resistance';
import { detectAllSignals } from '@/lib/signals';
import { computeStockScore, type StockScoreResult } from '@/lib/stock-score';
import { calculateMACD, calculateBollingerBands } from '@/lib/indicators';
import type { OHLCVCandle, StockSignal } from '@/types';
import type { HisseAnalizResponse } from '@/app/api/hisse-analiz/route';
import type { MtfResponse } from '@/app/api/mtf-analiz/route';
import type { YahooFundamentals } from '@/lib/yahoo-fundamentals';
import { addToWatchlist, removeFromWatchlist } from '@/app/hisse/[sembol]/actions';
import { BrokerLinkButton } from '@/components/BrokerLinkButton';
import { PriceAlertButton } from '@/components/PriceAlertButton';
import { HisseDetailClient } from '@/app/hisse/[sembol]/HisseDetailClient';
import { GelismisAiAnaliz } from '@/components/GelismisAiAnaliz';
import YasalFeragat from '@/components/new/YasalFeragat';
import KarKalitesi from '@/components/new/KarKalitesi';
import BankaPaneli from '@/components/new/BankaPaneli';
import { isBankSector } from '@/lib/bank-health';
import { bistDisiVeriYok, hisseBaslikEylemleri, KAPSAM_DISI_METNI } from '@/lib/hisse-kapsam';
import { LISTE_DISI_METNI } from '@/lib/sembol-evreni';
import { panelYanitiOku, mtfYanitiGecerli, TEMEL_VERI_ALINAMADI, type PanelDurumu } from '@/lib/panel-yaniti';
import { ZamanDilimleriPaneli } from '@/components/new/hisse/ZamanDilimleriPaneli';
import { toast } from 'sonner';

interface InvestScoreLite {
  score: number;
  subScores: { valuation: number; growth: number; profitability: number; risk: number };
  ratingLabel: string;
  summary: string;
}
interface PeerValLite {
  relativeScore: number;
  label: string;
  pe: { value: number | null; median: number | null; pctVsMedian: number | null };
  pb: { value: number | null; median: number | null; pctVsMedian: number | null };
}
interface SectorPeer { sembol: string; perf20d: number | null }

const scoreBucketColor = (v: number) => (v >= 60 ? '#16a35b' : v >= 40 ? '#c98a00' : '#e5484d');
function fmtBigNumber(v: number | null | undefined): string {
  if (v == null) return '—';
  if (v >= 1e12) return `${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(0)}M`;
  return v.toLocaleString('tr-TR');
}

type RangeKey = '1G' | '1H' | '1A' | '1Y' | 'Tümü';
const RANGES: RangeKey[] = ['1G', '1H', '1A', '1Y', 'Tümü'];
const RANGE_DAYS: Record<Exclude<RangeKey, '1G'>, number> = { '1H': 7, '1A': 30, '1Y': 365, Tümü: 365 };

type OuterTab = 'genel' | 'teknik' | 'temel' | 'haberler';
const TABS: { key: OuterTab; label: string }[] = [
  { key: 'genel', label: 'Genel' },
  { key: 'teknik', label: 'Teknik' },
  { key: 'temel', label: 'Temel' },
  { key: 'haberler', label: 'Haberler' },
];

const fmt = (v: number | null | undefined, d = 2) =>
  v == null ? '—' : v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtVol = (v: number | null | undefined) => {
  if (v == null) return '—';
  if (v >= 1e9) return (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(0) + 'K';
  return String(v);
};
const pctColor = (v: number | null | undefined) => (v == null ? '#9aa0ad' : v >= 0 ? '#16a35b' : '#e5484d');

async function fetchRangeCandles(sembol: string, key: RangeKey | 'signal'): Promise<OHLCVCandle[]> {
  if (key === '1G') {
    const r = await fetch(`/api/ohlcv?symbol=${sembol}&tf=15m`);
    const d = await r.json();
    return d?.candles ?? [];
  }
  const days = key === 'signal' ? 120 : RANGE_DAYS[key];
  const r = await fetch(`/api/ohlcv?symbol=${sembol}&days=${days}`);
  const d = await r.json();
  return d?.candles ?? [];
}

/** Standart EMA — k=2/(n+1), ilk değer SMA ile başlatılır. */
function computeEMA(vals: number[], period: number): (number | null)[] {
  if (vals.length < period) return vals.map(() => null);
  const k = 2 / (period + 1);
  const out: (number | null)[] = new Array(vals.length).fill(null);
  let ema = vals.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = ema;
  for (let i = period; i < vals.length; i++) { ema = vals[i]! * k + ema * (1 - k); out[i] = ema; }
  return out;
}

/** Mum gövdesi + fitil geometrisi + fiyat→y dönüştürücü (EMA/S-R overlay aynı domain'i paylaşır). */
function buildCandleGeometry(candles: OHLCVCandle[], w: number, h: number, pad: number) {
  if (candles.length === 0) return null;
  const highs = candles.map((c) => c.high), lows = candles.map((c) => c.low);
  const min = Math.min(...lows), max = Math.max(...highs), rng = max - min || 1;
  const n = candles.length;
  const step = (w - 2 * pad) / n;
  const y = (price: number) => pad + (h - 2 * pad) * (1 - (price - min) / rng);
  const bars = candles.map((c, i) => {
    const cx = pad + i * step + step / 2;
    const bw = Math.max(1, step * 0.62);
    const up = c.close >= c.open;
    const bodyTop = y(Math.max(c.open, c.close));
    const bodyBot = y(Math.min(c.open, c.close));
    return { x: cx - bw / 2, w: bw, y: bodyTop, h: Math.max(1, bodyBot - bodyTop), wickX: cx, wickY1: y(c.high), wickY2: y(c.low), up };
  });
  const xAt = (i: number) => pad + i * step + step / 2;
  return { bars, min, max, y, xAt, step };
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill={filled ? '#e0a92e' : 'none'} stroke="#e0a92e" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

interface QuickAddModalProps {
  sembol: string;
  defaultFiyat: number | null;
  onClose: () => void;
  onSaved: () => void;
}

/** "Al" pilinden açılan hızlı pozisyon ekleme — gerçek /api/portfolyo POST (aynı backend). */
function QuickAddModal({ sembol, defaultFiyat, onClose, onSaved }: QuickAddModalProps) {
  const [miktar, setMiktar] = useState('');
  const [fiyat, setFiyat] = useState(defaultFiyat ? String(defaultFiyat) : '');
  const [tarih, setTarih] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!miktar || !fiyat) return;
    setBusy(true); setErr(null);
    try {
      const r = await fetch('/api/portfolyo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sembol, miktar: Number(miktar), alis_fiyati: Number(fiyat), alis_tarihi: tarih }),
      });
      if (!r.ok) { setErr((await r.json())?.error ?? 'Eklenemedi'); setBusy(false); return; }
      toast.success(`${sembol} portföyüne eklendi`);
      onSaved();
    } catch {
      setErr('Eklenemedi'); setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !busy && onClose()}>
      <form onSubmit={submit} className="w-full max-w-[360px] rounded-[20px] bg-panel p-5 shadow-[0_20px_60px_-12px_rgba(15,20,30,0.4)]" onClick={(e) => e.stopPropagation()}>
        <div className="text-[16px] font-extrabold tracking-[-0.02em] text-ink">{sembol} · pozisyon ekle</div>
        <div className="mt-3.5 flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-t3">Lot</span>
            <input type="number" min="1" step="1" value={miktar} onChange={(e) => setMiktar(e.target.value)} required placeholder="100"
              className="rounded-[11px] border border-hairline bg-fill px-3 py-2.5 font-mono text-[14px] text-ink outline-none focus:border-ink" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-t3">Alış fiyatı ₺</span>
            <input type="number" min="0.01" step="0.01" value={fiyat} onChange={(e) => setFiyat(e.target.value)} required
              className="rounded-[11px] border border-hairline bg-fill px-3 py-2.5 font-mono text-[14px] text-ink outline-none focus:border-ink" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-t3">Alış tarihi</span>
            <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} required
              className="rounded-[11px] border border-hairline bg-fill px-3 py-2.5 font-mono text-[14px] text-ink outline-none focus:border-ink" />
          </label>
          {err && <p className="text-[12px] font-medium text-down">{err}</p>}
          <div className="mt-1 flex gap-2">
            <button type="button" disabled={busy} onClick={onClose} className="flex-1 rounded-[12px] bg-fill px-4 py-2.5 text-[14px] font-bold text-ink disabled:opacity-50">Vazgeç</button>
            <button type="submit" disabled={busy} className="flex-1 rounded-[12px] bg-up px-4 py-2.5 text-[14px] font-bold text-white disabled:opacity-50">{busy ? '…' : 'Kaydet'}</button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface HisseDetayScreenProps {
  sembol: string;
  isInWatchlist: boolean;
  savedSignalTypes: string[];
}

export function HisseDetayScreen({ sembol, isInWatchlist, savedSignalTypes }: HisseDetayScreenProps) {
  const router = useRouter();

  const [tab, setTab] = useState<OuterTab>('genel');
  // Basit (casual) ↔ Gelişmiş (pro) görünüm — tercih localStorage'da; varsayılan Basit.
  const [advanced, setAdvanced] = useState(false);
  useEffect(() => { try { setAdvanced(localStorage.getItem('ie-hisse-advanced') === '1'); } catch { /* yoksay */ } }, []);
  const setMode = useCallback((v: boolean) => { setAdvanced(v); try { localStorage.setItem('ie-hisse-advanced', v ? '1' : '0'); } catch { /* yoksay */ } }, []);
  const [range, setRange] = useState<RangeKey>('1G');
  const [candles, setCandles] = useState<OHLCVCandle[]>([]);
  const [dailyCandles, setDailyCandles] = useState<OHLCVCandle[]>([]);
  const [signalCandles, setSignalCandles] = useState<OHLCVCandle[]>([]);
  const [winRateMap, setWinRateMap] = useState<Map<string, { rate: number; sampleSize: number }>>(new Map());
  const [analiz, setAnaliz] = useState<HisseAnalizResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [watching, setWatching] = useState(isInWatchlist);
  // Sayfa açıldığında izlemedeyse true; yalnız true'ya kilitlenir (BIST dışı sembolde yıldız = çıkarma yolu, aynı oturumda geri eklenebilir)
  const [izlemedeyken, setIzlemedeyken] = useState(isInWatchlist);
  useEffect(() => { if (watching) setIzlemedeyken(true); }, [watching]);
  const [watchBusy, setWatchBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  // Teknik/Temel sekmeleri — "tek bakış" verdict-first veri kaynakları
  const [mtf, setMtf] = useState<PanelDurumu<MtfResponse>>({ tur: 'yukleniyor' });
  const [invScore, setInvScore] = useState<InvestScoreLite | null>(null);
  const [fund, setFund] = useState<YahooFundamentals | null>(null);
  /** Temel veri metrik alanının yerine tek satır: liste dışı ya da alınamadı (İ3). */
  const [fundSorun, setFundSorun] = useState<'evren_disi' | 'hata' | null>(null);
  const [peerVal, setPeerVal] = useState<PeerValLite | null>(null);
  const [sectorPeers, setSectorPeers] = useState<SectorPeer[]>([]);

  // Seçili aralığın grafiği
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchRangeCandles(sembol, range)
      .then((c) => { if (!cancelled) setCandles(c); })
      .catch(() => { if (!cancelled) setCandles([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [sembol, range]);

  // Günlük istatistikler — aralık sekmesinden bağımsız, sabit (1 haftalık mum)
  useEffect(() => {
    let cancelled = false;
    fetchRangeCandles(sembol, '1H')
      .then((c) => { if (!cancelled) setDailyCandles(c); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [sembol]);

  // "En güvenilir sinyal" için geniş pencere (120g) + backtest kazanma oranları
  useEffect(() => {
    let cancelled = false;
    fetchRangeCandles(sembol, 'signal')
      .then((c) => { if (!cancelled) setSignalCandles(c); })
      .catch(() => {});
    fetch('/api/signal-stats')
      .then((r) => (r.ok ? r.json() : []))
      .then((stats: Array<{ signal_type: string; total_signals: number; horizon_7d: { win_rate: number | null } | null }>) => {
        if (cancelled || !Array.isArray(stats)) return;
        const map = new Map<string, { rate: number; sampleSize: number }>();
        for (const s of stats) map.set(s.signal_type, { rate: s.horizon_7d?.win_rate ?? 0, sampleSize: s.total_signals });
        setWinRateMap(map);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [sembol]);

  // AI sinyal (karar, güven, hedef, 90g yüksek/düşük)
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/hisse-analiz?symbol=${encodeURIComponent(sembol)}&timeframe=1d`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: HisseAnalizResponse | null) => { if (!cancelled) setAnaliz(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [sembol]);

  // Zaman dilimleri (MTF)
  useEffect(() => {
    let cancelled = false;
    setMtf({ tur: 'yukleniyor' });
    fetch(`/api/mtf-analiz?symbol=${encodeURIComponent(sembol)}`)
      .then((r) => panelYanitiOku<MtfResponse>(r, mtfYanitiGecerli))
      .then((d) => { if (!cancelled) setMtf(d); })
      .catch(() => { if (!cancelled) setMtf({ tur: 'hata' }); });
    return () => { cancelled = true; };
  }, [sembol]);

  // Yatırım Skoru (Değerleme/Büyüme/Kârlılık/Risk) — Temel sekmesi verdict'i
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/investment-score?sembol=${encodeURIComponent(sembol)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: InvestScoreLite | null) => { if (!cancelled) setInvScore(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [sembol]);

  // Temel veriler (Yahoo, API key gerektirmez) — piyasa değeri/F-K/PD-DD/temettü
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/fundamentals/${encodeURIComponent(sembol)}`)
      .then((r) => panelYanitiOku<YahooFundamentals>(r))
      .then((d) => {
        if (cancelled) return;
        setFund(d.tur === 'tamam' ? d.veri : null);
        setFundSorun(d.tur === 'evren_disi' || d.tur === 'hata' ? d.tur : null);
      })
      .catch((err) => {
        console.warn('[HisseDetay] temel veri isteği başarısız:', err instanceof Error ? err.message : err);
        if (!cancelled) { setFund(null); setFundSorun('hata'); }
      });
    return () => { cancelled = true; };
  }, [sembol]);

  // Sektöre göre değerleme (sektör medyanı haftalık cron'dan)
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/peer-valuation?symbol=${encodeURIComponent(sembol)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { available?: boolean; peer?: PeerValLite } | null) => {
        if (!cancelled && d?.available && d.peer) setPeerVal(d.peer);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [sembol]);

  // Sektör emsalleri — temsilci hisseler + 20g performans (gerçek OHLCV, Yahoo fan-out YOK)
  useEffect(() => {
    const sectorId = getSectorId(sembol);
    const reps = SECTOR_REPRESENTATIVES[sectorId];
    if (!reps || reps.length === 0) { setSectorPeers([]); return; }
    const symbolsToFetch = [sembol, ...reps.filter((s) => s !== sembol)].slice(0, 5);
    let cancelled = false;
    void (async () => {
      const results = await Promise.allSettled(
        symbolsToFetch.map(async (s): Promise<SectorPeer> => {
          const r = await fetch(`/api/ohlcv?symbol=${s}&days=30`);
          if (!r.ok) throw new Error('fetch fail');
          const { candles: cs = [] } = (await r.json()) as { candles: OHLCVCandle[] };
          const td = cs.filter((c) => (c.volume ?? 0) > 0);
          if (td.length < 21) return { sembol: s, perf20d: null };
          const last = td[td.length - 1]!.close;
          const base = td[td.length - 21]!.close;
          return { sembol: s, perf20d: base === 0 ? null : parseFloat((((last - base) / base) * 100).toFixed(2)) };
        }),
      );
      if (cancelled) return;
      setSectorPeers(results.map((r) => (r.status === 'fulfilled' ? r.value : null)).filter((p): p is SectorPeer => p !== null));
    })();
    return () => { cancelled = true; };
  }, [sembol]);

  const toggleWatch = useCallback(async () => {
    setWatchBusy(true);
    try {
      if (watching) { await removeFromWatchlist(sembol); setWatching(false); toast.success(`${sembol} izleme listesinden çıkarıldı`); }
      else { await addToWatchlist(sembol); setWatching(true); toast.success(`${sembol} izleme listesine eklendi`); }
    } catch { toast.error('İşlem başarısız oldu'); }
    finally { setWatchBusy(false); }
  }, [sembol, watching]);

  const sectorName = useMemo(() => getSector(sembol).name, [sembol]);

  const lastDaily = dailyCandles[dailyCandles.length - 1];
  const prevDaily = dailyCandles[dailyCandles.length - 2];
  const currentPrice = analiz?.currentPrice ?? lastDaily?.close ?? null;
  // BIST dışı sembol + veri yok → Genel/Teknik/Temel yerine, Haberler'de haberlerin üstünde kapsam mesajı ("— ₺" gösterilmez; Kabul 16)
  const kapsamDisi = bistDisiVeriYok({
    sembol,
    yukleniyor: loading,
    mumSayisi: candles.length + dailyCandles.length,
    fiyat: currentPrice,
  });
  // BIST dışı sayfada yeni alarm/portföy kaydı ve "… · Diğer" alt satırı yok; izleme yıldızı yalnız açılışta izlemedeyse (kullanıcı kararı 2026-12-14)
  const eylemler = hisseBaslikEylemleri(kapsamDisi, izlemedeyken);
  const changePercent = analiz?.changePercent ?? (
    lastDaily && prevDaily && prevDaily.close ? ((lastDaily.close - prevDaily.close) / prevDaily.close) * 100 : null
  );
  const changeTL = currentPrice != null && changePercent != null ? currentPrice - currentPrice / (1 + changePercent / 100) : null;

  // Mum grafiği geometrisi + EMA20 + S/R — hepsi aynı fiyat domain'ini paylaşır
  const geoMobile = useMemo(() => buildCandleGeometry(candles, 336, 184, 4), [candles]);
  const geoDesktop = useMemo(() => buildCandleGeometry(candles, 640, 380, 6), [candles]);
  const ema20 = useMemo(() => computeEMA(candles.map((c) => c.close), 20), [candles]);

  function emaPath(geo: NonNullable<typeof geoMobile>): string {
    const pts: string[] = [];
    ema20.forEach((v, i) => { if (v != null) pts.push(`${pts.length ? 'L' : 'M'}${geo.xAt(i).toFixed(1)} ${geo.y(v).toFixed(1)}`); });
    return pts.join(' ');
  }

  const sr = useMemo(() => (candles.length >= 20 ? calculateSRLevels(candles) : null), [candles]);
  function srLinesFor(geo: NonNullable<typeof geoMobile>) {
    if (!sr) return null;
    const clamp = (p: number) => Math.max(4, Math.min(92, p));
    const toPct = (price: number) => clamp(((geo.y(price)) / (geo === geoMobile ? 184 : 380)) * 100);
    const res = sr.nearestResistance ? toPct(sr.nearestResistance.price) : null;
    const sup = sr.nearestSupport ? toPct(sr.nearestSupport.price) : null;
    return { res, resPrice: sr.nearestResistance?.price ?? null, sup, supPrice: sr.nearestSupport?.price ?? null };
  }

  const volBars = useMemo(() => {
    if (candles.length === 0) return [];
    const vmax = Math.max(...candles.map((c) => c.volume), 1);
    const n = candles.length;
    const step = 100 / n;
    return candles.map((c, i) => {
      const h = (c.volume / vmax) * 100;
      return { x: i * step + step * 0.15, w: step * 0.7, y: 100 - h, h, up: c.close >= c.open };
    });
  }, [candles]);

  const pressure = useMemo(() => {
    let buyVol = 0, sellVol = 0;
    for (const c of candles) { if (c.close >= c.open) buyVol += c.volume; else sellVol += c.volume; }
    const total = buyVol + sellVol;
    const buyPct = total > 0 ? Math.round((buyVol / total) * 100) : 50;
    return { buyPct, sellPct: 100 - buyPct };
  }, [candles]);

  const riskLabel = useMemo(() => {
    const rr = analiz?.priceTargets?.riskReward;
    if (rr == null) return { label: '—', color: '#9aa0ad' };
    if (rr >= 2) return { label: 'Düşük', color: '#16a35b' };
    if (rr >= 1) return { label: 'Orta', color: '#c98a00' };
    return { label: 'Yüksek', color: '#e5484d' };
  }, [analiz]);

  // En güvenilir sinyal — backtest kazanma oranı en yüksek, örneklem ≥10
  const detectedSignals = useMemo<StockSignal[]>(
    () => (signalCandles.length >= 50 ? detectAllSignals(sembol, signalCandles) : []),
    [sembol, signalCandles]
  );
  const bestSignalStat = useMemo(() => {
    if (detectedSignals.length === 0 || winRateMap.size === 0) return null;
    type S = { sig: StockSignal; rate: number; n: number };
    const stats: S[] = detectedSignals
      .map((sig) => {
        const wr = winRateMap.get(sig.type);
        if (!wr || wr.sampleSize < 10) return null;
        return { sig, rate: wr.rate, n: wr.sampleSize };
      })
      .filter((x): x is S => x !== null);
    if (stats.length === 0) return null;
    return stats.sort((a, b) => b.rate - a.rate)[0]!;
  }, [detectedSignals, winRateMap]);

  // ── Teknik sekmesi — "tek bakış" verdict verileri (signalCandles = 120g gerçek OHLC) ──
  const teknikScore = useMemo<StockScoreResult | null>(
    () => (signalCandles.length >= 50 ? computeStockScore(signalCandles, detectedSignals) : null),
    [signalCandles, detectedSignals]
  );
  const macdSign = useMemo(() => {
    if (signalCandles.length < 35) return null;
    const { histogram } = calculateMACD(signalCandles.map((c) => c.close));
    const last = histogram[histogram.length - 1];
    return last == null ? null : last >= 0;
  }, [signalCandles]);
  const geoSignalDesktop = useMemo(() => buildCandleGeometry(signalCandles, 640, 380, 6), [signalCandles]);
  const emaSignal20 = useMemo(() => computeEMA(signalCandles.map((c) => c.close), 20), [signalCandles]);
  const bbSignal = useMemo(
    () => (signalCandles.length >= 25 ? calculateBollingerBands(signalCandles.map((c) => c.close), 20, 2) : null),
    [signalCandles]
  );
  function bbPath(vals: number[], geo: NonNullable<typeof geoSignalDesktop>): string {
    const pts: string[] = [];
    vals.forEach((v, i) => { pts.push(`${pts.length ? 'L' : 'M'}${geo.xAt(i).toFixed(1)} ${geo.y(v).toFixed(1)}`); });
    return pts.join(' ');
  }
  const srT = useMemo(() => (signalCandles.length >= 20 ? calculateSRLevels(signalCandles) : null), [signalCandles]);
  const teknikLevels = useMemo(() => {
    if (!srT || currentPrice == null) return null;
    const res = srT.nearestResistance?.price ?? null;
    const sup = srT.nearestSupport?.price ?? null;
    const resPct = res != null ? ((res - currentPrice) / currentPrice) * 100 : null;
    const supPct = sup != null ? ((currentPrice - sup) / currentPrice) * 100 : null;
    const markerPct = res != null && sup != null && res !== sup
      ? Math.max(2, Math.min(98, ((currentPrice - sup) / (res - sup)) * 100))
      : 50;
    return { res, sup, resPct, supPct, markerPct };
  }, [srT, currentPrice]);

  const stats = [
    { k: 'Açılış', v: lastDaily ? `${fmt(lastDaily.open)} ₺` : '—' },
    { k: 'Önceki kapanış', v: prevDaily ? `${fmt(prevDaily.close)} ₺` : '—' },
    { k: 'Gün aralığı', v: lastDaily ? `${fmt(lastDaily.low)} – ${fmt(lastDaily.high)}` : '—' },
    { k: 'Hacim', v: lastDaily ? fmtVol(lastDaily.volume) : '—' },
  ];
  const statsDesktop = [
    ...stats,
    { k: '90G Yüksek', v: analiz?.high90d != null ? `${fmt(analiz.high90d)} ₺` : '—' },
    { k: '90G Düşük', v: analiz?.low90d != null ? `${fmt(analiz.low90d)} ₺` : '—' },
  ];

  // Emir dili (Al/Sat) yerine nötr analitik etiket (yasal: tavsiye çağrışımından kaçınma)
  const NEUTRAL_AI: Record<string, string> = {
    'Güçlü Al': 'Güçlü Pozitif', 'Al': 'Pozitif', 'Tut': 'Nötr', 'TUT': 'Nötr',
    'Sat': 'Zayıf', 'Güçlü Sat': 'Riskli',
  };
  const rawRating = analiz?.decisionTr ?? '—';
  const aiRating = NEUTRAL_AI[rawRating] ?? rawRating;
  const aiColor = analiz?.color ?? '#9aa0ad';
  const target1 = analiz?.priceTargets?.target1?.price ?? null;

  function Chart({ geo, height, viewW, viewH }: { geo: NonNullable<typeof geoMobile> | null; height: string; viewW: number; viewH: number }) {
    if (!geo) return null;
    const lines = srLinesFor(geo);
    return (
      <div className="relative flex-1 lg:min-h-0">
        <svg width="100%" height="100%" viewBox={`0 0 ${viewW} ${viewH}`} preserveAspectRatio="none" className={`w-full ${height}`}>
          {geo.bars.map((b, i) => (
            <g key={i}>
              <line x1={b.wickX} x2={b.wickX} y1={b.wickY1} y2={b.wickY2} stroke={b.up ? '#16a35b' : '#e5484d'} strokeWidth={1} />
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={1} fill={b.up ? '#16a35b' : '#e5484d'} />
            </g>
          ))}
          <path d={emaPath(geo)} fill="none" stroke="#c98a00" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
        </svg>
        {lines?.res != null && (
          <div className="absolute left-0 right-0 flex justify-end border-t border-dashed border-warn/50" style={{ top: `${lines.res}%` }}>
            <span className="-translate-y-1/2 rounded-[4px] bg-panel/70 px-1.5 py-px font-mono text-[9px] font-semibold text-warn">
              Direnç {fmt(lines.resPrice, 2)}
            </span>
          </div>
        )}
        {lines?.sup != null && (
          <div className="absolute left-0 right-0 flex justify-end border-t border-dashed border-ai/50" style={{ top: `${lines.sup}%` }}>
            <span className="-translate-y-1/2 rounded-[4px] bg-panel/70 px-1.5 py-px font-mono text-[9px] font-semibold text-ai">
              Destek {fmt(lines.supPrice, 2)}
            </span>
          </div>
        )}
      </div>
    );
  }

  const volumeStrip = (
    <div className="mt-1 flex h-[52px] flex-col lg:h-[60px]">
      <div className="mb-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-t3">Hacim</div>
      <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" className="flex-1">
        {volBars.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} fill={b.up ? 'rgba(22,163,91,0.45)' : 'rgba(229,72,77,0.4)'} />
        ))}
      </svg>
    </div>
  );

  const pressureBar = (
    <div className="lg:w-[230px]">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
        <span className="text-up">%{pressure.buyPct} alıcı</span>
        <span className="hidden text-t3 lg:inline">İşlem baskısı</span>
        <span className="text-down">%{pressure.sellPct} satıcı</span>
      </div>
      <div className="flex h-[7px] gap-0.5 overflow-hidden rounded-[4px]">
        <div className="rounded-l-[4px]" style={{ width: `${pressure.buyPct}%`, background: '#16a35b' }} />
        <div className="rounded-r-[4px]" style={{ width: `${pressure.sellPct}%`, background: 'rgba(229,72,77,0.5)' }} />
      </div>
    </div>
  );

  const timeframeTabs = (
    <div className="flex gap-1.5 lg:flex-1">
      {RANGES.map((r) => (
        <button
          key={r}
          onClick={() => setRange(r)}
          className={`flex-1 rounded-[10px] py-2 text-center text-[12px] font-bold transition-colors lg:w-[66px] lg:flex-none ${
            range === r ? 'bg-up text-white' : 'border border-hairline text-t3 hover:text-ink'
          }`}
        >
          {r}
        </button>
      ))}
    </div>
  );

  const aiCard = (
    <div className="ie-glass-ai rounded-[18px] px-[17px] py-[15px] lg:rounded-[20px] lg:p-[18px]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold text-ai">✦ AI</span>
          <span className="text-[14px] font-bold text-ink lg:text-[15px]">Sinyal</span>
        </div>
        <span className="rounded-[9px] px-[13px] py-[5px] text-[12px] font-extrabold" style={{ background: `${aiColor}22`, color: aiColor }}>
          {aiRating}
        </span>
      </div>
      <div className="mt-3.5 flex gap-6">
        <div>
          <div className="text-[11px] font-medium text-t3">Güven</div>
          <div className="mt-0.5 font-mono text-[17px] font-bold text-ink lg:text-[18px]">{analiz ? `%${Math.round(analiz.confidence)}` : '—'}</div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-t3">Hedef</div>
          <div className="mt-0.5 font-mono text-[17px] font-bold text-up lg:text-[18px]">{target1 != null ? fmt(target1) : '—'}</div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-t3">Risk</div>
          <div className="mt-0.5 text-[15px] font-bold" style={{ color: riskLabel.color }}>{riskLabel.label}</div>
        </div>
      </div>
      {analiz?.explanation && (
        <p className="mt-3 hidden text-[13px] font-medium leading-[1.55] text-t2 lg:block">{analiz.explanation}</p>
      )}
      {/* SCORING_V2 FAZ 3 — skoru sürükleyen katmanlar AYRI: ranking skoru tek karışık
          sayı değil; rejim KAPI (kaç sinyal/eşik), temel VETO, sektör DUYARLILIĞI ayrışır. */}
      {(() => {
        const de = analiz?.decisionEngine;
        if (!de?.scoringV2) return null;
        const POST: Record<string, { t: string; c: string }> = {
          agresif:  { t: 'Boğa',     c: '#16a35b' },
          normal:   { t: 'Nötr',     c: '#c98a00' },
          temkinli: { t: 'Temkinli', c: '#e5484d' },
          savunma:  { t: 'Savunma',  c: '#e5484d' },
        };
        const pg = POST[de.regimeGate?.posture ?? 'normal'] ?? POST.normal!;
        const sa = de.factors?.sectorAlign ?? 0;
        const vetoed = de.fundamentalVetoed ?? false;
        const Katman = ({ label, value, color }: { label: string; value: string; color: string }) => (
          <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: `${color}18`, color }}>
            <span className="font-medium opacity-60">{label}</span>
            {value}
          </span>
        );
        return (
          <div className="mt-3 border-t border-hairline/60 pt-3">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-t3">Skor v2 · katmanlar</div>
            <div className="flex flex-wrap gap-1.5">
              <Katman label="Rejim kapısı" value={pg.t} color={pg.c} />
              <Katman label="Temel" value={vetoed ? 'veto' : 'geçti'} color={vetoed ? '#e5484d' : '#16a35b'} />
              <Katman label="Sektör duyarlılığı" value={sa > 0 ? `+${sa}` : `${sa}`} color={sa > 0 ? '#16a35b' : sa < 0 ? '#e5484d' : '#9aa0ad'} />
            </div>
            <p className="mt-2 text-[10.5px] font-medium leading-[1.5] text-t3">
              Rejim kapısı sıralamayı değil, kaç sinyalin ve hangi eşiğin gösterileceğini belirler.
              Duyarlılık = hissenin makroya tepkisi (skora katkı). Temel veto zayıf bilançoda güveni kırar.
            </p>
          </div>
        );
      })()}
    </div>
  );

  const bestSignalCard = bestSignalStat && (
    <div className="ie-glass rounded-[18px] px-[17px] py-[15px]">
      <div className="flex items-center gap-2">
        <span className="text-[14px]">🏆</span>
        <span className="text-[13px] font-bold text-ink">En güvenilir sinyal</span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <div className="font-mono text-[26px] font-bold" style={{ color: bestSignalStat.rate >= 0.6 ? '#16a35b' : bestSignalStat.rate >= 0.45 ? '#c98a00' : '#e5484d' }}>
          %{Math.round(bestSignalStat.rate * 100)}
        </div>
        <div className="min-w-0">
          <div className="truncate text-[13px] font-bold text-ink">{bestSignalStat.sig.type}</div>
          <div className="text-[11px] font-medium text-t3">{bestSignalStat.n} geçmiş sinyale göre · 7 günde</div>
        </div>
      </div>
    </div>
  );

  const statsCard = (
    <div className="ie-glass-flat flex flex-wrap rounded-[16px] px-4 py-1 lg:flex-col lg:gap-0 lg:rounded-[18px] lg:px-[18px] lg:py-1.5">
      {stats.map((s) => (
        <div key={s.k} className="flex w-1/2 items-center justify-between py-2.5 lg:hidden">
          <span className="text-[12px] font-medium text-t3">{s.k}</span>
          <span className="font-mono text-[13px] font-semibold text-ink">{s.v}</span>
        </div>
      ))}
      {statsDesktop.map((s) => (
        <div key={s.k} className="hidden items-center justify-between border-b border-hairline py-3 last:border-0 lg:flex">
          <span className="text-[12px] font-medium text-t3">{s.k}</span>
          <span className="font-mono text-[13px] font-semibold text-ink">{s.v}</span>
        </div>
      ))}
    </div>
  );

  // İç kısayol linkleri (ör. "Temel Veriler sekmesine git") dış sekmeyi değiştirir
  const onRequestInnerTab = useCallback((t: 'teknik' | 'analiz' | 'temel' | 'haberler') => {
    setTab(t === 'analiz' ? 'genel' : t);
  }, []);

  const genelPane = (
    <div className="flex flex-col gap-3.5 lg:flex-row lg:gap-6">
      {/* Sol: fiyat + grafik + hacim + sekmeler + baskı */}
      <div className="flex min-w-0 flex-col lg:flex-[1.9]">
        <div className="flex items-end gap-4">
          <div className="font-mono text-[34px] font-bold tracking-[-0.03em] text-ink lg:text-[40px]">
            {currentPrice != null ? fmt(currentPrice) : '—'} <span className="text-[18px] text-t3 lg:text-[22px]">₺</span>
          </div>
          <div className="flex items-center gap-2 pb-1 lg:gap-2.5 lg:pb-2">
            {changeTL != null && (
              <span className="font-mono text-[14px] font-semibold" style={{ color: pctColor(changePercent) }}>
                {changeTL >= 0 ? '+' : ''}{fmt(changeTL)} ₺
              </span>
            )}
            <span className="font-mono text-[13px] font-semibold lg:text-[14px]" style={{ color: pctColor(changePercent) }}>
              {changePercent != null ? `${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%` : '—'}
            </span>
            <span className="text-[12px] font-medium text-t3 lg:text-[13px]">bugün</span>
          </div>
        </div>

        {loading && candles.length === 0 ? (
          <div className="ie-glass mt-3.5 h-[184px] animate-pulse rounded-[16px] lg:h-[320px]" />
        ) : (
          <div className="mt-3.5 flex flex-col">
            <div className="lg:hidden"><Chart geo={geoMobile} height="h-[184px]" viewW={336} viewH={184} /></div>
            {/* Masaüstü: SABİT 320px yükseklik (mobil deseni gibi). viewH=380 geoDesktop
                geometrisiyle eşleşir; preserveAspectRatio=none olduğundan SVG 320px'e sığar.
                (Kullanıcı: grafik ekranı dolduruyordu — flex-1/h-full yerine sabit sınıf.) */}
            <div className="hidden lg:block"><Chart geo={geoDesktop} height="h-[320px]" viewW={640} viewH={380} /></div>
            {volumeStrip}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4.5">
          {timeframeTabs}
          {pressureBar}
        </div>
      </div>

      {/* Sağ ray (masaüstü) / altta (mobil): AI + en güvenilir sinyal + istatistikler */}
      <div className="mt-3.5 flex flex-col gap-3.5 lg:mt-0 lg:w-[320px] lg:shrink-0">
        {aiCard}
        {bestSignalCard}
        {statsCard}
      </div>
    </div>
  );

  // ── Teknik sekmesi — "tek bakış" verdict-first tasarım (design_handoff_hisse_detay_v2) ──
  const teknikPane = (
    <div className="flex flex-col gap-3.5 lg:flex-row lg:gap-6">
      <div className="flex min-w-0 flex-col gap-3.5 lg:flex-[1.6]">
        {teknikScore ? (
          <div className="ie-glass flex items-center gap-5 rounded-[16px] px-[18px] py-[15px]">
            <div className="shrink-0 text-center">
              <div className="font-mono text-[34px] font-bold leading-none" style={{ color: scoreBucketColor(teknikScore.totalScore) }}>
                {teknikScore.totalScore}
              </div>
              <div className="mt-1 text-[11px] font-bold" style={{ color: scoreBucketColor(teknikScore.totalScore) }}>
                {teknikScore.label.toUpperCase()}
              </div>
              <div className="mt-1 text-[10px] tracking-[2px] text-warn">
                {'★'.repeat(teknikScore.stars)}<span className="text-hairline">{'★'.repeat(5 - teknikScore.stars)}</span>
              </div>
            </div>
            <div className="h-full w-px self-stretch bg-hairline" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-t3">Teknik görünüm</div>
              <p className="mt-1 text-[13px] font-semibold leading-[1.5] text-ink">
                {teknikScore.dimensions.find((d) => d.key === 'trend')?.description}
                {' — '}
                {teknikScore.dimensions.find((d) => d.key === 'hacim')?.description}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(['momentum', 'trend'] as const).map((k) => {
                  const d = teknikScore.dimensions.find((dd) => dd.key === k)!;
                  return (
                    <span key={k} className="rounded-[8px] px-2.5 py-1 text-[11px] font-bold" style={{ background: `${scoreBucketColor(d.score)}1f`, color: scoreBucketColor(d.score) }}>
                      {d.description}
                    </span>
                  );
                })}
                {macdSign != null && (
                  <span className="rounded-[8px] px-2.5 py-1 text-[11px] font-bold" style={{ background: macdSign ? 'rgba(22,163,91,0.12)' : 'rgba(229,72,77,0.12)', color: macdSign ? '#16a35b' : '#e5484d' }}>
                    MACD · {macdSign ? 'pozitif' : 'negatif'}
                  </span>
                )}
                {(() => { const d = teknikScore.dimensions.find((dd) => dd.key === 'hacim')!; return (
                  <span className="rounded-[8px] bg-fill px-2.5 py-1 text-[11px] font-bold text-t3">{d.description}</span>
                ); })()}
              </div>
            </div>
          </div>
        ) : (
          <div className="ie-glass h-[110px] animate-pulse rounded-[16px]" />
        )}

        <div className="flex flex-wrap gap-1.5">
          {['EMA20', 'Bollinger', 'RSI', 'MACD', 'Hacim', 'S/R'].map((k) => (
            <span key={k} className="rounded-[9px] border border-hairline bg-fill px-3 py-1.5 text-[11px] font-bold text-t2">{k}</span>
          ))}
        </div>

        {signalCandles.length === 0 ? (
          <div className="ie-glass h-[300px] animate-pulse rounded-[16px]" />
        ) : (
          <div className="ie-glass-flat rounded-[16px] p-2">
            <svg width="100%" height="100%" viewBox="0 0 640 380" preserveAspectRatio="none" className="h-[300px] w-full">
              {geoSignalDesktop?.bars.map((b, i) => (
                <g key={i}>
                  <line x1={b.wickX} x2={b.wickX} y1={b.wickY1} y2={b.wickY2} stroke={b.up ? '#16a35b' : '#e5484d'} strokeWidth={1} />
                  <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={1} fill={b.up ? '#16a35b' : '#e5484d'} />
                </g>
              ))}
              {geoSignalDesktop && (
                <path d={emaSignal20.reduce<string>((acc, v, i) => v == null ? acc : `${acc}${acc ? 'L' : 'M'}${geoSignalDesktop.xAt(i).toFixed(1)} ${geoSignalDesktop.y(v).toFixed(1)} `, '')} fill="none" stroke="#c98a00" strokeWidth="1.6" opacity="0.85" />
              )}
              {geoSignalDesktop && bbSignal && (
                <>
                  <path d={bbPath(bbSignal.upper, geoSignalDesktop)} fill="none" stroke="#6b6ff5" strokeWidth="1" opacity="0.5" />
                  <path d={bbPath(bbSignal.lower, geoSignalDesktop)} fill="none" stroke="#6b6ff5" strokeWidth="1" opacity="0.5" />
                </>
              )}
            </svg>
          </div>
        )}
      </div>

      <div className="mt-1 flex flex-col gap-3.5 lg:mt-0 lg:w-[300px] lg:shrink-0">
        <div className="ie-glass rounded-[16px] px-[17px] py-[15px]">
          <div className="mb-3 text-[14px] font-extrabold text-ink">Anahtar seviyeler</div>
          {teknikLevels ? (
            <>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[11px] font-semibold text-t3">Direnç</span>
                <span className="font-mono text-[14px] font-bold text-down">{teknikLevels.res != null ? fmt(teknikLevels.res) : '—'} ₺</span>
                {teknikLevels.resPct != null && <span className="font-mono text-[12px] font-semibold text-down">+{teknikLevels.resPct.toFixed(1)}%</span>}
              </div>
              <div className="relative my-2 h-1.5 rounded-full" style={{ background: 'linear-gradient(90deg,rgba(22,163,91,0.4),rgba(201,138,0,0.4),rgba(229,72,77,0.4))' }}>
                <div className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-panel bg-ink" style={{ left: `${teknikLevels.markerPct}%`, transform: 'translate(-50%,-50%)' }} />
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[11px] font-semibold text-t3">Destek</span>
                <span className="font-mono text-[14px] font-bold text-up">{teknikLevels.sup != null ? fmt(teknikLevels.sup) : '—'} ₺</span>
                {teknikLevels.supPct != null && <span className="font-mono text-[12px] font-semibold text-up">−{teknikLevels.supPct.toFixed(1)}%</span>}
              </div>
            </>
          ) : (
            <p className="text-[12px] text-t3">Yeterli veri birikince gösterilecek.</p>
          )}
        </div>

        <ZamanDilimleriPaneli
          durum={mtf}
          satirlar={(veri) => (
            <div className="flex flex-col">
              {veri.rows.map((r, i) => (
                <div key={r.tf} className={`flex items-center gap-2.5 py-2 ${i > 0 ? 'border-t border-hairline' : ''}`}>
                  <span className="w-12 text-[12px] font-bold text-ink">{r.shortLabel}</span>
                  <span
                    className="rounded-[7px] px-2 py-0.5 text-[11px] font-extrabold"
                    style={{
                      background: r.decision === 'AL' ? 'rgba(22,163,91,0.14)' : r.decision === 'SAT' ? 'rgba(229,72,77,0.14)' : 'rgba(201,138,0,0.14)',
                      color: r.decision === 'AL' ? '#16a35b' : r.decision === 'SAT' ? '#e5484d' : '#c98a00',
                    }}
                  >
                    {r.decision === 'AL' ? 'Pozitif' : r.decision === 'SAT' ? 'Zayıf' : 'Nötr'}
                  </span>
                  <span className="flex-1 text-right text-[11px] font-medium text-t3">{r.strength}</span>
                </div>
              ))}
            </div>
          )}
        />
      </div>
    </div>
  );

  // ── Temel sekmesi — "tek bakış" verdict-first tasarım (design_handoff_hisse_detay_v2) ──
  const temelPane = (
    <div className="flex flex-col gap-3.5 lg:flex-row lg:gap-6">
      <div className="flex min-w-0 flex-col gap-3.5 lg:flex-[1.6]">
        {/* Banka rotası (K3): sanayi kâr-kalitesi motoru bankada "uygulanmaz" döner →
            yerine banka paneli (gelir kırılımı + marj + risk maliyeti). Sanayi DEĞİŞMEDİ. */}
        {isBankSector(getSectorId(sembol)) ? <BankaPaneli sembol={sembol} /> : <KarKalitesi sembol={sembol} />}
        {invScore ? (
          <div className="ie-glass flex items-center gap-5 rounded-[16px] px-[18px] py-[16px]">
            <svg width="82" height="82" viewBox="0 0 82 82" className="shrink-0">
              <circle cx="41" cy="41" r="32" fill="none" stroke="rgba(80,90,120,0.14)" strokeWidth="7" />
              <circle
                cx="41" cy="41" r="32" fill="none" stroke={scoreBucketColor(invScore.score)} strokeWidth="7" strokeLinecap="round"
                strokeDasharray={`${(invScore.score / 100) * 201} 201`} transform="rotate(-90 41 41)"
              />
              <text x="41" y="38" textAnchor="middle" style={{ font: '700 21px monospace', fill: 'var(--ink)' }}>{invScore.score}</text>
              <text x="41" y="52" textAnchor="middle" style={{ font: '700 9px sans-serif', fill: scoreBucketColor(invScore.score) }}>{invScore.ratingLabel.toUpperCase()}</text>
            </svg>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-extrabold text-ink">Şirket değer skoru</div>
              {invScore.summary && <p className="mt-0.5 text-[12px] font-medium leading-[1.5] text-t2">{invScore.summary}</p>}
              <div className="mt-3 flex gap-5">
                {([['Değerleme', invScore.subScores.valuation], ['Büyüme', invScore.subScores.growth], ['Kârlılık', invScore.subScores.profitability], ['Risk', invScore.subScores.risk]] as const).map(([label, v]) => (
                  <div key={label} className="flex-1">
                    <div className="mb-1 flex justify-between"><span className="text-[11px] font-semibold text-t3">{label}</span><span className="font-mono text-[11px] font-bold" style={{ color: scoreBucketColor(v) }}>{v}</span></div>
                    <div className="h-[5px] overflow-hidden rounded-full bg-fill"><div className="h-full rounded-full" style={{ width: `${v}%`, background: scoreBucketColor(v) }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="ie-glass h-[130px] animate-pulse rounded-[16px]" />
        )}

        <div className="ie-glass rounded-[16px] px-[18px] py-[15px]">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-extrabold text-ink">Sektöre göre değerleme</span>
            {peerVal && (
              <span
                className="rounded-[9px] px-3 py-1 text-[12px] font-extrabold"
                style={{ background: peerVal.label === 'sektöre göre ucuz' ? 'rgba(22,163,91,0.12)' : peerVal.label === 'sektöre göre pahalı' ? 'rgba(229,72,77,0.12)' : 'rgba(201,138,0,0.12)', color: peerVal.label === 'sektöre göre ucuz' ? '#16a35b' : peerVal.label === 'sektöre göre pahalı' ? '#e5484d' : '#c98a00' }}
              >
                {peerVal.label}
              </span>
            )}
          </div>
          {peerVal ? (
            <>
              <div className="relative my-4 h-2 rounded-full bg-fill">
                <div className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-panel bg-ink" style={{ left: `${peerVal.relativeScore}%`, transform: 'translate(-50%,-50%)' }} />
              </div>
              <div className="flex justify-between text-[10px] font-medium text-t3">
                <span>F/K {fmt(peerVal.pe.value, 1)} · medyan {fmt(peerVal.pe.median, 1)}</span>
                <span>PD/DD {fmt(peerVal.pb.value, 1)} · medyan {fmt(peerVal.pb.median, 1)}</span>
              </div>
            </>
          ) : (
            <p className="mt-2 text-[12px] text-t3">Sektör medyanı henüz hesaplanmadı.</p>
          )}
        </div>

        {fundSorun && <p className="text-[12px] font-medium text-t3">{fundSorun === 'evren_disi' ? LISTE_DISI_METNI : TEMEL_VERI_ALINAMADI}</p>}
        <div className="flex gap-2.5">
          {([
            ['Piyasa değeri', fund?.marketCap != null ? `₺${fmtBigNumber(fund.marketCap)}` : '—'],
            ['F/K', fund?.peRatio != null ? fmt(fund.peRatio, 1) : '—'],
            ['PD/DD', fund?.priceToBook != null ? fmt(fund.priceToBook, 1) : '—'],
            ['Temettü', fund?.dividendYield != null ? `%${(fund.dividendYield * 100).toFixed(1)}` : '—'],
          ] as const).map(([label, v]) => (
            <div key={label} className="ie-glass-flat flex flex-1 flex-col justify-center rounded-[14px] px-3.5 py-3">
              <span className="text-[10px] font-medium text-t3">{label}</span>
              <span className="mt-1 font-mono text-[17px] font-bold text-ink">{v}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-1 flex flex-col gap-3.5 lg:mt-0 lg:w-[300px] lg:shrink-0">
        <div className="ie-glass rounded-[16px] px-[17px] py-[15px]">
          <div className="mb-1.5 text-[14px] font-extrabold text-ink">Sektör emsalleri</div>
          <div className="mb-1.5 text-[11px] font-medium text-t3">{sectorName ?? '—'}</div>
          {sectorPeers.length > 0 ? (
            sectorPeers
              .slice()
              .sort((a, b) => (b.perf20d ?? -999) - (a.perf20d ?? -999))
              .map((p) => (
                <div key={p.sembol} className={`flex items-center justify-between gap-2 rounded-[8px] px-2 py-2 ${p.sembol === sembol ? 'bg-fill' : ''}`}>
                  <span className="text-[13px] font-bold text-ink">{p.sembol}{p.sembol === sembol ? ' · siz' : ''}</span>
                  <span className="font-mono text-[13px] font-semibold" style={{ color: pctColor(p.perf20d) }}>
                    {p.perf20d == null ? '—' : `${p.perf20d >= 0 ? '+' : ''}${p.perf20d.toFixed(1)}%`}
                  </span>
                </div>
              ))
          ) : (
            <div className="animate-pulse space-y-1.5">{[1, 2, 3].map((i) => <div key={i} className="h-8 rounded-[8px] bg-fill" />)}</div>
          )}
        </div>

        <div className="ie-glass flex-1 rounded-[16px] px-[18px] py-1">
          {([
            ['Kâr marjı', fund?.profitMargin != null ? `%${(fund.profitMargin * 100).toFixed(1)}` : '—'],
            ['ROE', fund?.returnOnEquity != null ? `%${(fund.returnOnEquity * 100).toFixed(1)}` : '—'],
            ['52H Yüksek', fund?.week52High != null ? `${fmt(fund.week52High)} ₺` : '—'],
            ['52H Düşük', fund?.week52Low != null ? `${fmt(fund.week52Low)} ₺` : '—'],
          ] as const).map(([label, v]) => (
            <div key={label} className="flex items-center justify-between border-b border-hairline py-3 last:border-0">
              <span className="text-[12px] font-medium text-t3">{label}</span>
              <span className="font-mono text-[13px] font-semibold text-ink">{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="ie-ambient relative overflow-hidden lg:rounded-[24px]">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-[40px] -top-[50px] h-[250px] w-[300px] blur-[24px]" style={{ background: 'radial-gradient(circle,rgba(22,163,91,0.18),rgba(22,163,91,0) 68%)' }} />
        <div className="absolute -right-[70px] top-5 h-[240px] w-[280px] blur-[26px]" style={{ background: 'radial-gradient(circle,rgba(107,111,245,0.15),rgba(107,111,245,0) 66%)' }} />
      </div>

      <div className="relative flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3.5 px-5 pb-3 pt-4 lg:h-[68px] lg:border-b lg:border-hairline lg:px-7 lg:py-0">
          <button onClick={() => router.back()} aria-label="Geri" className="text-ink">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <div className="min-w-0 flex-1 lg:flex-none">
            <div className="text-[18px] font-extrabold tracking-[-0.02em] text-ink lg:text-[22px]">{sembol}</div>
            <div className="truncate text-[11px] font-medium text-t3 lg:text-[13px]">
              {eylemler.altSatir && `${analiz?.shortName ?? '…'}${sectorName ? ` · ${sectorName}` : ''}`}
            </div>
          </div>
          <div className="hidden flex-1 lg:block" />
          <div className="flex items-center gap-2">
            {eylemler.araciKurum && <BrokerLinkButton sembol={sembol} />}
            {eylemler.fiyatAlarmi && <PriceAlertButton sembol={sembol} currentPrice={currentPrice ?? undefined} />}
            {eylemler.izleme && (
              <button onClick={toggleWatch} disabled={watchBusy} aria-label="İzleme listesi" aria-pressed={watching} className="disabled:opacity-50">
                <StarIcon filled={watching} />
              </button>
            )}
          </div>
          {/* Masaüstü: portföy aksiyonları topbar'da (emir dili değil, işlevsel) */}
          <div className="hidden items-center gap-2.5 lg:flex">
            <Link href="/portfolyo" className="flex h-[42px] w-[110px] items-center justify-center rounded-[12px] border border-hairline text-[14px] font-bold text-ink hover:bg-fill">
              Portföyüm
            </Link>
            {eylemler.portfoyeEkle && (
              <button onClick={() => setAddOpen(true)} className="flex h-[42px] w-[140px] items-center justify-center rounded-[12px] bg-up text-[14px] font-bold text-white hover:opacity-95">
                Portföye Ekle
              </button>
            )}
          </div>
        </div>

        {/* Sekme çubuğu — Genel · Teknik · Temel · Haberler */}
        <div className="flex gap-1 overflow-x-auto border-b border-hairline px-5 lg:px-7">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`shrink-0 border-b-2 px-3.5 py-3 text-[13px] font-bold transition-colors lg:px-4 lg:text-[14px] ${
                tab === t.key ? 'border-up text-ink' : 'border-transparent text-t3 hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="px-5 py-4 lg:px-7 lg:py-6">
          {kapsamDisi && tab !== 'haberler' && (
            <div className="ie-glass rounded-[16px] px-[18px] py-[16px]">
              <p className="text-[14px] font-medium text-ink">{KAPSAM_DISI_METNI}</p>
            </div>
          )}
          {!kapsamDisi && tab === 'genel' && (
            <div className="flex flex-col gap-4">
              {genelPane}
              {/* Gelişmiş AI Analiz — premium sentez raporu (yalnız Gelişmiş modda).
                  Eski "Kompozit Karar / Teknik Adil Değer / Teknik Profil" legacy bloğunun
                  yerini aldı — bu tek rapor aynı analizi kapsıyor, ayrıca gösterilmiyor. */}
              {advanced && <GelismisAiAnaliz sembol={sembol} />}
            </div>
          )}
          {!kapsamDisi && tab === 'teknik' && teknikPane}
          {!kapsamDisi && tab === 'temel' && temelPane}
          {tab === 'haberler' && (
            <div className="flex flex-col gap-3">
              {kapsamDisi && (
                <p className="ie-glass rounded-[12px] px-[14px] py-[10px] text-[13px] font-medium text-ink">{KAPSAM_DISI_METNI}</p>
              )}
              <div className="rounded-[20px] bg-surface-dark p-4 lg:p-6">
                <HisseDetailClient
                  key={tab}
                  sembol={sembol}
                  isInWatchlist={isInWatchlist}
                  savedSignalTypes={savedSignalTypes}
                  hideHero
                  hideTabBar
                  controlledTab={tab}
                  onRequestTab={onRequestInnerTab}
                  advanced={advanced}
                />
              </div>
            </div>
          )}
        </div>

        {/* Basit ↔ Gelişmiş — birleşik anahtar (design_handoff_hisse_detay_v2 spec).
            Tüm sekme içeriğinin en altında, her iki modda da GÖRÜNÜR, Al/Sat çubuğunun üstünde. */}
        <div className="px-5 pb-4 lg:px-7 lg:pb-6">
          <div role="group" aria-label="Görünüm modu" className="ie-toggle-track mx-auto flex w-full max-w-[460px] gap-1 rounded-full p-[5px]">
            <button
              onClick={() => setMode(false)}
              aria-pressed={!advanced}
              className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[15px] font-bold transition-colors ${
                !advanced ? 'ie-toggle-seg-active text-ink' : 'text-t3 hover:text-ink'
              }`}
            >
              <span>Basit</span>
              <span className="text-[10px] font-medium opacity-70">Sade, hızlı bakış</span>
            </button>
            <button
              onClick={() => setMode(true)}
              aria-pressed={advanced}
              className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[15px] font-bold transition-colors ${
                advanced ? 'ie-toggle-adv-active' : 'text-t3 hover:text-ink'
              }`}
            >
              <span className="font-mono">✦ Gelişmiş</span>
              <span className="text-[10px] font-medium opacity-70">kompozit karar · adil değer · detaylar</span>
            </button>
          </div>
        </div>

        {/* Portföy aksiyon çubuğu — mobil (emir dili değil, işlevsel) */}
        <div className="ie-glass-flat flex gap-2.5 px-5 py-3.5 lg:hidden">
          <Link href="/portfolyo" className="flex h-[52px] flex-1 items-center justify-center rounded-[15px] border border-hairline text-[15px] font-bold text-ink">
            Portföyüm
          </Link>
          {eylemler.portfoyeEkle && (
            <button onClick={() => setAddOpen(true)} className="flex h-[52px] flex-[1.4] items-center justify-center rounded-[15px] bg-up text-[15px] font-bold text-white">
              Portföye Ekle
            </button>
          )}
        </div>

        {/* Kalıcı yasal feragat — karar-yoğun ekran */}
        <YasalFeragat className="mx-5 mb-6 mt-2" />
      </div>

      {addOpen && eylemler.portfoyeEkle && (
        <QuickAddModal
          sembol={sembol}
          defaultFiyat={currentPrice}
          onClose={() => setAddOpen(false)}
          onSaved={() => setAddOpen(false)}
        />
      )}
    </div>
  );
}
