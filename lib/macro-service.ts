/**
 * Makro Servis Katmanı — tüm makro veri çekme + hesaplama tek merkezde.
 *
 * Sorun: /api/macro, /api/risk, /api/sectors, /api/alerts route'ları
 * hepsi aynı fetchAllMacroQuotes + fetchAllTurkeyMacro + fetchAllFredData
 * çağrılarını tekrarlıyordu. Bu servis, ortak veri çekmeyi birleştirir
 * ve request-level cache ile aynı request içinde tekrar çekimi önler.
 *
 * Phase 8.1
 */

import { fetchAllMacroQuotes, type MacroSnapshot as YahooMacroSnapshot } from '@/lib/macro-data';
import { fetchAllTurkeyMacro, type TurkeyMacroData } from '@/lib/turkey-macro';
import { YEDEK_KAYNAK } from '@/lib/piyasa/turkiye-gosterge';
import { fetchAllFredData, type FredSnapshot } from '@/lib/fred';
import { calculateMacroScore, calculateUSEconomyHealth, type MacroScoreResult } from '@/lib/macro-score';
import { calculateRiskScore, type RiskScoreResult } from '@/lib/risk-engine';
import { paylasimliOnbellek, OnbellegeYazilmaz } from '@/lib/sunucu-onbellek';
import { onbellekBayatMi } from '@/lib/cache-headers';

// ── Türler ──────────────────────────────────────────────────────────

export interface MacroBundle {
  yahoo: YahooMacroSnapshot;
  turkey: TurkeyMacroData | null;
  fred: FredSnapshot;
  fetchedAt: string;
}

export interface USEconomyHealth {
  score: number;
  detail: string;
}

export interface MacroFullResult {
  bundle: MacroBundle;
  macroScore: MacroScoreResult;
  riskScore: RiskScoreResult;
  usEconomy: USEconomyHealth | null;
}

// ── Request-level Cache ─────────────────────────────────────────────
// Aynı Node.js event loop tick'inde birden fazla route çağrılırsa
// (örn: frontend Promise.all ile /macro + /risk + /alerts) veri tekrar çekilmez.
// TTL: 30 saniye — yeterince kısa ki stale veri dönmesin.

const REQUEST_CACHE_TTL_MS = 30 * 1000;

let _bundleCache: { data: MacroBundle; expiry: number } | null = null;
let _fullCache: { data: MacroFullResult; expiry: number } | null = null;

// ── Veri Çekme ──────────────────────────────────────────────────────

/**
 * Tüm ham makro verileri (Yahoo + TCMB + FRED) tek seferde çeker.
 * 30sn request-level cache ile korunur.
 */
export async function getMacroBundle(): Promise<MacroBundle> {
  if (_bundleCache && Date.now() < _bundleCache.expiry) {
    return _bundleCache.data;
  }

  const [yahooResult, turkeyResult, fredResult] = await Promise.allSettled([
    fetchAllMacroQuotes(),
    fetchAllTurkeyMacro(),
    fetchAllFredData(),
  ]);

  if (yahooResult.status === 'rejected') {
    console.error('[macro-service] Yahoo veri çekme hatası:', yahooResult.reason);
  }
  if (turkeyResult.status === 'rejected') {
    console.error('[macro-service] TCMB veri çekme hatası:', turkeyResult.reason);
  }
  if (fredResult.status === 'rejected') {
    console.error('[macro-service] FRED veri çekme hatası:', fredResult.reason);
  }

  // Başarısız kaynaklarda boş/null fallback kullan — kısmi veri daha iyi hiç yoktan
  const yahoo = yahooResult.status === 'fulfilled' ? yahooResult.value : ({} as ReturnType<typeof fetchAllMacroQuotes> extends Promise<infer T> ? T : never);
  const turkey = turkeyResult.status === 'fulfilled' ? turkeyResult.value : null;
  const fred = fredResult.status === 'fulfilled' ? fredResult.value : ({} as ReturnType<typeof fetchAllFredData> extends Promise<infer T> ? T : never);

  const bundle: MacroBundle = {
    yahoo,
    turkey,
    fred,
    fetchedAt: new Date().toISOString(),
  };

  _bundleCache = { data: bundle, expiry: Date.now() + REQUEST_CACHE_TTL_MS };
  return bundle;
}

/**
 * Tüm makro verileri + makro skor + risk skor + ABD ekonomi sağlığı.
 * Route'ların ihtiyaç duyduğu her şeyi tek çağrıda döner.
 */
export async function getMacroFull(): Promise<MacroFullResult> {
  if (_fullCache && Date.now() < _fullCache.expiry) {
    return _fullCache.data;
  }

  const bundle = await getMacroBundle();
  const macroScore = calculateMacroScore(bundle.yahoo, bundle.turkey, bundle.fred);
  const riskScore = calculateRiskScore(bundle.yahoo, bundle.turkey);
  const usEconomy = calculateUSEconomyHealth(bundle.fred);

  const result: MacroFullResult = {
    bundle,
    macroScore,
    riskScore,
    usEconomy,
  };

  _fullCache = { data: result, expiry: Date.now() + REQUEST_CACHE_TTL_MS };
  return result;
}

/**
 * Sadece makro skor hesaplar (sektör analizi için yeterli).
 */
export async function getMacroScore(): Promise<MacroScoreResult> {
  const { macroScore } = await getMacroFull();
  return macroScore;
}

/**
 * Sadece risk skor hesaplar.
 */
