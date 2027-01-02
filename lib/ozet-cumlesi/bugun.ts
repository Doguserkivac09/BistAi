/**
 * Bugün sayfasını açan özet cümleleri (docs/specs/2026-12-27-tasarim-k1.md "İ5 ve İ6"; Faz 2).
 * Kural tabanlı şablon: LLM yok, "AI" etiketi yok. Girdi `lib/bugun-ozet.ts` `buildOzet` çıktısı;
 * zaman kapısı Piyasa ile aynı (`kapanisKapisi`, D35). Sunucuda (`/api/bugun`) çağrılır.
 * Test: lib/__tests__/bugun-ozet.test.ts, bugun-k1.test.ts, bugun-k1-duzelt.test.ts
 */

import type { Breadth, BugunOzet } from '@/lib/bugun-ozet';
import { gunAy } from '@/lib/portfoy-ozet';
import { degisimIfadesi, kapanisKapisi, type Degisim, type KapanisDurumu } from '@/lib/ozet-cumlesi/piyasa';

/**
 * Günün özeti — yalnız ÖLÇÜLEN olguları cümleye çevirir.
 *
 * ⚠️ "AI" etiketi TAŞIMAZ. Handoff kartı "✦ AI · Bugünün özeti" diyor ama bu metin
 * bir dil modelinden gelmiyor; kural-tabanlı bir cümle kurucuya "AI" demek
 * kullanıcıyı yanıltır. Eski ekranda aynı yanlış vardı ("AI yalnızca özetler").
 * Risk iştahı / rüzgâr gibi YORUM da yapılmaz — handoff bu üçlüyü kaldırdı.
 */
export function buildSummary(
  o: BugunOzet,
  endeks: { chg: number | null; tarih: string | null } | null,
  zaman: OzetZamani,
  breadth: Breadth | null,
): string | null {
  const parcalar = summaryParcalari(o, endeks, zaman, breadth);
  return parcalar.length ? parcalar.join(' ') : null;
}

/**
 * Özet cümlelerinin zaman bağlamı (D35, D37). Endeks cümlesi ŞU ANKİ kapanış durumuyla
 * (`kapanisKapisi`, Piyasa ile aynı kapı); genişlik ve sektör cümleleri TARAMANIN anındaki durumla
 * (tarama seans içindeyse kısmi gündür, "kapandı" denmez).
 */
export interface OzetZamani {
  /** Taramadaki verinin günü (son mum), `veriGunuBul`. */
  veriGunu: string | null;
  /** Taramanın alındığı andaki kapanış durumu, `taramaDurumu`. */
  taramaDurumu: KapanisDurumu;
  /** Tarama saati "14:05" (TSİ); seans içi cümlede. */
  taramaSaati: string | null;
  /** Şu anki kapanış durumu, `kapanisDurumu(an)`. */
  kapanis: KapanisDurumu;
  /** Şu an verisi beklenen son işlem günü, `sonIslemGunu(an)`. */
  sonIslemGunu: string | null;
}

