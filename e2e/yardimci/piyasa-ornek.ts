/**
 * K1 görsel kıyas — Piyasa ekranı için ÖRNEK yanıtlar (docs/specs/2026-12-27-tasarim-k1.md Faz 1c, kabul 8 ve 11).
 *
 * BU DEĞERLER GERÇEK DEĞİLDİR. Yalnız ekran görüntülerinin dolu ve belirlenimci olması için Playwright `route` ile
 * istemcinin uç çağrılarına bağlanır (uygulama kodunda kullanılmaz). Sayılar makul büyüklükte ama uydurmadır;
 * başlıklar resmi kurumların gerçek yayın adı kalıbındadır. Saat `ORNEK_AN`'a sabitlenir.
 */
import type { Page, Route } from '@playwright/test';
import { okumaYaniti, type HaberSatiri } from '../../lib/dunya-gundemi/okuma';

/** 22 Ara 2026 Salı 19:00 TSİ — kapanış oturmuş. */
export const ORNEK_AN = new Date('2026-12-22T19:00:00+03:00');

const GUN_MS = 86_400_000;
const isoGun = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const haftaIci = (ms: number) => { const g = new Date(ms).getUTCDay(); return g !== 0 && g !== 6; };

/** Son günden geriye hafta içi günler (eskiden yeniye). */
function haftaIciGunler(sonGun: string, adet: number): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${sonGun}T00:00:00Z`); out.length < adet; t -= GUN_MS) if (haftaIci(t)) out.unshift(isoGun(t));
  return out;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Örnek XU100 günlük mumları: ~1 yıl, son iki kapanış 11.010 → 11.098 (+%0,8). */
function xu100Gunluk() {
  const gunler = haftaIciGunler('2026-12-22', 252);
  return gunler.map((date, i) => {
    const kalan = gunler.length - 1 - i;
    const close = kalan === 0 ? 11098 : kalan === 1 ? 11010 : r2(9400 + i * 6.2 + 260 * Math.sin(i / 11) + 90 * Math.sin(i / 3.3));
    return { date, open: close, high: close, low: close, close, volume: 1_000_000 };
  });
}

/** Örnek 15 dakikalık mumlar (22 Ara 10:00–17:45 TSİ). */
function xu100GunIci() {
  const bas = Date.parse('2026-12-22T07:00:00Z');
  return Array.from({ length: 32 }, (_, i) => {
    const close = r2(11010 + i * 2.6 + 18 * Math.sin(i / 2.5));
    return { date: (bas + i * 15 * 60_000) / 1000, open: close, high: close, low: close, close, volume: 1000 };
  });
}

/** Örnek macro_snapshots geçmişi (40 takvim günü, hafta içi; kayıt 09:03 TSİ). */
function makroGecmis() {
  return haftaIciGunler('2026-12-22', 29).map((tarih, i) => ({
    snapshot_date: tarih,
    created_at: `${tarih}T06:47:00Z`, // canlıdaki yazım saati (≈ 06:47 UTC, 2026-12 SELECT)
    usdtry: r2(50.2 + i * 0.043),
    brent: r2(84 + 4.7 * Math.sin(i / 4) + i * 0.12),
    gold: r2(4400 - i * 3.1 + 22 * Math.sin(i / 3)),
    silver: r2(51 + Math.sin(i / 5)),
    dxy: r2(100 + 0.6 * Math.sin(i / 6)),
    us10y: r2(4.95 + i * 0.0025),
    vix: r2(16 + 2 * Math.sin(i / 4)),
    bist100: r2(10600 + i * 14.5),
    eem: r2(44 + 0.5 * Math.sin(i / 5)),
  }));
}

const makroGuncel = {
  indicators: {
    usdtry: { price: 51.44, changePercent: 0.17, name: 'USD/TRY' },
    gold: { price: 4312.4, changePercent: -0.42, name: 'Gold' },
    brent: { price: 88.76, changePercent: 1.09, name: 'Brent' },
    silver: { price: 52.1, changePercent: 0.88, name: 'Silver' },
    bist100: { price: 11098, changePercent: 0.8, name: 'BIST 100' },
    eem: { price: 44.3, changePercent: -0.2, name: 'EEM' },
    dxy: { price: 100.4, changePercent: 0.1, name: 'DXY' },
  },
  turkey: {
    policyRate: { value: 38, source: 'TradingEconomics (scrape)', updatedAt: '2026-12-22T15:50:00Z' },
    inflation: { value: 31.2, source: 'TradingEconomics (scrape)', updatedAt: '2026-12-22T15:50:00Z' },
    cds5y: { value: 262, source: 'USD/TRY volatility proxy', updatedAt: '2026-12-22T15:50:00Z' },
    bond10y: { value: 27.4, source: 'doviz.com (scrape)', updatedAt: '2026-12-22T15:50:00Z' },
  },
  fetchedAt: '2026-12-22T15:50:00Z',
};

const sektorler = {
  asOf: '2026-12-22T15:40:00Z',
  eksik: [],
  semboller: { AKBNK: { change20d: 5 }, GARAN: { change20d: 4 }, YKBNK: { change20d: 6 }, TUPRS: { change20d: 3 }, THYAO: { change20d: 2 } },
  sectors: [
    ['banka', 'Bankacılık', 4.8, 6.0, 32],
    ['enerji', 'Enerji', 3.1, 3.3, 21],
    ['ulasim', 'Ulaştırma', 2.2, 1.5, 14],
    ['holding', 'Holding', 1.4, 2.7, 8],
    ['teknoloji', 'Teknoloji', 0.6, -1.2, 2],
    ['perakende', 'Perakende', -0.4, 1.8, -6],
    ['insaat', 'İnşaat', -2.3, -0.9, -18],
  ].map(([sectorId, shortName, perf20d, perf60d, compositeScore]) => ({
    sectorId, shortName, sectorName: shortName, perf20d, perf60d, compositeScore, signal: 'neutral',
    topPerformers: [{ symbol: 'ÖRNEK', perf20d: 7.1 }],
  })),
};

const movers = {
  gainers: [
    { sembol: 'THYAO', changePercent: 3.4, lastClose: 312.5, sectorName: 'Ulaştırma' },
    { sembol: 'AKBNK', changePercent: 2.1, lastClose: 68.2, sectorName: 'Bankacılık' },
  ],
  losers: [{ sembol: 'BIMAS', changePercent: -1.6, lastClose: 512, sectorName: 'Perakende' }],
};

function dunyaGundemi() {
  const saatOnce = (s: number) => new Date(ORNEK_AN.getTime() - s * 3600_000).toISOString();
  const satir = (id: string, kimlik: string, baslik: string, saat: number, url: string): HaberSatiri => ({
    id, kaynak_turu: 'resmi', url, yayinci_kimligi: kimlik, haber_zamani: saatOnce(saat), baslik_gosterilir: baslik,
  });
  const satirlar = [
    satir('o1', 'fed', 'Federal Reserve issues FOMC statement', 50, 'https://www.federalreserve.gov/newsevents/pressreleases/ornek.htm'),
    satir('o2', 'ecb', 'Monetary policy decisions', 122, 'https://www.ecb.europa.eu/press/pr/ornek.html'),
    satir('o3', 'eia', 'Weekly Petroleum Status Report: crude oil inventories', 26, 'https://www.eia.gov/ornek'),
    satir('o4', 'fed', 'Minutes of the Federal Open Market Committee', 460, 'https://www.federalreserve.gov/ornek-minutes.htm'),
  ];
  const y = okumaYaniti([], ORNEK_AN, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: satirlar });
  return { ...y, tazelik: { kaynaklar: { zaman: saatOnce(5), bayat: false, sonKosuBasarisiz: false } } };
}

const haberler = {
  haberler: [
    { baslik: 'Örnek haber başlığı: Borsa İstanbul günü yükselişle tamamladı', kaynak: 'Örnek Ajans', tarih: '2026-12-22T15:20:00Z', link: '#' },
    { baslik: 'Örnek haber başlığı: Bankacılık endeksinde işlem hacmi arttı', kaynak: 'Örnek Gazete', tarih: '2026-12-22T12:05:00Z', link: '#' },
  ],
};
const kap = {
  duyurular: [{ sembol: 'ORNEK', sirket: 'Örnek A.Ş.', baslik: 'Örnek özel durum açıklaması', tarih: '2026-12-22T13:30:00Z' }],
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** `dolu`: örnek yanıtlar; `hata`: her uç 500 (veri yokken/okuma hatası durumu). */
export async function piyasaUclariniBagla(page: Page, durum: 'dolu' | 'hata' = 'dolu') {
  const PIYASA_UCLARI = ['/api/ohlcv', '/api/macro', '/api/sectors', '/api/movers', '/api/dunya-gundemi', '/api/haber', '/api/kap'];
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname;
    if (!PIYASA_UCLARI.includes(p)) return route.continue();
    if (durum === 'hata') return json(route, { error: 'örnek hata' }, 500);
    if (p === '/api/ohlcv') return json(route, { candles: u.searchParams.get('tf') === '15m' ? xu100GunIci() : xu100Gunluk() });
    if (p === '/api/macro') return json(route, u.searchParams.get('history') === 'true' ? { history: makroGecmis() } : makroGuncel);
    if (p === '/api/sectors') return json(route, sektorler);
    if (p === '/api/movers') return json(route, movers);
    if (p === '/api/dunya-gundemi') return json(route, dunyaGundemi());
    if (p === '/api/haber') return json(route, haberler);
    return json(route, kap);
  });
}
