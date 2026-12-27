/**
 * Piyasa "Büyük resim" Faz 1b — müdür DÜZELT listesi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md rev.3).
 * 1: kademe 2 başlığı ve alt satır Fed/ECB'yi adlandırır (İ2/İ5). 2: 60 günlük verisi olmayan sektör "hızlanan" sayılmaz (İ3).
 * 3: temsilci kuralı tek yerde (M1). 4: tüketicisiz `resmi` alanı ve 7 günlük sorgusu kalktı (M7). 5: kademe 1 kısa görünüm notu.
 * 6: Varlıklar son kaydın yaşı ve bayat işareti. 7: KonuRozetleri kendi dosyasında.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { KADEME_BASLIKLARI } from '../dunya-gundemi/gundem-listeleri'
import { gundemListeleri, okumaYaniti, type HaberSatiri } from '../dunya-gundemi/okuma'
import { sektorIvmesi } from '../piyasa/sektor-ivme'
import type { Sector } from '../piyasa/tipler'
import { kayitYasi, type MakroKayit } from '../piyasa/buyuk-resim'
import { getSymbolsBySector, SECTOR_REPRESENTATIVES, sektorTemsilcileri } from '../sectors'
import { DunyaListeleri } from '../../components/new/dunya/DunyaListeleri'
import { SektorSeridi } from '../../components/new/piyasa/SektorSeridi'
import { VarliklarSeridi } from '../../components/new/piyasa/VarliklarSeridi'
import { SektorlerSekmesi } from '../../components/new/piyasa/SektorlerSekmesi'
import { MACRO_GECMIS_CACHE_CONTROL } from '../cache-headers'

;(globalThis as { React?: typeof React }).React = React

const KOK = join(__dirname, '..', '..')
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")
const render = (el: React.ReactElement) => metin(renderToStaticMarkup(el))

const SIMDI = new Date('2026-12-22T12:00:00Z')
const gunOnceIso = (g: number) => new Date(SIMDI.getTime() - g * 86_400_000).toISOString()
let sira = 0
const satir = (kimlik: string, baslik: string, g: number, id = `d${sira++}`): HaberSatiri => ({
  id, kaynak_turu: 'resmi', url: 'https://www.federalreserve.gov/a', yayinci_kimligi: kimlik, haber_zamani: gunOnceIso(g), baslik_gosterilir: baslik,
})
const FED_KARAR = 'Federal Reserve issues FOMC statement'
const FED_NOT = 'Implementation note issued December 10, 2026'
const ECB_KARAR = 'Monetary policy decisions'

describe('1: Fed/ECB adlandırılır, "merkez bankası" genellemesi yok', () => {
  it('kademe 2 başlığı "Fed ve ECB tutanakları"', () => {
    assert.equal(KADEME_BASLIKLARI[2], 'Fed ve ECB tutanakları')
  })
  it('alt satır "Fed/ECB kararları önce"; ekranda "merkez bankası" yok', () => {
    const g = gundemListeleri([satir('fed', FED_KARAR, 2), satir('ecb', ECB_KARAR, 3)], SIMDI)
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'tam', simdi: SIMDI.getTime() }))
    assert.match(t, /Sıra yayının türüne göredir \(Fed\/ECB kararları önce\); piyasa etkisinin büyüklüğü ölçülmedi\./)
    assert.ok(!/merkez bankası/i.test(t))
    assert.ok(!/merkez bankası/i.test(oku('components/new/dunya/DunyaListeleri.tsx')))
    assert.ok(!Object.values(KADEME_BASLIKLARI).some((b) => /merkez bankası/i.test(b)))
  })
})

describe('5: kademe 1 kısa görünüm kesilme notu', () => {
  const g = gundemListeleri([satir('fed', FED_KARAR, 3), satir('fed', FED_NOT, 3), satir('ecb', ECB_KARAR, 3), satir('fed', FED_KARAR, 40)], SIMDI)
  it('kısa görünüm: "Fed ve ECB\'nin son kararı · N kayıt"; "en yeni 2" yok', () => {
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'kisa', simdi: SIMDI.getTime() }))
    assert.match(t, /Fed ve ECB'nin son kararı · 4 kayıt/)
    assert.ok(!/en yeni 2/.test(t))
  })
  it('tam görünüm kesilmiyorsa not yok', () => {
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'tam', simdi: SIMDI.getTime() }))
    assert.ok(!t.includes("Fed ve ECB'nin son kararı"))
  })
})

// ── Sektör şeridi ─────────────────────────────────────────────────────────

const sektor = (id: string, p20: number, p60: number) => ({ sectorId: id, shortName: id.toUpperCase(), perf20d: p20, perf60d: p60 })
const tamSektor = (id: string, p20: number, p60: number) => ({ ...sektor(id, p20, p60), sectorName: id, compositeScore: p20, signal: 'notr' }) as unknown as Sector

describe('2: 60 günlük verisi olmayan sektör "hızlanan" sayılmaz (İ3)', () => {
  const liste = [sektor('a', 5, 0), sektor('b', 4, Number.NaN), sektor('c', 3, 3), sektor('d', -2, 0)]
  it('perf60d 0 ya da sonlu değilse hızlanan listesinde yok; sayısı döner', () => {
    const r = sektorIvmesi(liste)
    assert.deepEqual(r.hizlanan.map((x) => x.s.sectorId), ['c'])
    assert.equal(r.altmisVeriYok, 3)
    // Düşen listesi yalnız 20 günlük getiriye bakar.
    assert.deepEqual(r.dusen.map((x) => x.s.sectorId), ['d'])
  })
  it('şerit "n sektörde 60 günlük ortalaması yok" notunu yazar; hepsi varsa yazmaz', () => {
    const t = render(createElement(SektorSeridi, { durum: 'hazir', sektorler: liste, asOf: null, eksik: [], semboller: {} }))
    assert.match(t, /3 sektörde 60 günlük ortalaması yok/)
    const t2 = render(createElement(SektorSeridi, { durum: 'hazir', sektorler: [sektor('c', 3, 3)], asOf: null, eksik: [], semboller: {} }))
    assert.ok(!t2.includes('60 günlük ortalaması yok'))
  })
  it('şerit notu yumuşak: "ortalaması yok ya da 0,00"', () => {
    const t = render(createElement(SektorSeridi, { durum: 'hazir', sektorler: liste, asOf: null, eksik: [], semboller: {} }))
    assert.match(t, /60 günlük ortalaması yok ya da 0,00/)
  })
  it('Sektörler sekmesi de notu yazar; 60 gün sütunu veri yokken "—", boş liste metni veri yokluğunu söyler', () => {
    const t = render(createElement(SektorlerSekmesi, { sektorDurumu: 'hazir', sektorler: liste.map((x) => tamSektor(x.sectorId, x.perf20d, x.perf60d)), asOf: null, moversDurumu: 'hazir', movers: null }))
    assert.match(t, /3 sektörde 60 günlük ortalaması yok ya da 0,00/)
    assert.ok(!t.includes('+0.00%') && !t.includes('NaN'), t)
    const t2 = render(createElement(SektorlerSekmesi, { sektorDurumu: 'hazir', sektorler: [tamSektor('a', 5, 0)], asOf: null, moversDurumu: 'hazir', movers: null }))
    assert.ok(!t2.includes('60 günlük hızının üstüne çıkan sektör yok'), t2)
    assert.match(t2, /hızlanan listesine alınmadı/)
  })
  it('sector-engine.ts değişmedi: sinyal istemci tarafında 0/sonlu-değil kuralıyla', () => {
    assert.ok(oku('lib/piyasa/sektor-ivme.ts').includes('Number.isFinite'))
  })
})

describe('3: temsilci kuralı tek yerde (M1)', () => {
  it('temsilci varsa onlar; yoksa sektörün ilk 5 hissesi', () => {
    assert.deepEqual(sektorTemsilcileri('banka'), SECTOR_REPRESENTATIVES.banka)
    assert.equal(SECTOR_REPRESENTATIVES.diger, undefined)
    assert.deepEqual(sektorTemsilcileri('diger'), getSymbolsBySector('diger').slice(0, 5))
  })
  it('sektor-ivme ve sektorler-okuma ortak fonksiyonu çağırır; kural kopyası yok', () => {
    for (const yol of ['lib/piyasa/sektor-ivme.ts', 'lib/sektorler-okuma.ts']) {
      const k = oku(yol)
      assert.ok(k.includes('sektorTemsilcileri('), yol)
      assert.ok(!k.includes('slice(0, 5)'), yol)
      assert.ok(!k.includes('SECTOR_REPRESENTATIVES'), yol)
    }
  })
})

// ── /api/dunya-gundemi ────────────────────────────────────────────────────

describe('4: tüketicisiz `resmi` alanı ve 7 günlük sorgusu kalktı (M7)', () => {
  it('yanıtta `resmi` yok; gundem kartSatirlari\'ndan gelir', () => {
    const y = okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [satir('fed', FED_KARAR, 1)] })
    assert.ok(!('resmi' in y))
    assert.equal(y.gundem!.turSirasi[0].haberler[0].baslik, FED_KARAR)
  })
  it('route: tek haber sorgusu (kart/gündem), RESMI_GUN yok, 503 kararı haber okumasına bağlı değil', () => {
    const k = oku('app/api/dunya-gundemi/route.ts')
    assert.equal((k.match(/select\(HABER_SUTUNLARI\)/g) ?? []).length, 1)
    assert.ok(!k.includes('RESMI_GUN'))
    assert.match(k, /const hata = kosular\.error \?\? sonVerili\.error \?\? ilkKosu\.error\n/)
    assert.ok(!/\bresmi\b\s*[:,]/.test(oku('lib/dunya-gundemi/okuma.ts').split('export interface DunyaOkumaYaniti')[1].split('}')[0]))
  })
})

// ── Varlıklar ─────────────────────────────────────────────────────────────

describe('6: Varlıklar son kaydın yaşı ve bayat işareti', () => {
  // 2026-12-18 Cuma, 2026-12-21 Pazartesi, 2026-12-22 Salı; kayıt 06:00 UTC (09:00 TSİ), hafta içi.
  const t = (iso: string) => Date.parse(iso)
  it('aynı gün: saat cinsinden, bayat değil', () => {
    assert.deepEqual(kayitYasi('2026-12-22', t('2026-12-22T09:00:00Z')), { metin: '3 sa önce', bayat: false })
  })
  it('hafta sonu boşluğu bayat sayılmaz; pazartesi kaydı vakti geçince bayat', () => {
    assert.deepEqual(kayitYasi('2026-12-18', t('2026-12-21T06:30:00Z')), { metin: '3 gün önce', bayat: false })
    assert.deepEqual(kayitYasi('2026-12-18', t('2026-12-21T09:30:00Z')), { metin: '3 gün önce', bayat: true })
    assert.deepEqual(kayitYasi('2026-12-18', t('2026-12-20T12:00:00Z')), { metin: '2 gün önce', bayat: false })
  })
  it('geçersiz tarih → null', () => {
    assert.equal(kayitYasi('bozuk', t('2026-12-22T09:00:00Z')), null)
  })
  it('önbellek + cron kayması payı: geçmiş yanıtı s-maxage+swr ≤ 1 sa; 08:30 UTC\'de dünkü kayıt henüz bayat değil, 09:30\'da bayat', () => {
    assert.equal(MACRO_GECMIS_CACHE_CONTROL, 'public, s-maxage=1800, stale-while-revalidate=1800')
    assert.equal(kayitYasi('2026-12-21', t('2026-12-22T08:30:00Z'))!.bayat, false)
    assert.equal(kayitYasi('2026-12-21', t('2026-12-22T09:30:00Z'))!.bayat, true)
  })
  const kayit = (tarih: string): MakroKayit => ({
    snapshot_date: tarih, brent: 70, gold: 2000, usdtry: 40, dxy: 100, us10y: 4.2, vix: 15, bist100: 10000, silver: 30, eem: 40,
  })
  it('şerit başlığında yaş ve bayat işareti görünür', () => {
    const satirlar = [kayit('2026-12-17'), kayit('2026-12-18')]
    const bayat = render(createElement(VarliklarSeridi, { durum: 'hazir', satirlar, simdi: t('2026-12-22T09:00:00Z') }))
    // Faz 1c denetçi düzeltmesi 5: sabit "09:00 TSİ" kalktı; created_at yoksa saatsiz ifade.
    assert.match(bayat, /son kayıt 18 Ara, günlük sabah kaydı \(4 gün önce · bayat: beklenen günlük kayıt gelmedi\)/)
    const taze = render(createElement(VarliklarSeridi, { durum: 'hazir', satirlar, simdi: t('2026-12-18T07:00:00Z') }))
    assert.match(taze, /son kayıt 18 Ara, günlük sabah kaydı \(1 sa önce\)/)
    assert.ok(!taze.includes('bayat'))
  })
})

describe('7: KonuRozetleri kendi dosyasında', () => {
  it('DunyaListeleri rozeti KonuRozetleri.tsx\'ten alır; ResmiAciklamalar\'dan almaz', () => {
    const k = oku('components/new/dunya/DunyaListeleri.tsx')
    assert.ok(k.includes("from './KonuRozetleri'"))
    assert.ok(!k.includes("from './ResmiAciklamalar'"))
    assert.ok(oku('components/new/dunya/KonuRozetleri.tsx').includes('export function konuRozetleri'))
  })
})
