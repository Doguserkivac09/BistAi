/**
 * Dünya Gündemi — GKG ayrıştırma ve süzgeç (kabul 1, kabul 7, "1. topla" süzgeç adımları).
 * Fixture: Faz 1a sondası (koşu 50635856562), 20261220141500.gkg.csv.zip'ten 20 satır. Biçim korunur; PAGE_TITLE
 * değerleri `SENTETIK_BASLIK_n`, V2.1Quotations alıntıları `SENTETIK_ALINTI` ile değiştirildi. Olumlu süzgeç vakaları
 * gerçek satırdan türetilir (tema ve başlık alanı testte değiştirilir; başlıklar sentetiktir).
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { gkgAyristir, gkgSatiriAyristir, ILGILI_TEMA } from '../dunya-gundemi/gkg'
import { satirSuz } from '../dunya-gundemi/suzgec'
import { baslikHash } from '../dunya-gundemi/metin'
import { ulkeDisiGruplar } from '../dunya-gundemi/varlik-sozlugu'

const METIN = readFileSync(join(process.cwd(), 'lib/__tests__/fixtures/dunya-gkg/gkg-20satir.csv'), 'utf8')
const SATIRLAR = METIN.split('\n').filter(Boolean)

function degistir(satir: string, alanlar: Record<number, string>): string {
  const f = satir.split('\t')
  for (const [i, v] of Object.entries(alanlar)) f[Number(i)] = v
  return f.join('\t')
}
function baslikli(satir: string, baslik: string): string {
  const f = satir.split('\t')
  f[26] = f[26].replace(/<PAGE_TITLE>[\s\S]*?<\/PAGE_TITLE>/, `<PAGE_TITLE>${baslik}</PAGE_TITLE>`)
  return f.join('\t')
}

describe('gkgAyristir — gerçek fixture (kabul 1)', () => {
  it('20 satır, 27 alan, hatalı alan yok', () => {
    const r = gkgAyristir(METIN)
    assert.equal(r.satirlar.length, 20)
    assert.equal(r.alanHatali, 0)
  })
  it('tarih, kaynak, URL, FIPS ülke kodları ve PAGE_TITLE', () => {
    const s = gkgSatiriAyristir(SATIRLAR[0])!
    assert.equal(s.tarih, '2026-12-20T14:15:00.000Z')
    assert.equal(s.kaynakAdi, 'aawsat.com')
    assert.equal(s.url, 'https://english.aawsat.com/sports/5354813-donnarumma-blunders-man-city-are-stacking-maresca-maintains-support-keeper')
    assert.deepEqual(s.ulkeKodlari, ['FR', 'IT', 'SP'])
    assert.equal(s.baslik, 'SENTETIK_BASLIK_1')
  })
  it('temalar tekil ve V1Themes alanından', () => {
    const s = gkgSatiriAyristir(SATIRLAR[15])!
    for (const t of ['ARMEDCONFLICT', 'ENV_OIL', 'MARITIME']) assert.ok(s.temalar.includes(t), t)
    assert.equal(new Set(s.temalar).size, s.temalar.length)
  })
  it('27 alanlı olmayan satır atılır ve sayılır; \\r temizlenir', () => {
    const bozuk = SATIRLAR[0].split('\t').slice(0, 26).join('\t')
    const r = gkgAyristir([bozuk, SATIRLAR[1] + '\r', ''].join('\n'))
    assert.equal(r.satirlar.length, 1)
    assert.equal(r.alanHatali, 1)
  })
  it('tarihi bozuk satır atılır', () => {
    assert.equal(gkgSatiriAyristir(degistir(SATIRLAR[0], { 1: '2026' })), null)
  })
  it('takvimde olmayan tarih (30 Şubat, 25. saat) atılır — gidiş-dönüş denetimi', () => {
    assert.equal(gkgSatiriAyristir(degistir(SATIRLAR[0], { 1: '20260230120000' })), null)
    assert.equal(gkgSatiriAyristir(degistir(SATIRLAR[0], { 1: '20261220250000' })), null)
    assert.equal(gkgSatiriAyristir(degistir(SATIRLAR[0], { 1: '20261220146100' })), null)
  })
})

describe('ILGILI_TEMA', () => {
  it('ölçümdeki tema kümesi', () => {
    for (const t of ['ECON_DEBT', 'ENV_OIL', 'SANCTIONS', 'MARITIME_INCIDENT', 'ARMEDCONFLICT', 'WB_1104_TRADE']) assert.ok(ILGILI_TEMA.test(t), t)
    for (const t of ['SPORTS', 'TAX_WEAPONS', 'EDUCATION']) assert.ok(!ILGILI_TEMA.test(t), t)
  })
})

describe('satirSuz — sırayla süzgeç (kabul 7)', () => {
  const s = (satir: string) => satirSuz(gkgSatiriAyristir(satir)!, '20261220141500')
  it('(1) http/https olmayan URL atılır', () => {
    assert.equal(s(degistir(SATIRLAR[5], { 4: 'javascript:alert(1)' })).sonuc, 'gecersiz_url')
  })
  it('(2) Ek B yasaklı (bbc.co.uk) atılır — tema ve başlık uygun olsa bile', () => {
    const v = baslikli(degistir(SATIRLAR[8], { 7: 'SANCTIONS;ENV_OIL;' }), 'Sanctions hit oil tanker')
    assert.equal(s(v).sonuc, 'yasakli')
  })
  it('(3) ≥2 ilgili tema var ama başlıkta tetikleyici terim yok → ilgisiz', () => {
    assert.equal(s(SATIRLAR[13]).sonuc, 'ilgisiz')
  })
  it('(3) başlıkta terim var ama <2 ilgili tema → ilgisiz', () => {
    assert.equal(s(baslikli(SATIRLAR[5], 'Oil prices and sanctions')).sonuc, 'ilgisiz')
  })
  it('(4) tema + terim uygun ama Ek A dışı (breitbart.com) → yalnız sayılır', () => {
    assert.equal(s(baslikli(SATIRLAR[13], 'NATO says tanker attacked in Black Sea')).sonuc, 'taninmamis')
  })
  it('(5) tanınmış yayıncı → saklanır; başlık temizlenir, yalnız ilgili temalar tutulur', () => {
    const v = baslikli(degistir(SATIRLAR[5], { 7: 'ECON_DEBT;SANCTIONS;EDUCATION;' }), 'Sanctions widen on T&#xFC;rkiye oil &amp; gas <b>trade</b>')
    const r = s(v)
    assert.equal(r.sonuc, 'sakla')
    assert.ok(r.sonuc === 'sakla')
    const k = r.kayit
    assert.equal(k.kaynak_turu, 'gdelt')
    assert.equal(k.yayinci_kimligi, 'tribune_in')
    assert.equal(k.alan_adi, 'www.tribuneindia.com')
    assert.equal(k.dil, 'en')
    assert.deepEqual(k.temalar.sort(), ['ECON_DEBT', 'SANCTIONS'])
    // BM-1 (kullanıcı kararı 2026-12-20): şartı okunamayan yayının (tribune_in: okunmadi) başlık metni saklanmaz.
    assert.equal(k.baslik_ai_girdisi, null)
    assert.equal(k.baslik_gosterilir, null)
    assert.deepEqual(k.varlik_gruplari, ulkeDisiGruplar('Sanctions widen on Türkiye oil & gas trade'))
    assert.ok(k.varlik_gruplari.length > 0)
    assert.equal(k.baslik_hash, baslikHash('Sanctions widen on Türkiye oil & gas trade'))
    assert.equal(k.gkg_damga, '20261220141500')
    assert.equal(k.haber_zamani, '2026-12-20T14:15:00.000Z')
    assert.deepEqual(k.ulke_kodlari, ['IN'])
  })
  it('BM-1: şartı okunup uygun bulunan yayında başlık metni AI girdisi olarak saklanır', async () => {
    const { TANINMIS_YAYINLAR } = await import('../dunya-gundemi/taninmis-yayinlar')
    const y = TANINMIS_YAYINLAR.find((x) => x.kimlik === 'tribune_in')!
    const eski = y.sart
    try {
      y.sart = 'okundu_uygun'
      const r = s(baslikli(degistir(SATIRLAR[5], { 7: 'ECON_DEBT;SANCTIONS;' }), 'Sanctions widen on oil trade'))
      assert.ok(r.sonuc === 'sakla')
      assert.equal(r.kayit.baslik_ai_girdisi, 'Sanctions widen on oil trade')
    } finally {
      y.sart = eski
    }
  })
  it('başlıksız satır ilgisiz sayılır', () => {
    const f = SATIRLAR[5].split('\t')
    f[7] = 'ECON_DEBT;SANCTIONS;'
    f[26] = ''
    assert.equal(s(f.join('\t')).sonuc, 'ilgisiz')
  })
})
