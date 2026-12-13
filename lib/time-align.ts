/**
 * Time Alignment — farklı veri kaynaklarının zaman dilimi uyumluluğu.
 *
 * Sorun: Yahoo Finance (US market hours), TCMB (TR iş günleri),
 * FRED (aylık/çeyreklik, gecikmeli) farklı zamanlarda güncellenir.
 * Bu modül, veri tazeliğini kontrol eder ve stale veriyi işaretler.
 *
 * Phase 8.2
 */

// ── Türler ──────────────────────────────────────────────────────────

export interface DataFreshness {
  source: string;
  lastUpdate: Date | null;
  isStale: boolean;
  staleSince: string | null;     // "2 saat önce" gibi human-readable
  expectedFrequency: string;     // "15dk", "günlük", "aylık"
  marketStatus: MarketStatus;
}

export type MarketStatus = 'open' | 'closed' | 'pre_market' | 'after_hours' | 'weekend' | 'holiday';

// ── Piyasa Saatleri ─────────────────────────────────────────────────

// ── Tatil takvimi (yıl anahtarlı) ───────────────────────────────────
//
// Her yıl Kasım bitmeden bir sonraki yılın TR ve ABD listesi eklenmelidir;
// `lib/__tests__/tatil-takvimi.test.ts` içindeki bitiş bekçisi testi Kasım/Aralık'ta
// gelecek yıl tanımlı değilse kırmızı olur (D30). "Tahmini" tarih yazılmaz — kaynak yorumu zorunlu.
// Tarihler ilgili piyasanın yerel takvim günüdür (TR: Europe/Istanbul, ABD: America/New_York).

/**
 * Borsa İstanbul tam gün kapalı günler.
 * Hafta sonuna denk gelen bayram günleri de listede durur (zararsız, kaynakla birebir).
 */
export const TR_TATILLERI: Readonly<Record<number, readonly string[]>> = {
  // Kaynak: Borsa İstanbul 2026 resmî tatil duyurusu
  // https://borsaistanbul.com/duyuru/15282/2026-yili-resmi-tatil-gunleri-nedeniyle-borsa-piyasa-ve-pazarlarinda-uygulanacak-islem-tescil-ve-takas-esaslari-hk
  // https://www.borsaistanbul.com/files/borclanma-araclari-piyasasi-borsa-istanbul-para-piyasasi-ve-swap-piyasasi-2026-yili-tatil-tablosu.pdf
  2026: [
    '2026-01-01', // Yılbaşı
    '2026-03-20', '2026-03-21', '2026-03-22', // Ramazan Bayramı
    '2026-04-23', // Ulusal Egemenlik ve Çocuk Bayramı
    '2026-05-01', // Emek ve Dayanışma Günü
    '2026-05-19', // Atatürk'ü Anma, Gençlik ve Spor Bayramı
    '2026-05-27', '2026-05-28', '2026-05-29', '2026-05-30', // Kurban Bayramı
    '2026-07-15', // Demokrasi ve Millî Birlik Günü
    '2026-08-30', // Zafer Bayramı
    '2026-10-29', // Cumhuriyet Bayramı
  ],
  // Kaynak: Diyanet 2027 dini günler takvimi (ör.
  // https://www.milligazete.com.tr/diyanet-2026-2027-dini-gunler-takvimi-uc-aylar-hangi-gun-kandiller-ne-zaman-ilk-oruc-ne-zaman-bayram-hangi-tarihte)
  // + sabit resmî tatiller. Borsa İstanbul 2027 duyurusu yayımlanınca teyit edilecek (genelde Aralık başı).
  2027: [
    '2027-01-01', // Yılbaşı
    '2027-03-09', '2027-03-10', '2027-03-11', // Ramazan Bayramı
    '2027-04-23', // Ulusal Egemenlik ve Çocuk Bayramı
    '2027-05-01', // Emek ve Dayanışma Günü
    '2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19', // Kurban Bayramı (+ 19 Mayıs)
    '2027-07-15', // Demokrasi ve Millî Birlik Günü
    '2027-08-30', // Zafer Bayramı
    '2027-10-29', // Cumhuriyet Bayramı
  ],
};

/**
 * Borsa İstanbul yarım gün (arife) işlem günleri — tam tatil DEĞİL.
 * Bilinen sınır: `getBISTMarketStatus` yarım günde erken kapanışı yansıtmaz
 * (pay piyasası kapanış saati için kesin kaynak yok); yalnız veri + `trYarimGunMu` sunulur.
 */
