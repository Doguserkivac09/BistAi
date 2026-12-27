/**
 * Piyasa "Büyük resim" Faz 1b (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md "Teknik tasarım (Faz 1b)" rev.3,
 * kabul 3–5, 9–13). Sekme/URL ve bağlantılar: piyasa-sekmeleri.test.ts; Dünya listeleri (kabul 6–8):
 * piyasa-buyuk-resim-faz1b-dunya.test.ts; saklama: dunya-kuyruk/dunya-topla/dunya-depo.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  bpMetni, sonGunler, varlikSatiri, varliklarGorunumu, xu100Usd, yuzdeMetni, type MakroKayit,
} from '../piyasa/buyuk-resim'
import { sektorIvmesi, temsilciSayisi } from '../piyasa/sektor-ivme'
import { okumaYaniti, type HaberSatiri, type ResmiAciklama } from '../dunya-gundemi/okuma'
import { VarliklarSeridi } from '../../components/new/piyasa/VarliklarSeridi'
import { SektorSeridi } from '../../components/new/piyasa/SektorSeridi'
import { SektorlerSekmesi } from '../../components/new/piyasa/SektorlerSekmesi'
import { EmtiaSekmesi } from '../../components/new/piyasa/EmtiaSekmesi'
import { BuyukResim } from '../../components/new/piyasa/BuyukResim'
import { DunyaListeleri } from '../../components/new/dunya/DunyaListeleri'

;(globalThis as { React?: typeof React }).React = React

const KOK = join(__dirname, '..', '..')
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")
const render = (el: React.ReactElement) => metin(renderToStaticMarkup(el))

/** 2026-11-01'den başlayarak ardışık takvim günleri (YYYY-MM-DD). */
const gun = (i: number) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10)
const kayit = (i: number, o: Partial<MakroKayit> = {}): MakroKayit => ({
  snapshot_date: gun(i), brent: 70 + i, gold: 2000 + i, usdtry: 40, dxy: 100, us10y: 4.2, vix: 15, bist100: 10000, silver: 30, eem: 40, ...o,
})

// ── Varlıklar şeridi ──────────────────────────────────────────────────────

describe('kabul 3: Varlıklar — XU100 USD, bp, veri hatası', () => {
  it('bist100 10000→11000, usdtry 40→44 → TL +10,0%, USD bazlı 0,0%', () => {
    const s = [kayit(0, { bist100: 10000, usdtry: 40 }), kayit(1, { bist100: 11000, usdtry: 44 })]
    const tl = varlikSatiri(s, 'bist100')
    assert.equal(yuzdeMetni(((tl.son!.deger - tl.onceki!.deger) / tl.onceki!.deger) * 100), '+10,0%')
    const g = varliklarGorunumu(s)
    assert.equal(g.satirlar.find((r) => r.alan === 'bist100')!.onceki, '+10,0%')
    assert.equal(g.satirlar.find((r) => r.alan === 'xu100usd')!.onceki, '0,0%')
    assert.equal(g.satirlar.find((r) => r.alan === 'xu100usd')!.deger, 'XU100 ÷ USD/TRY')
  })
  it('usdtry=null olan kayıt USD serisinden düşer (iki alan birlikte dolu)', () => {
    const s = [kayit(0, { bist100: 10000, usdtry: 40 }), kayit(1, { bist100: 10500, usdtry: null }), kayit(2, { bist100: 11000, usdtry: 44 })]
    const u = xu100Usd(s)
    assert.equal(u.n, 2)
    assert.equal(u.onceki!.tarih, gun(0))
    assert.equal(u.son!.deger, 250)
  })
  it('us10y 4,20 → 4,35 → "+15 bp" (% yok); 42 → "veri hatası şüphesi", değişim yok', () => {
    const g = varliklarGorunumu([kayit(0, { us10y: 4.2 }), kayit(1, { us10y: 4.35 })])
    const r = g.satirlar.find((x) => x.alan === 'us10y')!
    assert.equal(r.onceki, '+15 bp')
    assert.ok(!r.onceki!.includes('%'))
    assert.equal(bpMetni(0), '0 bp')
    const h = varliklarGorunumu([kayit(0, { us10y: 4.2 }), kayit(1, { us10y: 42 })]).satirlar.find((x) => x.alan === 'us10y')!
    assert.equal(h.deger, 'veri hatası şüphesi')
    assert.equal(h.onceki, null)
    assert.equal(h.yirmi, null)
  })
  it('yüzde biçimi: işaretli, bir ondalık, virgül', () => {
    assert.equal(yuzdeMetni(1.234), '+1,2%')
    assert.equal(yuzdeMetni(-0.04), '0,0%')
    assert.equal(yuzdeMetni(-2.06), '-2,1%')
  })
})

