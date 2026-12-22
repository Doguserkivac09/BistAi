/**
 * Dünya Gündemi — okuma ucu ve cron ucu (kabul 13, BM2 parça bazlı tazelik, sızıntı önlemi madde 9).
 */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NextRequest } from 'next/server'

import { HABER_SUTUNLARI, KOSU_SUTUNLARI, okumaYaniti as okumaHam, TAZELIK_BAYAT_SAAT, type HaberSatiri, type KosuSatiri, type OkumaEk } from '../dunya-gundemi/okuma'
import { KART_HABER_GUN } from '../dunya-gundemi/sabitler'
import { bosGkgSayaclari } from '../dunya-gundemi/durum'

const SIMDI = new Date('2026-12-20T14:00:00Z')
const saatOnce = (s: number) => new Date(SIMDI.getTime() - s * 3600_000).toISOString()

const BOS_EK: OkumaEk = { sonVeriliKosu: null, ilkKosuBaslangic: null }
const okumaYaniti = (k: KosuSatiri[], s: Date, ek: OkumaEk = BOS_EK) => okumaHam(k, s, ek)

function kosu(saat: number, durum: string, gkg: Partial<ReturnType<typeof bosGkgSayaclari>> = {}, resmi: Record<string, unknown> = {}, ek: { hata_kodlari?: string[]; veri_alindi?: boolean } = {}): KosuSatiri {
  return {
    parca: 'topla', baslangic: saatOnce(saat), bitis: saatOnce(saat - 0.02), durum,
    kaynak_durumu: { resmi, gkg: { ...bosGkgSayaclari(), ...gkg }, lastupdate: 'tamam', hata_kodlari: ek.hata_kodlari ?? [], veri_alindi: ek.veri_alindi ?? true },
    // Okuma ucu bu sütunları istemez; gelse de yanıta geçmemeli.
    giris_token: 999, hata_ozeti: 'gizli-hata',
  } as unknown as KosuSatiri
}

describe('sütun listeleri (açık, * yok)', () => {
  it('dunya_haberleri 8 sütun, baslik_ai_girdisi yok', () => {
    assert.equal(HABER_SUTUNLARI, 'id,kaynak_turu,url,alan_adi,yayinci_kimligi,dil,haber_zamani,baslik_gosterilir')
    assert.equal(KOSU_SUTUNLARI, 'parca,baslangic,bitis,durum,kaynak_durumu')
  })
})

