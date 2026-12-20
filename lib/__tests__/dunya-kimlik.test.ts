/**
 * Dünya Gündemi — varlık sözlüğü, kimlik birleştirme ve Faz 1b geçiş ölçüsü (aday küme).
 * Spec: "Sabit kataloglar" (varlık sözlüğü), "Kimlik birleştirme", "Faz 1b geçiş ölçüsü", kabul 6.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { basliktakiGruplar, GENEL_KELIMELER, KATALOG_SURUMU, tetikleyiciVar, VARLIK_SOZLUGU } from '../dunya-gundemi/varlik-sozlugu'
import { adayKumeleri, kimlikBirlestir, kimlikSayisi, type KimlikGirdisi } from '../dunya-gundemi/kimlik'
import { ulkeDisiGruplar } from '../dunya-gundemi/varlik-sozlugu'
import { normalizeMetin, baslikHash } from '../dunya-gundemi/metin'

describe('varlık sözlüğü', () => {
  it('Hormuz / Hürmüz aynı grup; ülke ayrı işaretli', () => {
    const g = basliktakiGruplar('Iran issues threat over ship-to-ship oil transfers, in Strait of Hormuz escalation')
    assert.ok(g.includes('hurmuz'))
    assert.ok(g.includes('petrol'))
    assert.ok(g.includes('iran'))
    assert.ok(basliktakiGruplar("Hürmüz Boğazı'nda gerilim").includes('hurmuz'))
    assert.equal(VARLIK_SOZLUGU.find((v) => v.id === 'iran')?.tur, 'ulke')
  })
  it('tetikleyici: yalnız ülke içeren başlık geçmez; ülke dışı grup geçer', () => {
    assert.equal(tetikleyiciVar('Iran election results announced'), false)
    assert.equal(tetikleyiciVar('Federal Reserve holds rates steady'), true)
    assert.equal(tetikleyiciVar('Houthis target ship in Red Sea'), true)
  })
  it('kelime sınırı: "us" zamiri ABD, "Federalism" Fed sayılmaz', () => {
    assert.equal(basliktakiGruplar('Tell us more about the weather').includes('abd'), false)
    assert.equal(basliktakiGruplar('Federalism debate in parliament').includes('fed'), false)
  })
  it('genel kelimeler sözlükte terim değildir; ~40 grup; terimler tekil; sürüm sayı', () => {
    const terimler = VARLIK_SOZLUGU.flatMap((v) => v.terimler.map(normalizeMetin))
    for (const g of GENEL_KELIMELER) assert.ok(!terimler.includes(normalizeMetin(g)), g)
    assert.equal(new Set(terimler).size, terimler.length, 'aynı terim iki grupta')
    assert.ok(VARLIK_SOZLUGU.length >= 35 && VARLIK_SOZLUGU.length <= 60, `grup sayısı ${VARLIK_SOZLUGU.length}`)
    assert.ok(Number.isInteger(KATALOG_SURUMU))
  })
})

const h = (alanAdi: string, yayinciKimligi: string | null, baslik: string): KimlikGirdisi => ({ alanAdi, yayinciKimligi, baslikHash: baslikHash(baslik) })

describe('kimlikBirlestir (kabul 6)', () => {
  it('yayıncı grubu: thehindu.com + thehindubusinessline.com → 1', () => {
    assert.equal(kimlikSayisi([h('www.thehindu.com', 'thehindu', 'A'), h('www.thehindubusinessline.com', 'thehindu', 'B')]), 1)
  })
  it('ağ ailesi: middleeaststar.com + kenyastar.com → 1', () => {
    assert.equal(kimlikSayisi([h('middleeaststar.com', null, 'A'), h('www.kenyastar.com', null, 'B')]), 1)
  })
  it('aynı ajans metni: livemint.com + hindustantimes.com aynı normalize başlık → 1', () => {
    assert.equal(kimlikSayisi([h('www.livemint.com', null, 'Oil prices rise!'), h('www.hindustantimes.com', null, 'OIL prices rise')]), 1)
  })
  it('aynı ajans metni zinciri geçişlidir; farklı başlıklı farklı yayıncılar ayrı', () => {
    const girdi = [h('a.com', null, 'X'), h('b.com', null, 'X'), h('b.com', null, 'Y'), h('c.com', null, 'Y'), h('d.com', null, 'Z')]
    assert.equal(kimlikSayisi(girdi), 2)
    const k = kimlikBirlestir(girdi)
    assert.equal(k[0], k[3])
    assert.notEqual(k[0], k[4])
  })
  it('aynı alan adında tekrarlanan başlık birleştirme yapmaz (≥2 alan adı şartı)', () => {
    assert.equal(kimlikSayisi([h('a.com', null, 'X'), h('a.com', null, 'X'), h('b.com', null, 'W')]), 2)
  })
  it('resmi kimlik ve tanınmış kimlik ayrı sayılır', () => {
    assert.equal(kimlikSayisi([h('www.federalreserve.gov', 'fed', 'Fed'), h('www.thehindu.com', 'thehindu', 'Fed decision')]), 2)
  })
})

describe('adayKumeleri — Faz 1b geçiş ölçüsü', () => {
  const simdi = new Date('2026-12-20T12:00:00Z')
  const saatOnce = (s: number) => new Date(simdi.getTime() - s * 3600_000).toISOString()
  // Başlık metni saklanmaz (BM-1): küme ölçüsü topla anında türetilen varlık gruplarını okur.
  const hab = (alanAdi: string, kimlik: string, baslik: string, saat: number) => ({ alanAdi, yayinciKimligi: kimlik, varlikGruplari: ulkeDisiGruplar(baslik), baslikHash: baslikHash(baslik), zaman: saatOnce(saat) })

  it('aynı ülke dışı grup, 72 saat içinde 2 farklı kimlik → 1 küme', () => {
    assert.equal(adayKumeleri([hab('thehindu.com', 'thehindu', 'Tanker hit near Hormuz', 10), hab('arabnews.com', 'srmg', 'Strait of Hormuz shipping halted', 20)], simdi), 1)
  })
  it('aynı kimlikten iki haber → 0', () => {
    assert.equal(adayKumeleri([hab('thehindu.com', 'thehindu', 'Hormuz A', 10), hab('thehindubusinessline.com', 'thehindu', 'Hormuz B', 20)], simdi), 0)
  })
  it('yalnız ülke ortak → 0', () => {
    assert.equal(adayKumeleri([hab('thehindu.com', 'thehindu', 'Iran votes', 10), hab('arabnews.com', 'srmg', 'Iran elections', 20)], simdi), 0)
  })
  it('72 saatten uzak iki haber ayrı kümededir → 0', () => {
    assert.equal(adayKumeleri([hab('thehindu.com', 'thehindu', 'Hormuz A', 1), hab('arabnews.com', 'srmg', 'Hormuz B', 100)], simdi), 0)
  })
  it('7 günden eski haber sayılmaz', () => {
    assert.equal(adayKumeleri([hab('thehindu.com', 'thehindu', 'Hormuz A', 170), hab('arabnews.com', 'srmg', 'Hormuz B', 175)], simdi), 0)
  })
  it('BM-1: başlık metni yok, yalnız varlık grupları — küme yine bulunur', () => {
    const a = { alanAdi: 'arabnews.com', yayinciKimligi: 'srmg', varlikGruplari: ['hurmuz'], baslikHash: 'a', zaman: saatOnce(3) }
    const b = { alanAdi: 'middleeasteye.net', yayinciKimligi: 'middleeasteye', varlikGruplari: ['hurmuz'], baslikHash: 'b', zaman: saatOnce(4) }
    assert.equal(adayKumeleri([a, b], simdi), 1)
    assert.ok(!('baslik' in a))
  })
  it('iki farklı grup iki küme sayılır', () => {
    assert.equal(adayKumeleri([
      hab('thehindu.com', 'thehindu', 'Hormuz tanker', 5), hab('arabnews.com', 'srmg', 'Hormuz closure', 6),
      hab('thehindu.com', 'thehindu', 'OPEC meeting', 30), hab('tribune.com.pk', 'tribune_pk', 'OPEC+ cuts output', 31),
    ], simdi), 2)
  })
})
