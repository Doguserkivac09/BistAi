/**
 * Portföy değer eğrisi — aralık, en derin düşüş ve alış tarihi hesapları (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md
 * Faz B madde 2–3, kabul 11–13). Saf; istemci güvenli. Test: lib/__tests__/portfoy-k3.test.ts
 *
 * - Eğri (`degerEgrisi`) BUGÜNKÜ lotların geçmiş kapanışlarla çarpımıdır; geçmiş alım/satım yansımaz ve lot alış
 *   tarihinden önceye de yansır (İ3/D35). Bu yüzden aralıkta alınmış pozisyon sayısı ve alış günleri ayrıca döner.
 * - Aralıklar yalnız 1H ve 1A (kullanıcı kararı 3): toplu uç 30 günlük seri verir. Verisi aralığı kapsamayan aralık
 *   (yeni halka arz, kısa seri) gösterilmez.
 * - Aralık değişimi grafiğin ilk ve son noktasından (D36); getiri (maliyete göre) ile karıştırılmaz.
 * - Tarihler YYYY-MM-DD (Türkiye günü, `lib/portfoy-ozet.ts` ile aynı varsayım).
 */

import { gunAy, gunEkle } from '@/lib/portfoy-ozet';
import { kanonikSembol } from '@/lib/toplu-kapanis';

export type PortfoyAraligi = '1H' | '1A';

export interface EgriNoktasi {
  tarih: string;
  deger: number;
}

export const PORTFOY_ARALIKLARI: readonly { key: PortfoyAraligi; gun: number; ad: string }[] = [
  { key: '1H', gun: 7, ad: '1 hafta' },
  { key: '1A', gun: 30, ad: '1 ay' },
];

/** Aralık başında hafta sonu ve tatil için tolerans: ilk nokta başlangıçtan en çok bu kadar gün sonra olabilir. */
const KAPSAM_PAYI_GUN = 5;

const GUN_KALIBI = /^\d{4}-\d{2}-\d{2}$/;
const gecerliGun = (s: unknown): s is string => typeof s === 'string' && GUN_KALIBI.test(s) && Number.isFinite(Date.parse(s));

/**
 * Seçili aralığın noktaları: son günden `gun` takvim günü geriye (başlangıç dahil). Eğri aralığın başını kapsamıyorsa
 * ya da 2 noktadan azsa null (hap gösterilmez).
 */
export function aralikSerisi(egri: readonly EgriNoktasi[], aralik: PortfoyAraligi): EgriNoktasi[] | null {
  const tanim = PORTFOY_ARALIKLARI.find((a) => a.key === aralik);
  const son = egri.at(-1);
  if (!tanim || !son || egri.length < 2) return null;
  const bas = gunEkle(son.tarih, -tanim.gun);
  if (egri[0]!.tarih > gunEkle(bas, KAPSAM_PAYI_GUN)) return null;
  const seri = egri.filter((p) => p.tarih >= bas);
  return seri.length >= 2 ? seri : null;
}

/** Verisi olan aralıklar (hap listesi). */
export function kullanilabilirAraliklar(egri: readonly EgriNoktasi[]): PortfoyAraligi[] {
  return PORTFOY_ARALIKLARI.filter((a) => aralikSerisi(egri, a.key) != null).map((a) => a.key);
}

/** İlk ve son nokta arasındaki yüzde değişim; taban ≤ 0 ya da < 2 nokta → null. */
export function aralikDegisimi(seri: readonly EgriNoktasi[]): number | null {
  if (seri.length < 2) return null;
  const ilk = seri[0]!.deger, son = seri[seri.length - 1]!.deger;
  return ilk > 0 ? ((son - ilk) / ilk) * 100 : null;
}

/** Zirveden dibe en derin düşüş (yüzde, ≤ 0); düşüş yoksa 0; 2 noktadan az → null. */
export function enDerinDusus(degerler: readonly number[]): number | null {
  if (degerler.length < 2) return null;
  let zirve = degerler[0]!;
  let en = 0;
  for (const v of degerler) {
    if (v > zirve) zirve = v;
    if (zirve > 0) en = Math.min(en, ((v - zirve) / zirve) * 100);
  }
  return en === 0 ? 0 : en;
}

/**
 * Risk satırı (İ4): bugünkü pozisyonların kısa penceredeki en derin düşüşü (1A kapsanıyorsa 1A serisi, değilse bütün
 * eğri). Pencere etiketi serinin GERÇEK ilk ve son noktasından kurulur ("23 Kas–22 Ara"): `KAPSAM_PAYI_GUN` yüzünden
 * 1A serisi 30 günden birkaç gün kısa olabilir, "son 1 ay" yazılmaz.
 */
export function dususOzeti(egri: readonly EgriNoktasi[]): { pct: number; pencere: string } | null {
  const seri = aralikSerisi(egri, '1A') ?? (egri.length >= 2 ? egri : null);
  if (!seri) return null;
  const pct = enDerinDusus(seri.map((p) => p.deger));
  return pct == null ? null : { pct, pencere: `${gunAy(seri[0]!.tarih)}–${gunAy(seri[seri.length - 1]!.tarih)}` };
}

