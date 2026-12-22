/**
 * Resmi kayıt penceresinin ekran metinleri (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B3a). Pencere sabit
 * gün sayısından değil, okunan satırların en eski kaydından yazılır; satır sınırı dolduysa "son N resmi kayıt" denir.
 * Saf; istemci bileşenleri içe aktarır.
 */

export interface PencereSiniri { kayit: number; enEski: string }

const UZUN = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })

/** "24 Kasım 2026" (İstanbul saatiyle). */
export const uzunTarih = (iso: string) => UZUN.format(new Date(iso))

/** Sayının sonuna gelen ayrılma eki (-dan/-den/-tan/-ten), okunuşun son hecesine göre. */
export function ayrilmaEki(n: number): string {
  const birler = ['', 'den', 'den', 'ten', 'ten', 'ten', 'dan', 'den', 'den', 'dan']
  const onlar = ['', 'dan', 'den', 'dan', 'tan', 'den', 'tan', 'ten', 'den', 'dan']
  const m = Math.abs(Math.trunc(n))
  if (m % 10) return birler[m % 10]
  if (m % 100) return onlar[(m % 100) / 10]
  if (m % 1000) return 'den' // yüz
  return m === 0 ? 'dan' : 'den' // bin
}

/** "24 Kasım 2026'dan". */
export function uzunTarihten(iso: string): string {
  const yil = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(iso)))
  return `${uzunTarih(iso)}'${ayrilmaEki(yil)}`
}

/** Liste başlığındaki pencere: "24 Kasım 2026'dan bu yana kaydedilen yayınlar" ya da sınır dolduysa "son N resmi kayıt (…)". */
export function pencereBasligi(enEski: string | null, sinir: PencereSiniri | null): string {
  if (sinir) return `son ${sinir.kayit} resmi kayıt (en eski ${uzunTarih(sinir.enEski)})`
  return enEski ? `${uzunTarihten(enEski)} bu yana kaydedilen yayınlar` : 'kayıtlı resmi yayın yok'
}

/** "Fed ve ECB para politikası kararları" kademesi boşken. */
export function kararYokMetni(enEski: string | null, sinir: PencereSiniri | null): string {
  if (sinir) return `son ${sinir.kayit} resmi kayıtta Fed/ECB kararı yok`
  return enEski ? `${uzunTarihten(enEski)} bu yana kaydedilen yayınlarda Fed/ECB kararı yok` : 'kayıtlı resmi yayın yok'
}

/** Yayın kaç tam gün önce (istemcide, ekranın saatinden); 1 günden yeniyse null. */
export function gunOnce(zaman: string, simdiMs: number): number | null {
  const g = Math.floor((simdiMs - Date.parse(zaman)) / 86_400_000)
  return Number.isFinite(g) && g >= 1 ? g : null
}
