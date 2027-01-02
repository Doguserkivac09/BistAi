/**
 * K1 görsel kıyas — Bugün ekranı için ÖRNEK yanıtlar (docs/specs/2026-12-27-tasarim-k1.md Faz 2, kabul 8).
 *
 * BU DEĞERLER GERÇEK DEĞİLDİR. Yalnız ekran görüntülerinin dolu ve belirlenimci olması için Playwright `route` ile
 * istemcinin uç çağrılarına bağlanır (uygulama kodunda kullanılmaz). Saat `ORNEK_AN`'a (22 Ara 2026 19:00 TSİ)
 * sabitlenir. Durumlar: 'dolu' (oturumlu, portföy + takip), 'bos' (oturumlu, portföy/takip boş, tarama boş),
 * 'hata' (bütün uçlar 500).
 *
 * K3 Faz A (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md): endeks kutuları `/api/ohlcv?symbol=XU100|XU030|USDTRY=X`,
 * selam/avatar `/api/profile`, zil rozeti `/api/price-alerts`. `/api/ohlcv` ve `/api/ohlcv/toplu` ayrı eşlenir (yol
 * tam eşleşmesi; biri ötekini yakalamaz). 'dolu': profil adı "Ayşe" (örnek), bugün tetiklenmiş 2 alarm, üç kutu dolu;
 * 'bos': profil adı e-posta öneki (selam adsız), alarm yok, BIST 30 ucu boş `candles` (kutu "veri bulunamadı");
 * 'hata': hepsi 500.
 *
 * Bugün Faz A1 (docs/specs/2027-01-02-bugun-sinematik-akis.md): `/api/bugun` yanıtı `breadth` taşır; masaüstünde
 * istenen `/api/ohlcv?symbol=XU100&tf=15m` için 22 Ara 10:00–18:00 TSİ 15 dk örnek serisi (son değer günlük kapanışla
 * aynı). `genis: true` (1440 görüntüleri) takip listesine 5. sembolü (BIMAS) ekler → masaüstü Radarım 5 satır; 390
 * görüntüleri eski 4 sembolle çekilir (mobil çıktı ve referanslar değişmez).
 *
 * Bugün Faz A2: `genis: true` iken XU100 günlük serisi 2 Oca 2026'dan itibaren (zaman çizelgesinin 6A/1Y sekmeleri); son 22 gün aynı.
 */
import type { Page, Route } from '@playwright/test';

const GUN_MS = 86_400_000;

/**
 * Örnek verinin en eski günü: `lib/time-align.ts` `TR_TATILLERI` 2026'dan başlar; daha eski tarih "[takvim] 2025 tatil
 * listesi yok" konsol hatası üretir (liste uydurulmaz). 2026-01-01 tatil → ilk işlem günü 2 Oca.
 */
const ORNEK_EN_ESKI = Date.parse('2026-01-02T00:00:00Z');

