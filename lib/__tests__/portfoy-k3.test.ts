/**
 * K3 Faz B — Portföy (/portfolyo) referans tasarım (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz B,
 * kabul 1'in /portfolyo yarısı ve 11–17). Saf aralık/düşüş/alım hesapları, kart metinleri ve kaynak korumaları.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  PORTFOY_ARALIKLARI, aralikSerisi, kullanilabilirAraliklar, aralikDegisimi, enDerinDusus, dususOzeti,
  ilkAlimTarihi, aralikAlimlari, getiriNotu, tarihUzun, aralikGorunumu, fiyatliPozisyonlar,
} from '../portfoy-aralik'
import { noktaKonumu } from '../grafik/yol'
import { portfoyOzeti, dagilimHesapla, type KapanisNoktasi } from '../portfoy-ozet'
import { saatEki } from '../bugun/endeks-kutulari'
import { K2_DOSYALAR, K2_YASAK_KALIPLAR, k2EkraniMi } from '../k2'
import { DegerKarti, DagilimKarti, HoldingCard, AiAnalizSatiri } from '../../components/new/portfoyum/PortfoyKartlari'
import { HubBasligi } from '../../components/new/portfoyum/HubBasligi'
import { Degisim } from '../../components/new/k2/Degisim'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const kod = (yol: string) => oku(yol).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

/** `bas` … `son` arasındaki hafta içi günler (2026-11-21 Cumartesi; 2026-12-22 Salı). */
function haftaIci(bas: string, son: string): string[] {
  const out: string[] = []
  for (let t = Date.parse(bas + 'T12:00:00Z'); t <= Date.parse(son + 'T12:00:00Z'); t += 86_400_000) {
    const g = new Date(t).getUTCDay()
    if (g !== 0 && g !== 6) out.push(new Date(t).toISOString().slice(0, 10))
  }
  return out
}
const egriYap = (gunler: string[], f: (i: number) => number) => gunler.map((tarih, i) => ({ tarih, deger: f(i) }))
const TAM = egriYap(haftaIci('2026-11-21', '2026-12-22'), (i) => 1000 + i * 10)
const KISA = egriYap(haftaIci('2026-12-10', '2026-12-22'), (i) => 1000 + i)

const PORTFOY_DOSYALARI = [
  'components/new/portfoyum/HubBasligi.tsx',
  'components/new/PortfoyumScreen.tsx',
  'components/new/portfoyum/PortfoyKartlari.tsx',
]

