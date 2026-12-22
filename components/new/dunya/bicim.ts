/** Dünya Gündemi ekranı — tarih biçimi ve durum kodlarının Türkçe karşılıkları (saf). */

const TARIH = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
const GUN = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })

export const tarihSaat = (iso: string) => TARIH.format(new Date(iso))
export const tarihGun = (iso: string) => GUN.format(new Date(iso))

export const DURUM_METNI: Record<string, string> = {
  http: 'HTTP hatası',
  bos: 'boş yanıt',
  eski: 'son 365 günde yeni öğe yok',
  zaman_asimi: 'zaman aşımı',
  ag: 'bağlantı hatası',
  boyut: 'boyut sınırı aşıldı',
  devre_kesik: 'art arda hata, geçici olarak denenmiyor',
  hata: 'alınamadı',
  bicim: 'beklenmeyen biçim',
  dosya_hata: 'bazı dosyalar alınamadı',
  yazim: 'bazı haberler kaydedilemedi',
  bilinmeyen: 'bilinmeyen durum',
}
