/**
 * Toplu kapanış serisi — istemci ve `/api/ohlcv/toplu` ortak parçaları
 * (spec docs/specs/2026-12-22-portfoy-hizi.md rev.2 A, C, D).
 *
 * İstemci sembolleri kanonik (büyük harf, tekrarsız, sıralı) listeye çevirir, 25'lik parçalara
 * böler ve paralel ister; çoğu kullanıcıda tek istek. Evren dışı semboller tekil `/api/ohlcv`'ye
 * düşer (eski davranış). Alınamayan sembol `alinamadi`'ya yazılır; fiyat uydurulmaz (İ3).
 * Node API'si yok — istemci bileşenleri içe aktarır. Test: lib/__tests__/portfoy-hizi.test.ts
 */

import type { OHLCVCandle } from '@/types';
import { trTatilMi } from '@/lib/time-align';

/** Toplu uçta tek istekte en çok sembol. */
export const TOPLU_EN_COK = 25;

export interface KapanisNoktasi {
  /** YYYY-MM-DD */
  tarih: string;
  kapanis: number;
}

export interface TopluKapanisSonucu {
  seriler: Record<string, KapanisNoktasi[]>;
  sonTarih: Record<string, string>;
  /** Verinin sunucuda alındığı an (ISO); parçalar arasında en eskisi. */
  alindi: string;
  alinamadi: string[];
}

/** Tek sembol: trim + büyük harf + sondaki `.IS` silinir. Seri/gruplama anahtarı (istekle aynı biçim). */
export function kanonikSembol(x: string): string {
  return String(x).trim().toUpperCase().replace(/\.IS$/, '');
}

/** Trim + büyük harf + sondaki `.IS` silinir; boşlar atılır; tekrarsız ve sıralı. */
export function kanonikSemboller(xs: readonly string[]): string[] {
  const s = new Set<string>();
  for (const x of xs) {
    const k = kanonikSembol(x);
    if (k) s.add(k);
  }
  return [...s].sort();
}

export function parcalara<T>(xs: readonly T[], boyut: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += boyut) out.push(xs.slice(i, i + boyut));
  return out;
}

