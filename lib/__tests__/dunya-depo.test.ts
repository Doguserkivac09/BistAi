/**
 * Dünya Gündemi — Supabase deposu: `{error}` dalları (M4) ve kilit (YM4). Sahte sorgu kurucusuyla; ağ yok.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { SupabaseClient } from '@supabase/supabase-js'

import { DepoHatasi, supabaseToplaDepo } from '../dunya-gundemi/depo'

type Yanit = { data: unknown; error: { code?: string; message?: string } | null }

/** Her `from(tablo)` çağrısı için sıradaki yanıtı döndüren zincirlenebilir sahte istemci. */
function sahteIstemci(yanitlar: Record<string, Yanit[]>, kayit: { tablo: string; islem: string; arg?: unknown; args?: unknown[] }[] = []) {
  const kurucu = (tablo: string) => {
    const zincir: Record<string, unknown> = {}
    const yontemler = ['select', 'insert', 'update', 'upsert', 'delete', 'eq', 'neq', 'in', 'lt', 'lte', 'gte', 'gt', 'is', 'not', 'or', 'order', 'limit', 'range', 'single', 'maybeSingle']
    for (const y of yontemler) {
      zincir[y] = (...args: unknown[]) => {
        kayit.push({ tablo, islem: y, arg: args[0], args })
        return zincir
      }
    }
    zincir.then = (coz: (v: Yanit) => unknown, red: (e: unknown) => unknown) => {
      const s = yanitlar[tablo]?.shift() ?? { data: [], error: null }
      return Promise.resolve(s).then(coz, red)
    }
    return zincir
  }
  return { from: kurucu } as unknown as SupabaseClient
}

const SIMDI = new Date('2026-12-20T14:20:00Z')

describe('kilitAl (YM4)', () => {
  it('yarım kalan koşu önce kapatılır, sonra insert; başarılıysa kosuId', async () => {
    const kayit: { tablo: string; islem: string; arg?: unknown }[] = []
    const d = supabaseToplaDepo(sahteIstemci({ dunya_kosular: [{ data: null, error: null }, { data: { id: 'k1' }, error: null }] }, kayit), 120)
    assert.deepEqual(await d.kilitAl(SIMDI), { durum: 'alindi', kosuId: 'k1' })
    const islemler = kayit.filter((k) => ['update', 'insert'].includes(k.islem)).map((k) => k.islem)
    assert.deepEqual(islemler, ['update', 'insert'])
  })
  it('23505 → mesgul (koşu atlanır)', async () => {
    const d = supabaseToplaDepo(sahteIstemci({ dunya_kosular: [{ data: null, error: null }, { data: null, error: { code: '23505' } }] }), 120)
    assert.deepEqual(await d.kilitAl(SIMDI), { durum: 'mesgul' })
  })
  it('başka DB hatası → hata (başarısız)', async () => {
    const d = supabaseToplaDepo(sahteIstemci({ dunya_kosular: [{ data: null, error: null }, { data: null, error: { code: '42P01' } }] }), 120)
    assert.deepEqual(await d.kilitAl(SIMDI), { durum: 'hata' })
    const d2 = supabaseToplaDepo(sahteIstemci({ dunya_kosular: [{ data: null, error: { code: '57014' } }] }), 120)
    assert.deepEqual(await d2.kilitAl(SIMDI), { durum: 'hata' })
  })
})

describe('{error} dalları fırlatır (sessiz hata yok)', () => {
  it('haberEkle: upsert hatası DepoHatasi; başarıda eklenen sayısı', async () => {
    const kayit: { tablo: string; islem: string; arg?: unknown }[] = []
    const d = supabaseToplaDepo(sahteIstemci({ dunya_haberleri: [{ data: null, error: { code: '23514', message: 'gizli ayrıntı' } }, { data: [{ id: 'a' }, { id: 'b' }], error: null }] }, kayit), 120)
    const k = { kaynak_turu: 'resmi' as const, url: 'https://www.federalreserve.gov/a', alan_adi: 'www.federalreserve.gov', yayinci_kimligi: 'fed', dil: 'en', temalar: [], ulke_kodlari: [], haber_zamani: SIMDI.toISOString(), gkg_damga: null, baslik_hash: 'x', baslik_ai_girdisi: 'A', baslik_gosterilir: 'A', varlik_gruplari: [] }
    await assert.rejects(d.haberEkle([k]), (e: unknown) => e instanceof DepoHatasi && e.kod === '23514' && !e.message.includes('gizli'))
    assert.equal(await d.haberEkle([k]), 2)
    const upsert = kayit.find((x) => x.islem === 'upsert')
    assert.ok(upsert)
  })
  it('dosyaYaz, kosuBitir, bayatYap hatası fırlatır', async () => {
    const hata = { data: null, error: { code: 'XX000' } }
    const d = supabaseToplaDepo(sahteIstemci({ dunya_gkg_dosyalari: [hata], dunya_kosular: [hata], dunya_haberleri: [hata] }), 120)
    await assert.rejects(d.dosyaYaz({ damga: '20261220141500', durum: 'islendi', deneme: 0, satir_sayisi: 1, saklanan_sayisi: 0, zip_bayt: 1, md5_dogrulandi: null, son_deneme: '' }), DepoHatasi)
    await assert.rejects(d.kosuBitir('k', 'tam', { resmi: {}, gkg: {} as never, lastupdate: 'tamam', hata_kodlari: [], veri_alindi: false }, null), DepoHatasi)
    await assert.rejects(d.bayatYap(['a'], SIMDI), DepoHatasi)
  })
})

