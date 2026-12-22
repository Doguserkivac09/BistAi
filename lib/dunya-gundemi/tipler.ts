/** `dunya_haberleri` tablosuna yazılan satır (spec "Veri modeli"). `haber_kodu`, `id`, kuyruk sütunları DB'de oluşur. */
export interface HaberKaydi {
  kaynak_turu: 'gdelt' | 'resmi'
  url: string
  alan_adi: string
  yayinci_kimligi: string
  dil: string
  temalar: string[]
  ulke_kodlari: string[]
  haber_zamani: string
  gkg_damga: string | null
  baslik_hash: string
  /**
   * Gizli AI girdisi; anon'a GRANT edilmez, saklama süresi dolunca NULL'lanır (GDELT 30, resmi 365 gün; saklama.ts). Yalnız resmi akışta ve şartı okunup uygun bulunan
   * (`okundu_uygun`) yayında dolu; şartı okunamayan yayında NULL (kullanıcı kararı 2026-12-20, BM-1).
   */
  baslik_ai_girdisi: string | null
  /** Topla anında başlıktan türetilen ülke dışı varlık grupları (aday küme ölçüsü metin yerine bunu okur; gizli). */
  varlik_gruplari: string[]
  /** Yalnız resmi akışta dolu (CHECK). */
  baslik_gosterilir: string | null
}
