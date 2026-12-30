/**
 * K3 Faz A — Ana Sayfa (/bugun) referans tasarım (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A,
 * kabul 1–10). Saf hesaplar (selam, zil rozeti, endeks kutuları, USD/TRY günü, Radarım çipleri) ve
 * ekranın kaynak/render korumaları.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import type { OHLCVCandle } from '../../types'
import { selamMetni, selamAdi, radarCipi, radarRozeti, vitrinNotu } from '../bugun/gorunum'
import { buildEarnings } from '../bugun-ozet'
import { bugunTetiklenenSayisi } from '../alarm-sayaci'
import { endeksKutusu, dovizGunOzeti, dovizKutusu } from '../bugun/endeks-kutulari'
import { K2_DOSYALAR, K2_YASAK_KALIPLAR, k2EkraniMi } from '../k2'
import { K1_DOSYALAR } from '../k1-dosyalar'
import { k1EkraniMi } from '../k1-ekranlar'
import { yasakIfade } from '../hisse/ozet'
import { YASAK_KALIPLAR } from '../ilkeler/yasak-kelimeler'
import { degiskenBlogu, globalsCss } from './yardimci/k1-css'
import { HeroKart } from '../../components/new/bugun/HeroKart'
import { EndeksKutulari } from '../../components/new/bugun/EndeksKutulari'
import { Radarim } from '../../components/new/bugun/Radarim'
import { AnaBaslik } from '../../components/new/bugun/AnaBaslik'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const ciz = (el: React.ReactElement) => renderToStaticMarkup(el)

const mum = (date: string, close: number, volume = 1e6): OHLCVCandle => ({ date, open: close, high: close, low: close, close, volume })

const BUGUN_DOSYALARI = [
  'app/(uygulama)/bugun/page.tsx',
  'components/new/BugunScreen.tsx',
  'components/new/bugun/AnaBaslik.tsx',
  'components/new/bugun/HeroKart.tsx',
  'components/new/bugun/EndeksKutulari.tsx',
  'components/new/bugun/Radarim.tsx',
  'components/new/bugun/PortfoyBolumu.tsx',
  'components/new/bugun/PiyasadaBugun.tsx',
  'components/new/bugun/GozlemBolumleri.tsx',
  'components/new/bugun/ortak.tsx',
]

// ── Kabul 3: selam ──────────────────────────────────────────────────────────
describe('selam (İstanbul saati)', () => {
  it('05:00–11:59 Günaydın, 12:00–17:59 İyi günler, diğer saatler İyi akşamlar', () => {
    assert.equal(selamMetni(new Date('2026-12-30T05:00:00+03:00')), 'Günaydın')
    assert.equal(selamMetni(new Date('2026-12-30T11:59:00+03:00')), 'Günaydın')
    assert.equal(selamMetni(new Date('2026-12-30T12:00:00+03:00')), 'İyi günler')
    assert.equal(selamMetni(new Date('2026-12-30T17:59:00+03:00')), 'İyi günler')
    assert.equal(selamMetni(new Date('2026-12-30T18:00:00+03:00')), 'İyi akşamlar')
    assert.equal(selamMetni(new Date('2026-12-30T04:59:00+03:00')), 'İyi akşamlar')
    // UTC 02:30 = İstanbul 05:30 (tarayıcı saat diliminden bağımsız)
    assert.equal(selamMetni(new Date('2026-12-30T02:30:00Z')), 'Günaydın')
  })
  it('ad: profil adı; null, boş ya da e-posta önekiyse yok', () => {
    assert.equal(selamAdi('Ayşe', 'ayse.k@example.com'), 'Ayşe')
    assert.equal(selamAdi('  Ayşe  ', null), 'Ayşe')
    assert.equal(selamAdi(null, 'ayse@example.com'), null)
    assert.equal(selamAdi('', 'ayse@example.com'), null)
    assert.equal(selamAdi('dogus.erk09', 'dogus.erk09@example.com'), null)
    assert.equal(selamAdi('Dogus.Erk09', 'dogus.erk09@example.com'), null)
  })
})

// ── Kabul 4: zil rozeti ─────────────────────────────────────────────────────
describe('bugunTetiklenenSayisi (Europe/Istanbul günü)', () => {
  const simdi = new Date('2026-12-30T09:00:00Z')
  it('gece yarısı sınırı: İstanbul 30 Ara 00:30 sayılır, 29 Ara 23:30 sayılmaz', () => {
    assert.equal(bugunTetiklenenSayisi([{ triggered: true, triggered_at: '2026-12-29T21:30:00Z' }], simdi), 1)
    assert.equal(bugunTetiklenenSayisi([{ triggered: true, triggered_at: '2026-12-29T20:30:00Z' }], simdi), 0)
  })
  it('iki alarm bugün → 2; tetiklenmemiş, tarihsiz ve bozuk tarih sayılmaz', () => {
    assert.equal(bugunTetiklenenSayisi([
      { triggered: true, triggered_at: '2026-12-30T07:00:00Z' },
      { triggered: true, triggered_at: '2026-12-30T08:59:00Z' },
      { triggered: false, triggered_at: null },
      { triggered: true, triggered_at: null },
      { triggered: true, triggered_at: 'bozuk' },
    ], simdi), 2)
  })
  it('tarayıcının gününü kullanmaz (toDateString / getDate yok)', () => {
    const k = kod('lib/alarm-sayaci.ts')
    assert.ok(!/toDateString|getDate\(|getHours\(|toLocaleDateString/.test(k))
  })
})

// ── Kabul 5: endeks kutuları ────────────────────────────────────────────────
describe('endeks kutuları (XU100/XU030: lib/piyasa/endeks.ts; D8)', () => {
  const kapanisSonrasi = new Date('2026-12-22T19:00:00+03:00')
  const seansIci = new Date('2026-12-22T14:00:00+03:00')
  it('boş candles → yok ("veri bulunamadı")', () => {
    assert.equal(endeksKutusu([], kapanisSonrasi).durum, 'yok')
  })
  it('değer, değişim ve tarih son mumdan; kapanış oturduysa "kapanış"', () => {
    const k = endeksKutusu([mum('2026-12-21', 100), mum('2026-12-22', 101.87)], kapanisSonrasi)
    assert.equal(k.durum, 'tamam')
    assert.equal(k.deger, 101.87)
    assert.ok(Math.abs(k.chg! - 1.87) < 1e-9)
    assert.equal(k.not, 'Yahoo · 22 Ara kapanış')
    assert.equal(k.tarih, '2026-12-22')
  })
  it('seans içinde "kapanış" yazmaz, "gecikmeli" yazar', () => {
    const k = endeksKutusu([mum('2026-12-21', 100), mum('2026-12-22', 101)], seansIci)
    assert.ok(!/kapanış/.test(k.not!), k.not!)
    assert.match(k.not!, /gecikmeli/)
  })
  it('quote alanları okunmaz (D8)', () => {
    const t = kod('lib/bugun/endeks-kutulari.ts')
    assert.ok(!/regularMarketPrice|changePercent|currentPrice/.test(t))
    assert.match(t, /endeksOzeti\(/)
  })
  it('BIST tatili (1 Oca 2027): Yahoo tekrar mumu atılır, son işlem gününün kapanışı kendi tarihiyle; %0 yazılmaz', () => {
    const an = new Date('2027-01-01T14:00:00+03:00')
    const k = endeksKutusu([mum('2026-12-30', 100), mum('2026-12-31', 102), mum('2027-01-01', 102, 0)], an)
    assert.ok(Math.abs(k.chg! - 2) < 1e-9)
    assert.equal(k.not, 'Yahoo · 31 Ara kapanış')
  })
  it('tazelik verinin alındığı andan (D33/D35): alındı 17:00 (seans) → "kapanış" yazmaz; ekran BU anı vermeli', () => {
    const k = endeksKutusu([mum('2026-12-21', 100), mum('2026-12-22', 101)], new Date('2026-12-22T17:00:00+03:00'))
    assert.ok(!/kapanış/.test(k.not!), k.not!)
    assert.match(kod('components/new/BugunScreen.tsx'), /endeksKutusu\(x, endeks\.alindi \?\? simdi\)/)
  })
})

describe('USD/TRY günü (Yahoo günü; BIST takvimi değil)', () => {
  it('önceki mum Yahoo serisindeki önceki gün; BIST tatilinde de değişim hesaplanır', () => {
    const o = dovizGunOzeti([mum('2026-12-30', 35.0, 0), mum('2026-12-31', 35.2, 0), mum('2027-01-01', 35.27, 0)])
    assert.equal(o.tarih, '2027-01-01')
    assert.equal(o.oncekiTarih, '2026-12-31')
    assert.ok(Math.abs(o.chg! - ((35.27 - 35.2) / 35.2) * 100) < 1e-9)
  })
  it('hafta sonu boşluğu: Cuma → Pazartesi', () => {
    const o = dovizGunOzeti([mum('2026-12-25', 35.0, 0), mum('2026-12-28', 35.35, 0)])
    assert.equal(o.oncekiTarih, '2026-12-25')
    assert.ok(Math.abs(o.chg! - 1) < 1e-9)
  })
  it('kutu notu: mumun günü + alınma saati + görünür "gecikmeli olabilir"; tatil günü mumu kendi gününü yazar', () => {
    const an = new Date('2027-01-01T14:05:00+03:00')
    const k = dovizKutusu([mum('2026-12-31', 35.2, 0), mum('2027-01-01', 35.27, 0)], an)
    assert.equal(k.durum, 'tamam')
    assert.equal(k.not, 'Yahoo · 1 Oca · 14:05’te alındı, gecikmeli olabilir')
    const eski = dovizKutusu([mum('2026-12-21', 35.2, 0), mum('2026-12-22', 35.27, 0)], new Date('2026-12-23T09:00:00+03:00'))
    assert.equal(eski.not, 'Yahoo · 22 Ara · 09:00’da alındı, gecikmeli olabilir')
  })
  it('tek mum: değişim yok; boş: yok', () => {
    assert.equal(dovizGunOzeti([mum('2026-12-31', 35.2)]).chg, null)
    assert.equal(dovizKutusu([], new Date()).durum, 'yok')
  })
})

// ── Kabul 7: Radarım çipleri ve rozet ────────────────────────────────────────
describe('Radarım çipleri (ölçülen olgu) ve rozet', () => {
  const an = new Date('2026-12-22T19:00:00+03:00')
  const G = '2026-12-22'
  const temel = { hacimliler: [{ sym: 'THYAO', chg: 2.4, relVol5: 2.64 }], hacimOlcumu: 'olculdu' as const, tarama: 'kapali' as const, veriGunu: G, highlights: [], earnings: [], an }
  const metni = (c: ReturnType<typeof radarCipi>) => c?.metin ?? null
  it('hacimliler içinde relVol5 2,64 → "Hacim 5 g. ort. ×2,6" (tür hacim)', () => {
    assert.deepEqual(radarCipi('THYAO', temel, G), { metin: 'Hacim 5 g. ort. ×2,6', tur: 'hacim' })
  })
  it('listede olmayan sembolde hacim çipi yok ("hacim normal" de yazılmaz)', () => {
    assert.equal(radarCipi('ASELS', temel, G), null)
  })
  it('hacimOlcumu olculdu değilken ya da seans sürerken hacim çipi yok (D38)', () => {
    assert.equal(radarCipi('THYAO', { ...temel, hacimOlcumu: 'yarim_gun' }, G), null)
    assert.equal(radarCipi('THYAO', { ...temel, hacimOlcumu: 'olculemedi' }, G), null)
    assert.equal(radarCipi('THYAO', { ...temel, tarama: 'seans' }, G), null)
  })
  const gozlem = { ...temel, highlights: [{ sym: 'TUPRS', what: 'Zirve' as const, note: "52 haftanın zirvesine %0,5'ten yakın", chg: 1.4 }] }
  it('gözlem başlığı (tür gözlem); seans içi taramada gözlem çipi yok', () => {
    assert.deepEqual(radarCipi('TUPRS', gozlem, G), { metin: "52 haftanın zirvesine %0,5'ten yakın", tur: 'gozlem' })
    assert.equal(radarCipi('TUPRS', { ...gozlem, tarama: 'seans' }, G), null)
    assert.equal(radarCipi('TUPRS', { ...gozlem, tarama: 'seans_sonu' }, G), null)
  })
  it('tarama günü (veriGunu) satırın son kapanış gününden farklıysa hacim/gözlem çipi yok (D8/D37)', () => {
    assert.equal(radarCipi('THYAO', temel, '2026-12-21'), null)
    assert.equal(radarCipi('TUPRS', gozlem, '2026-12-23'), null)
    assert.equal(radarCipi('THYAO', { ...temel, veriGunu: null }, G), null)
    assert.equal(radarCipi('THYAO', temel, null), null)
  })
  it('bilanço çipi "tahmini" sözünü taşır; gün tabanı TR günü (Bilançolar bölümüyle aynı)', () => {
    const b = { ...temel, earnings: [{ sym: 'FROTO', ts: Date.parse('2026-12-26T09:00:00+03:00'), date: '26 Ara', note: 'Tahmini tarih' }] }
    assert.deepEqual(radarCipi('FROTO', b, null), { metin: 'Bilanço tahmini 4 gün sonra', tur: 'bilanco' })
    // 25 Ara 22:30 UTC = 26 Ara 01:30 İstanbul: çip 4 gün, liste "26 Ara"
    const ts = Date.parse('2026-12-25T22:30:00Z')
    assert.equal(metni(radarCipi('FROTO', { ...temel, earnings: [{ sym: 'FROTO', ts, date: '', note: '' }] }, null)), 'Bilanço tahmini 4 gün sonra')
    assert.equal(buildEarnings({ FROTO: { nextEarningsTs: ts / 1000 } }, Date.parse('2026-12-22T16:00:00Z'))[0]!.date, '26 Ara')
  })
  it('rozet yalnız hacim + gözlem çiplerini sayar (bilanço tahmini hariç), "N gözlem"; hiç yoksa null', () => {
    assert.equal(radarRozeti([{ metin: 'a', tur: 'hacim' }, null, { metin: 'b', tur: 'bilanco' }, { metin: 'c', tur: 'gozlem' }]), '2 gözlem')
    assert.equal(radarRozeti([{ metin: 'b', tur: 'bilanco' }, null]), null)
  })
})

// ── Vitrin kartı notu (D8/D36) ──────────────────────────────────────────────
describe('vitrin notu: tarama zamanı ve kutuyla gün farkı', () => {
  it('tarama notu yazılır; BIST 100 kutusu aynı gündeyse fark notu yok', () => {
    assert.equal(vitrinNotu('gün sonu, 22 Ara', '2026-12-22', '2026-12-22'), 'Tarama özeti · gün sonu, 22 Ara')
    assert.equal(vitrinNotu('gün sonu, 22 Ara', '2026-12-22', null), 'Tarama özeti · gün sonu, 22 Ara')
  })
  it('kutu başka günün verisiyse not bunu söyler', () => {
    assert.equal(vitrinNotu('son işlem günü, 19 Ara', '2026-12-19', '2026-12-22'),
      'Tarama özeti · son işlem günü, 19 Ara · BIST 100 kutusu 22 Ara verisini gösterir')
  })
  it('tarama notu yoksa null', () => {
    assert.equal(vitrinNotu(null, null, '2026-12-22'), null)
  })
})

// ── Kabul 1, 2: K2 kapsamı ve dosyalar ───────────────────────────────────────
describe('K2 kapsamı (kabul 1, 2)', () => {
  it('/bugun K2 ekranı; K1 ekran ve dosya listelerinden çıktı', () => {
    assert.equal(k2EkraniMi('/bugun'), true)
    assert.equal(k1EkraniMi('/bugun'), false)
    assert.equal(k1EkraniMi('/makro'), true)
    for (const d of BUGUN_DOSYALARI) assert.ok(!K1_DOSYALAR.includes(d), d)
  })
  it('Bugün dosyaları ve components/new/k2/* K2_DOSYALAR\'da; yasak kalıp yok; ≤ 400 satır', () => {
    const k2 = readdirSync('components/new/k2').map((a) => `components/new/k2/${a}`)
    for (const d of [...BUGUN_DOSYALARI, ...k2]) {
      assert.ok(K2_DOSYALAR.includes(d), d)
      assert.ok(existsSync(d), d)
      const t = oku(d)
      t.split('\n').forEach((s, i) => { for (const k of K2_YASAK_KALIPLAR) assert.ok(!k.test(s), `${d}:${i + 1} ${k}`) })
      assert.ok(t.split('\n').length <= 400, d)
    }
    assert.ok(!K2_DOSYALAR.includes('components/new/PortfolyoHubScreen.tsx'))
  })
  it('K2 sparkline lib/grafik/yol.ts üstünde; k1/Sparkline kullanılmaz', () => {
    assert.match(oku('components/new/k2/Sparkline.tsx'), /from '@\/lib\/grafik\/yol'/)
    for (const d of BUGUN_DOSYALARI) assert.ok(!/k1\//.test(kod(d)), d)
  })
  it('hisse/ortak.tsx parçaları components/new/k2/ altından', () => {
    assert.ok(!existsSync('components/new/hisse/ortak.tsx'))
    assert.match(oku('components/new/k2/ortak.tsx'), /export function Kart\b/)
  })
})

// ── Kabul 6, 8, 9: metin ve bağlantı korumaları ─────────────────────────────
describe('metin korumaları (İ1, İ5, İ7)', () => {
  it('"yeni gelişme", "üzeri kapanış", "net kâr … arttı" yok', () => {
    for (const d of BUGUN_DOSYALARI) {
      const t = kod(d)
      assert.ok(!/yeni gelişme|üzeri kapanış|net kâr[^\n]*arttı/i.test(t), d)
    }
  })
  it('Radarım "Tümünü gör" Takip sekmesine gitmez; Bugün\'deki tam listeye (#takip-listen)', () => {
    const t = kod('components/new/bugun/Radarim.tsx')
    assert.ok(!t.includes('/portfolyo?tab=takip'))
    assert.match(t, /#takip-listen/)
    assert.match(t, /id="takip-listen"/)
  })
  it('hero kart: "Analiz", "AI", "✦" yok; özet OZET_YASAK ve YASAK_KALIPLAR\'dan geçer', () => {
    const t = kod('components/new/bugun/HeroKart.tsx')
    assert.ok(!/Analiz|\bAI\b|✦/.test(t))
    const parcalar = ['BIST 100 son işlem gününde (22 Ara) %0,8 yükseldi.', "22 Ara işlem gününde hisselerin %60'ı artıda kapandı.", 'Bankacılık en çok yükselen sektör oldu.']
    const html = metin(ciz(createElement(HeroKart, { durum: 'hazir', parcalar, summary: null })))
    assert.match(html, /BIST 100 son işlem gününde \(22 Ara\) %0,8 yükseldi\./)
    assert.match(html, /Piyasa özeti/)
    assert.equal(yasakIfade(html), null)
    for (const k of YASAK_KALIPLAR) assert.ok(!k.kalip.test(html), k.neden)
  })
  it('hero kart: /api/bugun hatası → "Günün özeti şu an alınamadı."; düğme /makro', () => {
    assert.match(metin(ciz(createElement(HeroKart, { durum: 'hata', parcalar: undefined, summary: null }))), /Günün özeti şu an alınamadı\./)
    assert.match(ciz(createElement(HeroKart, { durum: 'hazir', parcalar: ['A.'], summary: null })), /href="\/makro"/)
  })
  it('hero kart tarama notunu yazar', () => {
    assert.match(metin(ciz(createElement(HeroKart, { durum: 'hazir', parcalar: ['A.'], summary: null, not: 'Tarama özeti · gün sonu, 22 Ara' }))), /Tarama özeti · gün sonu, 22 Ara/)
  })
  it('vitrin fotoğrafı: yalnız /gorseller/ altından, atıf kartta; yoksa (A0-b öncesi) düz K2 zemini, <img> yok', () => {
    const ile = ciz(createElement(HeroKart, { durum: 'hazir', parcalar: ['A.'], summary: null, foto: { yol: '/gorseller/vitrin.webp', atif: 'Örnek Yazar / Unsplash' } }))
    assert.match(ile, /<img[^>]*src="\/gorseller\/vitrin\.webp"/)
    assert.match(metin(ile), /Fotoğraf: Örnek Yazar \/ Unsplash/)
    const yok = ciz(createElement(HeroKart, { durum: 'hazir', parcalar: ['A.'], summary: null, foto: null }))
    assert.ok(!/<img/.test(yok))
    assert.ok(!/https?:\/\//.test(kod('lib/gorseller.ts')))
  })
})

// ── Render: kutular, Radarım, başlık ────────────────────────────────────────
describe('render', () => {
  const tamam = { durum: 'tamam' as const, deger: 11842.3, chg: 1.87, not: 'Yahoo · 22 Ara kapanış', kaynak: 'Yahoo Finance', tarih: '2026-12-22' }
  it('XU030 boş → "veri bulunamadı"; diğer iki kutu etkilenmez', () => {
    const t = metin(ciz(createElement(EndeksKutulari, {
      kutular: [{ ad: 'BIST 100', ...tamam }, { ad: 'BIST 30', durum: 'yok', deger: null, chg: null, not: null, kaynak: 'Yahoo Finance', tarih: null }, { ad: 'USD/TRY', ...tamam, deger: 35.32, chg: 0.12, not: 'Yahoo · 22 Ara 19:00' }],
    })))
    assert.match(t, /BIST 100 11\.842,30 ▲ \+%1,87 Yahoo · 22 Ara kapanış/)
    assert.match(t, /BIST 30 veri bulunamadı/)
    assert.match(t, /USD\/TRY 35,32 ▲ \+%0,12/)
  })
  it('Radarım: rozet mavi "N gözlem"; boş ve hata metinleri; "Tümünü gör" yalnız listede 3\'ten fazla hisse varsa', () => {
    const satir = (sym: string, cip: { metin: string; tur: 'hacim' | 'gozlem' | 'bilanco' } | null) => ({ sym, fiyat: 10, chg: 1.2, spark: [1, 2, 3], aciklama: 'kapanış 22 Ara', tarih: '2026-12-22', cip })
    const h = ciz(createElement(Radarim, { durum: 'hazir', satirlar: [satir('THYAO', { metin: 'Hacim 5 g. ort. ×2,1', tur: 'hacim' }), satir('ASELS', null)], toplam: 4, genis: false, onGenislet: () => {}, taramaGunu: '2026-12-22' }))
    assert.match(metin(h), /Radarım 1 gözlem/)
    assert.match(h, /bg-k2-logo[^"]*"[^>]*>1 gözlem/)
    assert.ok(!/k2-kirmizi[^"]*"[^>]*>1 gözlem/.test(h))
    assert.match(metin(h), /Tümünü gör/)
    assert.match(metin(h), /THYAO Hacim 5 g\. ort\. ×2,1/)
    assert.match(metin(h), /ASELS kapanış 22 Ara/)
    // Liste notu: çipin ölçüsü, tarama günü ve hacmin yön bilgisi vermediği
    assert.match(metin(h), /hacim katı: son günün hacmi ÷ önceki 5 günün ortalaması/)
    assert.match(metin(h), /tarama günü 22 Ara/)
    assert.match(metin(h), /Yüksek hacim yalnız ilginin arttığını gösterir; fiyatın yönü hakkında bilgi vermez\./)
    const az = ciz(createElement(Radarim, { durum: 'hazir', satirlar: [satir('THYAO', null)], toplam: 1, genis: false, onGenislet: () => {}, taramaGunu: null }))
    assert.ok(!/Tümünü gör/.test(metin(az)))
    assert.match(metin(ciz(createElement(Radarim, { durum: 'hazir', satirlar: [], toplam: 0, genis: false, onGenislet: () => {}, taramaGunu: null }))), /Takip listen boş\./)
    assert.match(metin(ciz(createElement(Radarim, { durum: 'hata', satirlar: [], toplam: 0, genis: false, onGenislet: () => {}, taramaGunu: null }))), /Takip listen şu an alınamadı\./)
  })
  it('ana başlık: yalnız mobilde; zil rozeti 2 / 0 yok; 401 → "Giriş yap"; avatar düz img no-referrer + onError', () => {
    const iki = ciz(createElement(AnaBaslik, { profil: { durum: 'hazir', ad: 'Ayşe', avatar: null }, zil: 2 }))
    assert.match(iki, /class="[^"]*lg:hidden/)
    assert.match(iki, /href="\/portfolyo\?tab=alarmlar"/)
    assert.match(metin(iki), /\b2\b/)
    assert.match(metin(iki), /A/)
    const sifir = ciz(createElement(AnaBaslik, { profil: { durum: 'hazir', ad: 'Ayşe', avatar: null }, zil: 0 }))
    assert.ok(!/bg-k2-logo/.test(sifir), 'rozet yok')
    const yok = ciz(createElement(AnaBaslik, { profil: { durum: 'yok', ad: null, avatar: null }, zil: 0 }))
    assert.match(metin(yok), /Giriş yap/)
    const resim = ciz(createElement(AnaBaslik, { profil: { durum: 'hazir', ad: 'Ayşe', avatar: 'https://example.com/a.png' }, zil: 0 }))
    assert.match(resim, /<img[^>]*referrerPolicy="no-referrer"|<img[^>]*referrerpolicy="no-referrer"/i)
    const k = kod('components/new/bugun/AnaBaslik.tsx')
    assert.match(k, /onError=/)
    assert.ok(!/next\/image/.test(k))
  })
})

// ── Kabul 10: ekran akışı ───────────────────────────────────────────────────
describe('ekran akışı (kabul 5, 10)', () => {
  const t = kod('components/new/BugunScreen.tsx')
  it('kutular istemciden /api/ohlcv (days=365), birbirinden bağımsız (Promise.allSettled)', () => {
    assert.match(t, /\/api\/ohlcv\?symbol=XU100&days=365/)
    assert.match(t, /\/api\/ohlcv\?symbol=XU030&days=365/)
    assert.match(t, /\/api\/ohlcv\?symbol=USDTRY=X&days=365/)
    assert.match(t, /Promise\.allSettled\(/)
  })
  it('profil ve alarm uçları; tarayıcı günü kullanılmaz', () => {
    assert.match(t, /\/api\/profile/)
    assert.match(t, /\/api\/price-alerts/)
    assert.match(t, /bugunTetiklenenSayisi\(/)
    assert.ok(!/toDateString/.test(t))
  })
  it('bölüm sırası: ana başlık → selam → hero → kutular → Radarım → Portföyün → Gözlemler → Piyasada bugün → bilançolar → feragat', () => {
    const sira = ['<AnaBaslik', '<h1', '<HeroKart', '<EndeksKutulari', '<Radarim', '<PortfoyBolumu', '<GozlemlerBolumu', '<PiyasadaBugun', '<BilancolarBolumu', '<YasalFeragat']
    let son = -1
    for (const s of sira) {
      const i = t.indexOf(s)
      assert.ok(i > son, `${s} sırası`)
      son = i
    }
  })
})

// ── Kontrast: vitrin kartı zemini ve rozetler (K2 eşiği ≥ 4,5) ──────────────
describe('kontrast (vitrin kartı ve rozetler)', () => {
  const K2 = degiskenBlogu(globalsCss(), '.k2')
  const kanal = (ad: string) => (K2[`--k2-${ad}`] ?? '').split(/\s+/).map(Number) as [number, number, number]
  const lum = ([r, g, b]: [number, number, number]) => {
    const f = (c: number) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const kontrast = (a: string, b: string) => { const [x, y] = [lum(kanal(a)), lum(kanal(b))]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
  it('vitrin kartı zemini (hap → kart) üstünde ink, t2, t3, vurgu-acik; rozet ink/logo; harf dairesi ink/balon', () => {
    for (const z of ['hap', 'kart']) for (const y of ['ink', 't2', 't3', 'vurgu-acik']) assert.ok(kontrast(y, z) >= 4.5, `${y}/${z}: ${kontrast(y, z).toFixed(2)}`)
    assert.ok(kontrast('ink', 'logo') >= 4.5)
    assert.ok(kontrast('ink', 'balon') >= 4.5)
    assert.ok(kontrast('ink', 'aralik') >= 4.5)
  })
})

describe('Alarmlar sekmesi de aynı sayaç (TR günü)', () => {
  // K3 Faz B: eski sekmeler PortfolyoHubScreen'den portfoyum/EskiSekmeler.tsx'e taşındı (next/dynamic; First Load).
  it('Alarmlar sekmesi (EskiSekmeler) toDateString kullanmaz, bugunTetiklenenSayisi kullanır', () => {
    const t = kod('components/new/portfoyum/EskiSekmeler.tsx')
    assert.ok(!/toDateString/.test(t))
    assert.match(t, /bugunTetiklenenSayisi\(/)
  })
})
