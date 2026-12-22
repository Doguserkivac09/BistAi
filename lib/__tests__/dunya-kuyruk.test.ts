/**
 * Dünya Gündemi — kuyruk bayatlığı, saklama temizliği, kaynak durumu yazıcısı, devre kesici, kilit sınıflaması.
 * Spec: "1. topla" (AI kuyruğu, bayat kuralı), "Saklama" (kabul 16), "kaynak_durumu sayaçları", "Kilit (YM4)".
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { bayatKapat, KUYRUK_TAVANI } from '../dunya-gundemi/kuyruk'
import { saklamaPlani, saklamaSiniri, SAKLAMA_GUN, SAKLAMA_GUN_RESMI } from '../dunya-gundemi/saklama'
import { kaynakDurumuYaz, bosGkgSayaclari, devreKesikMi, kilitSonucu, RESMI_DURUM_KODLARI } from '../dunya-gundemi/durum'

const simdi = new Date('2026-12-20T12:00:00Z')
const saatOnce = (s: number) => new Date(simdi.getTime() - s * 3600_000).toISOString()

describe('bayatKapat (kabul 9 kapasite)', () => {
  it('37 saatlik işlenmemiş haber bayat; 35 saatlik kalır', () => {
    assert.deepEqual(bayatKapat([{ id: 'a', haber_zamani: saatOnce(37), kaynak_turu: 'gdelt' as const }, { id: 'b', haber_zamani: saatOnce(35), kaynak_turu: 'gdelt' as const }], simdi), ['a'])
  })
  it('bekleyen 300 iken en eski 60 bayat olur', () => {
    const bekleyen = Array.from({ length: 300 }, (_, i) => ({ id: `h${i}`, haber_zamani: saatOnce(1 + i * 0.1), kaynak_turu: 'gdelt' as const }))
    const bayat = bayatKapat(bekleyen, simdi)
    assert.equal(KUYRUK_TAVANI, 240)
    assert.equal(bayat.length, 60)
    assert.deepEqual(new Set(bayat), new Set(bekleyen.slice(240).map((h) => h.id)))
  })
  it('yaş ve tavan birlikte: önce yaşlılar, sonra fazlalık', () => {
    const bekleyen = [
      ...Array.from({ length: 10 }, (_, i) => ({ id: `eski${i}`, haber_zamani: saatOnce(40), kaynak_turu: 'gdelt' as const })),
      ...Array.from({ length: 245 }, (_, i) => ({ id: `y${i}`, haber_zamani: saatOnce(1 + i * 0.01), kaynak_turu: 'gdelt' as const })),
    ]
    const bayat = bayatKapat(bekleyen, simdi)
    assert.equal(bayat.length, 15)
  })
})

describe('saklamaPlani (kabul 16)', () => {
  it('31 günlük hikâyesiz haber silinir, hikâyeli olanın başlığı NULL olur, 29 günlük değişmez', () => {
    const gun = (g: number) => saatOnce(g * 24)
    const p = saklamaPlani([
      { id: 'sil', haber_zamani: gun(31), bagli: false, baslik_var: true },
      { id: 'null', haber_zamani: gun(31), bagli: true, baslik_var: true },
      { id: 'zaten', haber_zamani: gun(31), bagli: true, baslik_var: false },
      { id: 'kalir', haber_zamani: gun(29), bagli: false, baslik_var: true },
    ], simdi)
    assert.equal(SAKLAMA_GUN, 30)
    assert.deepEqual(p, { sil: ['sil'], nullla: ['null'] })
  })
})

describe('saklama — resmi kayıt 365 gün (piyasa spec B3a, kullanıcı kararı 2026-12-22)', () => {
  const gun = (g: number) => saatOnce(g * 24)
  it('sınırlar: resmi 365, diğer 30 gün', () => {
    assert.equal(SAKLAMA_GUN_RESMI, 365)
    assert.equal(saklamaSiniri(simdi, 'resmi'), new Date(simdi.getTime() - 365 * 86_400_000).toISOString())
    assert.equal(saklamaSiniri(simdi, 'diger'), new Date(simdi.getTime() - 30 * 86_400_000).toISOString())
  })
  it('31 günlük hikâyesiz GDELT silinir; 31 ve 364 günlük resmi kalır; 366 günlük resmi silinir', () => {
    const p = saklamaPlani([
      { id: 'gdelt31', haber_zamani: gun(31), bagli: false, baslik_var: true },
      { id: 'resmi31', haber_zamani: gun(31), bagli: false, baslik_var: true, resmi: true },
      { id: 'resmi364', haber_zamani: gun(364), bagli: false, baslik_var: true, resmi: true },
      { id: 'resmi366', haber_zamani: gun(366), bagli: false, baslik_var: true, resmi: true },
    ], simdi)
    assert.deepEqual(p.sil, ['gdelt31', 'resmi366'])
  })
  it('hikâyeye bağlı resmi satırın başlığı 31. günde NULL\'lanmaz, 366. günde NULL\'lanır', () => {
    const p = saklamaPlani([
      { id: 'b31', haber_zamani: gun(31), bagli: true, baslik_var: true, resmi: true },
      { id: 'b366', haber_zamani: gun(366), bagli: true, baslik_var: true, resmi: true },
    ], simdi)
    assert.deepEqual(p, { sil: [], nullla: ['b366'] })
  })
})

describe('kaynakDurumuYaz — yalnız sabit kodlar ve sayılar', () => {
  it('bilinmeyen anahtar, serbest metin, URL ve negatif sayı geçmez', () => {
    const gkg = { ...bosGkgSayaclari(), satir: 12, yasakli: -3, kotu: 'https://x.y' } as unknown as ReturnType<typeof bosGkgSayaclari>
    const yazi = kaynakDurumuYaz({
      resmi: {
        fed: { durum: 'tamam', http: 200, oge: 20, saklanan: 3, hatali: 0, ardisik_hata: 0 },
        ecb: { durum: 'baska bir şey <script>' as never, http: 503, oge: 0, saklanan: 0, hatali: 0, ardisik_hata: 2 },
      },
      gkg,
      lastupdate: 'tamam',
      hata_kodlari: ['saklama', 'serbest metin https://x.y' as never],
      veri_alindi: 'evet' as never,
    })
    const json = JSON.stringify(yazi)
    assert.ok(!json.includes('http'.concat('s://')), json)
    assert.ok(!json.includes('<script>'))
    assert.ok(!json.includes('kotu'))
    assert.equal(yazi.gkg.satir, 12)
    assert.equal(yazi.gkg.yasakli, 0)
    assert.equal(yazi.resmi.ecb?.durum, 'bilinmeyen')
    assert.deepEqual(yazi.hata_kodlari, ['saklama', 'bilinmeyen'])
    assert.equal(yazi.veri_alindi, false)
  })
  it('kuyruk / aday küme ölçülemediyse null kalır, 0\'a çevrilmez (V1)', () => {
    const bos = kaynakDurumuYaz({ resmi: {}, gkg: bosGkgSayaclari(), lastupdate: 'tamam', hata_kodlari: [], veri_alindi: true })
    assert.equal(bos.gkg.kuyruk, null)
    assert.equal(bos.gkg.aday_kume_7g, null)
    assert.equal(bos.gkg.satir, 0)
    const dolu = kaynakDurumuYaz({ resmi: {}, gkg: { ...bosGkgSayaclari(), kuyruk: 5, aday_kume_7g: 0 }, lastupdate: 'tamam', hata_kodlari: [], veri_alindi: true })
    assert.equal(dolu.gkg.kuyruk, 5)
    assert.equal(dolu.gkg.aday_kume_7g, 0)
  })
  it('yapısal: tüm değerler sayı, null ya da sabit kod kümesinden', () => {
    const yazi = kaynakDurumuYaz({ resmi: {}, gkg: bosGkgSayaclari(), lastupdate: 'bicim', hata_kodlari: [], veri_alindi: false })
    const gez = (v: unknown): void => {
      if (v === null || typeof v === 'number' || typeof v === 'boolean') return
      if (typeof v === 'string') return assert.match(v, /^[a-z_0-9]+$/)
      if (Array.isArray(v)) return v.forEach(gez)
      for (const x of Object.values(v as object)) gez(x)
    }
    gez(yazi)
    assert.ok(RESMI_DURUM_KODLARI.includes('tamam'))
  })
})

describe('devreKesikMi (D18)', () => {
  it('3 ardışık hatadan sonra devre açılır; iki koşu atlanır, üçüncüde yeniden denenir', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map(devreKesikMi), [false, false, false, true, true, false, true, true, false])
  })
})

describe('kilitSonucu (YM4)', () => {
  it('yalnız 23505 "koşuyu atla"; diğer DB hataları başarısız', () => {
    assert.equal(kilitSonucu(null), 'alindi')
    assert.equal(kilitSonucu({ code: '23505' }), 'mesgul')
    assert.equal(kilitSonucu({ code: '42P01' }), 'hata')
    assert.equal(kilitSonucu({ code: undefined }), 'hata')
  })
})