/** Son mum hacimsizse yalnız bugünün (TR, UTC+3) işlem günü mumuysa korunur — seans içi mum. */
function bugununSeansMumuMu(tarih: string, an: Date): boolean {
  const bugun = new Date(an.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
  if (tarih !== bugun) return false;
  const g = new Date(tarih + 'T12:00:00Z').getUTCDay();
  return g !== 0 && g !== 6 && !trTatilMi(tarih);
}

/**
 * Günlük mumlardan kapanış serisi: tarihi metin olmayan mumlar atılır; hacmi 0/null (tatil tekrarı)
 * mumlar atılır — yalnız bugünün işlem günü olan SON mum hariç (seans içi mum hacimsiz gelebilir).
 */
export function mumlardanKapanis(mumlar: readonly OHLCVCandle[], an: Date = new Date()): KapanisNoktasi[] {
  const out: KapanisNoktasi[] = [];
  mumlar.forEach((m, i) => {
    if (typeof m.date !== 'string' || !Number.isFinite(m.close)) return;
    const hacimsiz = !(typeof m.volume === 'number' && m.volume > 0);
    if (hacimsiz && !(i === mumlar.length - 1 && bugununSeansMumuMu(m.date, an))) return;
    out.push({ tarih: m.date, kapanis: m.close });
  });
  return out;
}

interface TopluYanit {
  seriler: Record<string, KapanisNoktasi[]>;
  sonTarih: Record<string, string>;
  alindi: string;
  alinamadi: string[];
  evren_disi: string[];
}

function diziMi(x: unknown): x is string[] {
  return Array.isArray(x) && x.every((v) => typeof v === 'string');
}

function noktalarMi(x: unknown): x is KapanisNoktasi[] {
  return Array.isArray(x) && x.every((p) => p && typeof p.tarih === 'string' && typeof p.kapanis === 'number' && Number.isFinite(p.kapanis));
}

/** Yanıt gövdesini doğrular; biçim bozuksa null (o parça alınamadı sayılır). */
function topluYanitiOku(j: unknown): TopluYanit | null {
  if (!j || typeof j !== 'object') return null;
  const o = j as Record<string, unknown>;
  if (!o.seriler || typeof o.seriler !== 'object' || !o.sonTarih || typeof o.sonTarih !== 'object') return null;
  if (typeof o.alindi !== 'string' || !diziMi(o.alinamadi) || !diziMi(o.evren_disi)) return null;
  const seriler: Record<string, KapanisNoktasi[]> = {};
  for (const [k, v] of Object.entries(o.seriler as Record<string, unknown>)) if (noktalarMi(v) && v.length > 0) seriler[k] = v;
  const sonTarih: Record<string, string> = {};
  for (const [k, v] of Object.entries(o.sonTarih as Record<string, unknown>)) if (typeof v === 'string') sonTarih[k] = v;
  return { seriler, sonTarih, alindi: o.alindi, alinamadi: o.alinamadi, evren_disi: o.evren_disi };
}

async function jsonGetir(f: typeof fetch, url: string): Promise<unknown> {
  try {
    const r = await f(url);
    if (!r.ok) {
      console.warn('[toplu-kapanis] yanıt', r.status);
      return null;
    }
    return await r.json();
  } catch (e) {
    console.warn('[toplu-kapanis] istek başarısız', e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * Sembollerin son ~30 günlük kapanışları. İstek sayısı ⌈N/25⌉ (+ yalnız evren dışı semboller için tekil).
 * Tek seferde döner (istemci tek `setState` yapar).
 */
export async function topluKapanisGetir(semboller: readonly string[], f: typeof fetch = fetch): Promise<TopluKapanisSonucu> {
  const sonuc: TopluKapanisSonucu = { seriler: {}, sonTarih: {}, alindi: '', alinamadi: [] };
  const kan = kanonikSemboller(semboller);
  if (kan.length === 0) return { ...sonuc, alindi: new Date().toISOString() };

  const parcalar = parcalara(kan, TOPLU_EN_COK);
  const yanitlar = await Promise.all(
    parcalar.map((p) => jsonGetir(f, `/api/ohlcv/toplu?semboller=${p.map(encodeURIComponent).join(',')}`)),
  );

  const alindilar: string[] = [];
  const evrenDisi: string[] = [];
  yanitlar.forEach((ham, i) => {
    const y = topluYanitiOku(ham);
    if (!y) {
      sonuc.alinamadi.push(...parcalar[i]!);
      return;
    }
    Object.assign(sonuc.seriler, y.seriler);
    for (const [k, v] of Object.entries(y.sonTarih)) if (sonuc.seriler[k]) sonuc.sonTarih[k] = v;
    alindilar.push(y.alindi);
    evrenDisi.push(...y.evren_disi);
    // Parçada istenip ne seri ne evren dışı olarak dönen sembol de alınamadı sayılır.
    for (const s of parcalar[i]!) if (!sonuc.seriler[s] && !y.evren_disi.includes(s)) sonuc.alinamadi.push(s);
  });

  // Evren dışı (listede olmayan yeni halka arz vb.) → mevcut tekil uç.
  await Promise.all(
    evrenDisi.map(async (s) => {
      const j = (await jsonGetir(f, `/api/ohlcv?symbol=${encodeURIComponent(s)}&days=30`)) as { candles?: OHLCVCandle[] } | null;
      const seri = Array.isArray(j?.candles) ? mumlardanKapanis(j!.candles!) : [];
      if (seri.length === 0) {
        sonuc.alinamadi.push(s);
        return;
      }
      sonuc.seriler[s] = seri;
      sonuc.sonTarih[s] = seri[seri.length - 1]!.tarih;
    }),
  );

  sonuc.alinamadi = [...new Set(sonuc.alinamadi)].sort();
  const enEski = alindilar.filter((x) => Number.isFinite(Date.parse(x))).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  sonuc.alindi = enEski ?? new Date().toISOString();
  return sonuc;
}

/** İstenen sembollerin (kanonik, tekrarsız) hiçbiri alınamadıysa true: ekran "veri yok" satırları yerine hata + "Tekrar dene" gösterir (M4). */
export function hicAlinamadi(sonuc: Pick<TopluKapanisSonucu, 'alinamadi'>, semboller: readonly string[]): boolean {
  const kan = kanonikSemboller(semboller);
  if (kan.length === 0) return false;
  const yok = new Set(sonuc.alinamadi);
  return kan.every((s) => yok.has(s));
}
