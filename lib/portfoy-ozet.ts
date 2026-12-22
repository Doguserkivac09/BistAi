/**
 * Portföy özeti — saf hesaplar (spec docs/specs/2026-12-22-portfoy-hizi.md rev.2 C).
 *
 * - Maliyetle doldurma yok (İ3): toplam değer, K/Z, getiri ve günlük değişim yalnız fiyatı
 *   alınan pozisyonlardan; kapsam (n/N) ve eksik semboller ayrıca döner.
 * - Değer eğrisi tarihe göre hizalanır (sıra numarasına göre değil); eğri ve toplam aynı sembol
 *   kümesi, eğrinin son noktası toplam değere eşittir.
 * - Fiyat yaşı (İ2): seans içi/dışı, bayat sembol ve günlük değişim etiketleri (`lib/time-align.ts`).
 * Tarihler Türkiye saatiyle (sabit UTC+3, `lib/cache-headers.ts` ile aynı varsayım).
 * Test: lib/__tests__/portfoy-hizi.test.ts
 */

import { getBISTMarketStatus, trTatilMi, trYarimGunMu } from '@/lib/time-align';
import type { KapanisNoktasi } from '@/lib/toplu-kapanis';

export type { KapanisNoktasi };

export interface PozisyonGirdi {
  sembol: string;
  lot: number;
  maliyet: number;
}

export interface PortfoyOzeti {
  toplamPozisyon: number;
  fiyatliPozisyon: number;
  /** Fiyatı alınamayan semboller (sıralı). */
  eksik: string[];
  /** Tüm pozisyonların maliyeti. */
  toplamMaliyet: number;
  /** Yalnız fiyatı alınan pozisyonların maliyeti (K/Z tabanı). */
  fiyatliMaliyet: number;
  /** Yalnız fiyatı alınan pozisyonlar; hiç fiyat yoksa null. */
  toplamDeger: number | null;
  kar: number | null;
  karPct: number | null;
  /** Son işlem günü değişimi: yalnız son kapanışı en yeni tarihte olan semboller. */
  gunluk: { kar: number; pct: number; kapsam: number; tarih: string } | null;
  egri: { tarih: string; deger: number }[];
}

/**
 * Lot × kapanış toplamı, tarih birleşimi üzerinde. Bir sembolün eksik günü önceki kapanışla
 * taşınır (son bilinen fiyat); eğri, tüm sembollerin verisinin olduğu ilk günden başlar.
 */
export function degerEgrisi(
  lotlar: Record<string, number>,
  seriler: Record<string, readonly KapanisNoktasi[]>,
): { tarih: string; deger: number }[] {
  const semboller = Object.keys(lotlar).filter((s) => (seriler[s]?.length ?? 0) > 0);
  if (semboller.length === 0) return [];
  const tarihler = [...new Set(semboller.flatMap((s) => seriler[s]!.map((p) => p.tarih)))].sort();
  const haritalar = semboller.map((s) => new Map(seriler[s]!.map((p) => [p.tarih, p.kapanis])));
  const son: (number | undefined)[] = semboller.map(() => undefined);
  const out: { tarih: string; deger: number }[] = [];
  for (const t of tarihler) {
    let toplam = 0;
    let tam = true;
    semboller.forEach((s, i) => {
      const k = haritalar[i]!.get(t);
      if (k !== undefined) son[i] = k;
      if (son[i] === undefined) tam = false;
      else toplam += lotlar[s]! * son[i]!;
    });
    if (tam) out.push({ tarih: t, deger: toplam });
  }
  return out;
}

export function portfoyOzeti(
  pozisyonlar: readonly PozisyonGirdi[],
  seriler: Record<string, readonly KapanisNoktasi[]>,
): PortfoyOzeti {
  const fiyatli = pozisyonlar.filter((p) => (seriler[p.sembol]?.length ?? 0) > 0);
  const eksik = pozisyonlar.filter((p) => !fiyatli.includes(p)).map((p) => p.sembol).sort();
  const toplamMaliyet = pozisyonlar.reduce((a, p) => a + p.maliyet, 0);
  const fiyatliMaliyet = fiyatli.reduce((a, p) => a + p.maliyet, 0);
  const sonKapanis = (s: string) => seriler[s]![seriler[s]!.length - 1]!;

  const toplamDeger = fiyatli.length > 0 ? fiyatli.reduce((a, p) => a + p.lot * sonKapanis(p.sembol).kapanis, 0) : null;
  const kar = toplamDeger != null ? toplamDeger - fiyatliMaliyet : null;
  const karPct = kar != null && fiyatliMaliyet > 0 ? (kar / fiyatliMaliyet) * 100 : null;

  let gunluk: PortfoyOzeti['gunluk'] = null;
  if (fiyatli.length > 0) {
    const ref = fiyatli.map((p) => sonKapanis(p.sembol).tarih).sort().at(-1)!;
    let cur = 0, prev = 0, kapsam = 0;
    for (const p of fiyatli) {
      const s = seriler[p.sembol]!;
      if (s.length < 2 || s[s.length - 1]!.tarih !== ref) continue;
      cur += p.lot * s[s.length - 1]!.kapanis;
      prev += p.lot * s[s.length - 2]!.kapanis;
      kapsam++;
    }
    if (kapsam > 0 && prev > 0) gunluk = { kar: cur - prev, pct: ((cur - prev) / prev) * 100, kapsam, tarih: ref };
  }

  const lotlar: Record<string, number> = {};
  for (const p of fiyatli) lotlar[p.sembol] = p.lot;

  return {
    toplamPozisyon: pozisyonlar.length,
    fiyatliPozisyon: fiyatli.length,
    eksik,
    toplamMaliyet,
    fiyatliMaliyet,
    toplamDeger,
    kar,
    karPct,
    gunluk,
    egri: degerEgrisi(lotlar, seriler),
  };
}

