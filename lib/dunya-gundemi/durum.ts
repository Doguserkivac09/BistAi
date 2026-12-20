/**
 * `dunya_kosular.kaynak_durumu` yazıcısı (spec "kaynak_durumu sayaçları"): yalnız sabit kodlar ve sayılar; serbest
 * metin (hata mesajı, URL, başlık) yok. Bu sütun anon'a açıktır (ekran tazelik ve sayaçları buradan okur).
 * Ayrıca devre kesici (D18) ve kilit sonucu sınıflaması (YM4).
 */
import { RESMI_AKISLAR } from './resmi-akislar'

export const RESMI_DURUM_KODLARI = ['tamam', 'bos', 'eski', 'http', 'zaman_asimi', 'ag', 'boyut', 'devre_kesik', 'bilinmeyen'] as const
export type ResmiDurumKodu = (typeof RESMI_DURUM_KODLARI)[number]

export const LASTUPDATE_KODLARI = ['tamam', 'hata', 'bicim', 'denenmedi'] as const
export type LastupdateKodu = (typeof LASTUPDATE_KODLARI)[number]

export const HATA_KODLARI = ['saklama', 'resmi_yazim', 'lastupdate', 'dosya_kaydi', 'gkg_yazim', 'sure', 'bayat', 'aday_kume', 'beklenmeyen', 'bilinmeyen'] as const
export type HataKodu = (typeof HATA_KODLARI)[number]

export interface ResmiAkisDurumu {
  durum: ResmiDurumKodu
  http: number | null
  oge: number
  saklanan: number
  ardisik_hata: number
}

const GKG_ANAHTARLARI = [
  'dosya_islenen', 'dosya_bekleyen', 'dosya_kacirilan', 'md5_dogrulanan', 'md5_uyusmaz', 'zip_red', 'dosya_hata',
  'satir', 'alan_hatali', 'gecersiz_url', 'yasakli', 'ilgili_tema', 'taninmamis', 'taninmis', 'saklanan',
  'kuyruga_alinan', 'bayat', 'kuyruk', 'aday_kume_7g',
] as const
export type GkgSayaclari = Record<(typeof GKG_ANAHTARLARI)[number], number>

export function bosGkgSayaclari(): GkgSayaclari {
  return Object.fromEntries(GKG_ANAHTARLARI.map((k) => [k, 0])) as GkgSayaclari
}

export interface KaynakDurumu {
  resmi: Partial<Record<string, ResmiAkisDurumu>>
  gkg: GkgSayaclari
  lastupdate: LastupdateKodu
  hata_kodlari: HataKodu[]
}

const RESMI_KIMLIKLER = RESMI_AKISLAR.map((a) => a.kimlik)

function sayi(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0
}
function kod<T extends string>(v: unknown, kume: readonly T[]): T {
  return (kume as readonly string[]).includes(v as string) ? (v as T) : ('bilinmeyen' as T)
}

/** Girdiden yalnız izinli anahtarları, sayıları ve sabit kodları kopyalar. */
export function kaynakDurumuYaz(girdi: KaynakDurumu): KaynakDurumu {
  const resmi: KaynakDurumu['resmi'] = {}
  for (const k of RESMI_KIMLIKLER) {
    const r = girdi.resmi[k]
    if (!r) continue
    resmi[k] = {
      durum: kod(r.durum, RESMI_DURUM_KODLARI),
      http: typeof r.http === 'number' && Number.isInteger(r.http) && r.http >= 100 && r.http <= 599 ? r.http : null,
      oge: sayi(r.oge),
      saklanan: sayi(r.saklanan),
      ardisik_hata: sayi(r.ardisik_hata),
    }
  }
  const gkg = bosGkgSayaclari()
  for (const k of GKG_ANAHTARLARI) gkg[k] = sayi((girdi.gkg as Record<string, unknown>)[k])
  const lastupdate = (LASTUPDATE_KODLARI as readonly string[]).includes(girdi.lastupdate) ? girdi.lastupdate : 'hata'
  const hata_kodlari = [...new Set(girdi.hata_kodlari.map((h) => kod(h, HATA_KODLARI)))]
  return { resmi, gkg, lastupdate, hata_kodlari }
}

/** Devre kesici (D18): 3 ardışık hatadan sonra iki koşu atlanır, üçüncüde yeniden denenir (günde ~1 deneme). */
export function devreKesikMi(ardisikHata: number): boolean {
  return ardisikHata >= 3 && (ardisikHata - 3) % 3 !== 2
}

/** Kilit insert'inin sonucu: yalnız benzersizlik ihlali (23505) "koşuyu atla"dır; diğer her hata başarısızlıktır. */
export function kilitSonucu(hata: { code?: string } | null): 'alindi' | 'mesgul' | 'hata' {
  if (!hata) return 'alindi'
  return hata.code === '23505' ? 'mesgul' : 'hata'
}
