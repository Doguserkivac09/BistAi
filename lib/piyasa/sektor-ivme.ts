/**
 * Sektör fiyat ivmesi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md, D-5 ve Faz 1b B2(c)). Piyasa › Sektörler
 * sekmesi ve Büyük resim sektör şeridi aynı fonksiyonu kullanır.
 *
 * "Fiyatı hızlanan": 20 günlük getirisi pozitif ve 20 günlük hızı 60 günlük eşdeğer hızının (perf60d / 3) üstünde.
 * 60 günlük verisi olmayan sektör "hızlanan" sayılmaz (aşağıda `altmisVerisiVar`). "Düşen": 20 günlük getirisi negatif; en çok düşen önce. Bu bir FİYAT ölçüsüdür; sektöre giren/çıkan para ölçülmedi.
 * Kompozit/güç skoru kullanılmaz. İstemci bileşenleri içe aktarır (node bağımlılığı yok).
 */
import { sektorTemsilcileri, type SectorId } from '@/lib/sectors'

export interface IvmeGirdisi {
  perf20d: number
  perf60d: number
}

export interface IvmeSatiri<T> {
  s: T
  /** perf20d − perf60d / 3 (yüzde puan). */
  ivme: number
}

/**
 * `/api/sectors` 60 günlük verisi olmayan sektörde `perf60d`'yi 0 verir (`lib/sector-engine.ts`, ortalama yoksa 0; yanıtta
 * ayırt eden alan yok, motor bu işte değişmez). Hisse ortalamasının iki ondalıkta tam 0,00 çıkması pratikte olmadığından
 * 0 ya da sonlu olmayan `perf60d` "60 gün verisi yok" sayılır; aksi halde veri yokluğu hızlanma gibi görünürdü (İ3).
 */
export function altmisVerisiVar(perf60d: number): boolean {
  return Number.isFinite(perf60d) && perf60d !== 0
}

export function sektorIvmesi<T extends IvmeGirdisi>(sektorler: readonly T[]): {
  hizlanan: IvmeSatiri<T>[]
  dusen: IvmeSatiri<T>[]
  /** 60 günlük verisi olmadığı için hızlanan tanımına sokulmayan sektör sayısı. */
  altmisVeriYok: number
} {
  const hepsi = sektorler.map((s) => ({ s, ivme: s.perf20d - s.perf60d / 3 }))
  return {
    hizlanan: hepsi.filter((x) => altmisVerisiVar(x.s.perf60d) && x.s.perf20d > 0 && x.ivme > 0).sort((a, b) => b.ivme - a.ivme),
    dusen: hepsi.filter((x) => x.s.perf20d < 0).sort((a, b) => a.s.perf20d - b.s.perf20d),
    altmisVeriYok: sektorler.filter((s) => !altmisVerisiVar(s.perf60d)).length,
  }
}

/**
 * Sektör ortalamasına giren temsilci hisse sayısı: `/api/sectors` yanıtındaki `semboller` içinde 20 günlük değişimi
 * olan temsilciler. Temsilci listesi `sektorTemsilcileri` (`lib/sectors.ts`; `/api/sectors` hesabıyla aynı kaynak).
 */
export function temsilciSayisi(sectorId: string, semboller: Readonly<Record<string, { change20d: number | null } | undefined>>): number {
  return sektorTemsilcileri(sectorId as SectorId).filter((s) => semboller[s]?.change20d != null).length
}
