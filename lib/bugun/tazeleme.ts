/**
 * Açık sekmede Bugün verisini tazeleme (Faz A0, D41) — saf, istemci güvenli; DOM'a bağımlı değil (test sahte olay
 * hedefiyle çalışır). Kök neden: `BugunScreen` veriyi yalnız ilk yüklemede çekiyordu; saat her dakika ilerliyor,
 * veri ilk açılıştaki günde kalıyordu. Mobil Safari/PWA bfcache'ten dönüşte de istek atılmıyordu.
 * Test: lib/__tests__/bugun-zaman-a0.test.ts
 */

/** Son başarılı çekimden bu kadar süre geçtiyse görünür olma / bfcache dönüşünde yeniden çekilir. */
export const YENIDEN_CEKME_ESIGI_MS = 10 * 60_000

/**
 * Yeniden çekilmeli mi? Hiç başarılı çekim yoksa ya da yaş ölçülemiyorsa (saat geri gitmiş) evet — yaşı
 * bilinmeyen veri taze sayılmaz; aksi hâlde yaş eşikten büyükse.
 */
export function yenidenCekilmeli(sonCekim: number | null, an: number): boolean {
  if (sonCekim == null || !Number.isFinite(sonCekim)) return true
  const yas = an - sonCekim
  return yas < 0 || yas > YENIDEN_CEKME_ESIGI_MS
}

interface OlayHedefi {
  addEventListener(tur: string, f: (e: Event) => void): void
  removeEventListener(tur: string, f: (e: Event) => void): void
}

/**
 * `visibilitychange` → görünür ve `pageshow` (persisted, bfcache dönüşü) olaylarında `yenidenCekilmeli` doğruysa
 * `yukle()` çağırır. `sonCekim` son BAŞARILI çekimin anını verir (başarısız çekim sayacı sıfırlamaz; sonraki dönüşte
 * yeniden denenir). Dönen fonksiyon dinleyicileri kaldırır.
 */
export function gorunurlukTazeleyici({ belge, pencere, simdi, sonCekim, yukle }: {
  belge: OlayHedefi & { visibilityState: string }
  pencere: OlayHedefi
  simdi: () => number
  sonCekim: () => number | null
  yukle: () => void
}): () => void {
  const dene = () => { if (yenidenCekilmeli(sonCekim(), simdi())) yukle() }
  const gorunurluk = () => { if (belge.visibilityState === 'visible') dene() }
  const sayfa = (e: Event) => { if ((e as Event & { persisted?: boolean }).persisted) dene() }
  belge.addEventListener('visibilitychange', gorunurluk)
  pencere.addEventListener('pageshow', sayfa)
  return () => {
    belge.removeEventListener('visibilitychange', gorunurluk)
    pencere.removeEventListener('pageshow', sayfa)
  }
}
