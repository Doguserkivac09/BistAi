/**
 * K1 görsel kıyas — Portföy ekranı (/portfolyo) için ÖRNEK yanıtlar (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz B,
 * "Doğrulama planı").
 *
 * BU DEĞERLER GERÇEK DEĞİLDİR. Yalnız ekran görüntülerinin dolu ve belirlenimci olması için Playwright `route` ile
 * istemcinin uç çağrılarına bağlanır (uygulama kodunda kullanılmaz). Saat `PORTFOY_AN`'a (22 Ara 2026 19:00 TSİ,
 * kapanış oturmuş) sabitlenir. Durumlar:
 * - 'dolu': oturumlu, 4 sembolde 5 pozisyon. GARAN (10 Ara) ve TUPRS'un ikinci lotu (17 Ara) son 1 ay içinde alındı
 *   → aralık notu ve alış işaretleri görünür; TUPRS'un ikinci lotu son 1 haftada da var.
 * - 'bos': oturumlu, pozisyon yok.
 * - 'hata': `/api/portfolyo` 500 ("Pozisyonlar şu an alınamadı.").
 * Takip Listem, Alarmlar ve Sinyal Takip sekmeleri (K3 Faz C) için `/api/watchlist`, `/api/price-alerts` ve
 * `/api/smart-signal` de bağlanır: 'dolu'da üç sembolde birer kural gözlemi (akıllı para tahmini, teknik puan, birikim
 * kalıbı) ve TUPRS'ta gözlem yok; 'bos'ta tarama sonucu yok. `/api/ohlcv` ve `/api/ohlcv/toplu` ayrı eşlenir.
 */
import type { Page, Route } from '@playwright/test';

export const PORTFOY_AN = new Date('2026-12-22T19:00:00+03:00');

const GUN_MS = 86_400_000;

/** 22 Ara'dan geriye `adet` hafta içi gün (eskiden yeniye). */
function haftaIciGunler(adet: number): string[] {
  const out: string[] = [];
  for (let t = Date.parse('2026-12-22T00:00:00Z'); out.length < adet; t -= GUN_MS) {
    const g = new Date(t).getUTCDay();
    if (g !== 0 && g !== 6) out.unshift(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Örnek kapanış serisi: `bas` → `son`, hafif dalgalı; son iki kapanış `onceki` → `son`. */
function seri(bas: number, onceki: number, son: number, faz: number) {
  const gunler = haftaIciGunler(22);
  return gunler.map((tarih, i) => {
    const kalan = gunler.length - 1 - i;
    const kapanis = kalan === 0 ? son : kalan === 1 ? onceki : r2(bas + ((onceki - bas) * i) / (gunler.length - 2) + bas * 0.018 * Math.sin(i / 1.6 + faz));
    return { tarih, kapanis };
  });
}

const SERILER: Record<string, { tarih: string; kapanis: number }[]> = {
  THYAO: seri(296, 305.2, 312.5, 0),
  ASELS: seri(72.4, 69.67, 68.9, 1),
  GARAN: seri(132, 140.64, 141.2, 2),
  TUPRS: seri(160, 168.1, 170.4, 3),
};

const pozisyon = (id: string, sembol: string, miktar: number, alis_fiyati: number, alis_tarihi: string) => ({
  id, sembol, miktar, alis_fiyati, alis_tarihi, notlar: null, hedef_fiyat: null, created_at: `${alis_tarihi}T10:00:00Z`,
});

const PORTFOY = [
  pozisyon('p1', 'THYAO', 300, 250, '2025-03-03'),
  pozisyon('p2', 'ASELS', 1200, 60, '2025-09-15'),
  pozisyon('p3', 'GARAN', 500, 138, '2026-12-10'),
  pozisyon('p4', 'TUPRS', 100, 150, '2026-11-03'),
  pozisyon('p5', 'TUPRS', 50, 166, '2026-12-17'),
];

const TAKIP = ['THYAO', 'ASELS', 'GARAN', 'TUPRS'].map((sembol, i) => ({ id: String(i), sembol }));

const ALARMLAR = {
  alerts: [
    { id: 'a1', sembol: 'THYAO', target_price: 310, direction: 'above', note: null, triggered: true, triggered_at: '2026-12-22T10:00:00Z', created_at: '2026-12-10T08:00:00Z' },
    { id: 'a2', sembol: 'TUPRS', target_price: 200, direction: 'above', note: null, triggered: false, triggered_at: null, created_at: '2026-12-10T08:00:00Z' },
  ],
};

/** Örnek tarama sonucu (TEST VERİSİ): yalnız ekranın kullandığı alanlar anlamlı. */
const sinyal = (symbol: string, o: { technical_score?: number; flags?: string[]; changePercent: number }) => ({
  symbol, status: 'NEUTRAL', technical_score: o.technical_score ?? 2, smart_money_score: 3, total_score: (o.technical_score ?? 2) + 3,
  risk: 'MEDIUM', action: 'Watch', summary: 'örnek özet (ekranda gösterilmez)', flags: o.flags ?? [], smart_money_source: 'ohlcv-proxy',
  price: null, changePercent: o.changePercent,
});

const SINYALLER = {
  ok: true,
  scoredAt: '2026-12-22T15:40:00Z',
  results: [
    sinyal('THYAO', { technical_score: 6, changePercent: 2.39 }),
    sinyal('ASELS', { flags: ['smart_money_entered'], changePercent: -1.1 }),
    sinyal('GARAN', { flags: ['accumulation'], changePercent: 0.4 }),
    sinyal('TUPRS', { changePercent: 1.37 }),
  ],
};

const UCLAR = ['/api/portfolyo', '/api/ohlcv/toplu', '/api/ohlcv', '/api/watchlist', '/api/smart-signal', '/api/price-alerts'];

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export async function portfoyUclariniBagla(page: Page, durum: 'dolu' | 'bos' | 'hata' = 'dolu') {
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname;
    if (!UCLAR.includes(p)) return route.continue();
    if (p === '/api/portfolyo') {
      if (durum === 'hata') return json(route, { error: 'örnek hata' }, 500);
      return json(route, durum === 'bos' ? [] : PORTFOY);
    }
    if (p === '/api/watchlist') return json(route, durum === 'bos' ? [] : TAKIP);
    if (p === '/api/smart-signal') return json(route, durum === 'bos' ? { ok: true, pending: true, results: [] } : SINYALLER);
    if (p === '/api/price-alerts') return json(route, durum === 'bos' ? { alerts: [] } : ALARMLAR);
    if (p === '/api/ohlcv') return json(route, { candles: [] });
    // /api/ohlcv/toplu
    const istenen = (u.searchParams.get('semboller') ?? '').split(',').filter(Boolean);
    const seriler: Record<string, { tarih: string; kapanis: number }[]> = {};
    const sonTarih: Record<string, string> = {};
    for (const s of istenen) if (SERILER[s]) { seriler[s] = SERILER[s]!; sonTarih[s] = SERILER[s]!.at(-1)!.tarih; }
    return json(route, { seriler, sonTarih, alindi: '2026-12-22T16:00:00Z', alinamadi: istenen.filter((s) => !SERILER[s]), evren_disi: [] });
  });
}