export interface Dagilim {
  /** 'maliyet': en az bir fiyat eksik → tüm dilimler maliyete göre (karışık toplam yok). */
  baz: 'deger' | 'maliyet';
  dilimler: { ad: string; pct: number }[];
}

export function dagilimHesapla(gruplar: readonly { sektor: string; maliyet: number; deger: number | null }[]): Dagilim {
  const baz: Dagilim['baz'] = gruplar.some((g) => g.deger == null) ? 'maliyet' : 'deger';
  const m = new Map<string, number>();
  for (const g of gruplar) m.set(g.sektor, (m.get(g.sektor) ?? 0) + (baz === 'deger' ? g.deger! : g.maliyet));
  const tot = [...m.values()].reduce((a, b) => a + b, 0);
  if (tot <= 0) return { baz, dilimler: [] };
  return {
    baz,
    dilimler: [...m.entries()].map(([ad, v]) => ({ ad, pct: (v / tot) * 100 })).sort((a, b) => b.pct - a.pct || a.ad.localeCompare(b.ad)),
  };
}

/** Kâr yüzdesine göre azalan; null'lar sonda; eşitlikte sembol (kararlı). */
export function karPctSirala(a: { sembol: string; karPct: number | null }, b: { sembol: string; karPct: number | null }): number {
  if (a.karPct == null && b.karPct == null) return a.sembol.localeCompare(b.sembol);
  if (a.karPct == null) return 1;
  if (b.karPct == null) return -1;
  return b.karPct - a.karPct || a.sembol.localeCompare(b.sembol);
}

// ── Tarih / seans etiketleri ────────────────────────────────────────

const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const GUNLER = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const TR_MS = 3 * 3600_000;

function trAn(d: Date): Date {
  return new Date(d.getTime() + TR_MS);
}
function trGun(d: Date): string {
  return trAn(d).toISOString().slice(0, 10);
}
function trDakika(d: Date): number {
  const t = trAn(d);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}
function gunEkle(gun: string, n: number): string {
  return new Date(Date.parse(gun + 'T12:00:00Z') + n * 86_400_000).toISOString().slice(0, 10);
}
function islemGunuMu(gun: string): boolean {
  const g = new Date(gun + 'T12:00:00Z').getUTCDay();
  return g !== 0 && g !== 6 && !trTatilMi(gun);
}

/** "19 Ara" */
export function gunAy(gun: string): string {
  const [, a, g] = gun.split('-');
  return `${Number(g)} ${AYLAR[Number(a) - 1] ?? ''}`;
}
/** "19 Ara Cum" */
export function gunAyHafta(gun: string): string {
  return `${gunAy(gun)} ${GUNLER[new Date(gun + 'T12:00:00Z').getUTCDay()]}`;
}

/** Fiyat seans içinde mi (yarım günde 12:40 sonrası kapalı sayılır). */
export function seansIci(an: Date): boolean {
  if (getBISTMarketStatus(an) !== 'open') return false;
  return !(trYarimGunMu(an) && trDakika(an) > 12 * 60 + 40);
}

/**
 * Bu anda verisi beklenen son işlem günü. İşlem gününde 10:30'dan (açılış + Yahoo gecikmesi)
 * itibaren bugün; öncesinde, hafta sonu ve tatilde önceki işlem günü.
 */
export function sonIslemGunu(an: Date): string {
  const bugun = trGun(an);
  if (islemGunuMu(bugun) && trDakika(an) >= 10 * 60 + 30) return bugun;
  let g = gunEkle(bugun, -1);
  for (let i = 0; i < 20 && !islemGunuMu(g); i++) g = gunEkle(g, -1);
  return g;
}

function anCoz(iso: string): Date | null {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t) : null;
}

/** Değer kartındaki tek satır: kaynak + seans + zaman. */
export function fiyatYasiSatiri(alindi: string, referansTarih: string | null): string | null {
  const an = anCoz(alindi);
  if (!an || !referansTarih) return null;
  if (seansIci(an)) {
    const dk = trDakika(an);
    const hhmm = `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;
    return `Yahoo · seans içi, gecikmeli · ${hhmm} itibarıyla`;
  }
  return `Yahoo · kapanış · ${gunAyHafta(referansTarih)}`;
}

/** Son fiyatı, beklenen son işlem gününden eski sembol için kart etiketi; taze ise null. */
export function bayatEtiketi(sonTarih: string | undefined, alindi: string): string | null {
  const an = anCoz(alindi);
  if (!an || !sonTarih) return null;
  return sonTarih < sonIslemGunu(an) ? `bayat · son fiyat ${gunAy(sonTarih)}` : null;
}

/** Günlük değişim etiketi: seans içinde ve bugünün verisiyse "bugün, gecikmeli", aksi halde son işlem günü. */
export function gunlukDegisimEtiketi(alindi: string, tarih: string): string {
  const an = anCoz(alindi);
  if (an && seansIci(an) && trGun(an) === tarih) return 'bugün, gecikmeli';
  return `son işlem günü (${gunAy(tarih)})`;
}
