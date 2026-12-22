/**
 * Dünya Gündemi — `topla` akışı (kabul 9, 15, 16; "1. topla"). Sahte depo, sahte fetch ve sahte saatle; gerçek ağ yok.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

import { damgaKaydir, pencere } from '../dunya-gundemi/damga'
import { calistir, calistirZipli, gkgCagrilari, gkgZip, L, ortam, RSS, SIMDI } from './yardimci/topla-ortam'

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
  it('tüm kaynaklar tamamsa koşu tam; saklama süresinden (resmi 365 gün) eski öğeli akış "eski" sayılır, saklanmaz, koşu kismi', async () => {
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
    // V5'ten beri tek dosyanın yazım hatası döngüyü durdurmaz: kalan 47 dosya da işlenir.
    assert.equal(o.depo.gdeltSayisi(), 48)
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
      o.depo.haberler.set(url, { kaynak_turu: 'gdelt', url, alan_adi: 'www.thehindu.com', yayinci_kimligi: 'thehindu', dil: 'en', temalar: [], ulke_kodlari: [], haber_zamani: new Date(SIMDI.getTime() - (i + 1) * 60_000).toISOString(), gkg_damga: null, baslik_hash: 'x', varlik_gruplari: [], baslik_ai_girdisi: 'Hormuz', baslik_gosterilir: null, id: `e${i}`, islendi_zamani: null, islem_sonucu: null, bagli: false })
    }
    const r = await calistir(o)
    // AI kuyruğu yalnız metni olan satırlar (BM-1); şartı okunamayan yayının metinsiz satırları kuyrukta değil.
    const bekleyen = [...o.depo.haberler.values()].filter((h) => !h.islendi_zamani && h.baslik_ai_girdisi !== null).length
    assert.equal(bekleyen, 240)
    assert.equal(r.kaynakDurumu!.gkg.kuyruk, 240)
    assert.ok(r.kaynakDurumu!.gkg.bayat > 0)
    assert.equal(o.depo.haberler.get('https://www.thehindu.com/a299')?.islem_sonucu, 'bayat')
  })
  it('saklama: 31 günlük bağsız haber silinir, bağlı olanın başlığı NULL, 29 günlük kalır (kabul 16)', async () => {
    const o = ortam()
    const ekle = (id: string, gun: number, bagli: boolean) => o.depo.haberler.set(id, { kaynak_turu: 'gdelt', url: id, alan_adi: 'www.thehindu.com', yayinci_kimligi: 'thehindu', dil: 'en', temalar: [], ulke_kodlari: [], haber_zamani: new Date(SIMDI.getTime() - gun * 86_400_000).toISOString(), gkg_damga: null, baslik_hash: 'x', varlik_gruplari: [], baslik_ai_girdisi: 'baslik', baslik_gosterilir: null, id, islendi_zamani: 'x', islem_sonucu: 'bayat', bagli })
    ekle('sil', 31, false)
    ekle('bagli', 31, true)
    ekle('kalir', 29, false)
    await calistir(o)
    assert.equal(o.depo.haberler.has('sil'), false)
    assert.equal(o.depo.haberler.get('bagli')?.baslik_ai_girdisi, null)
    assert.equal(o.depo.haberler.get('kalir')?.baslik_ai_girdisi, 'baslik')
  })
  it('saklama (resmi 365 gün): 31 günlük resmi kalır, bağlıysa başlığı NULL\'lanmaz; 366 günlük resmi silinir', async () => {
    const o = ortam()
    const ekle = (id: string, gun: number, bagli: boolean) => o.depo.haberler.set(id, { kaynak_turu: 'resmi', url: id, alan_adi: 'www.eia.gov', yayinci_kimligi: 'eia', dil: 'en', temalar: [], ulke_kodlari: [], haber_zamani: new Date(SIMDI.getTime() - gun * 86_400_000).toISOString(), gkg_damga: null, baslik_hash: 'x', varlik_gruplari: [], baslik_ai_girdisi: 'baslik', baslik_gosterilir: 'baslik', id, islendi_zamani: 'x', islem_sonucu: 'bayat', bagli })
    ekle('r31', 31, false)
    ekle('r31b', 31, true)
    ekle('r364', 364, false)
    ekle('r366', 366, false)
    await calistir(o)
    assert.ok(o.depo.haberler.has('r31'))
    assert.equal(o.depo.haberler.get('r31b')?.baslik_ai_girdisi, 'baslik')
    assert.ok(o.depo.haberler.has('r364'))
    assert.equal(o.depo.haberler.has('r366'), false)
  })
  it('resmi akış: 31 günlük öğe kaydedilir, 366 günlük öğe kaydedilmez ("eski")', async () => {
    const o = ortam()
    const kasim = RSS.eia.toString('latin1').replace(/Dec 2026/g, 'Nov 2026')
    o.resmiOzel.set('eia', () => new Response(new Uint8Array(Buffer.from(kasim, 'latin1'))))
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.resmi.eia?.durum, 'tamam')
    assert.ok([...o.depo.haberler.values()].some((h) => h.yayinci_kimligi === 'eia'))
    const o2 = ortam()
    const gecenYil = RSS.eia.toString('latin1').replace(/Dec 2026/g, 'Dec 2025')
    o2.resmiOzel.set('eia', () => new Response(new Uint8Array(Buffer.from(gecenYil, 'latin1'))))
    const r2 = await calistir(o2)
    assert.equal(r2.kaynakDurumu!.resmi.eia?.durum, 'eski')
    assert.equal([...o2.depo.haberler.values()].filter((h) => h.yayinci_kimligi === 'eia').length, 0)
  })
})
