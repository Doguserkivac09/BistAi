/**
 * Dünya Gündemi — `topla` dayanıklılık düzeltmeleri (veri denetçisi V1–V5, V-not). Ölçülemeyen değer null olur;
 * hiç denenmemiş damga kaçırılan sayılır; GKG dosya hataları uyarı üretir; GDELT ve resmi kuyruk sayıları ayrıdır;
 * tek zehirli satır hattı kilitlemez; gelecek tarihli resmi öğe atılır.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { damgaKaydir, pencere } from '../dunya-gundemi/damga'
import { RESMI_AKISLAR } from '../dunya-gundemi/resmi-akislar'
import { calistir, L, ortam, RSS, SIMDI } from './yardimci/topla-ortam'

const islendi = (damga: string) => ({ damga, durum: 'islendi' as const, deneme: 0, satir_sayisi: 0, saklanan_sayisi: 0, zip_bayt: 0, md5_dogrulandi: null, son_deneme: '' })

describe('V1 — ölçülemeyen kuyruk / aday küme null yazılır (0 değil)', () => {
  it('normal koşuda ikisi de sayı', async () => {
    const r = await calistir(ortam())
    assert.equal(typeof r.kaynakDurumu!.gkg.kuyruk, 'number')
    assert.equal(typeof r.kaynakDurumu!.gkg.aday_kume_7g, 'number')
  })
  it('bayat aşaması hata verirse kuyruk null, hata kodu bayat', async () => {
    const o = ortam()
    o.depo.bayatHatasi = true
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.gkg.kuyruk, null)
    assert.ok(r.kaynakDurumu!.hata_kodlari.includes('bayat'))
    assert.equal(typeof r.kaynakDurumu!.gkg.aday_kume_7g, 'number')
  })
  it('aday küme aşaması hata verirse aday_kume_7g null, hata kodu aday_kume', async () => {
    const o = ortam()
    o.depo.adayHatasi = true
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.gkg.aday_kume_7g, null)
    assert.ok(r.kaynakDurumu!.hata_kodlari.includes('aday_kume'))
    assert.equal(typeof r.kaynakDurumu!.gkg.kuyruk, 'number')
  })
})

describe('V2 — hiç denenmemiş damgalar pencereden düşünce kacirilan', () => {
  it('3 koşu kaçtı (32 saatlik boşluk): aradaki 32 damga kacirilan yazılır ve sayılır', async () => {
    const o = ortam()
    const son = damgaKaydir(L, -128)
    o.depo.dosyalar.set(son, islendi(son))
    const r = await calistir(o)
    const ilk = pencere(L)[0]
    const bosluk = [...o.depo.dosyalar.values()].filter((d) => d.damga > son && d.damga < ilk)
    assert.equal(bosluk.length, 32)
    assert.ok(bosluk.every((d) => d.durum === 'kacirilan' && d.deneme === 0))
    assert.equal(r.kaynakDurumu!.gkg.dosya_kacirilan, 32)
  })
  it('ilk koşuda (hiç kayıt yok) boşluk üretilmez', async () => {
    const r = await calistir(ortam())
    assert.equal(r.kaynakDurumu!.gkg.dosya_kacirilan, 0)
  })
})

describe('V3 — GKG dosya hataları sessiz kalmaz; veri alınan koşu işaretlenir', () => {
  it('tüm GKG dosyaları 404 → hata kodu gkg_dosya, koşu kismi', async () => {
    const o = ortam()
    for (const d of pencere(L)) o.gkgDurum.set(d, 404)
    const r = await calistir(o)
    assert.ok(r.kaynakDurumu!.hata_kodlari.includes('gkg_dosya'))
    assert.equal(r.durum, 'kismi')
    assert.equal(r.kaynakDurumu!.veri_alindi, true, 'resmi akışlardan veri geldi')
  })
  it('hiçbir kaynaktan veri gelmezse veri_alindi false', async () => {
    const o = ortam()
    for (const a of RESMI_AKISLAR) o.resmiOzel.set(a.kimlik, () => new Response('x', { status: 503 }))
    o.lastupdateHata = true
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.veri_alindi, false)
  })
  it('normal koşuda veri_alindi true, gkg_dosya yok', async () => {
    const r = await calistir(ortam())
    assert.equal(r.kaynakDurumu!.veri_alindi, true)
    assert.ok(!r.kaynakDurumu!.hata_kodlari.includes('gkg_dosya'))
  })
})

describe('V4 — GDELT ve resmi kuyruk sayıları ayrı', () => {
  it('kuyruga_alinan yalnız GDELT (metinli); resmi_kuyruga_alinan ayrı; kuyruk = metni olan bekleyen satır', async () => {
    const o = ortam()
    const r = await calistir(o)
    const g = r.kaynakDurumu!.gkg
    const hepsi = [...o.depo.haberler.values()]
    const resmi = hepsi.filter((h) => h.kaynak_turu === 'resmi').length
    assert.ok(resmi > 0)
    // BM-1: fixture'daki tanınmış yayın (tribune_in) şartı okunamadığı için metinsiz → saklanır ama kuyruğa alınmaz.
    assert.equal(g.saklanan, 48)
    assert.equal(g.kuyruga_alinan, 0)
    assert.equal(g.resmi_kuyruga_alinan, resmi)
    assert.equal(g.kuyruk, hepsi.filter((h) => h.baslik_ai_girdisi !== null && !h.islendi_zamani).length)
  })
})

describe('V5 — tek zehirli satır hattı kilitlemez', () => {
  it('toplu upsert reddedilirse satırlar tek tek denenir; zehirli satır atlanır, dosya islendi', async () => {
    const o = ortam()
    const d = pencere(L)[0]
    o.ekUrller.set(d, ['https://www.tribuneindia.com/news/world/zehirli'])
    o.depo.haberEkleHatasi = (k) => k.some((x) => x.url.includes('zehirli'))
    const r = await calistir(o)
    assert.equal(o.depo.dosyalar.get(d)?.durum, 'islendi')
    assert.equal(r.kaynakDurumu!.gkg.satir_red, 1)
    assert.ok(o.depo.haberler.has(`https://www.tribuneindia.com/news/world/sanctions-${d}`))
    assert.equal(r.kaynakDurumu!.gkg.dosya_islenen, 48)
    assert.ok(r.kaynakDurumu!.hata_kodlari.includes('gkg_yazim'))
  })
  it('dosyanın tüm satırları reddedilirse deneme+1, sonraki dosyalar işlenir; 3. koşuda kacirilan', async () => {
    const o = ortam()
    const d = pencere(L)[0]
    o.depo.haberEkleHatasi = (k) => k.some((x) => x.url.endsWith(d))
    const r1 = await calistir(o)
    assert.equal(o.depo.dosyalar.get(d)?.deneme, 1)
    assert.equal(o.depo.dosyalar.get(d)?.durum, 'bekliyor')
    assert.equal(o.depo.dosyalar.get(pencere(L)[1])?.durum, 'islendi')
    assert.equal(r1.kaynakDurumu!.gkg.dosya_islenen, 47)
    await calistir(o)
    await calistir(o)
    assert.equal(o.depo.dosyalar.get(d)?.durum, 'kacirilan')
  })
  it('art arda iki dosyada yazım tamamen başarısızsa (DB düşmüş) döngü durur', async () => {
    const o = ortam()
    o.depo.haberEkleHatasi = () => true
    const r = await calistir(o)
    assert.equal(o.depo.dosyalar.size, 2)
    assert.ok(r.kaynakDurumu!.hata_kodlari.includes('gkg_yazim'))
  })
})

describe('V-not — resmi akışta gelecek tarihli öğe', () => {
  it('şimdi + 1 saatten ileri tarihli öğe saklanmaz, hatali sayılır', async () => {
    const o = ortam()
    const gelecek = RSS.fed.toString('utf8').replace('Thu, 17 Dec 2026 20:30:00 GMT', 'Tue, 22 Dec 2026 12:00:00 GMT')
    o.resmiOzel.set('fed', () => new Response(gelecek))
    const r = await calistir(o)
    assert.ok((r.kaynakDurumu!.resmi.fed?.hatali ?? 0) >= 1)
    assert.ok(![...o.depo.haberler.values()].some((h) => h.haber_zamani.startsWith('2026-12-22')))
    assert.equal(r.kaynakDurumu!.resmi.fed?.durum, 'tamam')
  })
})

describe('son tur — veri notları 6, 9, 10', () => {
  it('6: yalnız en yeni dosyanın (L) geçici 404\'ü uyarı ve kismi üretmez', async () => {
    const o = ortam()
    for (const d of pencere(L).slice(0, 95)) o.depo.dosyalar.set(d, islendi(d))
    o.gkgDurum.set(L, 404)
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.gkg.dosya_hata, 1)
    assert.ok(!r.kaynakDurumu!.hata_kodlari.includes('gkg_dosya'))
    assert.equal(r.durum, 'tam')
  })
  it('6: en yeni dışındaki tek dosya hatası uyarı üretir, koşu kismi', async () => {
    const o = ortam()
    o.gkgDurum.set(pencere(L)[3], 404)
    const r = await calistir(o)
    assert.ok(r.kaynakDurumu!.hata_kodlari.includes('gkg_dosya'))
    assert.equal(r.durum, 'kismi')
  })
  it('6: L üç kez 404 alıp kacirilan olursa uyarı çıkar', async () => {
    const o = ortam()
    for (const d of pencere(L).slice(0, 95)) o.depo.dosyalar.set(d, islendi(d))
    o.depo.dosyalar.set(L, { ...islendi(L), durum: 'bekliyor', deneme: 2 })
    o.gkgDurum.set(L, 404)
    const r = await calistir(o)
    assert.equal(o.depo.dosyalar.get(L)?.durum, 'kacirilan')
    assert.ok(r.kaynakDurumu!.hata_kodlari.includes('gkg_dosya'))
  })
  it('9: 30 günü aşan kesinti — dosya kaydı yok ama önceki topla koşusu varsa 30 günlük boşluk kacirilan', async () => {
    const o = ortam()
    o.depo.kosular.push({ id: 'eski', durum: 'tam', baslangic: new Date(SIMDI.getTime() - 40 * 86_400_000).toISOString(), hata: null })
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.gkg.dosya_kacirilan, 30 * 96)
  })
  it('9: önceki koşu 3 gün önceyse boşluk o koşunun penceresinden başlar (30 güne uzatılmaz)', async () => {
    const o = ortam()
    const bas = new Date(SIMDI.getTime() - 3 * 86_400_000) // 17 Ara 14:20 → damga 14:15, penceresi 24 saat geriye
    o.depo.kosular.push({ id: 'eski', durum: 'basarisiz', baslangic: bas.toISOString(), hata: null })
    const r = await calistir(o)
    // İlk koşunun penceresi (L1 − 95 … L1) + L1 ile şimdiki pencere başı arası: 4 gün − 24 saat = 3 gün = 288 damga.
    assert.equal(r.kaynakDurumu!.gkg.dosya_kacirilan, 3 * 96)
  })
  it('10: DB yolundan kacirilan olan dosya bekleyen sayılmaz', async () => {
    const o = ortam()
    const d = pencere(L)[0]
    o.depo.haberEkleHatasi = (k) => k.some((x) => x.url.endsWith(d))
    await calistir(o)
    await calistir(o)
    const r3 = await calistir(o)
    assert.equal(o.depo.dosyalar.get(d)?.durum, 'kacirilan')
    assert.equal(r3.kaynakDurumu!.gkg.dosya_bekleyen, 0)
  })
})