describe('sorgu biçimi (V6, V2, V-not)', () => {
  type Kayit = { tablo: string; islem: string; arg?: unknown; args?: unknown[] }
  const zincirde = (kayit: Kayit[], islem: string) => kayit.filter((k) => k.islem === islem)

  it('saklama adayları: başlığı duran ya da hikâyeye atanmamış satırlar (metinsiz satırlar da silinir; bağlı + NULL\'lanmış satırlarda takılmaz)', async () => {
    const kayit: Kayit[] = []
    const d = supabaseToplaDepo(sahteIstemci({}, kayit), 120)
    await d.saklamaAdaylari({ diger: SIMDI.toISOString(), resmi: SIMDI.toISOString() })
    const or = kayit.filter((k) => k.tablo === 'dunya_haberleri' && k.islem === 'or')
    assert.equal(or.length, 2)
    for (const x of or) assert.equal(x.arg, 'baslik_ai_girdisi.not.is.null,islem_sonucu.is.null,islem_sonucu.neq.atandi')
  })
  it('saklama adayları: GDELT/yayıncı ve resmi iki ayrı sorgu, her biri kendi sınırı ve 2000\'lik penceresiyle (rev.3 D-S1)', async () => {
    const kayit: Kayit[] = []
    const diger = '2026-11-20T14:20:00.000Z'
    const resmi = '2025-12-20T14:20:00.000Z'
    const gdelt = Array.from({ length: 2000 }, (_, i) => ({ id: `g${i}`, haber_zamani: '2026-10-01T00:00:00.000Z', baslik_ai_girdisi: 'x' }))
    const res = Array.from({ length: 600 }, (_, i) => ({ id: `r${i}`, haber_zamani: '2025-06-01T00:00:00.000Z', baslik_ai_girdisi: 'y' }))
    const d = supabaseToplaDepo(sahteIstemci({ dunya_haberleri: [{ data: gdelt, error: null }, { data: res, error: null }] }, kayit), 120)
    const a = await d.saklamaAdaylari({ diger, resmi })
    assert.equal(a.filter((x) => !x.resmi).length, 2000, 'GDELT temizliği resmi satırlar yüzünden kısalmaz')
    assert.equal(a.filter((x) => x.resmi).length, 600)
    const h = kayit.filter((k) => k.tablo === 'dunya_haberleri')
    assert.ok(h.some((k) => k.islem === 'neq' && k.arg === 'kaynak_turu'))
    assert.ok(h.some((k) => k.islem === 'eq' && k.arg === 'kaynak_turu'))
    assert.deepEqual(h.filter((k) => k.islem === 'neq').map((k) => k.args), [['kaynak_turu', 'resmi']])
    assert.deepEqual(h.filter((k) => k.islem === 'eq').map((k) => k.args), [['kaynak_turu', 'resmi']])
    assert.deepEqual(h.filter((k) => k.islem === 'lt').map((k) => k.args), [['haber_zamani', diger], ['haber_zamani', resmi]])
    assert.deepEqual(h.filter((k) => k.islem === 'limit').map((k) => k.arg), [2000, 2000])
  })
  it('BM-1: aday haberleri varlık gruplarını okur, başlık metnini okumaz; GDELT ve resmi birlikte', async () => {
    const kayit: Kayit[] = []
    const d = supabaseToplaDepo(sahteIstemci({ dunya_haberleri: [{ data: [{ alan_adi: 'www.ecb.europa.eu', yayinci_kimligi: 'ecb', baslik_hash: 'h', varlik_gruplari: ['opec'], haber_zamani: SIMDI.toISOString(), kaynak_turu: 'resmi' }], error: null }] }, kayit), 120)
    const r = await d.adayHaberleri(SIMDI.toISOString())
    const sec = zincirde(kayit, 'select').map((k) => String(k.arg))
    assert.ok(sec.some((x) => x.includes('varlik_gruplari')))
    assert.ok(!sec.some((x) => x.includes('baslik_ai_girdisi')))
    assert.ok(!kayit.some((k) => k.islem === 'eq' && k.arg === 'kaynak_turu'))
    assert.deepEqual(r, [{ alanAdi: 'www.ecb.europa.eu', yayinciKimligi: 'ecb', baslikHash: 'h', varlikGruplari: ['opec'], zaman: SIMDI.toISOString(), kaynakTuru: 'resmi' }])
  })
  it('BM-1: AI kuyruğu yalnız metni olan satırlar (bekleyenHaberler başlığı NULL olanı okumaz)', async () => {
    const kayit: Kayit[] = []
    const d = supabaseToplaDepo(sahteIstemci({}, kayit), 120)
    await d.bekleyenHaberler()
    assert.ok(kayit.some((k) => k.islem === 'not' && k.arg === 'baslik_ai_girdisi'))
  })
  it('sayfalı okumalarda ikincil sıralama id (kararlı sayfalama)', async () => {
    const kayit: Kayit[] = []
    const d = supabaseToplaDepo(sahteIstemci({}, kayit), 120)
    await d.bekleyenHaberler()
    await d.adayHaberleri(SIMDI.toISOString())
    assert.deepEqual(zincirde(kayit, 'order').map((k) => k.arg), ['haber_zamani', 'id', 'haber_zamani', 'id'])
    assert.ok(zincirde(kayit, 'select').some((k) => String(k.arg).includes('kaynak_turu')))
  })
  it('sonResmiDurumu kaynak_durumu NULL olan koşuyu atlar', async () => {
    const kayit: Kayit[] = []
    const d = supabaseToplaDepo(sahteIstemci({}, kayit), 120)
    await d.sonResmiDurumu()
    assert.ok(kayit.some((k) => k.islem === 'not' && k.arg === 'kaynak_durumu'))
  })
  it('pencereOncesiSonDamga: en büyük damga; kayıt yoksa null; hata fırlatır', async () => {
    const d = supabaseToplaDepo(sahteIstemci({ dunya_gkg_dosyalari: [{ data: [{ damga: '20261219010000' }], error: null }, { data: [], error: null }, { data: null, error: { code: 'XX000' } }] }), 120)
    assert.equal(await d.pencereOncesiSonDamga('20261219143000'), '20261219010000')
    assert.equal(await d.pencereOncesiSonDamga('20261219143000'), null)
    await assert.rejects(d.pencereOncesiSonDamga('20261219143000'), DepoHatasi)
  })
  it('dosyalarYaz 200\'lük parçalarla upsert eder, hata fırlatır', async () => {
    const kayit: Kayit[] = []
    const satir = (i: number) => ({ damga: String(20261101000000 + i), durum: 'kacirilan' as const, deneme: 0, satir_sayisi: null, saklanan_sayisi: null, zip_bayt: null, md5_dogrulandi: null, son_deneme: '' })
    const d = supabaseToplaDepo(sahteIstemci({}, kayit), 120)
    await d.dosyalarYaz(Array.from({ length: 450 }, (_, i) => satir(i)))
    assert.deepEqual(zincirde(kayit, 'upsert').map((k) => (k.arg as unknown[]).length), [200, 200, 50])
    const d2 = supabaseToplaDepo(sahteIstemci({ dunya_gkg_dosyalari: [{ data: null, error: { code: 'XX000' } }] }), 120)
    await assert.rejects(d2.dosyalarYaz([satir(1)]), DepoHatasi)
  })
})

