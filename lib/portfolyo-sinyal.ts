/**
 * `/api/portfolyo/sinyaller` yanıt biçimi + izleme listesi hücre durumu (saf).
 * Spec docs/specs/2026-12-22-hiz-siniri-g5.md kapsam 4-5 (İ3): 429 / ağ hatası "Sinyal yok"
 * diye görünmez; "alınamadı", "kapsam dışı" ve "sinyal yok" ayrı durumlardır.
 */

export interface SinyalOzeti {
  type: string;
  direction: string;
  severity: string;
}

export interface PortfolyoSinyalYaniti {
  sinyaller: Record<string, SinyalOzeti[]>;
  /** Sembol evreninde olmayanlar (dış çağrı yapılmadı) */
  kapsamDisi: string[];
  /** Dış veri alınamayanlar (hata ya da boş mum) */
  alinamadi: string[];
  /** Tekrar ayıklandıktan sonra 20 sınırını aşanlar — hiç istenmedi (taranmadı) */
  sinirDisi: string[];
}

export type SinyalHucreDurumu =
  | { tur: 'yukleniyor' }
  | { tur: 'alinamadi' }
  | { tur: 'kapsam_disi' }
  | { tur: 'sinir_disi' }
  | { tur: 'yok' }
  | { tur: 'var'; sinyaller: SinyalOzeti[] };

function dizgeDizisi(x: unknown): x is string[] {
  return Array.isArray(x) && x.every((s) => typeof s === 'string');
}

/** Yanıtı doğrular; `!r.ok`, bozuk JSON ya da eski biçim → `'hata'`. */
export async function portfolyoSinyalYanitiOku(r: Response): Promise<PortfolyoSinyalYaniti | 'hata'> {
  if (!r.ok) return 'hata';
  let g: unknown;
  try {
    g = await r.json();
  } catch (err) {
    console.warn('[portfolyo-sinyal] JSON okunamadı:', err instanceof Error ? err.message : err);
    return 'hata';
  }
  if (!g || typeof g !== 'object') return 'hata';
  const y = g as Partial<PortfolyoSinyalYaniti>;
  if (!y.sinyaller || typeof y.sinyaller !== 'object' || !dizgeDizisi(y.kapsamDisi) || !dizgeDizisi(y.alinamadi)) {
    return 'hata';
  }
  // `sinirDisi` sonradan eklendi: yoksa boş (eski önbellekli yanıt), varsa biçimi doğru olmalı.
  if (y.sinirDisi !== undefined && !dizgeDizisi(y.sinirDisi)) return 'hata';
  return { sinyaller: y.sinyaller, kapsamDisi: y.kapsamDisi, alinamadi: y.alinamadi, sinirDisi: y.sinirDisi ?? [] };
}

/** `null` = istek sürüyor; `'hata'` = istek başarısız. Yanıtta hiç geçmeyen sembol "yok" sayılmaz. */
export function sinyalHucreDurumu(yanit: PortfolyoSinyalYaniti | 'hata' | null, sembol: string): SinyalHucreDurumu {
  if (yanit === null) return { tur: 'yukleniyor' };
  if (yanit === 'hata') return { tur: 'alinamadi' };
  if (yanit.kapsamDisi.includes(sembol)) return { tur: 'kapsam_disi' };
  if (yanit.sinirDisi.includes(sembol)) return { tur: 'sinir_disi' };
  if (yanit.alinamadi.includes(sembol)) return { tur: 'alinamadi' };
  const liste = yanit.sinyaller[sembol];
  if (!Array.isArray(liste)) return { tur: 'alinamadi' };
  return liste.length > 0 ? { tur: 'var', sinyaller: liste } : { tur: 'yok' };
}