/** 22 Ara'dan geriye en çok `adet` hafta içi gün (eskiden yeniye); 2 Oca 2026'dan eskiye inmez. */
function haftaIciGunler(adet: number): string[] {
  const out: string[] = [];
  for (let t = Date.parse('2026-12-22T00:00:00Z'); out.length < adet && t >= ORNEK_EN_ESKI; t -= GUN_MS) {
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
  BIMAS: seri(505, 511.2, 512.0, 4),
};

const bugun = {
  asOf: '2026-12-22T15:50:00Z',
  veriGunu: '2026-12-22',
  hacimOlcumu: 'olculdu',
  earningsDurum: 'hazir',
  breadth: { up: 362, down: 211, flat: 30, total: 603, disarida: 7, gun: '2026-12-22' },
  highlights: [
    { sym: 'KONTR', what: 'Hacim', note: 'Son 5 günün ortalamasının 3,4 katı hacim', chg: 4.1 },
    { sym: 'TUPRS', what: 'Zirve', note: "52 haftanın zirvesine %0,5'ten yakın", chg: 1.4 },
    { sym: 'SASA', what: 'Düşüş', note: 'Son 5 günün ortalamasının 2,0 katı hacimle %4,6 düştü', chg: -4.6 },
    { sym: 'EREGL', what: 'Sert hareket', note: 'Gün içinde %7,2 yükseldi', chg: 7.2 },
  ],
  hacimliler: [
    { sym: 'KONTR', chg: 4.1, relVol5: 3.4 },
    { sym: 'SASA', chg: -4.6, relVol5: 2.9 },
    { sym: 'THYAO', chg: 2.4, relVol5: 2.6 },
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
  summary: "BIST 100 son işlem gününde (22 Ara) %0,8 yükseldi. 22 Ara işlem gününde hisselerin %60'ı artıda kapandı. En çok yükselen sektör Bankacılık, en çok düşen Enerji oldu.",
  summaryParts: [
    'BIST 100 son işlem gününde (22 Ara) %0,8 yükseldi.',
    "22 Ara işlem gününde hisselerin %60'ı artıda kapandı.",
    'En çok yükselen sektör Bankacılık, en çok düşen Enerji oldu.',
  ],
  earnings: [
    { sym: 'GARAN', ts: Date.parse('2027-01-05T09:00:00+03:00'), date: '5 Oca', note: 'Tahmini tarih' },
    { sym: 'TUPRS', ts: Date.parse('2027-01-08T00:00:00Z'), date: '8 Oca', note: 'Tahmini tarih' },
    { sym: 'FROTO', ts: Date.parse('2027-01-14T00:00:00Z'), date: '14 Oca', note: 'Tahmini tarih' },
  ],
};

const bugunBos = { ...bugun, highlights: [], hacimliler: [], traded: [], sectors: [], earnings: [], summary: null, summaryParts: [], breadth: { up: 0, down: 0, flat: 0, total: 0, disarida: 603, gun: '2026-12-22' } };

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
const takipListesi = (genis: boolean) => ['THYAO', 'ASELS', 'GARAN', 'TUPRS', ...(genis ? ['BIMAS'] : [])].map((sembol, i) => ({ id: String(i), sembol }));

/** Örnek günlük mumlar (22 hafta içi gün, 22 Ara'da biter); son iki kapanış `onceki` → `son`. */
function mumlar(bas: number, onceki: number, son: number, faz: number) {
  return seri(bas, onceki, son, faz).map(({ tarih, kapanis }) => ({ date: tarih, open: kapanis, high: kapanis, low: kapanis, close: kapanis, volume: 1_000_000 }));
}
const KUTULAR: Record<string, ReturnType<typeof mumlar>> = {
  XU100: mumlar(11500, 11748.3, 11842.3, 0.5),
  XU030: mumlar(12900, 13116.0, 13245.12, 1.5),
  'USDTRY=X': mumlar(35.0, 35.278, 35.32, 2.5),
};

/**
 * Faz A2 (zaman çizelgesi): masaüstünde XU100 günlük serisi 2 Oca – 22 Ara 2026 (hafta içi, ~255 gün) — 6A/1Y sekmeleri
 * dolu görünsün; 1Y penceresinin ilk ~11 günü 2025'e düştüğü için 1Y'de kapsam notu doğal olarak çıkar.
 * Son 22 gün `KUTULAR.XU100` ile AYNI (kahraman değişmez); öncesi 9.800'den yumuşak, dalgalı bir yol. 390 görüntüleri
 * kısa seriyle çekilir (mobil çıktı ve referanslar değişmez).
 */
function uzunXu100() {
  const kisa = KUTULAR.XU100!;
  const gunler = haftaIciGunler(300); // 2 Oca'ya kadar (sınır: ORNEK_EN_ESKI)
  const onceki = gunler.length - kisa.length;
  const hedef = kisa[0]!.close;
  const bas = gunler.slice(0, onceki).map((tarih, i) => {
    const kapanis = r2(9800 + ((hedef - 9800) * i) / onceki + 180 * Math.sin(i / 9) + 60 * Math.sin(i / 2.7));
    return { date: tarih, open: kapanis, high: kapanis, low: kapanis, close: kapanis, volume: 1_000_000 };
  });
  return [...bas, ...kisa];
}
const XU100_UZUN = uzunXu100();

/** 22 Ara 10:00–18:00 TSİ, 15 dk (Yahoo biçimi: `date` saniye); önceki kapanıştan başlar, günlük kapanışta biter. */
function gunIciMumlar(onceki: number, son: number) {
  const bas = Date.parse('2026-12-22T10:00:00+03:00') / 1000;
  const adet = 33;
  return Array.from({ length: adet }, (_, i) => {
    const kapanis = i === adet - 1 ? son : r2(onceki + ((son - onceki) * i) / (adet - 1) + onceki * 0.0022 * Math.sin(i / 2.3));
    return { date: bas + i * 900, open: kapanis, high: kapanis, low: kapanis, close: kapanis, volume: 100_000 };
  });
}
const GUN_ICI = gunIciMumlar(11748.3, 11842.3);

const profil = (display_name: string) => ({ id: 'ornek', display_name, avatar_url: null, email: 'gorsel@example.com', tier: 'free', bio: null });
const alarmlar = {
  alerts: [
    { id: 'a1', sembol: 'THYAO', target_price: 310, direction: 'above', note: null, triggered: true, triggered_at: '2026-12-22T11:20:00Z', created_at: '2026-12-10T08:00:00Z' },
    { id: 'a2', sembol: 'GARAN', target_price: 141, direction: 'above', note: null, triggered: true, triggered_at: '2026-12-21T21:30:00Z', created_at: '2026-12-10T08:00:00Z' },
    { id: 'a3', sembol: 'ASELS', target_price: 70, direction: 'below', note: null, triggered: true, triggered_at: '2026-12-21T20:30:00Z', created_at: '2026-12-10T08:00:00Z' },
    { id: 'a4', sembol: 'TUPRS', target_price: 200, direction: 'above', note: null, triggered: false, triggered_at: null, created_at: '2026-12-10T08:00:00Z' },
  ],
};

const BUGUN_UCLARI = ['/api/bugun', '/api/haber', '/api/portfolyo', '/api/watchlist', '/api/ohlcv/toplu', '/api/ohlcv', '/api/profile', '/api/price-alerts'];

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export async function bugunUclariniBagla(page: Page, durum: 'dolu' | 'bos' | 'hata' = 'dolu', { genis = false }: { genis?: boolean } = {}) {
  const takip = takipListesi(genis);
  await page.route('**/api/**', (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname;
    if (!BUGUN_UCLARI.includes(p)) return route.continue();
    if (durum === 'hata') return json(route, { error: 'örnek hata' }, 500);
    if (p === '/api/bugun') return json(route, durum === 'bos' ? bugunBos : bugun);
    if (p === '/api/haber') return json(route, durum === 'bos' ? { haberler: [] } : haberler);
    if (p === '/api/portfolyo') return json(route, durum === 'bos' ? [] : portfoy);
    if (p === '/api/watchlist') return json(route, durum === 'bos' ? [] : takip);
    if (p === '/api/profile') return json(route, profil(durum === 'bos' ? 'gorsel' : 'Ayşe'));
    if (p === '/api/price-alerts') return json(route, durum === 'bos' ? { alerts: [] } : alarmlar);
    if (p === '/api/ohlcv') {
      const sembol = u.searchParams.get('symbol') ?? '';
      if (u.searchParams.get('tf') === '15m') return json(route, { candles: sembol === 'XU100' ? GUN_ICI : [] });
      if (durum === 'bos' && sembol === 'XU030') return json(route, { candles: [] });
      if (genis && sembol === 'XU100') return json(route, { candles: XU100_UZUN });
      return json(route, { candles: KUTULAR[sembol] ?? [] });
    }
    // /api/ohlcv/toplu
    const istenen = (u.searchParams.get('semboller') ?? '').split(',').filter(Boolean);
    const seriler: Record<string, { tarih: string; kapanis: number }[]> = {};
    const sonTarih: Record<string, string> = {};
    for (const s of istenen) if (SERILER[s]) { seriler[s] = SERILER[s]!; sonTarih[s] = SERILER[s]!.at(-1)!.tarih; }
    return json(route, { seriler, sonTarih, alindi: '2026-12-22T16:00:00Z', alinamadi: istenen.filter((s) => !SERILER[s]), evren_disi: [] });
  });
}

export { bugun as ORNEK_BUGUN };

/** Örnekteki günlük tarih listeleri (takvim kapsamı testi: `lib/__tests__/bugun-ornek-takvim.test.ts`). */
export const ORNEK_GUNLUK_SERILER: Record<string, string[]> = {
  ...Object.fromEntries(Object.entries(SERILER).map(([s, v]) => [s, v.map((m) => m.tarih)])),
  ...Object.fromEntries(Object.entries(KUTULAR).map(([s, v]) => [`kutu:${s}`, v.map((m) => m.date)])),
  XU100_UZUN: XU100_UZUN.map((m) => m.date),
};