describe('okumaYaniti', () => {
  const haber = (o: Record<string, unknown>) => ({
    id: 'h1', kaynak_turu: 'resmi', url: 'https://www.federalreserve.gov/a.htm', alan_adi: 'www.federalreserve.gov', yayinci_kimligi: 'fed', dil: 'en',
    haber_zamani: saatOnce(5), baslik_gosterilir: 'Federal Reserve Board announces X', baslik_ai_girdisi: 'GİZLİ BAŞLIK', ...o,
  })
  // 7 günlük `resmi` alanı kalktı (Faz 1b DÜZELT 4); aynı beklentiler `gundem` (kartSatirlari) üzerinden.
  it('resmi açıklamalar: yeni önce, kaynak adı, yalnız https link; gizli alanlar yanıtta yok', () => {
    const satirlar = [haber({}), haber({ id: 'h2', url: 'javascript:alert(1)', haber_zamani: saatOnce(1) }), haber({ id: 'h3', kaynak_turu: 'gdelt', baslik_gosterilir: null })] as unknown as HaberSatiri[]
    const y = okumaYaniti([kosu(2, 'tam')], SIMDI, { ...BOS_EK, kartSatirlari: satirlar })
    const liste = y.gundem!.turSirasi.flatMap((k) => k.haberler)
    assert.deepEqual(liste.map((r) => r.id), ['h2', 'h1'])
    assert.equal(liste[0].url, null)
    assert.equal(liste[1].kaynak, 'Fed')
    const json = JSON.stringify(y)
    for (const yasak of ['baslik_ai_girdisi', 'GİZLİ BAŞLIK', 'giris_token', 'hata_ozeti', 'gizli-hata']) assert.ok(!json.includes(yasak), yasak)
  })
  it('okuma penceresinden (KART_HABER_GUN) eski resmi açıklama listelenmez', () => {
    const y = okumaYaniti([], SIMDI, { ...BOS_EK, kartSatirlari: [haber({ haber_zamani: saatOnce(24 * (KART_HABER_GUN + 1)) })] as unknown as HaberSatiri[] })
    assert.equal(y.gundem!.turSirasi.flatMap((k) => k.haberler).length, 0)
  })
  it('tazelik parça bazında: son biten topla koşusu; 12 saati aşınca bayat (BM2)', () => {
    assert.equal(TAZELIK_BAYAT_SAAT, 12)
    const taze = okumaYaniti([kosu(2, 'kismi')], SIMDI).tazelik.kaynaklar
    assert.equal(taze.bayat, false)
    assert.equal(taze.zaman, saatOnce(1.98))
    const bayat = okumaYaniti([kosu(1, 'basarisiz'), kosu(13, 'tam')], SIMDI).tazelik.kaynaklar
    assert.equal(bayat.bayat, true)
    assert.equal(bayat.sonKosuBasarisiz, true)
    assert.deepEqual(okumaYaniti([], SIMDI).tazelik.kaynaklar, { zaman: null, bayat: true, sonKosuBasarisiz: false })
  })
  it('son 24 saat sayaçları toplanır; kuyruk ve aday küme son koşudan', () => {
    const y = okumaYaniti([kosu(2, 'tam', { satir: 100, yasakli: 5, taninmis: 3, kuyruga_alinan: 3, bayat: 1, dosya_kacirilan: 0, kuyruk: 7, aday_kume_7g: 2 }), kosu(10, 'tam', { satir: 50, yasakli: 1, taninmis: 2, kuyruga_alinan: 2, bayat: 4, dosya_kacirilan: 1, kuyruk: 9, aday_kume_7g: 1 }), kosu(30, 'tam', { satir: 999 })], SIMDI)
    assert.deepEqual(y.sayaclar, { islenenGdelt: 150, yasakli: 6, taninmis: 5, kuyrugaAlinan: 5, kuyrugaAlinanResmi: 0, bayat: 5, kacirilanDosya: 1, kuyruk: 7, adayKume7g: 2, adayKume7gResmi: null })
  })
  it('D2: son 24 saatte tamamlanmış koşu yoksa sayaçlar null (0 değil)', () => {
    assert.equal(okumaYaniti([kosu(30, 'tam', { satir: 999 })], SIMDI).sayaclar, null)
    assert.equal(okumaYaniti([], SIMDI).sayaclar, null)
  })
  it('V1: bayat / aday_kume aşaması hata verdiyse kuyruk / aday küme null — eski satırda 0 yazılı olsa bile', () => {
    const y = okumaYaniti([kosu(2, 'kismi', { kuyruk: 0, aday_kume_7g: 0 }, {}, { hata_kodlari: ['bayat', 'aday_kume'] })], SIMDI)
    assert.equal(y.sayaclar!.kuyruk, null)
    assert.equal(y.sayaclar!.adayKume7g, null)
    const y2 = okumaYaniti([kosu(2, 'tam', { kuyruk: null, aday_kume_7g: 3 })], SIMDI)
    assert.equal(y2.sayaclar!.kuyruk, null)
    assert.equal(y2.sayaclar!.adayKume7g, 3)
  })
  it('BM-1: yalnız resmi kaynaklarla aday küme ayrı döner; aday_kume aşaması hata verdiyse null', () => {
    assert.equal(okumaYaniti([kosu(2, 'tam', { aday_kume_7g: 1, aday_kume_7g_resmi: 3 })], SIMDI).sayaclar!.adayKume7gResmi, 3)
    assert.equal(okumaYaniti([kosu(2, 'kismi', { aday_kume_7g_resmi: 3 }, {}, { hata_kodlari: ['aday_kume'] })], SIMDI).sayaclar!.adayKume7gResmi, null)
  })
  it('V4: GDELT ve resmi kuyruğa alınan ayrı', () => {
    const y = okumaYaniti([kosu(2, 'tam', { kuyruga_alinan: 4, resmi_kuyruga_alinan: 9 })], SIMDI)
    assert.equal(y.sayaclar!.kuyrugaAlinan, 4)
    assert.equal(y.sayaclar!.kuyrugaAlinanResmi, 9)
  })
  it('V3: tazelik yalnız veri alınan koşuyla ilerler; GKG dosya hatası uyarı olur', () => {
    const y = okumaYaniti([kosu(1, 'kismi', {}, {}, { veri_alindi: false, hata_kodlari: ['gkg_dosya'] }), kosu(9, 'tam')], SIMDI)
    assert.equal(y.tazelik.kaynaklar.zaman, saatOnce(8.98))
    assert.deepEqual(y.uyarilar, [{ kaynak: 'GDELT dosyaları', kod: 'dosya_hata' }])
  })
  it('8: satır yazım hatası (gkg_yazim) uyarı olur', () => {
    const y = okumaYaniti([kosu(1, 'kismi', { satir_red: 2 }, {}, { hata_kodlari: ['gkg_yazim'] })], SIMDI)
    assert.deepEqual(y.uyarilar, [{ kaynak: 'GDELT kayıtları', kod: 'yazim' }])
  })
  it('tazelik 48 saatlik pencerenin dışındaki son veri alınan koşudan da gelir; hiç yoksa null', () => {
    const eski = kosu(60, 'tam')
    const y = okumaYaniti([kosu(1, 'basarisiz', {}, {}, { veri_alindi: false })], SIMDI, { sonVeriliKosu: eski, ilkKosuBaslangic: saatOnce(100) })
    assert.equal(y.tazelik.kaynaklar.zaman, saatOnce(59.98))
    assert.equal(y.tazelik.kaynaklar.bayat, true)
    assert.equal(okumaYaniti([kosu(1, 'basarisiz', {}, {}, { veri_alindi: false })], SIMDI).tazelik.kaynaklar.zaman, null)
  })
  it('aday konu ölçümü: başlangıç ve 7 gün doldu mu', () => {
    assert.deepEqual(okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: saatOnce(24 * 3) }).olcum, { baslangic: saatOnce(24 * 3), yediGunDoldu: false })
    assert.equal(okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: saatOnce(24 * 7 + 1) }).olcum.yediGunDoldu, true)
    assert.deepEqual(okumaYaniti([], SIMDI).olcum, { baslangic: null, yediGunDoldu: false })
  })
  it('yanıt vermeyen resmi akışlar ve GDELT dosya listesi hatası uyarı olarak döner', () => {
    const k = kosu(2, 'kismi', {}, { fed: { durum: 'tamam', http: 200, oge: 20, saklanan: 1, ardisik_hata: 0 }, ecb: { durum: 'http', http: 503, oge: 0, saklanan: 0, ardisik_hata: 1 } })
    ;(k.kaynak_durumu as { lastupdate: string }).lastupdate = 'hata'
    const y = okumaYaniti([k], SIMDI)
    assert.deepEqual(y.uyarilar, [{ kaynak: 'ECB', kod: 'http' }, { kaynak: 'GDELT dosya listesi', kod: 'hata' }])
  })
})

