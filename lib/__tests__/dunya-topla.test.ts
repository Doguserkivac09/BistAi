/**
 * Dünya Gündemi — `topla` akışı (kabul 9, 15, 16; "1. topla"). Sahte depo, sahte fetch ve sahte saatle; gerçek ağ yok.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { LASTUPDATE_URL, toplaCalistir, type DosyaSatiri, type ToplaDepo, type KosuDurumu } from '../dunya-gundemi/topla'
import { damgaKaydir, gkgUrl, pencere, type DosyaKaydi } from '../dunya-gundemi/damga'
import { RESMI_AKISLAR } from '../dunya-gundemi/resmi-akislar'
import type { HaberKaydi } from '../dunya-gundemi/tipler'
import type { KaynakDurumu } from '../dunya-gundemi/durum'
import { zipYap } from './yardimci/zip-yap'

const KOK = process.cwd()
const GKG = readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-gkg/gkg-20satir.csv'), 'utf8').split('\n').filter(Boolean)
const RSS: Record<string, Buffer> = {
  fed: readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-rss/fed_press.xml')),
  ecb: readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-rss/ecb_press.xml')),
  ab_komisyonu: readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-rss/ec_press.xml')),
  eia: readFileSync(join(KOK, 'lib/__tests__/fixtures/dunya-rss/eia.xml')),
}
const L = '20261220141500'
const SIMDI = new Date('2026-12-20T14:20:00Z')

/** Her damga için: gerçek fixture satırları + 1 saklanacak (tanınmış, ilgili) türetilmiş satır. */
function gkgZip(damga: string): Buffer {
  const f = GKG[5].split('\t')
  f[4] = `https://www.tribuneindia.com/news/world/sanctions-${damga}`
  f[7] = 'ECON_DEBT;SANCTIONS;'
  f[26] = f[26].replace(/<PAGE_TITLE>[\s\S]*?<\/PAGE_TITLE>/, `<PAGE_TITLE>Sentetik: sanctions widen ${damga}</PAGE_TITLE>`)
  return zipYap([{ veri: Buffer.from([...GKG, f.join('\t')].join('\n') + '\n') }])
}

interface Haber extends HaberKaydi { id: string; islendi_zamani: string | null; islem_sonucu: string | null; bagli: boolean }

class SahteDepo implements ToplaDepo {
  haberler = new Map<string, Haber>()
  dosyalar = new Map<string, DosyaSatiri>()
  kosular: { id: string; durum: KosuDurumu | 'calisiyor'; kaynakDurumu?: KaynakDurumu; hata: string | null }[] = []
  mesgul = false
  dosyaYazHatasi: (s: DosyaSatiri) => boolean = () => false
  private sayac = 0

