/**
 * K2 görsel kıyas — Hisse Detay ekranı (/hisse/THYAO) için ÖRNEK yanıtlar (docs/specs/2026-12-29-k2-hisse-detay.md).
 *
 * BU DEĞERLER GERÇEK DEĞİLDİR. Yalnız ekran görüntülerinin dolu ve belirlenimci olması için Playwright `route` ile
 * istemcinin uç çağrılarına bağlanır (uygulama kodunda kullanılmaz). Büyüklükler referans görseldeki örnekle
 * (312,50 ₺, +%1,82, BIST 100 +%1,87) aynı tutuldu ki referansla yan yana kıyas anlamlı olsun. Saat `HISSE_AN`'a
 * (29 Ara 2026 Salı 19:00 TSİ, kapanış oturmuş) sabitlenir. Durumlar: 'dolu', 'hata' (bütün uçlar 500).
 */
import type { Page, Route } from '@playwright/test';

export const HISSE_AN = new Date('2026-12-29T19:00:00+03:00');

const GUN_MS = 86_400_000;
const r2 = (v: number) => Math.round(v * 100) / 100;

function haftaIciGunler(sonGun: string, adet: number): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${sonGun}T00:00:00Z`); out.length < adet; t -= GUN_MS) {
    const g = new Date(t).getUTCDay();
    if (g !== 0 && g !== 6) out.unshift(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

/** Günlük örnek seri: son iki kapanış 306,90 → 312,50; son günün hacmi önceki 5 günün 1,8 katı. */
function gunluk(adet: number) {
  const gunler = haftaIciGunler('2026-12-29', adet);
  return gunler.map((date, i) => {
    const kalan = gunler.length - 1 - i;
    const close = kalan === 0 ? 312.5 : kalan === 1 ? 306.9 : r2(250 + i * (52 / adet) + 9 * Math.sin(i / 6) + 3 * Math.sin(i / 1.7));
    const volume = kalan === 0 ? 21_760_000 : 12_090_000 + (kalan <= 5 ? 0 : Math.round(1_500_000 * Math.sin(i)));
    return { date, open: r2(close * 0.996), high: r2(close * 1.012), low: r2(close * 0.988), close, volume };
  });
}

/** 15 dakikalık örnek mumlar: 28 Ara (önceki gün) ve 29 Ara 10:00–18:00 TSİ, 306,90'dan 312,50'ye dalgalı. */
function gunIci() {
  const mumlar: { date: number; open: number; high: number; low: number; close: number; volume: number }[] = [];
  const once = Date.parse('2026-12-28T07:00:00Z') / 1000;
  for (let i = 0; i < 33; i++) mumlar.push({ date: once + i * 900, open: 305, high: 306, low: 304, close: r2(304 + 3 * Math.sin(i / 4)), volume: 400_000 });
  const bas = Date.parse('2026-12-29T07:00:00Z') / 1000;
  for (let i = 0; i < 33; i++) {
    const kalan = 32 - i;
    const close = kalan === 0 ? 312.5 : r2(303.6 + i * 0.29 + 2.1 * Math.sin(i / 2.2) + 0.9 * Math.sin(i * 1.3));
    mumlar.push({ date: bas + i * 900, open: close, high: r2(close + 0.4), low: r2(close - 0.4), close, volume: 600_000 });
  }
  return mumlar;
}

function haftalik() {
  const gunler: string[] = [];
  for (let t = Date.parse('2026-12-28T00:00:00Z'); gunler.length < 260; t -= 7 * GUN_MS) gunler.unshift(new Date(t).toISOString().slice(0, 10));
  return gunler.map((date, i) => {
    const close = i === gunler.length - 1 ? 312.5 : r2(20 + i * 1.05 + 14 * Math.sin(i / 9));
    return { date, open: close, high: close, low: close, close, volume: 50_000_000 };
  });
}

function xu100() {
  const gunler = haftaIciGunler('2026-12-29', 8);
  return gunler.map((date, i) => {
    const close = i === gunler.length - 1 ? 11842.3 : i === gunler.length - 2 ? 11624.9 : 11500 + i * 10;
    return { date, open: close, high: close, low: close, close, volume: 1 };
  });
}

const fundamentals = {
  symbol: 'THYAO', shortName: 'Türk Hava Yolları', sector: 'Industrials', industry: 'Airlines',
  marketCap: 432.1e9, peRatio: 4.2, eps: 74.4, bookValue: 340, priceToBook: 0.92, profitMargin: 0.18,
  dividendYield: 0.021, week52High: 330.5, week52Low: 240.1, movingAverage50: 300, movingAverage200: 285,
  currentRatio: 1.1, totalDebt: 1, totalCash: 1, institutionsPercentHeld: null, insidersPercentHeld: null, shortRatio: null,
  floatShares: null, sharesOutstanding: null, firstTradeMs: null, pegRatio: null, enterpriseToEbitda: null,
  revenueGrowth: 0.2, earningsGrowth: 0.38, returnOnEquity: 0.24, returnOnAssets: 0.08, operatingMargins: 0.14,
  debtToEquity: 1.2, beta: 1.1, freeCashflow: 3.1e9, recommendationMean: null, recommendationKey: null,
  targetMeanPrice: null, numberOfAnalystOpinions: null, currentPrice: 312.5, nextEarningsTimestamp: null,
  reportedDate: '2026-12-29', source: 'yahoo',
};

const mtf = {
  sembol: 'THYAO',
  rows: [
    { tf: '15m', label: '15 Dakika', shortLabel: '15DK', decision: 'TUT', bullCount: 2, bearCount: 1, totalSignals: 3, dominantSignals: [], strength: 'orta' },
    { tf: '1h', label: '1 Saat', shortLabel: '1S', decision: 'TUT', bullCount: 1, bearCount: 1, totalSignals: 2, dominantSignals: [], strength: 'orta' },
    { tf: '1d', label: '1 Gün', shortLabel: '1G', decision: 'TUT', bullCount: 3, bearCount: 0, totalSignals: 3, dominantSignals: [], strength: 'orta' },
    { tf: '1wk', label: '1 Hafta', shortLabel: '1H', decision: 'TUT', bullCount: 0, bearCount: 0, totalSignals: 0, dominantSignals: [], strength: 'zayıf' },
  ],
  confluenceLabel: 'kısmi uyum', confluenceDir: 'TUT', bullishTfCount: 0, bearishTfCount: 0,
};

const kar = {
  applicable: true, sembol: 'THYAO', lastQuarter: '2026Q3', periodBasis: 'ttm', netIncome: 94.2e9,
  bridge: [{ key: 'revenue', label: 'Hasılat', amount: 812.4e9, pctOfRevenue: 100 }], revenueYoY: 0.21, fcfConversion: 1.35,
  // Route yalnız son çeyrek özetini döner (ham seri dışa verilmez); TÜFE tarih + kaynakla.
  quarterNetIncome: { label: '2026Q3', netIncome: 35.9e9, yoyBaseLabel: '2025Q3', yoyRatio: (35.9 - 26.0) / 26.0, yoyFact: null },
  inflation: { yoy: 31.07, source: 'TradingEconomics', asOf: '2026-12-29', period: null },
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** Bütün `/api/**` istekleri burada yanıtlanır (tanımsız uç 404); gerçek ağa çıkılmaz. */
export async function hisseUclariniBagla(page: Page, durum: 'dolu' | 'hata' = 'dolu') {
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname;
    if (durum === 'hata') return json(route, { error: 'örnek hata' }, 500);
    if (p === '/api/ohlcv') {
      const s = u.searchParams.get('symbol');
      const tf = u.searchParams.get('tf');
      const days = Number(u.searchParams.get('days') ?? 90);
      if (s === 'XU100') return json(route, { candles: xu100() });
      if (s !== 'THYAO') return json(route, { candles: gunluk(25) });
      if (tf === '15m') return json(route, { candles: gunIci() });
      if (tf === '1wk') return json(route, { candles: haftalik() });
      return json(route, { candles: gunluk(days >= 365 ? 252 : 85) });
    }
    if (p === '/api/hisse-analiz') return json(route, { shortName: 'Türk Hava Yolları' });
    if (p === '/api/fundamentals/THYAO') return json(route, fundamentals);
    if (p === '/api/peer-valuation') return json(route, { available: true, peer: { pe: { value: 4.2, median: 6.8 }, pb: { value: 0.92, median: 1.4 }, reliable: true, count: 7 } });
    if (p === '/api/mtf-analiz') return json(route, mtf);
    if (p === '/api/earnings-quality') return json(route, kar);
    if (p === '/api/haber') return json(route, { haberler: [{ baslik: 'Örnek haber başlığı (gerçek değil)', link: 'https://example.com/haber', tarih: '2026-12-29T08:00:00Z', kaynak: 'Örnek kaynak' }], bugunSayi: 1 });
    if (p === '/api/kap') return json(route, { duyurular: [] });
    return json(route, { error: 'örnek: tanımsız uç' }, 404);
  });
}