describe('kabul 4: gösterge başına referans (D4)', () => {
  const s = Array.from({ length: 22 }, (_, i) => kayit(i, i === 10 ? { brent: null } : {}))
  it('Brent "20 kayıt önce" kendi dolu kayıtlarında 20 geri (diğerlerinden bir gün önce)', () => {
    assert.equal(varlikSatiri(s, 'brent').yirmiOnce!.tarih, gun(0))
    assert.equal(varlikSatiri(s, 'gold').yirmiOnce!.tarih, gun(1))
    assert.equal(varlikSatiri(s, 'brent').n, 21)
  })
  it('ortak başlık tarihi çoğunluktan; farklı olan Brent satırında yazılı, diğerlerinde yok', () => {
    const g = varliklarGorunumu(s)
    assert.equal(g.son, gun(21))
    assert.equal(g.yirmiOnce, gun(1))
    assert.equal(g.satirlar.find((r) => r.alan === 'brent')!.tarihNotu, 'son 22 Kas · 20 kayıt önce 1 Kas')
    assert.equal(g.satirlar.find((r) => r.alan === 'gold')!.tarihNotu, null)
  })
  it('dolu kaydı 21\'den az → "yetersiz kayıt (n)"; boş seri → "veri yok", 0 değil', () => {
    const k = Array.from({ length: 5 }, (_, i) => kayit(i, { vix: null }))
    const g = varliklarGorunumu(k)
    assert.equal(g.satirlar.find((r) => r.alan === 'brent')!.yirmi, 'yetersiz kayıt (5)')
    const vix = g.satirlar.find((r) => r.alan === 'vix')!
    assert.equal(vix.deger, 'veri yok')
    assert.equal(vix.onceki, null)
    const t = render(createElement(VarliklarSeridi, { durum: 'hazir', satirlar: k }))
    assert.match(t, /veri yok/)
    assert.match(t, /yetersiz kayıt \(5\)/)
  })
  it('şerit: başlık, dipnotlar, yakın vade, önceki kapanış; yeşil/kırmızı yok', () => {
    const html = renderToStaticMarkup(createElement(VarliklarSeridi, { durum: 'hazir', satirlar: s }))
    const t = metin(html)
    // Faz 1c denetçi düzeltmesi 5: kayıt saati created_at'ten; burada yok → saatsiz ifade.
    assert.match(t, /Günlük kayıt · son kayıt 22 Kas, günlük sabah kaydı/)
    assert.match(t, /Yahoo Finance/)
    assert.match(t, /Kayıt hafta içi her sabah bir kez alınır; saati biliniyorsa yukarıda son kaydın yanında yazar\. BIST 100, ABD 10Y ve VIX o anda önceki kapanıştır; Brent, altın, DXY ve USD\/TRY kayıt anındaki işlem fiyatıdır\./)
    assert.match(t, /Endeks önceki kapanış, kur ertesi sabahki kayıt anında; ikisi aynı anın fiyatı değildir\. BIST tatilinde ve hafta sonundan sonra değişimin bir kısmı yalnız kurdan gelir\./)
    assert.match(t, /yakın vade kontrat/)
    assert.match(t, /önceki kapanış/)
    assert.ok(!/text-up|text-down|#16a35b|#e5484d/.test(html))
    assert.ok(!/1g|20g/.test(t))
  })
})

describe('kabul 5: sonGunler (D3)', () => {
  it('simdi 2026-12-22T03:00Z, kayıtlar 30 Kas…22 Ara → yalnız >= 2026-12-02', () => {
    const k = Array.from({ length: 23 }, (_, i) => ({ snapshot_date: new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10) }))
    const r = sonGunler(k, 20, new Date('2026-12-22T03:00:00Z'))
    assert.equal(r[0].snapshot_date, '2026-12-02')
    assert.equal(r.at(-1)!.snapshot_date, '2026-12-22')
    assert.equal(r.length, 21)
  })
  it('sunucu kesimiyle aynı çapa (UTC bugün − gün, string karşılaştırma)', () => {
    const route = oku('app/api/macro/route.ts')
    assert.ok(route.includes(".gte('snapshot_date', cutoff.toISOString().slice(0, 10))"))
  })
  it('PiyasaScreen geçmişi 40 günle tek çağrıda çeker; Emtia sonGunler ile 20 güne süzer', () => {
    assert.ok(oku('components/new/PiyasaScreen.tsx').includes("'/api/macro?history=true&days=40'"))
    assert.ok(oku('components/new/piyasa/EmtiaSekmesi.tsx').includes('sonGunler('))
  })
})