/** Tam sayı yüzdenin iyelik eki (okunuşa göre): 60 → "ı" (%60'ı), 6 → "sı", 25 → "i", 100 → "ü". */
export function yuzdeIyelik(n: number): string {
  const birler = ['ı', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'];
  const onlar = ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'];
  const k = Math.abs(Math.round(n));
  if (k === 0) return 'ı';
  if (k % 10 !== 0) return birler[k % 10]!;
  if (k % 100 !== 0) return onlar[(k / 10) % 10]!;
  return k % 1000 === 0 ? 'i' : 'ü';
}

/** "%0,8 yükseldi" / "%1,2 düştü" / "değişimsiz kaldı". */
function fiil(d: Degisim): string {
  return d.yon === 'yok' ? 'değişimsiz kaldı' : `%${d.oran} ${d.yon === 'artis' ? 'yükseldi' : 'düştü'}`;
}

/**
 * `buildSummary`'nin cümleleri ayrı ayrı (K1 Bugün: ilk cümle başlık, kalanı özet satırı). Ölçülen
 * olguyu geçmiş zamanla yazar; zaman kapısı yukarıda. Veri yoksa boş dizi; cümle uydurulmaz.
 */
export function summaryParcalari(
  o: BugunOzet,
  endeks: { chg: number | null; tarih: string | null } | null,
  z: OzetZamani,
  /** Süzgeçli artıda/ekside sayımı (`breadthHesapla`; kutuyla aynı kaynak). null ya da < 50 hisse → oran cümlesi yok. */
  breadth: Breadth | null,
): string[] {
  const parcalar: string[] = [];

  // Endeks: tarih kapısı — yalnız taramayla AYNI günün değişimi (canlıda bayat XU100 + yeni tarama
  // kendisiyle çelişen cümle kurmuştu).
  const d = endeks ? degisimIfadesi(endeks.chg) : null;
  if (endeks && d && endeks.tarih != null && endeks.tarih === z.veriGunu) {
    const kapi = kapanisKapisi(z.kapanis, endeks.tarih, z.sonIslemGunu);
    parcalar.push(
      kapi === 'seans' ? `BIST 100 seans içinde ${fiil(d)} (gecikmeli).`
        : kapi === 'seans_sonu' ? `BIST 100 ${fiil(d)}; kapanış henüz kesinleşmedi.`
          : kapi === 'kapandi' ? `BIST 100 son işlem gününde (${gunAy(endeks.tarih)}) ${fiil(d)}.`
            : `BIST 100 son kayıtta (${gunAy(endeks.tarih)}) ${fiil(d)}.`,
    );
  }

  if (breadth && breadth.total >= 50) {
    const oran = Math.round((breadth.up / breadth.total) * 100);
    parcalar.push(
      z.taramaDurumu === 'seans'
        ? `Seans içi taramada${z.taramaSaati ? ` (${z.taramaSaati})` : ''} hisselerin %${oran}'${yuzdeIyelik(oran)} artıdaydı (gecikmeli).`
        : z.taramaDurumu === 'seans_sonu'
          ? `Seans sonu taramasında hisselerin %${oran}'${yuzdeIyelik(oran)} artıdaydı; kapanış henüz kesinleşmedi.`
          : z.veriGunu
            ? `${gunAy(z.veriGunu)} işlem gününde hisselerin %${oran}'${yuzdeIyelik(oran)} artıda kapandı.`
            : `Son taramada hisselerin %${oran}'${yuzdeIyelik(oran)} artıdaydı.`,
    );
  }

  if (o.sectors.length >= 2) {
    const en = o.sectors[0]!, son = o.sectors[o.sectors.length - 1]!;
    // Yön diline dikkat ("güçlü/zayıf" momentum çağrıştırır; olgusal "yükselen/düşen" kullanılır): tüm sektörler düşerken "en iyi performans" demek,
    // canlıda −%1,5'lik bir sektörü olumlu gösteriyordu.
    // Görünen (bir ondalık) değere göre: "+0,0%" yazan sektör artıda sayılmaz.
    const ust = Math.round(en.chg * 10) / 10, alt = Math.round(son.chg * 10) / 10;
    if (ust < 0) {
      parcalar.push(`Tüm sektörler eksideydi; en az düşen ${en.name}, en sert düşen ${son.name} oldu.`);
    } else if (ust === 0 && alt === 0) {
      parcalar.push('Sektör ortancaları değişmedi.');
    } else if (ust === 0) {
      parcalar.push(`Artıda sektör yoktu; ${en.name} yatay kaldı, en sert düşen ${son.name} oldu.`);
    } else if (alt > 0) {
      parcalar.push(`Tüm sektörler artıdaydı; en çok yükselen ${en.name} oldu.`);
    } else if (alt === 0) {
      parcalar.push(`Eksi sektör yoktu; en çok yükselen ${en.name} oldu, ${son.name} yatay kaldı.`);
    } else {
      parcalar.push(`En çok yükselen sektör ${en.name}, en çok düşen ${son.name} oldu.`);
    }
  }
  return parcalar;
}