  async kilitAl() {
    if (this.mesgul) return { durum: 'mesgul' as const }
    const id = `k${this.kosular.length}`
    this.kosular.push({ id, durum: 'calisiyor', hata: null })
    return { durum: 'alindi' as const, kosuId: id }
  }
  async kosuBitir(id: string, durum: KosuDurumu, kaynakDurumu: KaynakDurumu, hata: string | null) {
    Object.assign(this.kosular.find((k) => k.id === id)!, { durum, kaynakDurumu, hata })
  }
  async sonResmiDurumu() {
    return [...this.kosular].reverse().find((k) => k.kaynakDurumu)?.kaynakDurumu?.resmi ?? null
  }
  async saklamaAdaylari(sinir: string) {
    return [...this.haberler.values()].filter((h) => h.haber_zamani < sinir).map((h) => ({ id: h.id, haber_zamani: h.haber_zamani, bagli: h.bagli, baslik_var: h.baslik_ai_girdisi !== null }))
  }
  async haberleriSil(ids: string[]) {
    for (const [u, h] of this.haberler) if (ids.includes(h.id)) this.haberler.delete(u)
  }
  async basliklariNullla(ids: string[]) {
    for (const h of this.haberler.values()) if (ids.includes(h.id)) (h as { baslik_ai_girdisi: string | null }).baslik_ai_girdisi = null
  }
  async eskiKayitlariSil() {}
  async haberEkle(kayitlar: HaberKaydi[]) {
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
  async pencereOncesiBekleyenler(ilk: string) {
    return [...this.dosyalar.values()].filter((d) => d.damga < ilk && d.durum === 'bekliyor').map((d) => d.damga)
  }
  async dosyaYaz(s: DosyaSatiri) {
    if (this.dosyaYazHatasi(s)) throw new Error('sahte DB hatası')
    this.dosyalar.set(s.damga, s)
  }
  async bekleyenHaberler() {
    return [...this.haberler.values()].filter((h) => !h.islendi_zamani).map((h) => ({ id: h.id, haber_zamani: h.haber_zamani }))
  }
  async bayatYap(ids: string[], simdi: Date) {
    for (const h of this.haberler.values()) if (ids.includes(h.id)) Object.assign(h, { islendi_zamani: simdi.toISOString(), islem_sonucu: 'bayat' })
  }
  async adayHaberleri() {
    return [...this.haberler.values()].filter((h) => h.kaynak_turu === 'gdelt' && h.baslik_ai_girdisi).map((h) => ({ alanAdi: h.alan_adi, yayinciKimligi: h.yayinci_kimligi, baslikHash: h.baslik_hash, baslik: h.baslik_ai_girdisi!, zaman: h.haber_zamani }))
  }
  gdeltSayisi() {
    return [...this.haberler.values()].filter((h) => h.kaynak_turu === 'gdelt').length
  }
}

interface Ortam {
  depo: SahteDepo
  cagrilar: { url: string; redirect?: RequestRedirect }[]
  saat: { t: number }
  /** damga → HTTP durumu (varsayılan 200) */
  gkgDurum: Map<string, number>
  lastupdateMetni?: string
  dosyaBasinaMs: number
  resmiOzel: Map<string, () => Response>
}

function ortam(): Ortam {
  return { depo: new SahteDepo(), cagrilar: [], saat: { t: 0 }, gkgDurum: new Map(), dosyaBasinaMs: 100, resmiOzel: new Map() }
}

function lastupdate(): string {
  const zip = gkgZip(L)
  return `100 ${'0'.repeat(32)} http://data.gdeltproject.org/gdeltv2/${L}.export.CSV.zip\n${zip.length} ${createHash('md5').update(zip).digest('hex')} http://data.gdeltproject.org/gdeltv2/${L}.gkg.csv.zip\n`
}

function calistir(o: Ortam, maxSureMs = 120_000) {
  const getir = (async (girdi: string | URL | Request, init?: RequestInit) => {
    const url = String(girdi)
    o.cagrilar.push({ url, redirect: init?.redirect })
    const akis = RESMI_AKISLAR.find((a) => a.url === url)
    if (akis) return o.resmiOzel.get(akis.kimlik)?.() ?? new Response(new Uint8Array(RSS[akis.kimlik]))
    if (url === LASTUPDATE_URL) return new Response(o.lastupdateMetni ?? lastupdate())
    const damga = /\/(\d{14})\.gkg\.csv\.zip$/.exec(url)?.[1]
    if (damga && url === gkgUrl(damga)) {
      o.saat.t += o.dosyaBasinaMs
      const durum = o.gkgDurum.get(damga) ?? 200
      return durum === 200 ? new Response(new Uint8Array(gkgZip(damga))) : new Response('yok', { status: durum })
    }
    throw new Error(`beklenmeyen URL ${url}`)
  }) as typeof fetch
  return toplaCalistir({ depo: o.depo, getir, saat: () => o.saat.t, simdi: () => SIMDI, maxSureMs })
}

const gkgCagrilari = (o: Ortam) => o.cagrilar.filter((c) => c.url.endsWith('.gkg.csv.zip')).map((c) => /(\d{14})/.exec(c.url)![1])

describe('topla — temel akış', () => {
  it('tüm istekler https ve redirect: error; GKG URL\'si sabit host', async () => {
    const o = ortam()
    await calistir(o)
    for (const c of o.cagrilar) {
      assert.ok(c.url.startsWith('https://'), c.url)
      assert.equal(c.redirect, 'error', c.url)
    }
    for (const c of o.cagrilar.filter((x) => x.url.includes('gdelt'))) assert.ok(c.url.startsWith('https://data.gdeltproject.org/gdeltv2/'))
  })
  it('ilk koşu: en eski önce, sırayla, en çok 48 dosya; ikinci koşu kalanı ve L\'yi MD5 ile işler', async () => {
    const o = ortam()
    const r1 = await calistir(o)
    const ilk = gkgCagrilari(o)
    assert.deepEqual(ilk, pencere(L).slice(0, 48))
    assert.equal(r1.kaynakDurumu!.gkg.dosya_islenen, 48)
    assert.equal(r1.kaynakDurumu!.gkg.dosya_bekleyen, 48)
    assert.equal(o.depo.gdeltSayisi(), 48)
    o.cagrilar.length = 0
    const r2 = await calistir(o)
    assert.deepEqual(gkgCagrilari(o), pencere(L).slice(48))
    assert.equal(o.depo.dosyalar.get(L)?.md5_dogrulandi, true)
    assert.equal(o.depo.dosyalar.get(pencere(L)[50])?.md5_dogrulandi, null)
    assert.equal(r2.kaynakDurumu!.gkg.md5_dogrulanan, 1)
    assert.equal(r2.kaynakDurumu!.gkg.dosya_bekleyen, 0)
    assert.equal(o.depo.gdeltSayisi(), 96)
  })
  it('sayaçlar: yasaklı satırlar sayılır, saklanmaz; resmi akış başlıkları gösterilir alanına yazılır', async () => {
    const o = ortam()
    const r = await calistir(o)
    const g = r.kaynakDurumu!.gkg
    // Fixture'daki 20 satırın 7'si Ek B'de (bbc.co.uk ×3, thehindu.com ×4).
    assert.equal(g.yasakli, 48 * 7)
    assert.equal(g.satir, 48 * 21)
    assert.equal(g.taninmis, 48)
    const resmi = [...o.depo.haberler.values()].filter((h) => h.kaynak_turu === 'resmi')
    assert.ok(resmi.length >= 9)
    for (const h of resmi) assert.equal(h.baslik_gosterilir, h.baslik_ai_girdisi)
    for (const h of o.depo.haberler.values()) if (h.kaynak_turu === 'gdelt') assert.equal(h.baslik_gosterilir, null)
  })
  it('tüm kaynaklar tamamsa koşu tam; 30 günden eski öğeli akış "eski" sayılır, saklanmaz, koşu kismi', async () => {
    const o = ortam()
    assert.equal((await calistir(o)).durum, 'tam')
    const o2 = ortam()
    const eskiEia = RSS.eia.toString('latin1').replace(/Dec 2026/g, 'Oct 2025')
    o2.resmiOzel.set('eia', () => new Response(new Uint8Array(Buffer.from(eskiEia, 'latin1'))))
    const r = await calistir(o2)
    assert.equal(r.kaynakDurumu!.resmi.eia?.durum, 'eski')
    assert.equal(r.kaynakDurumu!.resmi.fed?.durum, 'tamam')
    assert.equal([...o2.depo.haberler.values()].filter((h) => h.yayinci_kimligi === 'eia').length, 0)
    assert.equal(r.durum, 'kismi')
  })
})

describe('topla — idempotens ve watermark (kabul 9)', () => {
  it('aynı damga iki kez işlenirse ek satır oluşmaz', async () => {
    const o = ortam()
    await calistir(o)
    const once = o.depo.haberler.size
    const d = pencere(L)[3]
    o.depo.dosyalar.set(d, { ...o.depo.dosyalar.get(d)!, durum: 'bekliyor' })
    o.cagrilar.length = 0
    await calistir(o)
    assert.ok(gkgCagrilari(o).includes(d))
    // Yeniden işlenen damga yeni satır eklemez; diğer işlenen her damga 1 satır ekler.
    assert.equal(o.depo.haberler.size - once, gkgCagrilari(o).length - 1)
  })
  it('upsert sonrası dosya islendi yapılamadan kesilirse sonraki koşu yeniden işler, satır sayısı değişmez', async () => {
    const o = ortam()
    const d = pencere(L)[5]
    let kez = 0
    o.depo.dosyaYazHatasi = (s) => s.damga === d && s.durum === 'islendi' && kez++ === 0
    const r1 = await calistir(o)
    assert.equal(r1.durum, 'kismi')
    assert.ok(r1.kaynakDurumu!.hata_kodlari.includes('gkg_yazim'))
    assert.equal(o.depo.dosyalar.has(d), false)
    const satir = o.depo.gdeltSayisi()
    assert.equal(satir, 6)
    o.cagrilar.length = 0
    await calistir(o)
    assert.equal(gkgCagrilari(o)[0], d)
    assert.equal(o.depo.dosyalar.get(d)?.durum, 'islendi')
    assert.equal([...o.depo.haberler.values()].filter((h) => h.url.endsWith(d)).length, 1)
  })
  it('3 koşuda 404 alan damga kacirilan olur; sonraki damgalar her koşuda işlenir', async () => {
    const o = ortam()
    const d = pencere(L)[0]
    o.gkgDurum.set(d, 404)
    await calistir(o)
    assert.deepEqual(o.depo.dosyalar.get(d), { ...o.depo.dosyalar.get(d)!, durum: 'bekliyor', deneme: 1 })
    assert.equal(o.depo.dosyalar.get(pencere(L)[1])?.durum, 'islendi')
    await calistir(o)
    assert.equal(o.depo.dosyalar.get(d)?.deneme, 2)
    const r3 = await calistir(o)
    assert.equal(o.depo.dosyalar.get(d)?.durum, 'kacirilan')
    assert.equal(r3.kaynakDurumu!.gkg.dosya_kacirilan, 1)
  })
  it('L − 24 saatten eski ve bekleyen damga kacirilan olur', async () => {
    const o = ortam()
    const eski = damgaKaydir(pencere(L)[0], -4)
    o.depo.dosyalar.set(eski, { damga: eski, durum: 'bekliyor', deneme: 1, satir_sayisi: null, saklanan_sayisi: null, zip_bayt: null, md5_dogrulandi: null, son_deneme: '' })
    await calistir(o)
    assert.equal(o.depo.dosyalar.get(eski)?.durum, 'kacirilan')
    assert.ok(!gkgCagrilari(o).includes(eski))
  })
  it('kalan süre 29 sn iken yeni dosya başlamaz, koşu kismi', async () => {
    const o = ortam()
    o.dosyaBasinaMs = 10_000
    const r = await calistir(o, 120_000)
    // 0, 10, …, 90 sn: kalan 120 − t ≥ 30 olan dosyalar başlar (t ≤ 90) → 10 dosya.
    assert.equal(gkgCagrilari(o).length, 10)
    assert.equal(r.durum, 'kismi')
    assert.ok(r.kaynakDurumu!.hata_kodlari.includes('sure'))
  })
  it('en son dosyada MD5 uyuşmazsa dosya işlenmez, deneme+1', async () => {
    const o = ortam()
    for (const d of pencere(L).slice(0, 95)) o.depo.dosyalar.set(d, { damga: d, durum: 'islendi', deneme: 0, satir_sayisi: 0, saklanan_sayisi: 0, zip_bayt: 0, md5_dogrulandi: null, son_deneme: '' })
    o.lastupdateMetni = `5 ${'a'.repeat(32)} http://data.gdeltproject.org/gdeltv2/${L}.gkg.csv.zip\n`
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.gkg.md5_uyusmaz, 1)
    assert.equal(o.depo.dosyalar.get(L)?.deneme, 1)
    assert.equal(o.depo.dosyalar.get(L)?.durum, 'bekliyor')
    assert.equal(o.depo.gdeltSayisi(), 0)
  })
  it('kesik/bozuk zip reddedilir, deneme+1', async () => {
    const o = ortam()
    for (const d of pencere(L).slice(0, 95)) o.depo.dosyalar.set(d, { damga: d, durum: 'islendi', deneme: 0, satir_sayisi: 0, saklanan_sayisi: 0, zip_bayt: 0, md5_dogrulandi: null, son_deneme: '' })
    const zip = gkgZip(L).subarray(0, 100)
    o.lastupdateMetni = `${zip.length} ${createHash('md5').update(zip).digest('hex')} http://data.gdeltproject.org/gdeltv2/${L}.gkg.csv.zip\n`
    const r = await calistirZipli(o, zip)
    assert.equal(r.kaynakDurumu!.gkg.zip_red, 1)
    assert.equal(o.depo.dosyalar.get(L)?.deneme, 1)
  })
})