const SIMDI = new Date('2026-12-22T12:00:00Z')
const gunOnceIso = (g: number) => new Date(SIMDI.getTime() - g * 86_400_000).toISOString()
let sira = 0
const satir = (kimlik: string, baslik: string, g: number, id = `s${sira++}`): HaberSatiri => ({
  id, kaynak_turu: 'resmi', url: 'https://www.federalreserve.gov/a', yayinci_kimligi: kimlik, haber_zamani: gunOnceIso(g), baslik_gosterilir: baslik,
})
const FED_KARAR = 'Federal Reserve issues FOMC statement'
const FED_NOT = 'Implementation note issued December 10, 2026'
const ECB_KARAR = 'Monetary policy decisions'
const AB_KARAR = 'Commission adopts new rules on packaging'
const EIA_VERI = 'Crude oil inventories rose in November'

// ── Sektör şeridi ─────────────────────────────────────────────────────────

type S = { sectorId: string; shortName: string; perf20d: number; perf60d: number }
const sektor = (id: string, p20: number, p60: number): S & { sectorName: string; compositeScore: number; signal: string } =>
  ({ sectorId: id, shortName: id.toUpperCase(), sectorName: id, perf20d: p20, perf60d: p60, compositeScore: 0, signal: 'neutral' })

describe('kabul 10: sektör ivmesi ve şerit', () => {
  const liste = [sektor('a', 5, 3), sektor('b', 2, 30), sektor('c', -4, 0), sektor('d', -1, 0), sektor('e', 8, 6), sektor('f', -9, 0)]
  it('hızlanan: perf20d > 0 ve perf20d − perf60d/3 > 0, ivmeye göre; düşen: perf20d < 0, en çok düşen önce', () => {
    const r = sektorIvmesi(liste)
    assert.deepEqual(r.hizlanan.map((x) => x.s.sectorId), ['e', 'a'])
    assert.equal(r.hizlanan[0].ivme, 6)
    assert.deepEqual(r.dusen.map((x) => x.s.sectorId), ['f', 'c', 'd'])
  })
  it('temsilci sayısı yanıttaki 20 günlük verisi olan temsilcilerden', () => {
    assert.equal(temsilciSayisi('banka', {}), 0)
    assert.equal(temsilciSayisi('banka', { AKBNK: { change20d: 1 }, GARAN: { change20d: 2 }, YKBNK: { change20d: null }, XXXXX: { change20d: 1 } }), 2)
  })
  it('şerit: para akışı ölçülmedi, temsilci n hisse, ivme tanımı, asOf; güç skoru yok; eksik sayısı', () => {
    const html = renderToStaticMarkup(createElement(SektorSeridi, { durum: 'hazir', sektorler: liste, asOf: '2026-12-22T09:00:00Z', eksik: ['X', 'Y'], semboller: {} }))
    const t = metin(html)
    assert.match(t, /Fiyatı hızlanan sektörler \(para akışı ölçülmedi\)/)
    assert.match(t, /Her sektör temsilci n hisse, eşit ağırlıklı ortalama/)
    assert.match(t, /20 günlük getirisi pozitif ve 60 günlük ortalama hızının üstünde/)
    assert.match(t, /20 işlem gününde en çok düşen/)
    assert.match(t, /2 hissenin verisi alınamadı/)
    assert.ok(!/Güç skoru|compositeScore/.test(t))
    assert.ok(!/text-up|text-down|#16a35b|#e5484d/.test(html))
    assert.match(html, /href="\/makro\?tab=sektorler"/)
    const k = oku('components/new/piyasa/SektorSeridi.tsx')
    assert.ok(!/compositeScore|signal|Güç skoru/.test(k))
    assert.ok(k.includes('veriYasiMetni(') || k.includes('asOf'))
  })
  it('Sektörler sekmesi ve şerit aynı ivme fonksiyonunu kullanır; PiyasaScreen\'de ivme hesabı yok', () => {
    assert.ok(oku('components/new/piyasa/SektorlerSekmesi.tsx').includes('sektorIvmesi('))
    assert.ok(oku('components/new/piyasa/SektorSeridi.tsx').includes('sektorIvmesi('))
    assert.ok(!oku('components/new/PiyasaScreen.tsx').includes('perf60d / 3'))
  })
})

// ── Durumlar ──────────────────────────────────────────────────────────────

describe('kabul 9: durumlar — hata ≠ boş (D2)', () => {
  const bos = { sektorler: [], asOf: null, eksik: [], semboller: {} }
  it('/api/sectors 500 → şerit ve Sektörler sekmesi "alınamadı"; hareketliler yine görünür', () => {
    assert.match(render(createElement(SektorSeridi, { durum: 'hata', ...bos })), /alınamadı/)
    assert.match(render(createElement(SektorSeridi, { durum: 'hazir', ...bos })), /veri yok/)
    const t = render(createElement(SektorlerSekmesi, {
      sektorDurumu: 'hata', sektorler: [], asOf: null, moversDurumu: 'hazir',
      movers: { gainers: [{ sembol: 'THYAO', changePercent: 2, lastClose: 1, sectorName: null }], losers: [] },
    }))
    assert.match(t, /Sektör verisi şu an alınamadı/)
    assert.ok(!t.includes('Sektör verisi yok'))
    assert.match(t, /THYAO/)
  })
  it('/api/movers hatası "alınamadı" der, "Yükleniyor" asılı kalmaz', () => {
    const t = render(createElement(SektorlerSekmesi, { sektorDurumu: 'hazir', sektorler: [sektor('a', 1, 1)], asOf: null, moversDurumu: 'hata', movers: null }))
    assert.match(t, /Öne çıkanlar şu an alınamadı/)
  })
  const gecmis = Array.from({ length: 8 }, (_, i) => kayit(i))
  const emtia = (o: Record<string, unknown>) => render(createElement(EmtiaSekmesi, {
    makro: null, makroDurumu: 'hazir', gecmis, gecmisDurumu: 'hazir', dunya: null, dunyaDurumu: 'hazir', simdi: new Date('2026-11-09T03:00:00Z'), ...o,
  }))
  it('canlı /api/macro 500 → Emtia kartları "alınamadı"; "son 20 gün" görünür', () => {
    const t = emtia({ makroDurumu: 'hata' })
    assert.match(t, /Canlı fiyat şu an alınamadı/)
    assert.match(t, /son 20 gün/)
    assert.ok(!t.includes('Son 20 günün kaydı şu an alınamadı'))
  })
  it('?history 500 → Varlıklar "alınamadı", Emtia kartları görünür', () => {
    assert.match(render(createElement(VarliklarSeridi, { durum: 'hata', satirlar: [] })), /alınamadı/)
    const t = emtia({ gecmisDurumu: 'hata', gecmis: [], makro: { indicators: { brent: { price: 80, changePercent: 1, name: 'Brent' } } } })
    assert.match(t, /Brent/)
    assert.match(t, /80,00/)
    assert.match(t, /Son 20 günün kaydı şu an alınamadı/)
  })
  it('yüklenirken her şeritte ayrı iskelet', () => {
    const html = renderToStaticMarkup(createElement(BuyukResim, {
      gecmis: { durum: 'yukleniyor', satirlar: [] },
      sektor: { durum: 'yukleniyor', sektorler: [], asOf: null, eksik: [], semboller: {} },
      dunya: { durum: 'yukleniyor', veri: null },
    }))
    assert.ok((html.match(/animate-pulse/g) ?? []).length >= 3)
  })
  it('PiyasaScreen: ortak allSettled yok; her uç ayrı zincir, hepsinde r.ok', () => {
    const k = oku('components/new/PiyasaScreen.tsx')
    assert.ok(!k.includes('allSettled'))
    assert.ok(k.includes('if (!r.ok)'))
    for (const u of ["'/api/sectors'", "'/api/movers'", "'/api/macro'", "'/api/macro?history=true&days=40'", "'/api/dunya-gundemi'"]) {
      assert.ok(k.includes(`getir<`) && k.includes(u), u)
    }
  })
})

// ── Büyük resim sekmesi ───────────────────────────────────────────────────

describe('Büyük resim: sayfa notu ve şeritler', () => {
  it('sayfa başı not sabit; üç şerit; TEFAS/yakında yok', () => {
    const t = render(createElement(BuyukResim, {
      gecmis: { durum: 'hazir', satirlar: [kayit(0), kayit(1)] },
      sektor: { durum: 'hazir', sektorler: [sektor('a', 5, 3)], asOf: '2026-12-22T09:00:00Z', eksik: [], semboller: {} },
      dunya: { durum: 'hazir', veri: okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [satir('fed', FED_KARAR, 3)] }) },
    }))
    assert.match(t, /Bu sekme varlık fiyatlarını, resmi kurum yayınlarını ve sektör fiyat hareketini yan yana gösterir; her bölümün kaynağı ve tarihi kendi başlığında\. Aralarında ölçülmüş bir ilişki iddia edilmez\./)
    assert.match(t, /Varlıklar/)
    assert.match(t, /Fed ve ECB para politikası kararları/)
    assert.match(t, /Fiyatı hızlanan sektörler/)
    assert.ok(!/TEFAS|yakında/i.test(t))
  })
})