export async function getRiskScore(): Promise<RiskScoreResult> {
  const { riskScore } = await getMacroFull();
  return riskScore;
}

// ── Okuma yolu: paylaşımlı sunucu önbelleği ─────────────────────────
// Yalnız kullanıcıya gösterilen okuma uçları (/api/macro güncel yanıt, sektör okuma yolu) kullanır.
// Cron ve sicil yolları (viop-scan, apex, ai-portfolio, firsatlar, alerts, simulasyon...) `getMacroFull`
// ile önbelleksiz kalır (point-in-time). Spec: docs/specs/2026-12-22-sunucu-onbellegi.md

// Ekranda tahmin/sabit değer yerine geçen kaynaklar: `YEDEK_KAYNAK` (lib/piyasa/turkiye-gosterge.ts, tek kaynak).

/**
 * Bundle'da kısmi ya da yedek değer var mı: bir kaynak tümden düştüyse veya bir TR göstergesi sabit
 * yedek değerle dolduysa. Böyle sonuç paylaşımlı önbelleğe yazılmaz (bir sonraki istek yeniden dener).
 * CDS'in USD/TRY volatilite proxy'si kalıcı ve etiketli olduğundan yedek sayılmaz.
 * FRED anahtarı hiç tanımlı değilse FRED boşluğu kalıcı yapılandırmadır, kısmi sayılmaz.
 */
export function makroBundleKismiMi(
  bundle: MacroBundle,
  fredAnahtariVar: boolean = Boolean(process.env.FRED_API_KEY),
): boolean {
  const { yahoo, turkey, fred } = bundle;
  const yahooDegerleri = [yahoo?.vix, yahoo?.dxy, yahoo?.us10y, yahoo?.usdtry, yahoo?.eem, yahoo?.brent,
    yahoo?.gold, yahoo?.silver, yahoo?.copper, yahoo?.bist100];
  if (yahooDegerleri.every((v) => v == null)) return true;

  if (!turkey) return true;
  for (const g of [turkey.policyRate, turkey.inflation, turkey.bond10y, turkey.cds5y]) {
    if (!g || YEDEK_KAYNAK.test(g.source)) return true;
  }

  if (fredAnahtariVar) {
    const fredDegerleri = [fred?.fedFundsRate, fred?.cpiYoY, fred?.gdpGrowth, fred?.unemployment, fred?.pmi];
    if (fredDegerleri.every((v) => v == null)) return true;
  }
  return false;
}

const makroOkumaOnbellekli = paylasimliOnbellek(
  async (): Promise<MacroFullResult> => {
    const full = await getMacroFull();
    if (makroBundleKismiMi(full.bundle)) throw new OnbellegeYazilmaz(full, 'makro kısmi/yedek değerli');
    return full;
  },
  'makro-full-okuma',
  { saniye: 300 },
);

/**
 * `getMacroFull`'un okuma uçları için paylaşımlı önbellekli hâli. `bundle.fetchedAt` hesap anını taşır.
 * Önbellekteki sonuç yaş sınırını (seans içinde 10 dk, dışında 2 saat) aşmışsa önbelleksiz hesaplanır.
 */
export async function getMacroFullOkuma(): Promise<MacroFullResult> {
  const full = await makroOkumaOnbellekli();
  if (onbellekBayatMi(full.bundle?.fetchedAt, new Date())) return getMacroFull();
  return full;
}

// ── Format Helpers (route'lar için) ─────────────────────────────────

/**
 * /api/macro endpoint'inin response formatını oluşturur.
 */
export function formatMacroResponse(full: MacroFullResult) {
  const { bundle, macroScore, riskScore, usEconomy } = full;
  const { yahoo, turkey, fred } = bundle;

  // usEconomy'yi frontend formatına dönüştür (label + color)
  const usEconomyFormatted = usEconomy ? {
    score: usEconomy.score,
    label: usEconomy.score >= 60 ? 'Güçlü' : usEconomy.score >= 40 ? 'Normal' : 'Zayıf',
    color: usEconomy.score >= 60 ? 'green' : usEconomy.score >= 40 ? 'yellow' : 'red',
  } : null;

  return {
    score: macroScore,
    risk: {
      score: riskScore.score,
      level: riskScore.level,
      label: riskScore.label,
      color: riskScore.color,
    },
    indicators: {
      vix: yahoo.vix,
      dxy: yahoo.dxy,
      us10y: yahoo.us10y,
      usdtry: yahoo.usdtry,
      eem: yahoo.eem,
      brent: yahoo.brent,
      gold: yahoo.gold,
      silver: yahoo.silver,
      copper: yahoo.copper,
      bist100: yahoo.bist100,
    },
    turkey: {
      policyRate: turkey?.policyRate ?? null,
      cds5y: turkey?.cds5y ?? null,
      inflation: turkey?.inflation ?? null,
      bond10y: turkey?.bond10y ?? null,
    },
    fred: {
      fedFundsRate: fred?.fedFundsRate ? {
        value: fred.fedFundsRate.latestValue,
        date: fred.fedFundsRate.latestDate,
        change: fred.fedFundsRate.change,
      } : null,
      gdpGrowth: fred?.gdpGrowth ? {
        value: fred.gdpGrowth.latestValue,
        date: fred.gdpGrowth.latestDate,
      } : null,
      unemployment: fred?.unemployment ? {
        value: fred.unemployment.latestValue,
        date: fred.unemployment.latestDate,
      } : null,
    },
    usEconomy: usEconomyFormatted,
    fetchedAt: bundle.fetchedAt,
  };
}
