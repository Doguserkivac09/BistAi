/**
 * Sektör fiyat ivmesi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md, D-5 ve Faz 1b B2(c)). Piyasa › Sektörler
 * sekmesi ve Büyük resim sektör şeridi aynı fonksiyonu kullanır.
 *
 * "Fiyatı hızlanan": 20 günlük getirisi pozitif ve 20 günlük hızı 60 günlük eşdeğer hızının (perf60d / 3) üstünde.
 * "Düşen": 20 günlük getirisi negatif; en çok düşen önce. Bu bir FİYAT ölçüsüdür; sektöre giren/çıkan para ölçülmedi.
 * Kompozit/güç skoru kullanılmaz. İstemci bileşenleri içe aktarır (node bağımlılığı yok).
 */
import { getSymbolsBySector, SECTOR_REPRESENTATIVES, type SectorId } from '@/lib/sectors'

export interface IvmeGirdisi {
  perf20d: number
  perf60d: number
}

export interface IvmeSatiri<T> {
  s: T
  /** perf20d − perf60d / 3 (yüzde puan). */
  ivme: number
}

export function sektorIvmesi<T extends IvmeGirdisi>(sektorler: readonly T[]): { hizlanan: IvmeSatiri<T>[]; dusen: IvmeSatiri<T>[] } {
  const hepsi = sektorler.map((s) => ({ s, ivme: s.perf20d - s.perf60d / 3 }))
  return {
    hizlanan: hepsi.filter((x) => x.s.perf20d > 0 && x.ivme > 0).sort((a, b) => b.ivme - a.ivme),
    dusen: hepsi.filter((x) => x.s.perf20d < 0).sort((a, b) => a.s.perf20d - b.s.perf20d),
  }
}

/**
 * Sektör ortalamasına giren temsilci hisse sayısı: `/api/sectors` yanıtındaki `semboller` içinde 20 günlük değişimi
 * olan temsilciler. Temsilci listesi `lib/sektorler-okuma.ts` ile aynı kural (temsilci yoksa sektörün ilk 5 hissesi).
 */
export function temsilciSayisi(sectorId: string, semboller: Readonly<Record<string, { change20d: number | null } | undefined>>): number {
  const reps = SECTOR_REPRESENTATIVES[sectorId as SectorId]
  const liste = reps && reps.length > 0 ? reps : getSymbolsBySector(sectorId as SectorId).slice(0, 5)
  return liste.filter((s) => semboller[s]?.change20d != null).length
}
