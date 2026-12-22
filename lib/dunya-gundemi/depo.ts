/**
 * `topla` için Supabase deposu (service-role; yalnız cron). Her supabase-js yazımında `{error}` kontrol edilir ve
 * `DepoHatasi` fırlatılır (M4); hata mesajı (iç ayrıntı) taşınmaz, yalnız tablo + Postgres kodu.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

import { msDamga, type DosyaKaydi } from './damga'
import { kilitSonucu, type KaynakDurumu } from './durum'
import type { AdayHaber } from './kimlik'
import type { BekleyenHaber } from './kuyruk'
import type { SaklamaAdayi, SaklamaSinirlari } from './saklama'
import type { HaberKaydi } from './tipler'
import type { DosyaSatiri, KosuDurumu, ToplaDepo } from './topla'

export class DepoHatasi extends Error {
  constructor(public readonly tablo: string, public readonly kod: string) {
    super(`depo hatası: ${tablo} (${kod})`)
    this.name = 'DepoHatasi'
  }
}

type SbHata = { code?: string } | null

function denetle(tablo: string, error: SbHata): void {
  if (error) throw new DepoHatasi(tablo, error.code ?? 'bilinmeyen')
}

const PARCA = 200
const SAYFA = 1000
const SAYFA_TAVANI = 10

function parcala<T>(dizi: T[], n = PARCA): T[][] {
  const out: T[][] = []
  for (let i = 0; i < dizi.length; i += n) out.push(dizi.slice(i, i + n))
  return out
}

const GUN_MS = 24 * 3600_000

export function supabaseToplaDepo(sb: SupabaseClient, maxDurationSn: number): ToplaDepo {
  /**
   * 1000 satır tavanını aşan okumalar için sayfalama (en çok 10 sayfa). `tavandaHata`: 10 sayfanın hepsi doluysa okuma
   * eksik olabilir → `DepoHatasi('sayfa_tavani')` (ölçüm eksik sayıyla yazılmasın; çağıran aşama null bırakır).
   */
  async function sayfali<T>(
    tablo: string, kur: (bas: number, son: number) => PromiseLike<{ data: T[] | null; error: SbHata }>, tavandaHata = false,
  ): Promise<T[]> {
    const tum: T[] = []
    for (let s = 0; s < SAYFA_TAVANI; s++) {
      const { data, error } = await kur(s * SAYFA, s * SAYFA + SAYFA - 1)
      denetle(tablo, error)
      tum.push(...(data ?? []))
      if (!data || data.length < SAYFA) return tum
    }
    if (tavandaHata) throw new DepoHatasi(tablo, 'sayfa_tavani')
    return tum
  }

  return {
    async kilitAl(simdi) {
      const sinir = new Date(simdi.getTime() - maxDurationSn * 1000).toISOString()
      const kapat = await sb
        .from('dunya_kosular')
        .update({ durum: 'basarisiz', bitis: simdi.toISOString(), hata_ozeti: 'yarim_kaldi' })
        .eq('parca', 'topla')
        .eq('durum', 'calisiyor')
        .lt('baslangic', sinir)
      if (kapat.error) {
        console.error('[dunya-gundemi] yarım koşu kapatılamadı', kapat.error.code ?? 'bilinmeyen')
        return { durum: 'hata' }
      }
      const { data, error } = await sb
        .from('dunya_kosular')
        .insert({ parca: 'topla', durum: 'calisiyor', baslangic: simdi.toISOString() })
        .select('id')
        .single()
      const sonuc = kilitSonucu(error)
      if (sonuc === 'alindi') return { durum: 'alindi', kosuId: (data as { id: string }).id }
      if (sonuc === 'hata') console.error('[dunya-gundemi] kilit alınamadı', error?.code ?? 'bilinmeyen')
      return { durum: sonuc }
    },

    async kosuBitir(kosuId: string, durum: KosuDurumu, kaynakDurumu: KaynakDurumu, hataOzeti: string | null) {
      const { error } = await sb
        .from('dunya_kosular')
        .update({ durum, bitis: new Date().toISOString(), kaynak_durumu: kaynakDurumu, hata_ozeti: hataOzeti })
        .eq('id', kosuId)
      denetle('dunya_kosular', error)
    },

    async sonResmiDurumu() {
      const { data, error } = await sb
        .from('dunya_kosular')
        .select('kaynak_durumu')
        .eq('parca', 'topla')
        .in('durum', ['tam', 'kismi', 'basarisiz'])
        .not('kaynak_durumu', 'is', null)
        .order('baslangic', { ascending: false })
        .limit(1)
      denetle('dunya_kosular', error)
      const kd = (data as { kaynak_durumu: KaynakDurumu | null }[] | null)?.[0]?.kaynak_durumu
      return kd?.resmi ?? null
    },

    async ilkKosuBaslangic() {
      const { data, error } = await sb
        .from('dunya_kosular')
        .select('baslangic')
        .eq('parca', 'topla')
        .order('baslangic', { ascending: true })
        .limit(1)
      denetle('dunya_kosular', error)
      return ((data ?? []) as { baslangic: string }[])[0]?.baslangic ?? null
    },

    async saklamaAdaylari(sinirlar: SaklamaSinirlari): Promise<SaklamaAdayi[]> {
      // İki ayrı sorgu (piyasa spec B3a rev.3, D-S1): GDELT/yayıncı 30 gün, resmi 365 gün; her biri kendi 2000'lik
      // penceresiyle — biri diğerinin temizliğini kısaltmasın. Sınırlar tek `.or()` içinde birleştirilmez (aşağıdaki
      // `.or()` ile çakışır). Mevcut (kaynak_turu, haber_zamani) dizini yeterli; migration yok.
      // Yalnız başlığı duran satırlar (V6): bağlı olup başlığı zaten NULL'lanmış satırlar 2000'lik pencereyi
      // doldurup temizliği kilitlemesin. Bağsız + başlığı NULL satır oluşmaz (başlık yalnız bağlıyken NULL'lanır;
      // Faz 1b'de bağ silinirse ayrıca ele alınmalı).
      type Aday = { id: string; haber_zamani: string; baslik_ai_girdisi: string | null }
      const oku = async (resmi: boolean): Promise<Aday[]> => {
        const q = sb.from('dunya_haberleri').select('id, haber_zamani, baslik_ai_girdisi')
        const { data, error } = await (resmi ? q.eq('kaynak_turu', 'resmi') : q.neq('kaynak_turu', 'resmi'))
          .lt('haber_zamani', resmi ? sinirlar.resmi : sinirlar.diger)
          // Başlığı duran satırlar + hikâyeye atanmamış (islem_sonucu ≠ atandi) satırlar. Şartı okunamayan yayının
          // metinsiz satırları da (BM-1) böylece silinir; bağlı + NULL'lanmış satırlar pencereyi doldurmaz (V6).
          .or('baslik_ai_girdisi.not.is.null,islem_sonucu.is.null,islem_sonucu.neq.atandi')
          .order('haber_zamani', { ascending: true })
          .limit(2000)
        denetle('dunya_haberleri', error)
        return (data ?? []) as Aday[]
      }
      const satirlar = [...(await oku(false)).map((s) => ({ ...s, resmi: false })), ...(await oku(true)).map((s) => ({ ...s, resmi: true }))]
      const bagli = new Set<string>()
      for (const p of parcala(satirlar.map((s) => s.id))) {
        const r = await sb.from('dunya_hikaye_haberleri').select('haber_id').in('haber_id', p)
        denetle('dunya_hikaye_haberleri', r.error)
        for (const x of (r.data ?? []) as { haber_id: string }[]) bagli.add(x.haber_id)
      }
      return satirlar.map((s) => ({ id: s.id, haber_zamani: s.haber_zamani, bagli: bagli.has(s.id), baslik_var: s.baslik_ai_girdisi !== null, resmi: s.resmi }))
    },

    async haberleriSil(ids) {
      for (const p of parcala(ids)) {
        const { error } = await sb.from('dunya_haberleri').delete().in('id', p)
        denetle('dunya_haberleri', error)
      }
    },

    async basliklariNullla(ids) {
      for (const p of parcala(ids)) {
        const { error } = await sb.from('dunya_haberleri').update({ baslik_ai_girdisi: null }).in('id', p)
        denetle('dunya_haberleri', error)
      }
    },

    async eskiKayitlariSil(simdi) {
      const t = simdi.getTime()
      const d = await sb.from('dunya_gkg_dosyalari').delete().lt('damga', msDamga(t - 30 * GUN_MS))
      denetle('dunya_gkg_dosyalari', d.error)
      const b = await sb.from('dunya_baglantilar').delete().eq('gecerli', false).lt('olusturma', new Date(t - 90 * GUN_MS).toISOString())
      denetle('dunya_baglantilar', b.error)
      const k = await sb.from('dunya_kosular').delete().neq('durum', 'calisiyor').lt('baslangic', new Date(t - 180 * GUN_MS).toISOString())
      denetle('dunya_kosular', k.error)
    },

    async haberEkle(kayitlar: HaberKaydi[]) {
      const { data, error } = await sb
        .from('dunya_haberleri')
        .upsert(kayitlar, { onConflict: 'url', ignoreDuplicates: true })
        .select('id')
      denetle('dunya_haberleri', error)
      return (data ?? []).length
    },

    async dosyaKayitlari(damgalar: string[]) {
      const { data, error } = await sb.from('dunya_gkg_dosyalari').select('damga, durum, deneme').in('damga', damgalar)
      denetle('dunya_gkg_dosyalari', error)
      return new Map(((data ?? []) as DosyaKaydi[]).map((k) => [k.damga, k]))
    },

    async pencereOncesiBekleyenler(ilkDamga: string) {
      const { data, error } = await sb
        .from('dunya_gkg_dosyalari')
        .select('damga')
        .eq('durum', 'bekliyor')
        .lt('damga', ilkDamga)
        .limit(500)
      denetle('dunya_gkg_dosyalari', error)
      return ((data ?? []) as { damga: string }[]).map((x) => x.damga)
    },

    async pencereOncesiSonDamga(ilkDamga: string) {
      const { data, error } = await sb
        .from('dunya_gkg_dosyalari')
        .select('damga')
        .lt('damga', ilkDamga)
        .order('damga', { ascending: false })
        .limit(1)
      denetle('dunya_gkg_dosyalari', error)
      return ((data ?? []) as { damga: string }[])[0]?.damga ?? null
    },

    async dosyaYaz(satir: DosyaSatiri) {
      const { error } = await sb.from('dunya_gkg_dosyalari').upsert(satir, { onConflict: 'damga' })
      denetle('dunya_gkg_dosyalari', error)
    },

    async dosyalarYaz(satirlar: DosyaSatiri[]) {
      for (const p of parcala(satirlar)) {
        const { error } = await sb.from('dunya_gkg_dosyalari').upsert(p, { onConflict: 'damga' })
        denetle('dunya_gkg_dosyalari', error)
      }
    },

    async bekleyenHaberler(): Promise<BekleyenHaber[]> {
      return sayfali<BekleyenHaber>('dunya_haberleri', (bas, son) =>
        sb
          .from('dunya_haberleri')
          .select('id, haber_zamani, kaynak_turu')
          .is('islendi_zamani', null)
          // AI kuyruğu yalnız metni olan satırlar (resmi + şartı okunup uygun bulunan yayın; BM-1).
          .not('baslik_ai_girdisi', 'is', null)
          .order('haber_zamani', { ascending: true })
          .order('id', { ascending: true })
          .range(bas, son),
      )
    },

    async bayatYap(ids, simdi) {
      for (const p of parcala(ids)) {
        const { error } = await sb
          .from('dunya_haberleri')
          .update({ islendi_zamani: simdi.toISOString(), islem_sonucu: 'bayat' })
          .in('id', p)
        denetle('dunya_haberleri', error)
      }
    },

    async adayHaberleri(sinceIso: string): Promise<AdayHaber[]> {
      // BM-1: başlık metni okunmaz; topla anında türetilen varlık grupları. GDELT ve resmi birlikte (ayrı ölçülür).
      const satirlar = await sayfali<{ alan_adi: string; yayinci_kimligi: string; baslik_hash: string; varlik_gruplari: string[] | null; haber_zamani: string; kaynak_turu: 'gdelt' | 'resmi' }>(
        'dunya_haberleri',
        (bas, son) =>
          sb
            .from('dunya_haberleri')
            .select('alan_adi, yayinci_kimligi, baslik_hash, varlik_gruplari, haber_zamani, kaynak_turu')
            .gte('haber_zamani', sinceIso)
            .order('haber_zamani', { ascending: true })
            .order('id', { ascending: true })
            .range(bas, son),
        true,
      )
      return satirlar.map((s) => ({
        alanAdi: s.alan_adi, yayinciKimligi: s.yayinci_kimligi, baslikHash: s.baslik_hash,
        varlikGruplari: s.varlik_gruplari ?? [], zaman: s.haber_zamani, kaynakTuru: s.kaynak_turu,
      }))
    },
  }
}
