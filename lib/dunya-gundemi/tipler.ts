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
  /** Gizli AI girdisi; anon'a GRANT edilmez, 30 gün sonra NULL'lanır. */
  baslik_ai_girdisi: string
  /** Yalnız resmi akışta dolu (CHECK). */
  baslik_gosterilir: string | null
}
