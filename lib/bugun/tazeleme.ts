/**
 * Açık sekmede Bugün verisini tazeleme (Faz A0, D41) — saf, istemci güvenli; DOM'a bağımlı değil (test sahte olay
 * hedefiyle çalışır). Kök neden: `BugunScreen` veriyi yalnız ilk yüklemede çekiyordu; saat her dakika ilerliyor,
 * veri ilk açılıştaki günde kalıyordu. Mobil Safari/PWA bfcache'ten dönüşte de istek atılmıyordu.
 * DÜZELT turu: hiç gizlenmeyen masaüstü sekmesi de tazelenir (saat tiki + `focus`); çekim döngüsü `tazelemeCekici`de.
 * Test: lib/__tests__/bugun-zaman-a0.test.ts, lib/__tests__/bugun-zaman-a0-duzelt.test.ts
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
 * `visibilitychange` → görünür, `pageshow` (persisted, bfcache dönüşü), pencere `focus` olaylarında ve `aralik`
 * tikinde (yalnız sekme görünürken; gizli sekme arka planda istek atmaz) `yenidenCekilmeli` doğruysa `yukle()`
 * çağırır. `sonCekim` son BAŞARILI çekimin anını verir. `aralik(f)` periyodik `f` kurar ve durdurucu döndürür
 * (BugunScreen'de 60 sn'lik saat aralığı). Dönen fonksiyon dinleyicileri ve aralığı kaldırır.
 */
export function gorunurlukTazeleyici({ belge, pencere, simdi, sonCekim, yukle, aralik }: {
  belge: OlayHedefi & { visibilityState: string }
  pencere: OlayHedefi
  simdi: () => number
  sonCekim: () => number | null
  yukle: () => void
  aralik?: (f: () => void) => () => void
}): () => void {
  const dene = () => { if (yenidenCekilmeli(sonCekim(), simdi())) yukle() }
  const gorunurluk = () => { if (belge.visibilityState === 'visible') dene() }
  const sayfa = (e: Event) => { if ((e as Event & { persisted?: boolean }).persisted) dene() }
  belge.addEventListener('visibilitychange', gorunurluk)
  pencere.addEventListener('pageshow', sayfa)
  pencere.addEventListener('focus', dene)
  const araligiDurdur = aralik ? aralik(gorunurluk) : null
  return () => {
    belge.removeEventListener('visibilitychange', gorunurluk)
    pencere.removeEventListener('pageshow', sayfa)
    pencere.removeEventListener('focus', dene)
    araligiDurdur?.()
  }
}

/** Başarısız çekimden sonra yeniden denemeden önce beklenecek süre (her olayda 503'e tekrar vurulmasın). */
export const HATA_BEKLEME_MS = 60_000

/**
 * Bugün'ün çekim döngüsü (eski `genelYukle` durumu): tek uçuş (çekim sürerken yeni istek yok), `sonCekim` YALNIZ
 * başarıda güncellenir, başarısız çekimden sonra `HATA_BEKLEME_MS` dolmadan `gerekirseYukle` denemez. `cek()`
 * başarıyı döndürür; hatayı kendisi kaydeder (reddederse başarısız sayılır). `yukle()` koşulsuz ilk çekimdir.
 */
export function tazelemeCekici({ simdi, cek }: { simdi: () => number; cek: () => Promise<boolean> }) {
  let sonCekim: number | null = null
  let sonHata: number | null = null
  let ucusta = false
  const yukle = (): Promise<void> | null => {
    if (ucusta) return null
    ucusta = true
    return cek()
      .then((ok) => ok, () => false)
      .then((ok) => {
        if (ok) { sonCekim = simdi(); sonHata = null } else sonHata = simdi()
        ucusta = false
      })
  }
  const gerekirseYukle = (): Promise<void> | null => {
    const t = simdi()
    if (sonHata != null && t >= sonHata && t - sonHata < HATA_BEKLEME_MS) return null
    return yenidenCekilmeli(sonCekim, t) ? yukle() : null
  }
  return { yukle, gerekirseYukle, sonCekim: () => sonCekim }
}
