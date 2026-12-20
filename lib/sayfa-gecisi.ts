/**
 * Sayfa geçişi "Edge çizgisi" — saf mantık (docs/specs/2026-12-20-sayfa-gecisi.md madde 3).
 *
 * Next 14 App Router'da router olayı yok; tetikleme kabuktaki yakalama aşaması tıklama
 * dinleyicisi (`gecisTiklamasiMi`) ve `router.push` öncesi `gecisBaslat()` ile yapılır.
 * Bitiş: `usePathname` değişince (`yolDegisti`) — içerik alanında yükleme ekranı
 * (`app/(uygulama)/loading.tsx`) bağlıysa o sökülene kadar sürer. Yanıt gelmezse
 * `GECIS_ZAMAN_ASIMI_MS` sonra kendiliğinden söner. Yapay bekleme yok.
 *
 * React'e bağımlı değil; bileşen `components/new/SayfaGecisi.tsx`. Birim test:
 * `lib/__tests__/sayfa-gecisi.test.ts`.
 */

/** Yanıt gelmezse çizgi bu süre sonra kendiliğinden söner. */
export const GECIS_ZAMAN_ASIMI_MS = 8000

/** Çizginin tamamlanıp sönme süresi (CSS `.ie-edge-cizgi[data-evre='bitiyor']` ile aynı). */
export const SONME_MS = 320

export interface TiklamaOlayi {
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
}

export interface Baglanti {
  href: string
  target?: string | null
  download?: boolean
}

/**
 * Tıklama bir sayfa geçişi mi? Yalnız: sol tık, değiştirici tuşsuz, engellenmemiş,
 * `target`'sız (ya da `_self`), indirme değil, aynı kökenli ve **farklı yola** giden bağlantı.
 * Aynı yolda yalnız sorgu/hash farkı geçiş sayılmaz (`usePathname` değişmez, çizgi asılı kalmasın).
 */
export function gecisTiklamasiMi(olay: TiklamaOlayi, baglanti: Baglanti, konum: string): boolean {
  if (olay.defaultPrevented) return false
  if (olay.button !== 0) return false
  if (olay.metaKey || olay.ctrlKey || olay.shiftKey || olay.altKey) return false
  if (baglanti.download) return false
  const target = baglanti.target ?? ''
  if (target !== '' && target !== '_self') return false

  let simdiki: URL
  let hedef: URL
  try {
    simdiki = new URL(konum)
    hedef = new URL(baglanti.href, simdiki)
  } catch {
    // Ayrıştırılamayan href tarayıcının kendi işi; geçiş çizgisi başlatılmaz.
    return false
  }
  if (hedef.protocol !== 'http:' && hedef.protocol !== 'https:') return false
  if (hedef.origin !== simdiki.origin) return false
  return hedef.pathname !== simdiki.pathname
}

export type GecisEvresi = 'bos' | 'ilerliyor' | 'bitiyor'

export interface Zamanlayici {
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(id: unknown): void
}

const VARSAYILAN_ZAMANLAYICI: Zamanlayici = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (id) => globalThis.clearTimeout(id as ReturnType<typeof globalThis.setTimeout>),
}

export interface GecisKontrolcusu {
  /** Tıklama / `router.push` öncesi. */
  basla(): void
  /** `usePathname` değişti (ilk bağlanma hariç). */
  yolDegisti(): void
  /** İçerik alanındaki yükleme ekranı bağlandı. */
  yuklemeBasladi(): void
  /** Yükleme ekranı söküldü. */
  yuklemeBitti(): void
  evre(): GecisEvresi
  /** Bileşen sökülürken bekleyen zamanlayıcıları siler. */
  temizle(): void
}

export function gecisKontrolcusu(
  bildir: (evre: GecisEvresi) => void,
  z: Zamanlayici = VARSAYILAN_ZAMANLAYICI,
): GecisKontrolcusu {
  let evre: GecisEvresi = 'bos'
  let yolBekleniyor = false
  let yukleme = 0
  let asimId: unknown = null
  let sonmeId: unknown = null

  const ayarla = (yeni: GecisEvresi) => {
    if (yeni === evre) return
    evre = yeni
    bildir(yeni)
  }
  const asimiTemizle = () => {
    if (asimId !== null) z.clearTimeout(asimId)
    asimId = null
  }
  const sonmeyiTemizle = () => {
    if (sonmeId !== null) z.clearTimeout(sonmeId)
    sonmeId = null
  }

  const bitir = () => {
    asimiTemizle()
    yolBekleniyor = false
    if (evre !== 'ilerliyor') return
    ayarla('bitiyor')
    sonmeyiTemizle()
    sonmeId = z.setTimeout(() => {
      sonmeId = null
      ayarla('bos')
    }, SONME_MS)
  }

  const ilerlet = () => {
    sonmeyiTemizle()
    asimiTemizle()
    asimId = z.setTimeout(() => {
      asimId = null
      bitir()
    }, GECIS_ZAMAN_ASIMI_MS)
    ayarla('ilerliyor')
  }

  return {
    basla() {
      yolBekleniyor = true
      ilerlet()
    },
    yolDegisti() {
      yolBekleniyor = false
      if (evre === 'ilerliyor' && yukleme === 0) bitir()
    },
    yuklemeBasladi() {
      yukleme += 1
      if (evre !== 'ilerliyor') ilerlet()
    },
    yuklemeBitti() {
      yukleme = Math.max(0, yukleme - 1)
      if (evre === 'ilerliyor' && yukleme === 0 && !yolBekleniyor) bitir()
    },
    evre: () => evre,
    temizle() {
      asimiTemizle()
      sonmeyiTemizle()
    },
  }
}
