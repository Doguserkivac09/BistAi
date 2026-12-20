import { YuklemeIsareti } from '@/components/new/SayfaGecisi';

/**
 * İçerik alanı yükleme ekranı (docs/specs/2026-12-20-sayfa-gecisi.md madde 2–3). Kabuk yerinde
 * kalır; Next görünür bağlantıların bu sınırını önceden çeker, tıklama anında burası çizilir.
 * Görünüm 400 ms gecikmeyle belirir (`.ie-yukleme`) — hızlı geçişte hiç görünmez.
 * Logo işareti (koyu yuvarlak kare + yeşil kare, `brand.tsx` Wordmark) "nefes alır".
 * Bağlı olduğu sürece üstteki Edge çizgisi bitmez (`YuklemeIsareti`).
 */
export default function UygulamaYukleniyor() {
  return (
    <div role="status" aria-busy="true" className="ie-yukleme px-4 py-6 lg:px-7 lg:py-[22px]">
      <YuklemeIsareti />
      <span className="sr-only">Yükleniyor</span>
      <div aria-hidden className="flex justify-center pt-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-surface-dark">
          <span className="ie-nefes h-4 w-4 rounded-[4px] bg-up" />
        </span>
      </div>
      <div aria-hidden className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[120px] rounded-[20px] border border-hairline bg-fill/70" />
        ))}
      </div>
    </div>
  );
}