describe('adayHaberleri sayfa tavanı', () => {
  it('10 sayfanın hepsi doluysa (10k satır, eksik okuma) DepoHatasi fırlatır — ölçüm null olur, eksik sayı yazılmaz', async () => {
    const satir = { alan_adi: 'a.com', yayinci_kimligi: 'srmg', baslik_hash: 'h', varlik_gruplari: [], haber_zamani: SIMDI.toISOString(), kaynak_turu: 'gdelt' }
    const sayfa = () => ({ data: Array.from({ length: 1000 }, () => satir), error: null })
    const d = supabaseToplaDepo(sahteIstemci({ dunya_haberleri: Array.from({ length: 10 }, sayfa) }), 120)
    await assert.rejects(d.adayHaberleri(SIMDI.toISOString()), (e: unknown) => e instanceof DepoHatasi && e.kod === 'sayfa_tavani')
  })
  it('tavanın altında kalırsa satırlar döner', async () => {
    const satir = { alan_adi: 'a.com', yayinci_kimligi: 'srmg', baslik_hash: 'h', varlik_gruplari: [], haber_zamani: SIMDI.toISOString(), kaynak_turu: 'gdelt' }
    const d = supabaseToplaDepo(sahteIstemci({ dunya_haberleri: [{ data: Array.from({ length: 1000 }, () => satir), error: null }, { data: [satir], error: null }] }), 120)
    assert.equal((await d.adayHaberleri(SIMDI.toISOString())).length, 1001)
  })
})

describe('ilkKosuBaslangic (son tur, madde 9)', () => {
  it('en eski topla koşusunun başlangıcı; yoksa null; hata fırlatır', async () => {
    const kayit: { tablo: string; islem: string; arg?: unknown }[] = []
    const d = supabaseToplaDepo(sahteIstemci({ dunya_kosular: [{ data: [{ baslangic: '2026-11-01T03:00:00Z' }], error: null }, { data: [], error: null }, { data: null, error: { code: 'XX000' } }] }, kayit), 120)
    assert.equal(await d.ilkKosuBaslangic(), '2026-11-01T03:00:00Z')
    assert.equal(await d.ilkKosuBaslangic(), null)
    await assert.rejects(d.ilkKosuBaslangic(), DepoHatasi)
    assert.ok(kayit.some((k) => k.islem === 'order' && k.arg === 'baslangic'))
  })
})