// ── Metin ve boyut ────────────────────────────────────────────────────────

const YENI = [
  'lib/piyasa-sekmeleri.ts', 'lib/piyasa/buyuk-resim.ts', 'lib/piyasa/sektor-ivme.ts', 'lib/piyasa/tipler.ts',
  'lib/dunya-gundemi/gundem-listeleri.ts', 'lib/dunya-gundemi/pencere-metni.ts',
  'components/new/piyasa/BuyukResim.tsx', 'components/new/piyasa/VarliklarSeridi.tsx', 'components/new/piyasa/SektorSeridi.tsx',
  'components/new/piyasa/EmtiaSekmesi.tsx', 'components/new/piyasa/SektorlerSekmesi.tsx', 'components/new/piyasa/GundemSekmesi.tsx',
  'components/new/dunya/DunyaListeleri.tsx',
]

describe('kabul 11: metinler', () => {
  it('yeni dosyalarda "önem", "Güçlü", "Risk-On/Off", "Para girişi", olumlu/olumsuz, yön fiili, TEFAS/yakında yok', () => {
    for (const yol of [...YENI, 'components/new/PiyasaScreen.tsx']) {
      const k = oku(yol)
      for (const y of [/(?<![a-zçğıöşü])önem/i, /Güçlü/, /Risk-On/, /Risk-Off/, /Para girişi/i, /olumlu/i, /olumsuz/i, /yükselir/i, /düşer\b/i, /baskı/i, /TEFAS/, /yakında/i]) {
        assert.ok(!y.test(k), `${yol}: ${y}`)
      }
    }
  })
})

