/**
 * /api/backtesting için `signal_performance` filtre seti — tek kaynak.
 *
 * Sayım sorgusu ile paralel sayfa sorguları AYNI filtreyi taşımalı; aksi halde
 * sayfa sayısı yanlış çıkar. İkisi de bu fonksiyondan geçer.
 */

/**
 * Supabase sorgu oluşturucusunun bu fonksiyonun kullandığı yüzü. Bunu jenerik
 * kısıt olarak yazmak (`Q extends { eq(...): ... }`) uzun `select(...)` metinli
 * PostgrestFilterBuilder'da TS2589'a (aşırı derin tip) yol açıyor; bu yüzden
 * kısıt yalnız `eq`/`gte` metotlarının varlığını ister, yüz içeride daraltılır. `eq`/`gte` aynı builder'ı döndürdüğü
 * için dönüş tipi `Q` korunur; davranış birim testiyle sınanır.
 */
type FiltrelenebilirSorgu = {
  eq: (column: string, value: unknown) => FiltrelenebilirSorgu;
  gte: (column: string, value: unknown) => FiltrelenebilirSorgu;
};

export interface BacktestingFiltresi {
  cutoffIso: string;
  direction?: string | null;
}

// TS2589'suz en dar kısıt (yukarıdaki not): yalnız metotların varlığı
export function backtestingFiltrele<Q extends { eq: Function; gte: Function }>(
  q: Q,
  { cutoffIso, direction }: BacktestingFiltresi,
): Q {
  let sonuc = (q as unknown as FiltrelenebilirSorgu).eq('evaluated', true).gte('entry_time', cutoffIso);
  if (direction) sonuc = sonuc.eq('direction', direction);
  return sonuc as unknown as Q;
}
