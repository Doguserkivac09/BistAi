/**
 * Sınırlı eşzamanlılıkla eşleme — `Promise.allSettled` gibi sonuç döner, sırayı korur.
 * Dış kaynağa (Yahoo) aynı anda en çok `sinir` istek gider.
 */
export async function sinirliParalel<T, R>(
  ogeler: readonly T[],
  sinir: number,
  fn: (oge: T, i: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const sonuc: PromiseSettledResult<R>[] = new Array(ogeler.length);
  let sira = 0;
  const isci = async (): Promise<void> => {
    while (sira < ogeler.length) {
      const i = sira++;
      try {
        sonuc[i] = { status: 'fulfilled', value: await fn(ogeler[i]!, i) };
      } catch (reason) {
        sonuc[i] = { status: 'rejected', reason };
      }
    }
  };
  const n = Math.max(1, Math.min(sinir, ogeler.length));
  await Promise.all(Array.from({ length: n }, isci));
  return sonuc;
}
