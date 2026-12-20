/**
 * Herkese açık okuma ucunun saf yanıt kurucusu (spec "Güvenlik yüzeyi", BM2). Girdi satırları çerezsiz anon istemciyle
 * okunur (RLS + sütun GRANT'i geçerli); yanıt yalnız aşağıda açıkça kopyalanan alanları taşır — gizli sütun gelse
 * bile yanıta geçmez (sızıntı önlemi, ENGELLEYİCİ madde 9). Faz 1a: yalnız resmi akış listesi, tazelik, sayaçlar.
 */
import type { KaynakDurumu } from './durum'
import { RESMI_AKISLAR } from './resmi-akislar'

export const HABER_SUTUNLARI = 'id,kaynak_turu,url,alan_adi,yayinci_kimligi,dil,haber_zamani,baslik_gosterilir'
export const KOSU_SUTUNLARI = 'parca,baslangic,bitis,durum,kaynak_durumu'
export const BAYAT_SAAT = 12
export const RESMI_GUN = 7

export interface HaberSatiri {
  id: string
  kaynak_turu: string
  url: string
  yayinci_kimligi: string
  haber_zamani: string
  baslik_gosterilir: string | null
}

export interface KosuSatiri {
  parca: string
  baslangic: string
  bitis: string | null
  durum: string
  kaynak_durumu: KaynakDurumu | null
}

export interface ResmiAciklama {
  id: string
  kaynak: string
  url: string | null
  baslik: string
  zaman: string
}

export interface DunyaOkumaYaniti {
  resmi: ResmiAciklama[]
  tazelik: { kaynaklar: { zaman: string | null; bayat: boolean; sonKosuBasarisiz: boolean } }
  sayaclar: {
    islenenGdelt: number; yasakli: number; taninmis: number; kuyrugaAlinan: number
    bayat: number; kacirilanDosya: number; kuyruk: number | null; adayKume7g: number | null
  }
  uyarilar: { kaynak: string; kod: string }[]
}

function guvenliUrl(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

export function okumaYaniti(haberler: HaberSatiri[], kosular: KosuSatiri[], simdi: Date): DunyaOkumaYaniti {
  const t = simdi.getTime()
  const resmi = haberler
    .filter((h) => h.kaynak_turu === 'resmi' && h.baslik_gosterilir && Date.parse(h.haber_zamani) >= t - RESMI_GUN * 24 * 3600_000)
    .sort((a, b) => Date.parse(b.haber_zamani) - Date.parse(a.haber_zamani))
    .slice(0, 60)
    .map((h) => ({
      id: h.id,
      kaynak: RESMI_AKISLAR.find((a) => a.kimlik === h.yayinci_kimligi)?.ad ?? h.yayinci_kimligi,
      url: guvenliUrl(h.url),
      baslik: h.baslik_gosterilir as string,
      zaman: h.haber_zamani,
    }))

  const topla = kosular
    .filter((k) => k.parca === 'topla' && k.durum !== 'calisiyor')
    .sort((a, b) => Date.parse(b.baslangic) - Date.parse(a.baslangic))
  const sonBasarili = topla.find((k) => (k.durum === 'tam' || k.durum === 'kismi') && k.bitis)
  const zaman = sonBasarili?.bitis ?? null
  const kaynaklar = {
    zaman,
    bayat: zaman === null || t - Date.parse(zaman) > BAYAT_SAAT * 3600_000,
    sonKosuBasarisiz: topla[0]?.durum === 'basarisiz',
  }

  const durumlu = topla.filter((k) => k.kaynak_durumu)
  const son24 = durumlu.filter((k) => Date.parse(k.baslangic) >= t - 24 * 3600_000)
  const topla24 = (f: (g: KaynakDurumu['gkg']) => number) => son24.reduce((s, k) => s + (f(k.kaynak_durumu!.gkg) || 0), 0)
  const sonDurum = durumlu[0]?.kaynak_durumu ?? null
  const sayaclar = {
    islenenGdelt: topla24((g) => g.satir),
    yasakli: topla24((g) => g.yasakli),
    taninmis: topla24((g) => g.taninmis),
    kuyrugaAlinan: topla24((g) => g.kuyruga_alinan),
    bayat: topla24((g) => g.bayat),
    kacirilanDosya: topla24((g) => g.dosya_kacirilan),
    kuyruk: sonDurum ? sonDurum.gkg.kuyruk : null,
    adayKume7g: sonDurum ? sonDurum.gkg.aday_kume_7g : null,
  }

  const uyarilar: DunyaOkumaYaniti['uyarilar'] = []
  if (sonDurum) {
    for (const a of RESMI_AKISLAR) {
      const r = sonDurum.resmi[a.kimlik]
      if (r && r.durum !== 'tamam') uyarilar.push({ kaynak: a.ad, kod: r.durum })
    }
    if (sonDurum.lastupdate !== 'tamam') uyarilar.push({ kaynak: 'GDELT dosya listesi', kod: sonDurum.lastupdate })
  }
  return { resmi, tazelik: { kaynaklar }, sayaclar, uyarilar }
}
