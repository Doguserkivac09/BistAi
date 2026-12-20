/**
 * Dünya Gündemi — şartı okunamayan yayınların başlık metni saklanmaz (BM-1, kullanıcı kararı 2026-12-20). Kayıt url,
 * kimlik, zaman, başlık hash'i ve varlık gruplarıyla tutulur; AI kuyruğuna yalnız metni olan satır (resmi + şartı
 * okunup uygun bulunan yayın) girer. Aday küme ölçüsü varlık gruplarından; "yalnız resmi kaynaklarla aday küme" ayrı.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { calistir, ortam, SIMDI } from './yardimci/topla-ortam'

describe('BM-1 — metinsiz kayıt', () => {
  it('şartı okunamayan yayının GKG kaydı: metin NULL; url, kimlik, zaman, hash ve varlık grupları dolu', async () => {
    const o = ortam()
    await calistir(o)
    const gdelt = [...o.depo.haberler.values()].filter((h) => h.kaynak_turu === 'gdelt')
    assert.equal(gdelt.length, 48)
    for (const h of gdelt) {
      assert.equal(h.baslik_ai_girdisi, null)
      assert.ok(h.url && h.yayinci_kimligi === 'tribune_in' && h.haber_zamani && /^[0-9a-f]{64}$/.test(h.baslik_hash))
      assert.ok(h.varlik_gruplari.length > 0, 'varlık grupları topla anında türetilir')
    }
  })
  it('resmi kayıtlar metinli ve varlık grupları dizisi taşır', async () => {
    const o = ortam()
    await calistir(o)
    const resmi = [...o.depo.haberler.values()].filter((h) => h.kaynak_turu === 'resmi')
    assert.ok(resmi.length > 0)
    for (const h of resmi) {
      assert.ok(h.baslik_ai_girdisi)
      assert.ok(Array.isArray(h.varlik_gruplari))
    }
  })
  it('metinsiz satır AI kuyruğunda sayılmaz, bayat da düşmez', async () => {
    const o = ortam()
    const r = await calistir(o)
    const bekleyenResmi = [...o.depo.haberler.values()].filter((h) => h.kaynak_turu === 'resmi' && !h.islendi_zamani).length
    assert.equal(r.kaynakDurumu!.gkg.kuyruk, bekleyenResmi)
    assert.ok([...o.depo.haberler.values()].filter((h) => h.kaynak_turu === 'gdelt').every((h) => h.islem_sonucu === null))
  })
})

describe('BM-1 — aday küme ölçüleri', () => {
  const ekle = (o: ReturnType<typeof ortam>, id: string, tur: 'gdelt' | 'resmi', kimlik: string, alan: string, gruplar: string[], saat: number) =>
    o.depo.haberler.set(id, {
      kaynak_turu: tur, url: `https://${alan}/${id}`, alan_adi: alan, yayinci_kimligi: kimlik, dil: 'en', temalar: [], ulke_kodlari: [],
      haber_zamani: new Date(SIMDI.getTime() - saat * 3600_000).toISOString(), gkg_damga: null, baslik_hash: id, varlik_gruplari: gruplar,
      baslik_ai_girdisi: tur === 'resmi' ? 'x' : null, baslik_gosterilir: tur === 'resmi' ? 'x' : null, id, islendi_zamani: 'x', islem_sonucu: 'bayat', bagli: false,
    })
  it('GDELT kümesi başlık metni olmadan varlık gruplarından sayılır; resmi kümesi ayrı sayılır', async () => {
    const o = ortam()
    ekle(o, 'g1', 'gdelt', 'srmg', 'www.arabnews.com', ['test_grubu'], 5)
    ekle(o, 'g2', 'gdelt', 'middleeasteye', 'www.middleeasteye.net', ['test_grubu'], 6)
    ekle(o, 'r1', 'resmi', 'fed', 'www.federalreserve.gov', ['resmi_grup'], 5)
    ekle(o, 'r2', 'resmi', 'ecb', 'www.ecb.europa.eu', ['resmi_grup'], 7)
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.gkg.aday_kume_7g, 1)
    assert.equal(r.kaynakDurumu!.gkg.aday_kume_7g_resmi, 1)
  })
  it('aday küme aşaması hata verirse iki ölçü de null', async () => {
    const o = ortam()
    o.depo.adayHatasi = true
    const r = await calistir(o)
    assert.equal(r.kaynakDurumu!.gkg.aday_kume_7g, null)
    assert.equal(r.kaynakDurumu!.gkg.aday_kume_7g_resmi, null)
  })
})
