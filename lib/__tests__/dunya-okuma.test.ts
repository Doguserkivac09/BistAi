/**
 * Dünya Gündemi — okuma ucu ve cron ucu (kabul 13, BM2 parça bazlı tazelik, sızıntı önlemi madde 9).
 */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NextRequest } from 'next/server'

import { HABER_SUTUNLARI, KOSU_SUTUNLARI, okumaYaniti, BAYAT_SAAT, type KosuSatiri } from '../dunya-gundemi/okuma'
import { bosGkgSayaclari } from '../dunya-gundemi/durum'

const SIMDI = new Date('2026-12-20T14:00:00Z')
const saatOnce = (s: number) => new Date(SIMDI.getTime() - s * 3600_000).toISOString()

function kosu(saat: number, durum: string, gkg: Partial<ReturnType<typeof bosGkgSayaclari>> = {}, resmi: Record<string, unknown> = {}): KosuSatiri {
  return {
    parca: 'topla', baslangic: saatOnce(saat), bitis: saatOnce(saat - 0.02), durum,
    kaynak_durumu: { resmi, gkg: { ...bosGkgSayaclari(), ...gkg }, lastupdate: 'tamam', hata_kodlari: [] },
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
  it('resmi açıklamalar: yeni önce, kaynak adı, yalnız https link; gizli alanlar yanıtta yok', () => {
    const y = okumaYaniti([haber({}), haber({ id: 'h2', url: 'javascript:alert(1)', haber_zamani: saatOnce(1) }), haber({ id: 'h3', kaynak_turu: 'gdelt', baslik_gosterilir: null })], [kosu(2, 'tam')], SIMDI)
    assert.deepEqual(y.resmi.map((r) => r.id), ['h2', 'h1'])
    assert.equal(y.resmi[0].url, null)
    assert.equal(y.resmi[1].kaynak, 'Fed')
    const json = JSON.stringify(y)
    for (const yasak of ['baslik_ai_girdisi', 'GİZLİ BAŞLIK', 'giris_token', 'hata_ozeti', 'gizli-hata']) assert.ok(!json.includes(yasak), yasak)
  })
  it('7 günden eski resmi açıklama listelenmez', () => {
    assert.equal(okumaYaniti([haber({ haber_zamani: saatOnce(24 * 8) })], [], SIMDI).resmi.length, 0)
  })
  it('tazelik parça bazında: son biten topla koşusu; 12 saati aşınca bayat (BM2)', () => {
    assert.equal(BAYAT_SAAT, 12)
    const taze = okumaYaniti([], [kosu(2, 'kismi')], SIMDI).tazelik.kaynaklar
    assert.equal(taze.bayat, false)
    assert.equal(taze.zaman, saatOnce(1.98))
    const bayat = okumaYaniti([], [kosu(1, 'basarisiz'), kosu(13, 'tam')], SIMDI).tazelik.kaynaklar
    assert.equal(bayat.bayat, true)
    assert.equal(bayat.sonKosuBasarisiz, true)
    assert.deepEqual(okumaYaniti([], [], SIMDI).tazelik.kaynaklar, { zaman: null, bayat: true, sonKosuBasarisiz: false })
  })
  it('son 24 saat sayaçları toplanır; kuyruk ve aday küme son koşudan', () => {
    const y = okumaYaniti([], [kosu(2, 'tam', { satir: 100, yasakli: 5, taninmis: 3, kuyruga_alinan: 3, bayat: 1, dosya_kacirilan: 0, kuyruk: 7, aday_kume_7g: 2 }), kosu(10, 'tam', { satir: 50, yasakli: 1, taninmis: 2, kuyruga_alinan: 2, bayat: 4, dosya_kacirilan: 1, kuyruk: 9, aday_kume_7g: 1 }), kosu(30, 'tam', { satir: 999 })], SIMDI)
    assert.deepEqual(y.sayaclar, { islenenGdelt: 150, yasakli: 6, taninmis: 5, kuyrugaAlinan: 5, bayat: 5, kacirilanDosya: 1, kuyruk: 7, adayKume7g: 2 })
  })
  it('yanıt vermeyen resmi akışlar ve GDELT dosya listesi hatası uyarı olarak döner', () => {
    const k = kosu(2, 'kismi', {}, { fed: { durum: 'tamam', http: 200, oge: 20, saklanan: 1, ardisik_hata: 0 }, ecb: { durum: 'http', http: 503, oge: 0, saklanan: 0, ardisik_hata: 1 } })
    ;(k.kaynak_durumu as { lastupdate: string }).lastupdate = 'hata'
    const y = okumaYaniti([], [k], SIMDI)
    assert.deepEqual(y.uyarilar, [{ kaynak: 'ECB', kod: 'http' }, { kaynak: 'GDELT dosya listesi', kod: 'hata' }])
  })
})

describe('GET /api/dunya-gundemi (kabul 13)', () => {
  it('?hikaye=abc → 400; geçersiz durum → 400', async () => {
    const { GET } = await import('../../app/api/dunya-gundemi/route')
    assert.equal((await GET(new NextRequest('http://localhost/api/dunya-gundemi?hikaye=abc'))).status, 400)
    assert.equal((await GET(new NextRequest('http://localhost/api/dunya-gundemi?durum=izleniyor'))).status, 400)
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
    ortam.CRON_SECRET = 'sahte-sir-0123456789abcdef'
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi?part=topla'))).status, 401)
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi?part=topla', { headers: { ['x-vercel-' + 'cron']: '1' } }))).status, 401)
    delete ortam.CRON_SECRET
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi?part=topla'))).status, 503)
  })
  it('yetkili ama geçersiz part → 400 (Faz 1a yalnız topla)', async () => {
    const { GET } = await import('../../app/api/cron/dunya-gundemi/route')
    ortam.CRON_SECRET = 'sahte-sir-0123456789abcdef'
    const yetki = { authorization: 'Bearer sahte-sir-0123456789abcdef' }
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi?part=hikaye', { headers: yetki }))).status, 400)
    assert.equal((await GET(new NextRequest('http://localhost/api/cron/dunya-gundemi', { headers: yetki }))).status, 400)
  })
})