/** L için verilen zip'i döndüren varyant. */
function calistirZipli(o: Ortam, zip: Buffer) {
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

describe('topla — kilit, lastupdate, resmi akış hataları', () => {
  it('aynı parça çalışıyorsa koşu atlanır, ağa çıkılmaz', async () => {
    const o = ortam()
    o.depo.mesgul = true
    assert.equal((await calistir(o)).durum, 'atlandi')
    assert.equal(o.cagrilar.length, 0)
  })
  it('lastupdate damgası regex\'e uymazsa koşu basarisiz, GKG indirilmez', async () => {
    const o = ortam()
    o.lastupdateMetni = '1 0123456789abcdef0123456789abcdef http://data.gdeltproject.org/gdeltv2/2026122014.gkg.csv.zip\n'
    const r = await calistir(o)
    assert.equal(r.durum, 'basarisiz')
    assert.equal(r.kaynakDurumu!.lastupdate, 'bicim')
    assert.equal(gkgCagrilari(o).length, 0)
    assert.equal(o.depo.kosular.at(-1)?.durum, 'basarisiz')
  })
  it('boş akış başarı sayılmaz (D6); HTTP hatası ve zaman aşımı ayrı kodlanır', async () => {
    const o = ortam()
    o.resmiOzel.set('fed', () => new Response('<rss><channel></channel></rss>'))
    o.resmiOzel.set('ecb', () => new Response('x', { status: 503 }))
    o.resmiOzel.set('eia', () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }) })
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.resmi.fed?.durum, 'bos')
    assert.equal(r.kaynakDurumu!.resmi.ecb?.durum, 'http')
    assert.equal(r.kaynakDurumu!.resmi.ecb?.http, 503)
    assert.equal(r.kaynakDurumu!.resmi.eia?.durum, 'zaman_asimi')
    assert.equal(r.kaynakDurumu!.resmi.fed?.ardisik_hata, 1)
  })
  it('devre kesici: 4. ardışık hatada akış denenmez', async () => {
    const o = ortam()
    o.resmiOzel.set('ecb', () => new Response('x', { status: 503 }))
    for (let i = 0; i < 3; i++) await calistir(o)
    o.cagrilar.length = 0
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.resmi.ecb?.durum, 'devre_kesik')
    assert.ok(!o.cagrilar.some((c) => c.url.includes('ecb.europa.eu')))
  })
})