describe('GET /api/dunya-gundemi (kabul 13)', () => {
  it('?hikaye=abc → 400; geçersiz durum → 400', async () => {
    const { GET } = await import('../../app/api/dunya-gundemi/route')
    assert.equal((await GET(new NextRequest('http://localhost/api/dunya-gundemi?hikaye=abc'))).status, 400)
    assert.equal((await GET(new NextRequest('http://localhost/api/dunya-gundemi?durum=izleniyor'))).status, 400)
  })
  it('yapısal: son veri alınan koşu ve ilk koşu ayrıca okunur (tazelik / ölçüm başlangıcı)', () => {
    const kaynak = readFileSync(join(process.cwd(), 'app/api/dunya-gundemi/route.ts'), 'utf8')
    assert.ok(kaynak.includes("kaynak_durumu->>veri_alindi"))
    assert.ok(/ascending: true \}\)\.limit\(1\)/.test(kaynak))
  })
  it('11: RESMI_GUN okuma ucunda kullanılmıyor (7 günlük sorgu kalktı); okuma.ts yeniden dışa aktarmıyor', () => {
    const route = readFileSync(join(process.cwd(), 'app/api/dunya-gundemi/route.ts'), 'utf8')
    const okuma = readFileSync(join(process.cwd(), 'lib/dunya-gundemi/okuma.ts'), 'utf8')
    assert.ok(!route.includes('RESMI_GUN'))
    assert.ok(!/export \{ RESMI_GUN \}/.test(okuma))
  })
  it('yapısal: çerezsiz anon istemci; service-role, supabase-server ve dış fetch yok; açık sütun listesi', () => {
    const kaynak = readFileSync(join(process.cwd(), 'app/api/dunya-gundemi/route.ts'), 'utf8')
    assert.ok(kaynak.includes('NEXT_PUBLIC_SUPABASE_ANON_KEY'))
    assert.ok(!/SERVICE_ROLE|supabase-server|supabase-admin|createAdminClient/.test(kaynak))
    assert.ok(!/\bfetch\(/.test(kaynak))
    assert.ok(!/select\(\s*['"]\*/.test(kaynak))
    assert.ok(kaynak.includes('persistSession: false'))
    assert.ok(kaynak.includes('checkRateLimit'))
    assert.ok(kaynak.includes('s-maxage=600'))
  })
})

describe('GET /api/cron/dunya-gundemi', () => {
  const ortam = process.env as Record<string, string | undefined>
  let eski: string | undefined
  beforeEach(() => { eski = ortam.CRON_SECRET })
  afterEach(() => { if (eski === undefined) delete ortam.CRON_SECRET; else ortam.CRON_SECRET = eski })

  it('başlıksız 401, sır yoksa 503, yalnız cron başlığıyla 401', async (t) => {
    t.mock.method(console, 'error', () => {})
    const { GET } = await import('../../app/api/cron/dunya-gundemi/route')
    ortam.CRON_SECRET = 'test'
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi?part=topla'))).status, 401)
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi?part=topla', { headers: { ['x-vercel-' + 'cron']: '1' } }))).status, 401)
    delete ortam.CRON_SECRET
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi?part=topla'))).status, 503)
  })
  it('yetkili ama geçersiz part → 400 (Faz 1a yalnız topla)', async () => {
    const { GET } = await import('../../app/api/cron/dunya-gundemi/route')
    ortam.CRON_SECRET = 'test'
    const yetki = { authorization: 'Bearer test' }
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi?part=hikaye', { headers: yetki }))).status, 400)
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi', { headers: yetki }))).status, 400)
  })
})
