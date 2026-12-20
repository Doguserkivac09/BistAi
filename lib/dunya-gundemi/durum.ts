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

/** `gkg_dosya`: en az bir GKG dosyası indirilemedi / MD5 uyuşmadı / zip reddedildi (V3). */
export const HATA_KODLARI = ['saklama', 'resmi_yazim', 'lastupdate', 'dosya_kaydi', 'gkg_dosya', 'gkg_yazim', 'sure', 'bayat', 'aday_kume', 'beklenmeyen', 'bilinmeyen'] as const
export type HataKodu = (typeof HATA_KODLARI)[number]

export interface ResmiAkisDurumu {
  durum: ResmiDurumKodu
  http: number | null
  oge: number
  saklanan: number
  /** Ayrıştırılamayan, izinli alan dışına link veren ya da şimdi + 1 saatten ileri tarihli öğe sayısı. */
  hatali: number
  ardisik_hata: number
}

/**
 * Koşu içi sayaçlar (0'dan başlar). `kuyruga_alinan` yalnız GDELT, `resmi_kuyruga_alinan` yalnız resmi akış (V4).
 * `satir_red`: toplu yazım reddedilince tek tek denenip yine reddedilen satır (V5).
 */
const SAYAC_ANAHTARLARI = [
  'dosya_islenen', 'dosya_bekleyen', 'dosya_kacirilan', 'md5_dogrulanan', 'md5_uyusmaz', 'zip_red', 'dosya_hata',
  'satir', 'alan_hatali', 'gecersiz_url', 'yasakli', 'ilgili_tema', 'taninmamis', 'taninmis', 'saklanan',
  'kuyruga_alinan', 'resmi_kuyruga_alinan', 'satir_red', 'bayat',
] as const
/**
 * Anlık ölçümler: ölçülemezse (aşama hata verdi ya da hiç çalışmadı) null — 0 yazılmaz (V1). `kuyruk`: AI kuyruğunda
 * bekleyen, metni olan satır (GDELT + resmi; BM-1). `aday_kume_7g_resmi`: yalnız resmi kaynaklarla aday küme.
 */
const OLCUM_ANAHTARLARI = ['kuyruk', 'aday_kume_7g', 'aday_kume_7g_resmi'] as const
export type GkgSayaclari = Record<(typeof SAYAC_ANAHTARLARI)[number], number> & Record<(typeof OLCUM_ANAHTARLARI)[number], number | null>

export function bosGkgSayaclari(): GkgSayaclari {
  return {
    ...Object.fromEntries(SAYAC_ANAHTARLARI.map((k) => [k, 0])),
    ...Object.fromEntries(OLCUM_ANAHTARLARI.map((k) => [k, null])),
  } as GkgSayaclari
}

export interface KaynakDurumu {
  resmi: Partial<Record<string, ResmiAkisDurumu>>
  gkg: GkgSayaclari
  lastupdate: LastupdateKodu
  hata_kodlari: HataKodu[]
  /** En az bir kaynaktan (resmi akış `tamam` ya da ≥1 GKG dosyası işlendi) veri alındı mı; tazelik yalnız bununla ilerler. */
  veri_alindi: boolean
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
      hatali: sayi(r.hatali),
      ardisik_hata: sayi(r.ardisik_hata),
    }
  }
  const gkg = bosGkgSayaclari()
  const ham = girdi.gkg as Record<string, unknown>
  for (const k of SAYAC_ANAHTARLARI) gkg[k] = sayi(ham[k])
  for (const k of OLCUM_ANAHTARLARI) gkg[k] = ham[k] === null || ham[k] === undefined ? null : sayi(ham[k])
  const lastupdate = (LASTUPDATE_KODLARI as readonly string[]).includes(girdi.lastupdate) ? girdi.lastupdate : 'hata'
  const hata_kodlari = [...new Set(girdi.hata_kodlari.map((h) => kod(h, HATA_KODLARI)))]
  return { resmi, gkg, lastupdate, hata_kodlari, veri_alindi: girdi.veri_alindi === true }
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