export const TR_YARIM_GUNLER: Readonly<Record<number, readonly string[]>> = {
  // Kaynak: Borsa İstanbul 2026 duyurusu (yukarıdaki bağlantılar)
  2026: ['2026-03-19', '2026-05-26', '2026-10-28'],
  // Kaynak: Diyanet 2027 takvimi (yukarıda) — Borsa İstanbul 2027 duyurusu yayımlanınca teyit edilecek.
  // Kurban arifesi 2027-05-15 Cumartesi'ye denk geldiği için listede yok.
  2027: ['2027-03-08', '2027-10-28'],
};

/** NYSE/NASDAQ tam gün kapalı günler. */
export const ABD_TATILLERI: Readonly<Record<number, readonly string[]>> = {
  // Kaynak: NYSE Holidays & Trading Hours (https://www.nyse.com/markets/hours-calendars)
  2026: [
    '2026-01-01', // New Year's Day
    '2026-01-19', // Martin Luther King Jr. Day
    '2026-02-16', // Washington's Birthday
    '2026-04-03', // Good Friday
    '2026-05-25', // Memorial Day
    '2026-06-19', // Juneteenth
    '2026-07-03', // Independence Day (observed)
    '2026-09-07', // Labor Day
    '2026-11-26', // Thanksgiving Day
    '2026-12-25', // Christmas Day
  ],
  2027: [
    '2027-01-01', // New Year's Day
    '2027-01-18', // Martin Luther King Jr. Day
    '2027-02-15', // Washington's Birthday
    '2027-03-26', // Good Friday
    '2027-05-31', // Memorial Day
    '2027-06-18', // Juneteenth (observed)
    '2027-07-05', // Independence Day (observed)
    '2027-09-06', // Labor Day
    '2027-11-25', // Thanksgiving Day
    '2027-12-24', // Christmas Day (observed)
  ],
};

const uyarilanYillar = new Set<string>();

/** Takvimde olmayan yıl: sessiz geçme yok — yıl başına bir kez console.error, tatil yok sayılır. */
function yilListesi(
  tablo: Readonly<Record<number, readonly string[]>>,
  piyasa: 'TR' | 'ABD',
  tarih: string,
): readonly string[] {
  const yil = Number(tarih.slice(0, 4));
  const liste = tablo[yil];
  if (liste) return liste;
  const anahtar = `${piyasa}-${yil}`;
  if (!uyarilanYillar.has(anahtar)) {
    uyarilanYillar.add(anahtar);
    console.error(`[takvim] ${yil} tatil listesi yok (${piyasa}) — lib/time-align.ts`);
  }
  return [];
}

/** Date → TR takvim günü; string ('YYYY-MM-DD') olduğu gibi kabul edilir. */
function trGunu(tarih: string | Date): string {
  return typeof tarih === 'string' ? tarih : formatDate(toTRTime(tarih));
}

/** Date → ABD (ET) takvim günü; string ('YYYY-MM-DD') olduğu gibi kabul edilir. */
function abdGunu(tarih: string | Date): string {
  return typeof tarih === 'string' ? tarih : formatDate(toETTime(tarih));
}

/** Borsa İstanbul tam gün tatil mi? Date verilirse TR saatine çevrilir. */
export function trTatilMi(tarih: string | Date): boolean {
  const g = trGunu(tarih);
  return yilListesi(TR_TATILLERI, 'TR', g).includes(g);
}

/** Borsa İstanbul yarım gün (arife) mi? Tam tatil değildir. */
export function trYarimGunMu(tarih: string | Date): boolean {
  const g = trGunu(tarih);
  return yilListesi(TR_YARIM_GUNLER, 'TR', g).includes(g);
}

/** NYSE/NASDAQ tam gün tatil mi? Date verilirse ET saatine çevrilir. */
export function abdTatilMi(tarih: string | Date): boolean {
  const g = abdGunu(tarih);
  return yilListesi(ABD_TATILLERI, 'ABD', g).includes(g);
}

/**
 * Bitiş bekçisi: takvimde tanımlı olması gereken yıllar. Kasım–Aralık'ta (UTC) gelecek yıl da
 * gerekir — yıl dolmadan liste uzatılsın (D30). Test: lib/__tests__/tatil-takvimi.test.ts
 */
