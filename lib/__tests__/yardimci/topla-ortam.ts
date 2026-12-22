/**
 * `topla` testleri için ortak ortam: gerçek fixture'lardan türetilen GKG zip'leri, sahte depo, sahte fetch ve saat.
 * Gerçek ağ ve DB yok.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { LASTUPDATE_URL, toplaCalistir, type DosyaSatiri, type ToplaDepo, type KosuDurumu } from '../../dunya-gundemi/topla'
import { gkgUrl, type DosyaKaydi } from '../../dunya-gundemi/damga'
import { RESMI_AKISLAR } from '../../dunya-gundemi/resmi-akislar'
import type { HaberKaydi } from '../../dunya-gundemi/tipler'
import type { KaynakDurumu } from '../../dunya-gundemi/durum'
import type { SaklamaSinirlari } from '../../dunya-gundemi/saklama'
import { zipYap } from './zip-yap'

const KOK = process.cwd()
export const GKG = readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-gkg/gkg-20satir.csv'), 'utf8').split('\n').filter(Boolean)
export const RSS: Record<string, Buffer> = {
  fed: readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-rss/fed_press.xml')),
  ecb: readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-rss/ecb_press.xml')),
  ab_komisyonu: readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-rss/ec_press.xml')),
  eia: readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-rss/eia.xml')),
}
export const L = '20261220141500'
export const SIMDI = new Date('2026-12-20T14:20:00Z')

/** Her damga için: gerçek fixture satırları + 1 saklanacak (tanınmış, ilgili) türetilmiş satır. */
export function gkgZip(damga: string, ekUrller: string[] = []): Buffer {
  const satir = (url: string, i: number) => {
    const f = GKG[5].split('\t')
    f[4] = url
    f[7] = 'ECON_DEBT;SANCTIONS;'
    f[26] = f[26].replace(/<PAGE_TITLE>[\s\S]*?<\/PAGE_TITLE>/, `<PAGE_TITLE>Sentetik: sanctions widen ${damga} ${i}</PAGE_TITLE>`)
    return f.join('\t')
  }
  const turetilen = [`https://www.tribuneindia.com/news/world/sanctions-${damga}`, ...ekUrller].map(satir)
  return zipYap([{ veri: Buffer.from([...GKG, ...turetilen].join('\n') + '\n') }])
}

export interface Haber extends HaberKaydi { id: string; islendi_zamani: string | null; islem_sonucu: string | null; bagli: boolean }

export class SahteDepo implements ToplaDepo {
  haberler = new Map<string, Haber>()
  dosyalar = new Map<string, DosyaSatiri>()
  kosular: { id: string; durum: KosuDurumu | 'calisiyor'; baslangic: string; kaynakDurumu?: KaynakDurumu; hata: string | null }[] = []
  mesgul = false
  dosyaYazHatasi: (s: DosyaSatiri) => boolean = () => false
  /** true dönerse `haberEkle` çağrısı (toplu ya da tek satır) DB hatasıyla reddedilir. */
  haberEkleHatasi: (k: HaberKaydi[]) => boolean = () => false
  bayatHatasi = false
  adayHatasi = false
  private sayac = 0

  async kilitAl(simdi: Date) {
    if (this.mesgul) return { durum: 'mesgul' as const }
    const id = `k${this.kosular.length}`
    this.kosular.push({ id, durum: 'calisiyor', baslangic: simdi.toISOString(), hata: null })
    return { durum: 'alindi' as const, kosuId: id }
  }
  async kosuBitir(id: string, durum: KosuDurumu, kaynakDurumu: KaynakDurumu, hata: string | null) {
    Object.assign(this.kosular.find((k) => k.id === id)!, { durum, kaynakDurumu, hata })
  }
  async ilkKosuBaslangic() {
    return this.kosular.map((k) => k.baslangic).sort()[0] ?? null
  }
  async sonResmiDurumu() {
    return [...this.kosular].reverse().find((k) => k.kaynakDurumu)?.kaynakDurumu?.resmi ?? null
  }
  async saklamaAdaylari(sinirlar: SaklamaSinirlari) {
    return [...this.haberler.values()]
      .filter((h) => h.haber_zamani < (h.kaynak_turu === 'resmi' ? sinirlar.resmi : sinirlar.diger))
      .map((h) => ({ id: h.id, haber_zamani: h.haber_zamani, bagli: h.bagli, baslik_var: h.baslik_ai_girdisi !== null, resmi: h.kaynak_turu === 'resmi' }))
  }
  async haberleriSil(ids: string[]) {
    for (const [u, h] of this.haberler) if (ids.includes(h.id)) this.haberler.delete(u)
  }
  async basliklariNullla(ids: string[]) {
    for (const h of this.haberler.values()) if (ids.includes(h.id)) (h as { baslik_ai_girdisi: string | null }).baslik_ai_girdisi = null
  }
  async eskiKayitlariSil() {}
  async haberEkle(kayitlar: HaberKaydi[]) {
    if (this.haberEkleHatasi(kayitlar)) throw new Error('sahte DB hatası (23514)')
    let n = 0
    for (const k of kayitlar) {
      if (this.haberler.has(k.url)) continue
      this.haberler.set(k.url, { ...k, id: `h${this.sayac++}`, islendi_zamani: null, islem_sonucu: null, bagli: false })
      n++
    }
    return n
  }
  async dosyaKayitlari(damgalar: string[]) {
    return new Map<string, DosyaKaydi>(damgalar.filter((d) => this.dosyalar.has(d)).map((d) => [d, this.dosyalar.get(d)!]))
  }
  async pencereOncesiSonDamga(ilk: string) {
    return [...this.dosyalar.keys()].filter((d) => d < ilk).sort().at(-1) ?? null
  }
  async dosyalarYaz(satirlar: DosyaSatiri[]) {
    for (const s of satirlar) await this.dosyaYaz(s)
  }
  async pencereOncesiBekleyenler(ilk: string) {
    return [...this.dosyalar.values()].filter((d) => d.damga < ilk && d.durum === 'bekliyor').map((d) => d.damga)
  }
  async dosyaYaz(s: DosyaSatiri) {
    if (this.dosyaYazHatasi(s)) throw new Error('sahte DB hatası')
    this.dosyalar.set(s.damga, s)
  }
  async bekleyenHaberler() {
    if (this.bayatHatasi) throw new Error('sahte DB hatası')
    return [...this.haberler.values()].filter((h) => !h.islendi_zamani && h.baslik_ai_girdisi !== null).map((h) => ({ id: h.id, haber_zamani: h.haber_zamani, kaynak_turu: h.kaynak_turu }))
  }
  async bayatYap(ids: string[], simdi: Date) {
    for (const h of this.haberler.values()) if (ids.includes(h.id)) Object.assign(h, { islendi_zamani: simdi.toISOString(), islem_sonucu: 'bayat' })
  }
  async adayHaberleri() {
    if (this.adayHatasi) throw new Error('sahte DB hatası')
    return [...this.haberler.values()].map((h) => ({ alanAdi: h.alan_adi, yayinciKimligi: h.yayinci_kimligi, baslikHash: h.baslik_hash, varlikGruplari: h.varlik_gruplari, zaman: h.haber_zamani, kaynakTuru: h.kaynak_turu }))
  }
  gdeltSayisi() {
    return [...this.haberler.values()].filter((h) => h.kaynak_turu === 'gdelt').length
  }
}

