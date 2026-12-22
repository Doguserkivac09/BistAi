/**
 * Piyasa "Büyük resim" Faz 1b (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md "Teknik tasarım (Faz 1b)" rev.3,
 * kabul 3–13). Sekme/URL ve bağlantılar: piyasa-sekmeleri.test.ts; saklama: dunya-kuyruk/dunya-topla/dunya-depo.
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
import { gundemListeleri, kartHaberleri, okumaYaniti, type HaberSatiri, type ResmiAciklama } from '../dunya-gundemi/okuma'
import {
  GUNDEM_KADEME_SATIR, GUNDEM_KISA_KADEME_SATIR, GUNDEM_KISA_KONU, GUNDEM_KONU_SATIR, KART_HABER_GUN, KART_HABER_SATIR, KART_ILGILI_GUN,
} from '../dunya-gundemi/sabitler'
import { kararYokMetni, pencereBasligi, uzunTarihten } from '../dunya-gundemi/pencere-metni'
import { VarliklarSeridi } from '../../components/new/piyasa/VarliklarSeridi'
import { SektorSeridi } from '../../components/new/piyasa/SektorSeridi'
import { SektorlerSekmesi } from '../../components/new/piyasa/SektorlerSekmesi'
import { EmtiaSekmesi } from '../../components/new/piyasa/EmtiaSekmesi'
import { BuyukResim } from '../../components/new/piyasa/BuyukResim'
import { DunyaListeleri } from '../../components/new/dunya/DunyaListeleri'
import { IlgiliResmiHaber } from '../../components/new/piyasa/IlgiliResmiHaber'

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
    assert.match(t, /Günlük kayıt · son kayıt 22 Kas 09:00 TSİ/)
    assert.match(t, /Yahoo Finance/)
    assert.match(t, /Kayıt 09:00 TSİ'de alınır\. BIST 100, ABD 10Y ve VIX o anda önceki kapanıştır; Brent, altın, DXY ve USD\/TRY kayıt anındaki işlem fiyatıdır\./)
    assert.match(t, /Endeks önceki kapanış, kur ertesi sabah 09:00; ikisi aynı anın fiyatı değildir\. BIST tatilinde ve hafta sonundan sonra değişimin bir kısmı yalnız kurdan gelir\./)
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

// ── Dünya listeleri ───────────────────────────────────────────────────────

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

describe('kabul 6: tür sırası', () => {
  it('Fed kararı (20 gün önce) + EIA verisi (dün) + AB kararı (dün) → Fed kararı, AB kararı, EIA verisi', () => {
    const g = gundemListeleri([satir('eia', EIA_VERI, 1), satir('ab_komisyonu', AB_KARAR, 1), satir('fed', FED_KARAR, 20)], SIMDI)
    const sirali = g.turSirasi.flatMap((k) => k.haberler.map((h) => h.baslik))
    assert.deepEqual(sirali, [FED_KARAR, AB_KARAR, EIA_VERI])
    assert.equal(g.turSirasi[0].kademe, 1)
    assert.equal(g.turSirasi[0].baslik, 'Fed ve ECB para politikası kararları (TCMB bu kaynaklarda yok)')
  })
  it('aynı zamanlı Fed ve ECB kararı → Fed önce; aynı kaynak+zaman → id sırası', () => {
    const g = gundemListeleri([satir('ecb', ECB_KARAR, 2, 'a'), satir('fed', FED_KARAR, 2, 'c'), satir('fed', FED_NOT, 2, 'b')], SIMDI)
    assert.deepEqual(g.turSirasi[0].haberler.map((h) => h.id), ['b', 'c', 'a'])
  })
  it('kısa görünüm: aynı gün FOMC statement + implementation note + ECB kararı → kademe 1\'de 2 satır', () => {
    const g = gundemListeleri([satir('fed', FED_KARAR, 3, 'f1'), satir('fed', FED_NOT, 3, 'f2'), satir('ecb', ECB_KARAR, 3, 'e1')], SIMDI)
    const k1 = g.turSirasi[0]
    assert.equal(k1.haberler.length, 3)
    assert.equal(k1.kisa.length, 2)
    assert.deepEqual(k1.kisa.map((h) => h.kaynak).sort(), ['ECB', 'Fed'])
  })
  it('boş kademe (1 hariç) gizlenir; kademe 1 her zaman var', () => {
    const g = gundemListeleri([satir('eia', EIA_VERI, 1)], SIMDI)
    assert.deepEqual(g.turSirasi.map((k) => k.kademe), [1, 5])
    assert.equal(g.turSirasi[0].haberler.length, 0)
  })
  it('diğer kademe kısa görünümü en çok GUNDEM_KISA_KADEME_SATIR', () => {
    const g = gundemListeleri(Array.from({ length: 4 }, (_, i) => satir('eia', EIA_VERI, i + 1)), SIMDI)
    assert.equal(g.turSirasi[1].kisa.length, GUNDEM_KISA_KADEME_SATIR)
  })
})

describe('kabul 7: sınırlar ve konu grupları (D6)', () => {
  it('sabitler', () => {
    assert.equal(GUNDEM_KADEME_SATIR, 5)
    assert.equal(GUNDEM_KONU_SATIR, 5)
    assert.equal(GUNDEM_KISA_KADEME_SATIR, 2)
    assert.equal(GUNDEM_KISA_KONU, 5)
  })
  it('40 AB kararı + 1 ECB kararı → ECB kararı kademe 1\'de; AB kademesi 5 satır, adet 40', () => {
    const g = gundemListeleri([...Array.from({ length: 40 }, (_, i) => satir('ab_komisyonu', AB_KARAR, 1 + i / 10)), satir('ecb', ECB_KARAR, 30)], SIMDI)
    assert.equal(g.turSirasi[0].haberler[0].kaynak, 'ECB')
    const ab = g.turSirasi.find((k) => k.kademe === 3)!
    assert.equal(ab.haberler.length, GUNDEM_KADEME_SATIR)
    assert.equal(ab.adet, 40)
  })
  it('12 konusuz haber → "Konu eşleşmesi yok" 5 satır, adet 12; en sonda', () => {
    const g = gundemListeleri([...Array.from({ length: 12 }, (_, i) => satir('eia', 'Electricity generation in Texas', 1 + i)), satir('eia', EIA_VERI, 20)], SIMDI)
    const son = g.konular.at(-1)!
    assert.equal(son.grup, null)
    assert.equal(son.haberler.length, GUNDEM_KONU_SATIR)
    assert.equal(son.adet, 12)
    assert.equal(g.konular[0].grup, 'petrol')
  })
  it('birden çok konulu haber her grupta; denetim haberi "Konu eşleşmesi yok"ta', () => {
    const g = gundemListeleri([
      satir('eia', 'OPEC crude oil production rose', 1, 'cok'),
      satir('fed', 'Federal Reserve Board issues enforcement action with former employee', 2, 'den'),
    ], SIMDI)
    const grup = (x: string | null) => g.konular.find((k) => k.grup === x)
    assert.ok(grup('petrol')!.haberler.some((h) => h.id === 'cok'))
    assert.ok(grup('opec')!.haberler.some((h) => h.id === 'cok'))
    assert.ok(grup(null)!.haberler.some((h) => h.id === 'den'))
  })
  it('grup sırası: en yeni haberi en yeni olan önce', () => {
    const g = gundemListeleri([satir('eia', 'Gold demand report', 5), satir('eia', EIA_VERI, 1)], SIMDI)
    assert.deepEqual(g.konular.map((k) => k.grup), ['petrol', 'altin'])
  })
})

describe('kabul 8: pencere gerçek en eski kayıttan (B3a)', () => {
  const kasim24 = { ...satir('eia', EIA_VERI, 0), haber_zamani: '2026-11-24T14:00:00Z' }
  it('başlık "24 Kasım 2026\'dan bu yana kaydedilen yayınlar"; "90 gün" yok', () => {
    const g = gundemListeleri([kasim24, satir('eia', EIA_VERI, 1)], SIMDI)
    assert.equal(g.enEski, '2026-11-24T14:00:00Z')
    assert.equal(g.sinir, null)
    const b = pencereBasligi(g.enEski, g.sinir)
    assert.equal(b, "24 Kasım 2026'dan bu yana kaydedilen yayınlar")
    assert.ok(!b.includes('90'))
  })
  it('Fed/ECB kararı yok → kademe 1 boş metni; satır sınırı dolu → "son 1000 resmi kayıtta"', () => {
    const g = gundemListeleri([kasim24], SIMDI)
    assert.equal(kararYokMetni(g.enEski, g.sinir), "24 Kasım 2026'dan bu yana kaydedilen yayınlarda Fed/ECB kararı yok")
    const dolu = gundemListeleri([kasim24, satir('eia', EIA_VERI, 1)], SIMDI, 2)
    assert.deepEqual(dolu.sinir, { kayit: 2, enEski: '2026-11-24T14:00:00Z' })
    assert.equal(kararYokMetni(dolu.enEski, dolu.sinir), 'son 2 resmi kayıtta Fed/ECB kararı yok')
    assert.equal(pencereBasligi(dolu.enEski, dolu.sinir), 'son 2 resmi kayıt (en eski 24 Kasım 2026)')
    assert.equal(pencereBasligi(null, null), 'kayıtlı resmi yayın yok')
  })
  it('Türkçe ayrılma eki yıla göre', () => {
    assert.equal(uzunTarihten('2027-03-05T10:00:00Z'), "5 Mart 2027'den")
    assert.equal(uzunTarihten('2025-03-05T10:00:00Z'), "5 Mart 2025'ten")
    assert.equal(uzunTarihten('2030-03-05T10:00:00Z'), "5 Mart 2030'dan")
  })
  it('kartHaberleri.enEski (pencereGun yok); kart penceresi 90 gün, sorgu geri bakışı 365', () => {
    assert.equal(KART_HABER_GUN, 365)
    assert.equal(KART_ILGILI_GUN, 90)
    const k = kartHaberleri([satir('eia', EIA_VERI, 100), satir('eia', EIA_VERI, 10, 'yeni')], SIMDI)
    assert.ok(!('pencereGun' in k))
    assert.deepEqual(k.kartlar.brent.map((r) => r.id), ['yeni'], '100 günlük haber kartta "ilgili" görünmez')
    assert.equal(k.enEski, new Date(SIMDI.getTime() - KART_ILGILI_GUN * 86_400_000).toISOString(), 'max(enEski, şimdi−90 gün)')
    const kisa = kartHaberleri([satir('eia', 'Electricity', 10, 'x')], SIMDI)
    assert.equal(kisa.enEski, gunOnceIso(10))
    assert.equal(kartHaberleri([], SIMDI).enEski, null)
  })
  it('Emtia kartı boş metni enEski\'den; "90 gün" yok', () => {
    const t = render(createElement(IlgiliResmiHaber, { haberler: [], durum: 'hazir', bayat: false, enEski: '2026-11-24T14:00:00Z', sinir: null }))
    assert.match(t, /İlgili resmi haber yok \(24 Kasım 2026'dan bu yana kaydedilen yayınlar tarandı\)/)
    assert.ok(!t.includes('90 gün'))
    assert.ok(!oku('components/new/piyasa/IlgiliResmiHaber.tsx').includes('KART_HABER_GUN'))
  })
  it('"N gün önce" istemcide zaman + simdi\'den; sunucu yanıtında metin yok', () => {
    const y = okumaYaniti([], [], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [satir('eia', EIA_VERI, 10)] })
    assert.ok(!JSON.stringify(y).includes('gün önce'))
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: y.gundem, gorunum: 'tam', simdi: SIMDI.getTime() }))
    assert.match(t, /10 gün önce/)
  })
  it('kartSatirlari null → gundem: null; şerit "alınamadı"', () => {
    const y = okumaYaniti([], [], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: null })
    assert.equal(y.gundem, null)
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: null, gorunum: 'kisa' }))
    assert.match(t, /alınamadı/)
    assert.ok(!t.includes('yayın yok'))
  })
  it('satır sınırı KART_HABER_SATIR ile aynı (1000)', () => {
    assert.equal(KART_HABER_SATIR, 1000)
  })
})

describe('Dünya listeleri render', () => {
  const g = gundemListeleri([satir('fed', FED_KARAR, 2), satir('eia', EIA_VERI, 1), satir('ecb', ECB_KARAR, 2)], SIMDI)
  it('iki liste: "Yayın türüne göre" alt satırı ve "Konuya göre"; kaynak satırı; önem kelimesi yok', () => {
    const t = render(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'tam', simdi: SIMDI.getTime() }))
    assert.match(t, /Yayın türüne göre/)
    assert.match(t, /Sıra yayının türüne göredir \(merkez bankası kararları önce\); piyasa etkisinin büyüklüğü ölçülmedi\./)
    assert.match(t, /Konuya göre/)
    assert.match(t, /Petrol \(1 kayıt\)/)
    assert.match(t, /Yalnız Fed, ECB, Avrupa Komisyonu ve ABD EIA yayın başlıkları/)
    assert.match(t, /bu yana kaydedilen yayınlar/)
    assert.ok(!/önem/i.test(t))
  })
  it('kısa görünüm "Tümü → Dünya" bağlantısı; tam görünümde yok', () => {
    const kisa = renderToStaticMarkup(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'kisa', simdi: SIMDI.getTime() }))
    assert.match(kisa, /href="\/makro\/dunya"/)
    const tam = renderToStaticMarkup(createElement(DunyaListeleri, { durum: 'hazir', gundem: g, gorunum: 'tam', simdi: SIMDI.getTime() }))
    assert.ok(!/href="\/makro\/dunya"/.test(tam))
  })
  it('yükleniyor iskelet; hata "alınamadı"', () => {
    assert.match(renderToStaticMarkup(createElement(DunyaListeleri, { durum: 'yukleniyor', gundem: null, gorunum: 'kisa' })), /animate-pulse/)
    assert.match(render(createElement(DunyaListeleri, { durum: 'hata', gundem: null, gorunum: 'kisa' })), /alınamadı/)
  })
  it('Dünya sayfası iki listeyi kullanır; 7 günlük ResmiAciklamalar listesi yok', () => {
    const k = oku('components/new/DunyaGundemiScreen.tsx')
    assert.ok(k.includes('<DunyaListeleri'))
    assert.ok(!k.includes('<ResmiAciklamalar'))
  })
})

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
      dunya: { durum: 'hazir', veri: okumaYaniti([], [], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [satir('fed', FED_KARAR, 3)] }) },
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
  it('okumaYaniti gundem alanını ekler; resmi, tazelik, sayaçlar, olcum, uyarilar duruyor', () => {
    const y = okumaYaniti([], [], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [] })
    assert.deepEqual(Object.keys(y).sort(), ['gundem', 'kartHaberleri', 'olcum', 'resmi', 'sayaclar', 'tazelik', 'uyarilar'])
    assert.deepEqual(Object.keys(y.kartHaberleri!).sort(), ['enEski', 'kartlar', 'sinir'])
    assert.deepEqual(Object.keys(y.gundem!).sort(), ['enEski', 'konular', 'sinir', 'turSirasi'])
  })
  it('gundem öğeleri yalnız aciklama() alanlarını taşır (BM2 açık kopya)', () => {
    const y = okumaYaniti([], [], SIMDI, { sonVeriliKosu: null, ilkKosuBaslangic: null, kartSatirlari: [{ ...satir('fed', FED_KARAR, 1), gizli: 'X' } as HaberSatiri] })
    const h: ResmiAciklama = y.gundem!.turSirasi[0].haberler[0]
    assert.deepEqual(Object.keys(h).sort(), ['baslik', 'id', 'kaynak', 'konular', 'olay_turu', 'url', 'zaman'])
  })
})