describe('kabul 13: boyut ve kompozisyon (D5)', () => {
  it('yeni dosyalar ve PiyasaScreen ≤ 400 satır', () => {
    for (const yol of [...YENI, 'components/new/PiyasaScreen.tsx']) {
      const n = oku(yol).split('\n').length
      assert.ok(n <= 400, `${yol}: ${n}`)
    }
  })
  it('PiyasaScreen yalnız veri durumu + sekme + kompozisyon (hesap yok)', () => {
    const k = oku('components/new/PiyasaScreen.tsx')
    for (const y of ['.sort(', '.reduce(', '* 100', 'perf20d', 'compositeScore', 'toLocaleString', 'useMemo']) assert.ok(!k.includes(y), y)
  })
  it('piyasa bileşen klasöründe tüm yeni dosyalar var', () => {
    const d = readdirSync(join(KOK, 'components/new/piyasa'))
    for (const f of ['BuyukResim.tsx', 'VarliklarSeridi.tsx', 'SektorSeridi.tsx', 'EmtiaSekmesi.tsx', 'SektorlerSekmesi.tsx']) assert.ok(d.includes(f), f)
  })
})

describe('kabul 12: yanıt eklemeli', () => {
  // `resmi` (7 gün) tüketicisiz kaldığı için Faz 1b DÜZELT 4'te kaldırıldı (spec B9 envanteri).
  it('okumaYaniti gundem alanını ekler; tazelik, sayaçlar, olcum, uyarilar duruyor', () => {
    const y = okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [] })
    assert.deepEqual(Object.keys(y).sort(), ['gundem', 'kartHaberleri', 'olcum', 'sayaclar', 'tazelik', 'uyarilar'])
    assert.deepEqual(Object.keys(y.kartHaberleri!).sort(), ['enEski', 'kartlar', 'sinir'])
    assert.deepEqual(Object.keys(y.gundem!).sort(), ['enEski', 'konular', 'sinir', 'turSirasi'])
  })
  it('gundem öğeleri yalnız aciklama() alanlarını taşır (BM2 açık kopya)', () => {
    const y = okumaYaniti([], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [{ ...satir('fed', FED_KARAR, 1), gizli: 'X' } as HaberSatiri] })
    const h: ResmiAciklama = y.gundem!.turSirasi[0].haberler[0]
    assert.deepEqual(Object.keys(h).sort(), ['baslik', 'id', 'kaynak', 'konular', 'olay_turu', 'url', 'zaman'])
  })
})