export interface Ortam {
  depo: SahteDepo
  cagrilar: { url: string; redirect?: RequestRedirect }[]
  saat: { t: number }
  /** damga → HTTP durumu (varsayılan 200) */
  gkgDurum: Map<string, number>
  lastupdateMetni?: string
  dosyaBasinaMs: number
  resmiOzel: Map<string, () => Response>
  /** damga → o dosyaya eklenecek ek tanınmış satır URL'leri */
  ekUrller: Map<string, string[]>
  lastupdateHata?: boolean
}

export function ortam(): Ortam {
  return { depo: new SahteDepo(), cagrilar: [], saat: { t: 0 }, gkgDurum: new Map(), dosyaBasinaMs: 100, resmiOzel: new Map(), ekUrller: new Map() }
}

export function lastupdate(): string {
  const zip = gkgZip(L)
  return `100 ${'0'.repeat(32)} http://data.gdeltproject.org/gdeltv2/${L}.export.CSV.zip\n${zip.length} ${createHash('md5').update(zip).digest('hex')} http://data.gdeltproject.org/gdeltv2/${L}.gkg.csv.zip\n`
}

export function calistir(o: Ortam, maxSureMs = 120_000) {
  const getir = (async (girdi: string | URL | Request, init?: RequestInit) => {
    const url = String(girdi)
    o.cagrilar.push({ url, redirect: init?.redirect })
    const akis = RESMI_AKISLAR.find((a) => a.url === url)
    if (akis) return o.resmiOzel.get(akis.kimlik)?.() ?? new Response(new Uint8Array(RSS[akis.kimlik]))
    if (url === LASTUPDATE_URL) return o.lastupdateHata ? new Response('x', { status: 503 }) : new Response(o.lastupdateMetni ?? lastupdate())
    const damga = /\/(\d{14})\.gkg\.csv\.zip$/.exec(url)?.[1]
    if (damga && url === gkgUrl(damga)) {
      o.saat.t += o.dosyaBasinaMs
      const durum = o.gkgDurum.get(damga) ?? 200
      return durum === 200 ? new Response(new Uint8Array(gkgZip(damga, o.ekUrller.get(damga)))) : new Response('yok', { status: durum })
    }
    throw new Error(`beklenmeyen URL ${url}`)
  }) as typeof fetch
  return toplaCalistir({ depo: o.depo, getir, saat: () => o.saat.t, simdi: () => SIMDI, maxSureMs })
}

export const gkgCagrilari = (o: Ortam) => o.cagrilar.filter((c) => c.url.endsWith('.gkg.csv.zip')).map((c) => /(\d{14})/.exec(c.url)![1])

/** L için verilen zip'i döndüren varyant. */
export function calistirZipli(o: Ortam, zip: Buffer) {
  const getir = (async (girdi: string | URL | Request) => {
    const url = String(girdi)
    const akis = RESMI_AKISLAR.find((a) => a.url === url)
    if (akis) return new Response(new Uint8Array(RSS[akis.kimlik]))
    if (url === LASTUPDATE_URL) return new Response(o.lastupdateMetni!)
    if (url === gkgUrl(L)) return new Response(new Uint8Array(zip))
    throw new Error(`beklenmeyen URL ${url}`)
  }) as typeof fetch
  return toplaCalistir({ depo: o.depo, getir, saat: () => 0, simdi: () => SIMDI, maxSureMs: 120_000 })
}