describe('topla — kuyruk ve saklama', () => {
  it('bekleyen haber 240\'ı aşarsa en eski fazlalık bayat olur; kuyruk sayacı yazılır', async () => {
    const o = ortam()
    for (let i = 0; i < 300; i++) {
      const url = `https://www.thehindu.com/a${i}`
      o.depo.haberler.set(url, { kaynak_turu: 'gdelt', url, alan_adi: 'www.thehindu.com', yayinci_kimligi: 'thehindu', dil: 'en', temalar: [], ulke_kodlari: [], haber_zamani: new Date(SIMDI.getTime() - (i + 1) * 60_000).toISOString(), gkg_damga: null, baslik_hash: 'x', baslik_ai_girdisi: 'Hormuz', baslik_gosterilir: null, id: `e${i}`, islendi_zamani: null, islem_sonucu: null, bagli: false })
    }
    const r = await calistir(o)
    const bekleyen = [...o.depo.haberler.values()].filter((h) => !h.islendi_zamani).length
    assert.equal(bekleyen, 240)
    assert.equal(r.kaynakDurumu!.gkg.kuyruk, 240)
    assert.ok(r.kaynakDurumu!.gkg.bayat > 0)
    assert.equal(o.depo.haberler.get('https://www.thehindu.com/a299')?.islem_sonucu, 'bayat')
  })
  it('saklama: 31 günlük bağsız haber silinir, bağlı olanın başlığı NULL, 29 günlük kalır (kabul 16)', async () => {
    const o = ortam()
    const ekle = (id: string, gun: number, bagli: boolean) => o.depo.haberler.set(id, { kaynak_turu: 'gdelt', url: id, alan_adi: 'www.thehindu.com', yayinci_kimligi: 'thehindu', dil: 'en', temalar: [], ulke_kodlari: [], haber_zamani: new Date(SIMDI.getTime() - gun * 86_400_000).toISOString(), gkg_damga: null, baslik_hash: 'x', baslik_ai_girdisi: 'baslik', baslik_gosterilir: null, id, islendi_zamani: 'x', islem_sonucu: 'bayat', bagli })
    ekle('sil', 31, false)
    ekle('bagli', 31, true)
    ekle('kalir', 29, false)
    await calistir(o)
    assert.equal(o.depo.haberler.has('sil'), false)
    assert.equal(o.depo.haberler.get('bagli')?.baslik_ai_girdisi, null)
    assert.equal(o.depo.haberler.get('kalir')?.baslik_ai_girdisi, 'baslik')
  })
})
