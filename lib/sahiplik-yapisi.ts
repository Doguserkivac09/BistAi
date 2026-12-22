/**
 * Hisse Detay "Sahiplik yapısı (Yahoo)" kartının metinleri ve saf satır hesabı
 * (spec docs/specs/2026-12-22-takas-verisi.md, A yolu).
 *
 * Kaynak Yahoo `heldPercentInstitutions` / `heldPercentInsiders` (0-1 oran). Bu veri
 * takas (aracı kurum saklama) verisi değildir ve kurumsal pay yabancı payı anlamına
 * gelmez (İ3). Eşik, renk ve yorum yok: sicil kaydı olmadığından yalnız sayı gösterilir
 * (İ1, İ5). Yahoo bu alanlar için veri tarihi vermiyor; tarih uydurulmaz (İ2).
 * `shortRatio` BIST'te anlamlı değil (ABD tipi açığa satış raporlaması yok); gösterilmez.
 */

import type { YahooFundamentals } from '@/lib/yahoo-fundamentals';

export const SAHIPLIK_BASLIK = 'Sahiplik yapısı (Yahoo)';
export const SAHIPLIK_NOTU =
  'Takas verisi değildir; takas/AKD verisi Borsa İstanbul lisanslı ve ücretlidir. ' +
  'Kurumsal pay yabancı payı anlamına gelmez. Sayılar Yahoo\'nun bildirimlerden derlediği kurum ve ' +
  'yönetici/ana ortak paylarıdır; BIST kapsamı eksik olabilir.';
export const SAHIPLIK_VERI_YOK = 'Sahiplik verisi yok.';
export const SAHIPLIK_TARIH_YOK = 'tarih bilgisi yok — güncel olmayabilir';
export const SAHIPLIK_KAYNAK = `Kaynak: Yahoo Finance · ${SAHIPLIK_TARIH_YOK}`;

export interface SahiplikSatiri {
  etiket: string;
  deger: string;
}

function yuzde(oran: number | null): string {
  if (oran === null || !Number.isFinite(oran)) return 'veri yok';
  return `%${(oran * 100).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}

/** İki alan da yoksa `null` ("veri yok"); biri yoksa o satır "veri yok" yazar. */
export function sahiplikSatirlari(
  d: Pick<YahooFundamentals, 'institutionsPercentHeld' | 'insidersPercentHeld'>,
): SahiplikSatiri[] | null {
  if (d.institutionsPercentHeld === null && d.insidersPercentHeld === null) return null;
  return [
    { etiket: 'Kurumsal pay', deger: yuzde(d.institutionsPercentHeld) },
    { etiket: 'İçeriden pay', deger: yuzde(d.insidersPercentHeld) },
  ];
}
