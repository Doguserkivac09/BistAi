/**
 * /api/sectors tüm-sektörler okuma yolu — hesap + paylaşımlı sunucu önbelleği
 * (spec 2026-12-22-sunucu-onbellegi, rev.2).
 *
 * Yanıt gövdesi (sectors + semboller + eksik + asOf) Next Data Cache'te 300 sn tutulur; `asOf` hesap anıdır.
 * Önbelleğe yazılmaz: hiç veri yoksa, eksik sembol oranı %10'u aşıyorsa ya da makro kısmi/yedek değerliyse.
 * Önbellekteki gövde yaş sınırını aşmışsa (seans içinde 10 dk, dışında 2 saat) önbelleksiz hesaplanır.
 * Test: lib/__tests__/sunucu-onbellek.test.ts, lib/__tests__/sayfa-hizi.test.ts
 */

import { getAllSectors, SECTOR_REPRESENTATIVES } from '@/lib/sectors';
import type { SectorId } from '@/lib/sectors';
import { analyzeAllSectors } from '@/lib/sector-engine';
import { getMacroFullOkuma, makroBundleKismiMi } from '@/lib/macro-service';
import { sektorSembolOzetleri, type SembolOzeti } from '@/lib/sector-returns';
import { paylasimliOnbellek, OnbellegeYazilmaz } from '@/lib/sunucu-onbellek';
import { onbellekBayatMi } from '@/lib/cache-headers';
import type { OHLCVCandle } from '@/types';

/** Sembol listesi → dolu mum serileri (route'un sınırlı paralel Yahoo çekimi). */
export type SektorVeriCekici = (symbols: string[]) => Promise<Record<string, OHLCVCandle[]>>;

/** Eksik sembol oranı bunu aşarsa gövde önbelleğe yazılmaz. */
const EN_COK_EKSIK_ORANI = 0.1;

export type TumSektorlerGovdesi = ReturnType<typeof analyzeAllSectors> & {
  asOf: string;
  semboller: Record<string, SembolOzeti>;
  eksik: string[];
};

/** Saf: gövde paylaşımlı önbelleğe yazılabilir mi. */
export function sektorOnbellegeUygunMu(
  govde: { semboller: Record<string, unknown>; eksik: string[] },
  makroKismi: boolean,
): boolean {
  const veri = Object.keys(govde.semboller).length;
  if (veri === 0 || makroKismi) return false;
  return govde.eksik.length / (veri + govde.eksik.length) <= EN_COK_EKSIK_ORANI;
}

async function tumSektorleriHesapla(fetchSectorData: SektorVeriCekici): Promise<{ govde: TumSektorlerGovdesi; makroKismi: boolean }> {
  const allSectors = getAllSectors();
  const makro = await getMacroFullOkuma().catch((err: unknown) => {
    console.error('[sektorler-okuma] makro alınamadı:', err instanceof Error ? err.message : err);
    return null;
  });

  // Tek SoT: frontend'in kullandığı SECTOR_REPRESENTATIVES (B3 fix)
  // → API ve UI aynı hisse seti üzerinden hesaplar, makro alignment + composite tutarlı.
  const symbolsBySector = allSectors.map((sector) => {
    const reps = SECTOR_REPRESENTATIVES[sector.id];
    return { id: sector.id, symbols: reps && reps.length > 0 ? reps : sector.symbols.slice(0, 5) };
  });
  const istenen = [...new Set(symbolsBySector.flatMap((s) => s.symbols))];
  const dataBySymbol = await fetchSectorData(istenen);

  const sectorDataMap = {} as Record<SectorId, Record<string, OHLCVCandle[]>>;
  for (const { id, symbols } of symbolsBySector) {
    const data: Record<string, OHLCVCandle[]> = {};
    for (const s of symbols) if (dataBySymbol[s]) data[s] = dataBySymbol[s];
    sectorDataMap[id] = data;
  }

  const snapshot = analyzeAllSectors(sectorDataMap, makro?.macroScore ?? null);
  const simdi = new Date();
  const { semboller, eksik } = sektorSembolOzetleri(dataBySymbol, istenen, simdi);
  return {
    govde: { ...snapshot, asOf: simdi.toISOString(), semboller, eksik },
    makroKismi: !makro || makroBundleKismiMi(makro.bundle),
  };
}

/**
 * Okuma yolunu kurar (route modül düzeyinde bir kez çağırır; önbellek anahtarı sabit).
 * Dönen fonksiyon önbellekteki gövdeyi ya da (yaş sınırı aşıldıysa) önbelleksiz taze hesabı verir.
 */
export function tumSektorlerOkumaKur(fetchSectorData: SektorVeriCekici): () => Promise<TumSektorlerGovdesi> {
  const onbellekli = paylasimliOnbellek(
    async (): Promise<TumSektorlerGovdesi> => {
      const { govde, makroKismi } = await tumSektorleriHesapla(fetchSectorData);
      if (!sektorOnbellegeUygunMu(govde, makroKismi)) {
        throw new OnbellegeYazilmaz(govde, 'sektör verisi eksik ya da makro kısmi');
      }
      return govde;
    },
    'api-sectors-tum',
    { saniye: 300 },
  );

  return async () => {
    const govde = await onbellekli();
    if (!onbellekBayatMi(govde.asOf, new Date())) return govde;
    const { govde: taze } = await tumSektorleriHesapla(fetchSectorData);
    return JSON.parse(JSON.stringify(taze)) as TumSektorlerGovdesi;
  };
}
