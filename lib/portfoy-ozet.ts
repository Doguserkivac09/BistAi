/**
 * Portföy özeti — saf hesaplar (spec docs/specs/2026-12-22-portfoy-hizi.md rev.2 C).
 *
 * - Maliyetle doldurma yok (İ3): toplam değer, K/Z, getiri ve günlük değişim yalnız fiyatı
 *   alınan pozisyonlardan; kapsam (n/N) ve eksik semboller ayrıca döner.
 * - Değer eğrisi tarihe göre hizalanır (sıra numarasına göre değil); eğri ve toplam aynı sembol
 *   kümesi, eğrinin son noktası toplam değere eşittir.
 * - Fiyat yaşı (İ2): seans içi/dışı, bayat sembol ve günlük değişim etiketleri (`lib/time-align.ts`).
 * Seriler kanonik sembolle (`kanonikSembol`: büyük harf, `.IS` yok) aranır; pozisyon "THYAO.IS" olabilir.
 * Tarihler Türkiye saatiyle (sabit UTC+3, `lib/cache-headers.ts` ile aynı varsayım).
 * Test: lib/__tests__/portfoy-hizi.test.ts
 */

import { getBISTMarketStatus, trTatilMi, trYarimGunMu } from '@/lib/time-align';
import { KAPANIS_OTURMA_DK, YARIM_GUN_KAPANIS_OTURMA_DK } from '@/lib/cache-headers';
import { kanonikSembol, type KapanisNoktasi } from '@/lib/toplu-kapanis';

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
  /**
   * Son işlem günü değişimi: yalnız son kapanışı en yeni tarihte olan ve bir önceki kapanışı
   * önceki işlem gününe ait semboller (arada atılmış gün varsa sembol kapsam dışı).
   */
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
  const seri = (s: string) => seriler[kanonikSembol(s)];
  const fiyatli = pozisyonlar.filter((p) => (seri(p.sembol)?.length ?? 0) > 0);
  const eksik = pozisyonlar.filter((p) => !fiyatli.includes(p)).map((p) => kanonikSembol(p.sembol)).sort();
  const toplamMaliyet = pozisyonlar.reduce((a, p) => a + p.maliyet, 0);
  const fiyatliMaliyet = fiyatli.reduce((a, p) => a + p.maliyet, 0);
  const sonKapanis = (s: string) => seri(s)!.at(-1)!;

  const toplamDeger = fiyatli.length > 0 ? fiyatli.reduce((a, p) => a + p.lot * sonKapanis(p.sembol).kapanis, 0) : null;
  const kar = toplamDeger != null ? toplamDeger - fiyatliMaliyet : null;
  const karPct = kar != null && fiyatliMaliyet > 0 ? (kar / fiyatliMaliyet) * 100 : null;

  let gunluk: PortfoyOzeti['gunluk'] = null;
  if (fiyatli.length > 0) {
    const ref = fiyatli.map((p) => sonKapanis(p.sembol).tarih).sort().at(-1)!;
    let cur = 0, prev = 0, kapsam = 0;
    for (const p of fiyatli) {
      const d = gunlukDegisim(seri(p.sembol)!, ref);
      if (!d) continue;
      cur += p.lot * d.son.kapanis;
      prev += p.lot * d.onceki.kapanis;
      kapsam++;
    }
    if (kapsam > 0 && prev > 0) gunluk = { kar: cur - prev, pct: ((cur - prev) / prev) * 100, kapsam, tarih: ref };
  }

  const lotlar: Record<string, number> = {};
  for (const p of fiyatli) {
    const k = kanonikSembol(p.sembol);
    lotlar[k] = (lotlar[k] ?? 0) + p.lot;
  }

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

/**
 * Portföy özeti kartı metni — olgu (İ6/İ7): getiri, sektör sayısı ve en büyük pay. Yargı
 * ("çeşitlendirme iyi", "risk yüksek") yok; kural tabanlı, AI değil. Eksik fiyat varken null.
 */
export function portfoyOzetMetni(ozet: PortfoyOzeti | null, dagilim: Dagilim | null): string | null {
  if (!ozet || !dagilim || ozet.eksik.length > 0 || ozet.karPct == null || dagilim.dilimler.length === 0) return null;
  const isaret = ozet.karPct >= 0 ? '+' : '−';
  const getiri = `Toplam getiri ${isaret}%${Math.abs(ozet.karPct).toFixed(1).replace('.', ',')} (brüt).`;
  const top = dagilim.dilimler[0]!;
  const n = dagilim.dilimler.length;
  if (n === 1) return `${getiri} Tek sektör: ${top.ad}.`;
  return `${getiri} ${n} sektör; en büyük pay ${top.ad} %${top.pct.toFixed(0)}.`;
}

// ── Tarih / seans etiketleri ────────────────────────────────────────

const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const GUNLER = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const TR_MS = 3 * 3600_000;

function trAn(d: Date): Date {
  return new Date(d.getTime() + TR_MS);
}
/** Türkiye saatiyle gün (YYYY-MM-DD; sabit UTC+3). */
export function trGun(d: Date): string {
  return trAn(d).toISOString().slice(0, 10);
}
function trDakika(d: Date): number {
  const t = trAn(d);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}
