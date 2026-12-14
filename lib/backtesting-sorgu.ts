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
 * kısıt `object`, yüz içeride daraltılır. `eq`/`gte` aynı builder'ı döndürdüğü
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

export function backtestingFiltrele<Q extends object>(
  q: Q,
  { cutoffIso, direction }: BacktestingFiltresi,
): Q {
  let sonuc = (q as unknown as FiltrelenebilirSorgu).eq('evaluated', true).gte('entry_time', cutoffIso);
  if (direction) sonuc = sonuc.eq('direction', direction);
  return sonuc as unknown as Q;
}