export function gerekliTakvimYillari(simdi: Date): number[] {
  const yil = simdi.getUTCFullYear();
  return simdi.getUTCMonth() >= 10 ? [yil, yil + 1] : [yil];
}

/**
 * BIST piyasa durumunu kontrol eder.
 * BIST: Pazartesi-Cuma 10:00-18:10 (TR saati, UTC+3)
 */
export function getBISTMarketStatus(now?: Date): MarketStatus {
  const d = now ?? new Date();
  const trTime = toTRTime(d);
  const day = trTime.getDay();
  const dateStr = formatDate(trTime);

  if (day === 0 || day === 6) return 'weekend';
  if (trTatilMi(dateStr)) return 'holiday';

  const hours = trTime.getHours();
  const minutes = trTime.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  if (totalMinutes < 600) return 'pre_market';        // 10:00 öncesi
  if (totalMinutes > 1090) return 'after_hours';       // 18:10 sonrası
  return 'open';
}

/**
 * US piyasa durumunu kontrol eder.
 * NYSE/NASDAQ: Pazartesi-Cuma 09:30-16:00 (ET, UTC-5/-4)
 */
export function getUSMarketStatus(now?: Date): MarketStatus {
  const d = now ?? new Date();
  const etTime = toETTime(d);
  const day = etTime.getDay();
  const dateStr = formatDate(etTime);

  if (day === 0 || day === 6) return 'weekend';
  if (abdTatilMi(dateStr)) return 'holiday';

  const hours = etTime.getHours();
  const minutes = etTime.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  if (totalMinutes < 570) return 'pre_market';         // 09:30 öncesi
  if (totalMinutes >= 960) return 'after_hours';        // 16:00 sonrası
  return 'open';
}

// ── Veri Tazeliği Kontrolü ──────────────────────────────────────────

interface FreshnessConfig {
  source: string;
  expectedFrequency: string;
  maxStalenessMs: number;
}

const FRESHNESS_CONFIGS: Record<string, FreshnessConfig> = {
  yahoo: {
    source: 'Yahoo Finance',
    expectedFrequency: '15dk',
    maxStalenessMs: 30 * 60 * 1000,       // 30 dk — market açıkken
  },
  tcmb: {
    source: 'TCMB EVDS',
    expectedFrequency: 'günlük',
    maxStalenessMs: 24 * 60 * 60 * 1000,  // 24 saat
  },
  fred: {
    source: 'FRED (St. Louis Fed)',
    expectedFrequency: 'aylık',
    maxStalenessMs: 35 * 24 * 60 * 60 * 1000, // 35 gün
  },
};

/**
 * Bir veri kaynağının tazeliğini kontrol eder.
 */
export function checkFreshness(
  sourceKey: 'yahoo' | 'tcmb' | 'fred',
  lastUpdateTime: string | Date | null
): DataFreshness {
  const config = FRESHNESS_CONFIGS[sourceKey];
  const marketStatus = sourceKey === 'yahoo'
    ? getUSMarketStatus()
    : sourceKey === 'tcmb'
      ? getBISTMarketStatus()
      : 'open'; // FRED her zaman "open" (aylık güncelleme)

  if (!lastUpdateTime) {
    return {
      source: config.source,
      lastUpdate: null,
      isStale: true,
      staleSince: 'hiç güncellenmedi',
      expectedFrequency: config.expectedFrequency,
      marketStatus,
    };
  }

  const lastUpdate = new Date(lastUpdateTime);
  const ageMs = Date.now() - lastUpdate.getTime();

  // Piyasa kapalıyken staleness threshold'u gevşet
  const effectiveMaxStale = (marketStatus !== 'open')
    ? config.maxStalenessMs * 3
    : config.maxStalenessMs;

  const isStale = ageMs > effectiveMaxStale;

  return {
    source: config.source,
    lastUpdate,
    isStale,
    staleSince: isStale ? humanizeAge(ageMs) : null,
    expectedFrequency: config.expectedFrequency,
    marketStatus,
  };
}

/**
 * from (dahil değil) ile to (dahil) arasındaki BIST iş günü sayısı.
 * Whipsaw koruması için kullanılır.
 */