/** `gun` + `n` takvim günü (YYYY-MM-DD). */
export function gunEkle(gun: string, n: number): string {
  return new Date(Date.parse(gun + 'T12:00:00Z') + n * 86_400_000).toISOString().slice(0, 10);
}
export function islemGunuMu(gun: string): boolean {
  const g = new Date(gun + 'T12:00:00Z').getUTCDay();
  return g !== 0 && g !== 6 && !trTatilMi(gun);
}
/** `gun`'den önceki ilk işlem günü (hafta sonu ve tatil atlanır). */
export function oncekiIslemGunu(gun: string): string {
  let g = gunEkle(gun, -1);
  for (let i = 0; i < 20 && !islemGunuMu(g); i++) g = gunEkle(g, -1);
  return g;
}

/**
 * Bir sembolün son işlem günü değişimi — TEK KAYNAK (Portföy, Bugün portföy kartı, Bugün takip listesi).
 * Son iki kapanış ardışık işlem günüyse (tatil takvimiyle, D36) ve `ref` verildiyse son kapanış o günse;
 * aksi hâlde null. Önceki kapanış ≤ 0 ise null.
 */
export function gunlukDegisim(
  seri: readonly KapanisNoktasi[],
  ref?: string,
): { son: KapanisNoktasi; onceki: KapanisNoktasi; pct: number } | null {
  if (seri.length < 2) return null;
  const son = seri[seri.length - 1]!, onceki = seri[seri.length - 2]!;
  if (ref !== undefined && son.tarih !== ref) return null;
  if (onceki.tarih !== oncekiIslemGunu(son.tarih) || !(onceki.kapanis > 0)) return null;
  return { son, onceki, pct: ((son.kapanis - onceki.kapanis) / onceki.kapanis) * 100 };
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

const YARIM_GUN_SEANS_SONU_DK = 12 * 60 + 40;

/**
 * Fiyatın kapanış durumu: seans içi; seans bitti ama kapanış henüz oturmadı (normal gün 18:10–18:45,
 * yarım gün 12:40–12:55; eşikler `lib/cache-headers.ts`); kapalı (kapanış kesin ya da işlem günü değil).
 */
export function kapanisDurumu(an: Date): 'seans' | 'seans_sonu' | 'kapali' {
  const durum = getBISTMarketStatus(an);
  const dk = trDakika(an);
  if (trYarimGunMu(an) && (durum === 'open' || durum === 'after_hours')) {
    if (dk <= YARIM_GUN_SEANS_SONU_DK) return 'seans';
    return dk < YARIM_GUN_KAPANIS_OTURMA_DK ? 'seans_sonu' : 'kapali';
  }
  if (durum === 'open') return 'seans';
  if (durum === 'after_hours' && dk < KAPANIS_OTURMA_DK) return 'seans_sonu';
  return 'kapali';
}

/** Fiyat seans içinde mi (yarım günde 12:40 sonrası kapalı sayılır). */
export function seansIci(an: Date): boolean {
  return kapanisDurumu(an) === 'seans';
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

function saatDakika(an: Date): string {
  const dk = trDakika(an);
  return `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;
}

/**
 * Fiyatın `alindi` anındaki durumu — TEK KAYNAK (değer kartı satırı, Bugün takip listesi etiketi):
 * referans gün bugünse seans içi / seans sonu (kapanış oturmadı), aksi hâlde kapanış. Zaman çözülemezse null.
 */
export function fiyatDurumu(alindi: string, referansTarih: string): 'seans' | 'seans_sonu' | 'kapanis' | null {
  const an = anCoz(alindi);
  if (!an) return null;
  if (referansTarih !== trGun(an)) return 'kapanis';
  const d = kapanisDurumu(an);
  return d === 'kapali' ? 'kapanis' : d;
}

/**
 * Değer kartındaki tek satır: kaynak + seans + zaman. Referans tarih bugün değilse (ör. 10:00–10:30,
 * bugünün mumu henüz yok) seans dışı biçim; seans bitip kapanış oturana kadar "henüz kesinleşmedi".
 */
export function fiyatYasiSatiri(alindi: string, referansTarih: string | null): string | null {
  const an = anCoz(alindi);
  if (!an || !referansTarih) return null;
  const durum = fiyatDurumu(alindi, referansTarih);
  if (durum === 'seans') return `Yahoo · seans içi, gecikmeli · ${saatDakika(an)} itibarıyla`;
  if (durum === 'seans_sonu') return `Yahoo · seans sonu, kapanış henüz kesinleşmedi · ${saatDakika(an)} itibarıyla`;
  return `Yahoo · kapanış · ${gunAyHafta(referansTarih)}`;
}

/** Son fiyatı, beklenen son işlem gününden eski sembol için kart etiketi; taze ise null. */
export function bayatEtiketi(sonTarih: string | undefined, alindi: string): string | null {
  const an = anCoz(alindi);
  if (!an || !sonTarih) return null;
  return sonTarih < sonIslemGunu(an) ? `bayat · son fiyat ${gunAy(sonTarih)}` : null;
}

/** Son fiyatı beklenen son işlem gününden eski sembol sayısı (değer kartı eki). */
export function bayatSayisi(sonTarih: Record<string, string>, semboller: readonly string[], alindi: string): number {
  return semboller.filter((s) => bayatEtiketi(sonTarih[kanonikSembol(s)], alindi) != null).length;
}

/** Günlük değişim etiketi: seans içinde ve bugünün verisiyse "bugün, gecikmeli", aksi halde son işlem günü. */
export function gunlukDegisimEtiketi(alindi: string, tarih: string): string {
  const an = anCoz(alindi);
  if (an && seansIci(an) && trGun(an) === tarih) return 'bugün, gecikmeli';
  return `son işlem günü (${gunAy(tarih)})`;
}
