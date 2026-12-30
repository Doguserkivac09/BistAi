/**
 * Logo onay kuralları — saf (K3 Faz A0-b; docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "A0-b uygulama notları").
 * Aday raporu (`rapor.json`) + dosya özetleri + kontrast ölçümü → `onay.json` (619 sembolün her biri).
 *
 * Sıra (ilk uyan kural kazanır):
 *  0. kaldirildi         önceki kaldırma talebi (kaldir.ts) — kalıcıdır, yeniden koşuda geri gelmez
 *  1. logo-yok           aday yok (rapor `yontem: yok`)
 *  2. elle-red           gözle kontrolde yanlış şirket markası (bayi/dağıtıcı/ana şirket) — `elle-red.json`
 *  3. alan-adi-uyumsuz   Yahoo alan adı şirket adıyla uyuşmuyor (yanlış şirket riski)
 *  4. unvan-farkli       unvan/kod değişmiş (eski logo riski)
 *  5. ayni-gorsel        aynı dosyayı taşıyan farklı şirketler (holding/grup logosu iştiraka verilmez);
 *                        aynı şirketin pay sınıfları (Yahoo şirket adı aynı) kalır
 *  6. kare-degil         yazı logosu/wordmark: küçük dairede okunmuyor, tasarım dili kare ikon
 *  7. kontrast           liste zemininde (bg-k2-ink) soluk ya da görünmez
 *  8. onay
 */

export const ONAY_KURALLARI = Object.freeze([
  'logo-yok', 'elle-red', 'alan-adi-uyumsuz', 'unvan-farkli', 'ayni-gorsel', 'kare-degil', 'kontrast', 'onay', 'kaldirildi',
] as const)
export type OnayKurali = (typeof ONAY_KURALLARI)[number]

export interface OnayGirdiSatiri {
  sembol: string
  yontem: string
  kaynakUrl?: string
  alanAdi?: string
  sirket?: string
  supheli?: readonly string[]
  neden?: string
}

export interface OnayKaydi {
  durum: 'onay' | 'red' | 'yok'
  kural: OnayKurali
  neden?: string
  kaynakUrl?: string
  alanAdi?: string
  tarih: string
}

export interface OnayGirdisi {
  satirlar: readonly OnayGirdiSatiri[]
  /** sembol → WebP dosya özeti (sha256). */
  hashler: ReadonlyMap<string, string>
  /** sembol → ayırt edilen piksel oranı (kontrast-saf.ts `kontrastOlc`). */
  kontrast: ReadonlyMap<string, number>
  /** sembol → gözle kontrol red nedeni. */
  elleRed: Readonly<Record<string, string>>
  esik: number
  /** Önceki `onay.json`'da `kural: kaldirildi` olan semboller (kaldırma talebi kalıcı). */
  kaldirilan?: ReadonlySet<string>
  /** YYYY-MM-DD */
  tarih: string
}

const NEDEN: Record<Exclude<OnayKurali, 'onay' | 'elle-red' | 'logo-yok' | 'kontrast' | 'kaldirildi'>, string> = {
  'alan-adi-uyumsuz': 'alan adı şirket adıyla uyuşmuyor (yanlış şirket riski)',
  'unvan-farkli': 'unvan ya da kod değişmiş (eski logo riski)',
  'ayni-gorsel': 'aynı görsel başka bir şirkette (grup/holding logosu)',
  'kare-degil': 'kare ikon değil (yazı logosu küçük dairede okunmuyor)',
}

const sirketAnahtari = (s?: string) => (s ?? '').trim().toLocaleLowerCase('tr')

/**
 * Aynı dosya özetini taşıyan gruplar: `farkli` en az iki farklı şirkete ait semboller, `ayniSirket` yalnız aynı
 * şirketin (pay sınıfları) sembolleri.
 */
export function hashGruplari(satirlar: readonly OnayGirdiSatiri[], hashler: ReadonlyMap<string, string>): { farkli: Set<string>; ayniSirket: Set<string> } {
  const sirket = new Map(satirlar.map((s) => [s.sembol, sirketAnahtari(s.sirket)]))
  const gruplar = new Map<string, string[]>()
  for (const [s, h] of hashler) gruplar.set(h, [...(gruplar.get(h) ?? []), s])
  const farkli = new Set<string>()
  const ayniSirket = new Set<string>()
  for (const g of gruplar.values()) {
    if (g.length < 2) continue
    const sirketler = new Set(g.map((s) => sirket.get(s) ?? ''))
    const hedef = sirketler.size > 1 || sirketler.has('') ? farkli : ayniSirket
    for (const s of g) hedef.add(s)
  }
  return { farkli, ayniSirket }
}

export function onayKurallariUygula(g: OnayGirdisi): Record<string, OnayKaydi> {
  const gruplar = hashGruplari(g.satirlar.filter((s) => s.yontem !== 'yok'), g.hashler)
  const sonuc: Record<string, OnayKaydi> = {}
  for (const s of [...g.satirlar].sort((a, b) => (a.sembol < b.sembol ? -1 : 1))) {
    const kaynak = { ...(s.kaynakUrl ? { kaynakUrl: s.kaynakUrl } : {}), ...(s.alanAdi ? { alanAdi: s.alanAdi } : {}) }
    const red = (kural: OnayKurali, neden: string): OnayKaydi => ({ durum: 'red', kural, neden, ...kaynak, tarih: g.tarih })
    const sup = s.supheli ?? []
    if (g.kaldirilan?.has(s.sembol)) {
      sonuc[s.sembol] = { durum: 'red', kural: 'kaldirildi', neden: 'kaldırma talebi', tarih: g.tarih }
    } else if (s.yontem === 'yok') {
      sonuc[s.sembol] = { durum: 'yok', kural: 'logo-yok', ...(s.neden ? { neden: s.neden } : {}), ...(s.alanAdi ? { alanAdi: s.alanAdi } : {}), tarih: g.tarih }
    } else if (g.elleRed[s.sembol]) {
      sonuc[s.sembol] = red('elle-red', g.elleRed[s.sembol]!)
    } else if (sup.includes('alan-adi-uyumsuz')) {
      sonuc[s.sembol] = red('alan-adi-uyumsuz', NEDEN['alan-adi-uyumsuz'])
    } else if (sup.includes('unvan-farkli')) {
      sonuc[s.sembol] = red('unvan-farkli', NEDEN['unvan-farkli'])
    } else if (gruplar.farkli.has(s.sembol) || (sup.includes('ayni-gorsel') && !gruplar.ayniSirket.has(s.sembol))) {
      sonuc[s.sembol] = red('ayni-gorsel', NEDEN['ayni-gorsel'])
    } else if (sup.includes('kare-degil')) {
      sonuc[s.sembol] = red('kare-degil', NEDEN['kare-degil'])
    } else {
      const k = g.kontrast.get(s.sembol)
      if (k === undefined) sonuc[s.sembol] = red('kontrast', 'kontrast ölçülemedi')
      else if (k < g.esik) sonuc[s.sembol] = red('kontrast', `liste zemininde soluk (ayırt edilen piksel %${(k * 100).toFixed(1)} < %${(g.esik * 100).toFixed(1)})`)
      else sonuc[s.sembol] = { durum: 'onay', kural: 'onay', ...kaynak, tarih: g.tarih }
    }
  }
  return sonuc
}