/**
 * Fiyatı alınan pozisyonlar (`eksik` = `PortfoyOzeti.eksik`, kanonik semboller). Getiri ve eğri yalnız bunlardan
 * hesaplandığı için ilk alım ve aralıkta alınan pozisyon da bunlardan sayılır (aynı taban).
 */
export function fiyatliPozisyonlar<T extends { sembol: string }>(pozisyonlar: readonly T[], eksik: readonly string[]): T[] {
  if (eksik.length === 0) return [...pozisyonlar];
  const dis = new Set(eksik.map(kanonikSembol));
  return pozisyonlar.filter((p) => !dis.has(kanonikSembol(p.sembol)));
}

/** En eski geçerli alış tarihi (YYYY-MM-DD); yoksa null. */
export function ilkAlimTarihi(pozisyonlar: readonly { alis_tarihi?: string | null }[]): string | null {
  const gunler = pozisyonlar.map((p) => p.alis_tarihi).filter(gecerliGun).sort();
  return gunler[0] ?? null;
}

/** "3 Mar 2025" */
export function tarihUzun(gun: string): string {
  return `${gunAy(gun)} ${gun.slice(0, 4)}`;
}

/** Getirinin altındaki not (kabul 11, D10); brütün kapsamı da burada (ayrı dipnot yok). */
export function getiriNotu(ilkAlim: string | null): string {
  return `maliyete göre · brüt (komisyon, temettü hariç) · nominal${ilkAlim ? ` · ilk alım ${tarihUzun(ilkAlim)}` : ''}`;
}

/**
 * Seçili aralıkta alınmış pozisyonlar (kabul 13): alış günü aralığın ilk noktasından SONRA olan sembol sayısı
 * (ilk noktanın gününde alınanın öncesinde nokta yok, varsayımsal değer içermez). Son noktadan sonraki alış da sayılır
 * (bütün eğri varsayımsal) ama işaretlenmez. İşaret: alış gününe denk gelen ya da ondan sonraki ilk noktanın sırası.
 */
export function aralikAlimlari(
  seri: readonly EgriNoktasi[],
  alimlar: readonly { sembol: string; alis_tarihi?: string | null }[],
): { sayi: number; isaretler: number[] } {
  if (seri.length === 0) return { sayi: 0, isaretler: [] };
  const ilk = seri[0]!.tarih;
  const semboller = new Set<string>();
  const isaretler = new Set<number>();
  for (const a of alimlar) {
    if (!gecerliGun(a.alis_tarihi) || a.alis_tarihi <= ilk) continue;
    semboller.add(kanonikSembol(a.sembol));
    const i = seri.findIndex((p) => p.tarih >= a.alis_tarihi!);
    if (i > 0) isaretler.add(i);
  }
  return { sayi: semboller.size, isaretler: [...isaretler].sort((x, y) => x - y) };
}

export interface AralikGorunumu {
  /** Verisi olan aralıklar (hap listesi; boş olabilir). */
  araliklar: PortfoyAraligi[];
  /** Seçili aralık; hiçbir aralık kapsanmıyorsa null (bütün eğri gösterilir). */
  secili: PortfoyAraligi | null;
  seri: EgriNoktasi[];
  /** Grafiğin ilk ve son noktası arasındaki değişim (D36). */
  degisim: number | null;
  /** Grafik altındaki not (kabul 13): hesap yöntemi + aralıkta alınan pozisyonların varsayımı. */
  seyirNotu: string;
  alim: { sayi: number; isaretler: number[] };
}

/** Değer kartının grafik bölümü; varsayılan 1A (yoksa 1H). Eğri 2 noktadan azsa null. */
export function aralikGorunumu(
  egri: readonly EgriNoktasi[],
  istenen: PortfoyAraligi | null,
  alimlar: readonly { sembol: string; alis_tarihi?: string | null }[],
): AralikGorunumu | null {
  if (egri.length < 2) return null;
  const araliklar = kullanilabilirAraliklar(egri);
  const secili = istenen && araliklar.includes(istenen) ? istenen : (araliklar.at(-1) ?? null);
  const seri = secili ? aralikSerisi(egri, secili)! : [...egri];
  const alim = aralikAlimlari(seri, alimlar);
  // Grafiğin tarih aralığı notun ilk satırında (bileşen) yazılır; kısa seride (yeni halka arz) başlangıç oradan okunur.
  const varsayim = alim.sayi > 0
    ? `; ${alim.sayi} pozisyonun alış öncesi değeri varsayımsal${alim.isaretler.length > 0 ? ' (nokta = alış günü)' : ''}`
    : '';
  return {
    araliklar,
    secili,
    seri,
    degisim: aralikDegisimi(seri),
    seyirNotu: `Bugünkü lotlarla hesaplanır, geçmiş alım/satım yansımaz${varsayim}.`,
    alim,
  };
}
