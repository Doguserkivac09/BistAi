/**
 * K1 görsel kıyas — Bugün ekranı için ÖRNEK yanıtlar (docs/specs/2026-12-27-tasarim-k1.md Faz 2, kabul 8).
 *
 * BU DEĞERLER GERÇEK DEĞİLDİR. Yalnız ekran görüntülerinin dolu ve belirlenimci olması için Playwright `route` ile
 * istemcinin uç çağrılarına bağlanır (uygulama kodunda kullanılmaz). Saat `ORNEK_AN`'a (22 Ara 2026 19:00 TSİ)
 * sabitlenir. Durumlar: 'dolu' (oturumlu, portföy + takip), 'bos' (oturumlu, portföy/takip boş, tarama boş),
 * 'hata' (bütün uçlar 500).
 */
import type { Page, Route } from '@playwright/test';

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
    const kapanis = kalan === 0 ? son : kalan === 1 ? onceki : r2(bas + ((onceki - bas) * i) / (gunler.length - 2) + bas * 0.012 * Math.sin(i / 2 + faz));
    return { tarih, kapanis };
  });
}

const SERILER: Record<string, { tarih: string; kapanis: number }[]> = {
  THYAO: seri(296, 305.2, 312.5, 0),
  ASELS: seri(72.4, 69.67, 68.9, 1),
  GARAN: seri(132, 140.64, 141.2, 2),
  TUPRS: seri(160, 168.1, 170.4, 3),
};

const bugun = {
  asOf: '2026-12-22T15:50:00Z',
  veriGunu: '2026-12-22',
  hacimOlcumu: 'olculdu',
  earningsDurum: 'hazir',
  highlights: [
    { sym: 'KONTR', what: 'Hacim', note: 'Son 5 günün ortalamasının 3,4 katı hacim', chg: 4.1 },
    { sym: 'TUPRS', what: 'Zirve', note: "52 haftanın zirvesine %0,5'ten yakın", chg: 1.4 },
    { sym: 'SASA', what: 'Düşüş', note: 'Son 5 günün ortalamasının 2,0 katı hacimle %4,6 düştü', chg: -4.6 },
    { sym: 'EREGL', what: 'Sert hareket', note: 'Gün içinde %7,2 yükseldi', chg: 7.2 },
  ],
  hacimliler: [
    { sym: 'KONTR', chg: 4.1, relVol5: 3.4 },
    { sym: 'SASA', chg: -4.6, relVol5: 2.9 },
    { sym: 'TOASO', chg: 1.8, relVol5: 2.6 },
  ],
  traded: [
    { sym: 'THYAO', chg: 2.4, tlHacim: 14.2e9 },
    { sym: 'GARAN', chg: 0.4, tlHacim: 11.8e9 },
    { sym: 'ASELS', chg: -1.1, tlHacim: 9.6e9 },
  ],
  sectors: [
    { id: 'banka', name: 'Bankacılık', chg: 2.1, n: 12 },
    { id: 'ulastirma', name: 'Ulaştırma', chg: 1.4, n: 6 },
    { id: 'holding', name: 'Holding', chg: 0.6, n: 9 },
    { id: 'enerji', name: 'Enerji', chg: -0.8, n: 8 },
  ],
  summary: "BIST 100 son işlem gününde (22 Ara) %0,8 yükseldi. 22 Ara işlem gününde hisselerin %60'ı artıda kapandı. En güçlü sektör Bankacılık, en zayıfı Enerji oldu.",
  summaryParts: [
    'BIST 100 son işlem gününde (22 Ara) %0,8 yükseldi.',
    "22 Ara işlem gününde hisselerin %60'ı artıda kapandı.",
    'En güçlü sektör Bankacılık, en zayıfı Enerji oldu.',
  ],
  earnings: [
    { sym: 'TUPRS', ts: Date.parse('2027-01-08T00:00:00Z'), date: '8 Oca', note: 'Tahmini tarih' },
    { sym: 'FROTO', ts: Date.parse('2027-01-14T00:00:00Z'), date: '14 Oca', note: 'Tahmini tarih' },
  ],
};

const bugunBos = { ...bugun, highlights: [], hacimliler: [], traded: [], sectors: [], earnings: [], summary: null, summaryParts: [] };

const haberler = {
  haberler: [
    { baslik: 'Brent petrol haftalık kayıpla kapandı', link: 'https://example.com/haber/1', tarih: '2026-12-22T17:00:00+03:00', kaynak: 'Örnek Ajans' },
    { baslik: 'Merkez Bankası rezerv verilerini açıkladı', link: 'https://example.com/haber/2', tarih: '2026-12-22T14:00:00+03:00', kaynak: 'Örnek Gazete' },
    { baslik: 'Eski haber', link: 'https://example.com/haber/3', tarih: '2026-12-20T10:00:00+03:00', kaynak: 'Örnek Gazete' },
  ],
};

const portfoy = [
  { id: '1', sembol: 'THYAO', miktar: 300, alis_fiyati: 250 },
  { id: '2', sembol: 'ASELS', miktar: 1200, alis_fiyati: 60 },
  { id: '3', sembol: 'GARAN', miktar: 500, alis_fiyati: 120 },
];
const takip = ['THYAO', 'ASELS', 'GARAN', 'TUPRS'].map((sembol, i) => ({ id: String(i), sembol }));

const BUGUN_UCLARI = ['/api/bugun', '/api/haber', '/api/portfolyo', '/api/watchlist', '/api/ohlcv/toplu'];

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export async function bugunUclariniBagla(page: Page, durum: 'dolu' | 'bos' | 'hata' = 'dolu') {
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname;
    if (!BUGUN_UCLARI.includes(p)) return route.continue();
    if (durum === 'hata') return json(route, { error: 'örnek hata' }, 500);
    if (p === '/api/bugun') return json(route, durum === 'bos' ? bugunBos : bugun);
    if (p === '/api/haber') return json(route, durum === 'bos' ? { haberler: [] } : haberler);
    if (p === '/api/portfolyo') return json(route, durum === 'bos' ? [] : portfoy);
    if (p === '/api/watchlist') return json(route, durum === 'bos' ? [] : takip);
    // /api/ohlcv/toplu
    const istenen = (u.searchParams.get('semboller') ?? '').split(',').filter(Boolean);
    const seriler: Record<string, { tarih: string; kapanis: number }[]> = {};
    const sonTarih: Record<string, string> = {};
    for (const s of istenen) if (SERILER[s]) { seriler[s] = SERILER[s]!; sonTarih[s] = SERILER[s]!.at(-1)!.tarih; }
    return json(route, { seriler, sonTarih, alindi: '2026-12-22T16:00:00Z', alinamadi: istenen.filter((s) => !SERILER[s]), evren_disi: [] });
  });
}