export function countTradingDaysBetween(from: Date, to: Date): number {
  const d = new Date(from);
  d.setDate(d.getDate() + 1); // from günü hariç, sonrasından başla
  let count = 0;
  while (d <= to) {
    const day     = d.getDay();
    const dateStr = formatDate(d);
    if (day !== 0 && day !== 6 && !trTatilMi(dateStr)) {
      count++;
    }
    d.setDate(d.getDate() + 1);
  }
  return count;
}

/**
 * Bir tarih dizisindeki en son iş gününü bulur.
 * Hafta sonu ve tatil günlerini atlar, bir önceki cuma/perşembeye gider.
 */
export function getLastBusinessDay(
  market: 'bist' | 'us',
  from?: Date
): Date {
  const d = from ? new Date(from) : new Date();
  const tatilMi = market === 'bist' ? trTatilMi : abdTatilMi;

  // Max 10 gün geriye git
  for (let i = 0; i < 10; i++) {
    const day = d.getDay();
    const dateStr = formatDate(d);

    if (day !== 0 && day !== 6 && !tatilMi(dateStr)) {
      return d;
    }
    d.setDate(d.getDate() - 1);
  }

  return d;
}

/**
 * BIST cron'larının çalışıp çalışmaması gerektiğini belirler.
 *
 * Kural:
 *  - Cumartesi           → ATLA (piyasa kesinlikle kapalı)
 *  - Pazar               → ÇALIŞ (Pazartesi açılışı için veri hazır olsun)
 *  - Normal iş günü      → ÇALIŞ
 *  - Tatil günü, yarın borsa açılıyor → ÇALIŞ (tatil son günü, güncel analiz lazım)
 *  - Tatil günü, yarın da tatil/hafta sonu → ATLA
 */
export function shouldRunBistCron(now?: Date): { shouldRun: boolean; reason: string } {
  const d = now ?? new Date();
  const trNow = toTRTime(d);
  const day = trNow.getDay();
  const dateStr = formatDate(trNow);

  if (day === 6) {
    return { shouldRun: false, reason: `Cumartesi — BIST kapalı (${dateStr})` };
  }
  if (day === 0) {
    return { shouldRun: true, reason: `Pazar — Pazartesi açılışı için hazırlık` };
  }
  if (!trTatilMi(dateStr)) {
    return { shouldRun: true, reason: `Normal iş günü (${dateStr})` };
  }

  // Tatil günü: yarın trading day mi?
  const tomorrowUTC = new Date(d.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowTR = toTRTime(tomorrowUTC);
  const tomorrowDay = tomorrowTR.getDay();
  const tomorrowStr = formatDate(tomorrowTR);
  const tomorrowIsTradingDay =
    tomorrowDay !== 0 && tomorrowDay !== 6 && !trTatilMi(tomorrowStr);

  if (tomorrowIsTradingDay) {
    return { shouldRun: true, reason: `Tatil son günü — yarın (${tomorrowStr}) BIST açılıyor` };
  }

  return { shouldRun: false, reason: `Tatil — ${dateStr} (yarın da kapalı)` };
}

/**
 * Farklı frekanstaki verileri aynı zaman aralığına hizalar.
 * Örn: günlük OHLCV + aylık FRED → günlük verinin her satırına
 * o tarihte geçerli olan FRED değerini eşleştirir.
 */
export function alignTimeSeries<T extends { date: string }>(
  dailyData: T[],
  periodicData: Array<{ date: string; value: number }>,
): Array<T & { alignedValue: number | null }> {
  if (periodicData.length === 0) {
    return dailyData.map(d => ({ ...d, alignedValue: null }));
  }

  // Periodic veriyi eski→yeni sırala
  const sorted = [...periodicData].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  return dailyData.map(row => {
    const rowDate = new Date(row.date).getTime();

    // En yakın (ve kendinden eski) periodic veriyi bul
    let matched: number | null = null;
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (new Date(sorted[i].date).getTime() <= rowDate) {
        matched = sorted[i].value;
        break;
      }
    }

    return { ...row, alignedValue: matched };
  });
}

// ── Yardımcı ────────────────────────────────────────────────────────

function toTRTime(d: Date): Date {
  return new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
}

function toETTime(d: Date): Date {
  return new Date(d.toLocaleString('en-US', { timeZone: 'America/New_York' }));
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function humanizeAge(ms: number): string {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} saat önce`;
  const days = Math.floor(hours / 24);
  return `${days} gün önce`;
}