// ── Kabul 13: aralık hapları ve aralık serisi ────────────────────────────────
describe('aralık serisi (yalnız 1H ve 1A)', () => {
  it('yalnız 1H ve 1A tanımlı (kullanıcı kararı 3)', () => {
    assert.deepEqual(PORTFOY_ARALIKLARI.map((a) => a.key), ['1H', '1A'])
  })
  it('1H: son günden 7 gün geriye; 1A: 30 gün geriye', () => {
    assert.deepEqual(aralikSerisi(TAM, '1H')!.map((p) => p.tarih), ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22'])
    const a = aralikSerisi(TAM, '1A')!
    assert.equal(a[0]!.tarih, '2026-11-23') // 22 Kas Pazar
    assert.equal(a.at(-1)!.tarih, '2026-12-22')
  })
  it('verisi aralığı kapsamayan aralık gösterilmez', () => {
    assert.equal(aralikSerisi(KISA, '1A'), null)
    assert.ok(aralikSerisi(KISA, '1H'))
    assert.deepEqual(kullanilabilirAraliklar(KISA), ['1H'])
    assert.deepEqual(kullanilabilirAraliklar(TAM), ['1H', '1A'])
    assert.deepEqual(kullanilabilirAraliklar([{ tarih: '2026-12-22', deger: 1 }]), [])
    assert.deepEqual(kullanilabilirAraliklar([]), [])
  })
  it('değişim grafiğin ilk ve son noktasından (D36)', () => {
    assert.equal(aralikDegisimi([{ tarih: 'a', deger: 100 }, { tarih: 'b', deger: 90 }, { tarih: 'c', deger: 110 }]), 10)
    assert.equal(aralikDegisimi([{ tarih: 'a', deger: 100 }]), null)
    assert.equal(aralikDegisimi([{ tarih: 'a', deger: 0 }, { tarih: 'b', deger: 5 }]), null)
  })
})

// ── Kabul 12: en derin düşüş ─────────────────────────────────────────────────
describe('en derin düşüş (zirveden dibe)', () => {
  it('zirve → dip yüzdesi; düşüş yoksa 0; tek noktada null', () => {
    assert.equal(enDerinDusus([100, 120, 90, 130, 117]), -25)
    assert.equal(enDerinDusus([100, 110, 120]), 0)
    assert.equal(enDerinDusus([100]), null)
    assert.equal(enDerinDusus([]), null)
  })
  it('pencere etiketi gerçek ilk ve son nokta tarihinden (KAPSAM_PAYI_GUN: "son 1 ay" denmez)', () => {
    assert.equal(dususOzeti(TAM)!.pencere, '23 Kas–22 Ara')
    assert.equal(dususOzeti(KISA)!.pencere, '10 Ara–22 Ara')
    // 1A başı 5 güne kadar kısa kalabilir: etiket yine ilk noktanın tarihini yazar
    const gec = egriYap(haftaIci('2026-11-26', '2026-12-22'), (i) => 1000 - i)
    assert.ok(aralikSerisi(gec, '1A'))
    assert.equal(dususOzeti(gec)!.pencere, '26 Kas–22 Ara')
    assert.equal(dususOzeti([{ tarih: '2026-12-22', deger: 1 }]), null)
  })
})

// ── Kabul 11 / 13: ilk alım ve aralıkta alınan pozisyon ──────────────────────
describe('alış tarihleri', () => {
  it('ilk alım: en eski geçerli alis_tarihi', () => {
    assert.equal(ilkAlimTarihi([{ alis_tarihi: '2025-09-15' }, { alis_tarihi: '2025-03-03' }, { alis_tarihi: '' }, { alis_tarihi: null }, { alis_tarihi: 'bozuk' }]), '2025-03-03')
    assert.equal(ilkAlimTarihi([{ alis_tarihi: null }]), null)
  })
  it('getiri notu', () => {
    assert.equal(tarihUzun('2025-03-03'), '3 Mar 2025')
    assert.equal(getiriNotu('2025-03-03'), 'maliyete göre · brüt (komisyon, temettü hariç) · nominal · ilk alım 3 Mar 2025')
    assert.equal(getiriNotu(null), 'maliyete göre · brüt (komisyon, temettü hariç) · nominal')
  })
  it('fiyatı alınamayan pozisyon alış notundan ve ilk alımdan çıkar (getiri tabanıyla aynı)', () => {
    const poz = [
      { sembol: 'asels.IS', alis_tarihi: '2024-01-05' },
      { sembol: 'GARAN', alis_tarihi: '2025-03-03' },
      { sembol: 'THYAO', alis_tarihi: '2026-12-10' },
    ]
    const f = fiyatliPozisyonlar(poz, ['ASELS'])
    assert.deepEqual(f.map((p) => p.sembol), ['GARAN', 'THYAO'])
    assert.equal(ilkAlimTarihi(f), '2025-03-03')
    assert.deepEqual(fiyatliPozisyonlar(poz, []), poz)
  })
  it('aralıkta alınan pozisyon (sembol) sayısı ve alış işaretleri', () => {
    const seri = aralikSerisi(TAM, '1A')!
    const r = aralikAlimlari(seri, [
      { sembol: 'GARAN', alis_tarihi: '2026-12-10' },
      { sembol: 'TUPRS', alis_tarihi: '2026-11-03' },
      { sembol: 'tuprs.IS', alis_tarihi: '2026-12-17' },
      { sembol: 'THYAO', alis_tarihi: '2026-11-23' }, // ilk noktanın günü: önceki fiyat yok, varsayımsal değil
      { sembol: 'ASELS', alis_tarihi: 'bozuk' },
    ])
    assert.equal(r.sayi, 2)
    assert.deepEqual(r.isaretler, [seri.findIndex((p) => p.tarih === '2026-12-10'), seri.findIndex((p) => p.tarih === '2026-12-17')])
  })
  it('hafta sonu alışı sonraki noktada işaretlenir; son noktadan sonraki alış sayılır ama işaretsiz', () => {
    const seri = aralikSerisi(TAM, '1H')!
    const r = aralikAlimlari(seri, [{ sembol: 'A', alis_tarihi: '2026-12-20' }, { sembol: 'B', alis_tarihi: '2026-12-23' }, { sembol: 'C', alis_tarihi: '2026-12-13' }])
    assert.equal(r.sayi, 2) // C aralıktan önce alındı
    assert.deepEqual(r.isaretler, [seri.findIndex((p) => p.tarih === '2026-12-21')])
    assert.deepEqual(aralikAlimlari(seri, []), { sayi: 0, isaretler: [] })
  })
  it('grafik notu: tek cümle; alım yoksa varsayım kısmı yok, nokta yoksa "(nokta …)" yok', () => {
    const SABIT = 'Bugünkü lotlarla hesaplanır, geçmiş alım/satım yansımaz'
    assert.equal(aralikGorunumu(TAM, '1A', [])!.seyirNotu, `${SABIT}.`)
    assert.equal(
      aralikGorunumu(TAM, '1A', [{ sembol: 'GARAN', alis_tarihi: '2026-12-10' }, { sembol: 'TUPRS', alis_tarihi: '2026-12-17' }])!.seyirNotu,
      `${SABIT}; 2 pozisyonun alış öncesi değeri varsayımsal (nokta = alış günü).`,
    )
    assert.equal(aralikGorunumu(TAM, '1A', [{ sembol: 'B', alis_tarihi: '2026-12-23' }])!.seyirNotu, `${SABIT}; 1 pozisyonun alış öncesi değeri varsayımsal.`)
  })
})

describe('noktaKonumu (alış işareti koordinatı)', () => {
  const b = { genislik: 100, yukseklik: 20, pay: 0 }
  it('geçerli sıra: çizgiyle aynı ölçek', () => {
    assert.deepEqual(noktaKonumu([1, 2, 3], b, 0), [0, 20])
    assert.deepEqual(noktaKonumu([1, 2, 3], b, 2), [100, 0])
  })
  it('aralık dışı sıra ve 2 noktadan az → null', () => {
    assert.equal(noktaKonumu([1, 2, 3], b, 3), null)
    assert.equal(noktaKonumu([1, 2, 3], b, -1), null)
    assert.equal(noktaKonumu([5], b, 0), null)
    assert.equal(noktaKonumu([], b, 0), null)
  })
})

// ── Kart metinleri (kabul 11–14) ─────────────────────────────────────────────
describe('değer kartı (K2)', () => {
  const n = (tarih: string, kapanis: number): KapanisNoktasi => ({ tarih, kapanis })
  const gunler = haftaIci('2026-11-21', '2026-12-22')
  const seri = (bas: number, adim: number) => gunler.map((g, i) => n(g, bas + adim * i + (i === 10 ? -bas * 0.1 : 0)))
  const ozet = portfoyOzeti(
    [{ sembol: 'GARAN', lot: 10, maliyet: 1000 }, { sembol: 'THYAO', lot: 2, maliyet: 400 }],
    { GARAN: seri(120, 1), THYAO: seri(250, 2) },
  )
  const dagilim = dagilimHesapla([{ sektor: 'Bankacılık', maliyet: 1000, deger: 1500 }, { sektor: 'Ulaştırma', maliyet: 400, deger: 600 }])
  const ciz = () =>
    renderToStaticMarkup(createElement(DegerKarti, {
      ozet, fiyatYasi: 'Yahoo · kapanış · 22 Ara Sal', gunlukEtiket: 'son işlem günü (22 Ara)', dagilim,
      ilkAlim: '2025-03-03', alimlar: [{ sembol: 'GARAN', alis_tarihi: '2026-12-10' }, { sembol: 'THYAO', alis_tarihi: '2025-03-03' }],
    }))

  it('getiri notu, risk satırları, aralık notları (sade metin)', () => {
    const t = metin(ciz())
    assert.ok(t.includes('maliyete göre · brüt (komisyon, temettü hariç) · nominal · ilk alım 3 Mar 2025'), t)
    assert.ok(!t.includes('brüt; komisyon ve temettü hariç'), 'ayrı brüt dipnotu kalktı')
    assert.ok(t.includes('En derin düşüş · 23 Kas–22 Ara (kısa pencere):'), t)
    assert.ok(/En büyük pay: Bankacılık %71/.test(t), t)
    assert.match(t, /1A: ▲ ?\+%\d+,\d\d \(23 Kas → 22 Ara\)/)
    assert.ok(t.includes('Bugünkü lotlarla hesaplanır, geçmiş alım/satım yansımaz; 1 pozisyonun alış öncesi değeri varsayımsal (nokta = alış günü).'), t)
    assert.ok(!/Portföyünün en derin düşüşü|bu aralıkta alındı|grafiğin ilk ve son noktası/i.test(t), t)
  })
  it('getiri tek ondalık (kart ve varlık satırı)', () => {
    const html = ciz()
    const getiri = metin(html.match(/data-ozet="getiri"[^>]*>([\s\S]*?)<\/span><\/span>/)![1]!)
    assert.match(getiri, /^▲ ?\+%\d+,\d$/)
    const g = { sembol: 'GARAN', sektor: 'Bankacılık', totalLot: 10, avgCost: 100, maliyet: 1000, price: 113.94, deger: 1139.4, kar: 139.4, karPct: 13.94, positions: [] }
    const satir = metin(renderToStaticMarkup(createElement(HoldingCard, {
      g, acik: false, fiyatYukleniyor: false, bayat: null, onToggle: () => {}, onEdit: () => {}, onRemove: () => {},
    })))
    assert.ok(satir.includes('+%13,9'), satir)
    assert.ok(!satir.includes('+%13,94'), satir)
  })
  it('kapsam eksikse düşüş etiketinde n/N pozisyon', () => {
    const eksikli = portfoyOzeti(
      [{ sembol: 'GARAN', lot: 10, maliyet: 1000 }, { sembol: 'ASELS', lot: 1, maliyet: 100 }],
      { GARAN: seri(120, 1) },
    )
    const t = metin(renderToStaticMarkup(createElement(DegerKarti, { ozet: eksikli, fiyatYasi: null, gunlukEtiket: null })))
    assert.ok(t.includes('En derin düşüş · 23 Kas–22 Ara (kısa pencere; 1/2 pozisyon):'), t)
  })
  it('getiri ve iki risk satırı aynı font boyutu ve ağırlıkta (İ4)', () => {
    const html = ciz()
    const siniflar = [...html.matchAll(/data-ozet="(getiri|dusus|pay)" class="([^"]+)"/g)].map((m) => [m[1]!, m[2]!] as const)
    assert.deepEqual(siniflar.map((s) => s[0]).sort(), ['dusus', 'getiri', 'pay'])
    const olcu = (c: string) => `${c.match(/text-\[[\d.]+px\]/)?.[0]} ${c.match(/font-(?:normal|medium|semibold|bold)/)?.[0]}`
    const ilk = olcu(siniflar[0]![1])
    assert.ok(!ilk.includes('undefined'), ilk)
    for (const [, c] of siniflar) assert.equal(olcu(c), ilk)
  })
  it('haplar yalnız 1H ve 1A; alış günleri eğride işaretli', () => {
    const html = ciz()
    const haplar = [...html.matchAll(/data-aralik="([^"]+)"/g)].map((m) => m[1])
    assert.deepEqual(haplar, ['1H', '1A'])
    assert.ok(!/>(3A|1Y|Tümü)</.test(html))
    assert.equal((html.match(/data-alis=""/g) ?? []).length, 1)
  })
  it('aralıkta alım yoksa not çıkmaz', () => {
    const t = metin(renderToStaticMarkup(createElement(DegerKarti, {
      ozet, fiyatYasi: null, gunlukEtiket: null, dagilim, ilkAlim: '2025-03-03', alimlar: [{ sembol: 'GARAN', alis_tarihi: '2025-03-03' }],
    })))
    assert.ok(!t.includes('varsayımsal'), t)
    assert.ok(t.includes('Bugünkü lotlarla hesaplanır, geçmiş alım/satım yansımaz.'), t)
  })
})

describe('AI analiz bağlantısı (İ6: kural metni AI yorumu sanılmaz)', () => {
  it('ayrı satır, "AI" etiketli; içinde getiri/pay metni yok', () => {
    const html = renderToStaticMarkup(createElement(AiAnalizSatiri))
    assert.match(html, /^<a [^>]*href="\/sohbet\?q=/)
    const t = metin(html)
    assert.match(t, /^AI\b/)
    assert.ok(t.includes('AI Asistan'), t)
    assert.ok(!/getiri|%|sektör|en büyük pay/i.test(t), t)
  })
  it('ekranda "Portföy özeti" kartı ve kural metni yok; AI satırı tek bağlantı', () => {
    const c = kod('components/new/PortfoyumScreen.tsx')
    assert.ok(!c.includes('Portföy özeti'))
    assert.ok(!c.includes('portfoyOzetMetni'))
    assert.ok(!/href=\{AI_ANALIZ\}/.test(c), 'AI bağlantısı yalnız AiAnalizSatiri içinde')
    assert.match(c, /<AiAnalizSatiri \/>/)
  })
})

describe('sektör halkası (kabul 14)', () => {
  it('başlık "Sektör dağılımı", en büyük payın yüzdesi; hisse/fon/nakit lejantı yok', () => {
    const t = metin(renderToStaticMarkup(createElement(DagilimKarti, {
      dagilim: dagilimHesapla([{ sektor: 'Bankacılık', maliyet: 1, deger: 71 }, { sektor: 'Ulaştırma', maliyet: 1, deger: 29 }]),
    })))
    assert.ok(t.includes('Sektör dağılımı'), t)
    assert.ok(t.includes('%71'), t)
    assert.ok(!/Hisse Senedi|\bFon\b|Nakit/.test(t), t)
  })
  it('baz maliyetse "maliyete göre"', () => {
    const t = metin(renderToStaticMarkup(createElement(DagilimKarti, { dagilim: dagilimHesapla([{ sektor: 'Banka', maliyet: 1, deger: null }]) })))
    assert.ok(t.includes('maliyete göre'), t)
  })
})

// ── Kabul 1: başlık ve sekme seçici ──────────────────────────────────────────
describe('hub başlığı', () => {
  it('"Portföyüm" + hap sekmeler; seçili sekme aria-pressed', () => {
    const html = renderToStaticMarkup(createElement(HubBasligi, { etkin: 'takip', onSec: () => {} }))
    const t = metin(html)
    assert.ok(t.includes('Portföyüm'))
    for (const s of ['Özet', 'Takip Listem', 'Alarmlar', 'Sinyal Takip']) assert.ok(t.includes(s), s)
    assert.match(html, /aria-pressed="true"[^>]*>Takip Listem</)
    assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 1)
  })
  it('hub eski alt çizgili sekme şeridini bırakıp HubBasligi kullanır; eski sekmeler koyu temada', () => {
    const h = kod('components/new/PortfolyoHubScreen.tsx')
    assert.match(h, /<HubBasligi\b/)
    assert.ok(!/border-b-2/.test(h))
    assert.match(h, /className="dark\b/)
  })
  it('eski sekmeler ayrı modülde, yalnız seçilince yüklenir (Özet First Load; Faz C\'ye kadar K2 dışında)', () => {
    const h = kod('components/new/PortfolyoHubScreen.tsx')
    assert.match(h, /dynamic\(\(\) => import\('@\/components\/new\/portfoyum\/EskiSekmeler'\)/)
    assert.ok(!/function (TakipListemTab|AlarmlarTab|SinyalTakipTab)\b/.test(h))
    assert.ok(!K2_DOSYALAR.includes('components/new/portfoyum/EskiSekmeler.tsx'))
  })
})

// ── Kabul 1–2, 15: K2 kapsamı ve statik korumalar ────────────────────────────
describe('K2 kapsamı', () => {
  it('k2EkraniMi: /portfolyo (sekmeler dahil)', () => {
    assert.equal(k2EkraniMi('/portfolyo'), true)
    assert.equal(k2EkraniMi('/portfolyo?tab=takip'), true)
    assert.equal(k2EkraniMi('/portfolyo/'), true)
    assert.equal(k2EkraniMi('/portfolyox'), false)
  })
  it('portföy dosyaları K2 listesinde; PortfolyoHubScreen Faz C\'ye kadar dışında; yasak kalıp yok', () => {
    for (const d of PORTFOY_DOSYALARI) {
      assert.ok(K2_DOSYALAR.includes(d), d)
      const t = oku(d)
      for (const k of K2_YASAK_KALIPLAR) assert.ok(!k.test(t), `${d}: ${k}`)
      assert.ok(t.split('\n').length <= 400, d)
    }
    assert.ok(!K2_DOSYALAR.includes('components/new/PortfolyoHubScreen.tsx'))
  })
  it('kupa, "Bu ayki getirin" ve "çeşitlendirme iyi" yok (envanter 45)', () => {
    for (const d of PORTFOY_DOSYALARI) {
      const t = kod(d) // yorumlar hariç: kararın gerekçesi yorumda geçebilir
      assert.ok(!/Bu ayki getirin|🏆|kupa|çeşitlendirme iyi/i.test(t), d)
    }
  })
  it('varlık satırlarında harf dairesi kopyası yok: SembolLogosu (ListeLogosu)', () => {
    const k = kod('components/new/portfoyum/PortfoyKartlari.tsx')
    assert.ok(!/sembol\.slice\(0, 2\)/.test(k))
    assert.match(k, /ListeLogosu/)
  })
})

// ── Mimari NOT'ları ──────────────────────────────────────────────────────────
describe('K2 ortak parçalar', () => {
  it('Iskelet / HataMetni / BosMetni tek kopya: k2/durum.tsx (k2/ortak yalnız Hisse\'nin kullandığı Iskelet\'i yeniden dışa açar)', () => {
    const k2 = kod('components/new/k2/durum.tsx')
    for (const ad of ['Iskelet', 'HataMetni', 'BosMetni']) assert.match(k2, new RegExp(`export function ${ad}\\b`), ad)
    assert.match(kod('components/new/k2/ortak.tsx'), /export \{ Iskelet \} from '\.\/durum'/)
    assert.match(oku('components/new/bugun/ortak.tsx'), /components\/new\/k2\/durum\.tsx/)
    const b = kod('components/new/bugun/ortak.tsx')
    for (const ad of ['Iskelet', 'HataMetni', 'BosMetni']) assert.ok(!new RegExp(`function ${ad}\\b`).test(b), ad)
    assert.ok(!/const Iskelet\b/.test(kod('components/new/portfoyum/PortfoyKartlari.tsx')))
  })
  it('PortfoyKartlari gereksiz dışa açma yok (fmtTL, kapsamMetni)', () => {
    const k = kod('components/new/portfoyum/PortfoyKartlari.tsx')
    assert.ok(!/export (const fmtTL|function kapsamMetni)\b/.test(k))
  })
  it('K2 yorumları "yalnız hisse" demez', () => {
    for (const d of ['components/new/EskiEkranZemini.tsx', 'components/new/AppShell.tsx', 'components/new/k1/AltMenu.tsx']) {
      assert.ok(!/yalnız hisse|bugün yalnız hisse detay|hisse rotasında \(`lib\/k2/.test(oku(d)), d)
    }
  })
})

describe('saatEki (bulunma eki, sayı okunuşu)', () => {
  const TABLO: [string, string][] = [
    ['00:00', '’da'], ['09:00', '’da'], ['10:00', '’da'], ['12:00', '’de'], ['13:00', '’te'], ['14:00', '’te'],
    ['15:00', '’te'], ['16:00', '’da'], ['17:00', '’de'], ['18:00', '’de'], ['19:00', '’da'], ['20:00', '’de'],
    ['21:00', '’de'], ['23:00', '’te'], ['14:01', '’de'], ['14:02', '’de'], ['14:03', '’te'], ['14:04', '’te'],
    ['14:05', '’te'], ['14:06', '’da'], ['14:07', '’de'], ['14:08', '’de'], ['14:09', '’da'], ['14:10', '’da'],
    ['14:20', '’de'], ['14:30', '’da'], ['14:40', '’ta'], ['14:50', '’de'], ['14:15', '’te'], ['14:59', '’da'],
  ]
  for (const [saat, ek] of TABLO) it(`${saat} → ${ek}`, () => assert.equal(saatEki(saat), ek))
})

describe('Degisim: ok, renk ve metin aynı yuvarlanmış değerden (D39, veri tur 2)', () => {
  const h = (deger: number) => renderToStaticMarkup(createElement(Degisim, { deger, renkli: true, ondalik: 1 }))
  it('+0,04 tek ondalıkta "%0,0": ok yok, renk nötr', () => {
    const t = h(0.04)
    assert.ok(!/▲|▼/.test(t), t)
    assert.ok(!/k2-yesil|k2-kirmizi/.test(t), t)
    assert.match(t, /%0,0/)
  })
  it('-0,04 tek ondalıkta "%0,0": ok yok, renk nötr', () => {
    const t = h(-0.04)
    assert.ok(!/▲|▼/.test(t), t)
    assert.ok(!/k2-yesil|k2-kirmizi/.test(t), t)
  })
  it('+0,05 → "+%0,1" yeşil ▲', () => {
    const t = h(0.05)
    assert.match(t, /▲/)
    assert.match(t, /k2-yesil/)
    assert.match(t, /\+%0,1/)
  })
})
