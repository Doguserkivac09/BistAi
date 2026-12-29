/**
 * K2 Hisse Detay — DÜZELT turu 1 (denetçi bulguları; docs/specs/2026-12-29-k2-hisse-detay.md "Uygulama notları").
 *  1. Piyasa Değeri altında günlük değişim satırı yok (düşüşte "▼ +%1,82" hatası; D39).
 *  2. Tatil tekrarı mumu ayıklanır (mumlardanKapanis kuralı); hacim katı goreliHacim5 (yarım gün / 0 hacim).
 *  3. Seans sürerken "kapanış" denmez.
 *  4. 1G grafik rengi önceki işlem günü kapanışına göre (başlıkla aynı taban).
 *  5. Sektör ortancası yalnız güvenilir emsal sayısında, "· N şirket" ile.
 *  6–7. Finansal etiketler; net kâr tek çeyrek serisinden yıllık + çeyreklik değişim, çeyrek etiketiyle.
 *  8–11. Tarama dili, HaberEtkisi dili, ölü kod, Haberler sekmesi.
 *  12–17. Özet seviye cümlesi, hacim satırı, rozet, emsal sırası, hata ≠ boş, tek biçimleyici.
 * Örnek değerler yalnız testtir; gerçek veri değildir.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import type { OHLCVCandle } from '@/types'
import { LISTE_DISI_METNI } from '../sembol-evreni'
import { gunlukMumlar, gunlukOzet, fiyatAdi, gunEtiketi } from '../hisse/gunluk'
import { seriDusuyor } from '../hisse/grafik'
import { grafikSerisi } from '../hisse/aralik'
import { hisseOzeti, ozetSeviyesi, fkGirdisi, OZET_ALINAMADI, OZET_YOK } from '../hisse/ozet'
import { ortancaMetni, yonSinifi, yonOku, yuzdeIsaretli } from '../hisse/bicim'
import { ceyrekEtiketi, netKarDegisimleri, karDegisimi } from '../hisse/ceyrek-kar'
import { finansalKartlar, karVerisiOku, ISY_ALINAMADI } from '../hisse/finansal'
import { gecmisSeviyeler } from '../hisse/teknik'
import { IstatistikKutusu } from '../../components/new/hisse/IstatistikKutusu'
import { OzetKarti } from '../../components/new/hisse/OzetKarti'
import { TeknikSekmesi } from '../../components/new/hisse/TeknikSekmesi'
import { FinansalKartlarGorunum, emsalSirala } from '../../components/new/hisse/FinansalSekmesi'
import { HaberlerGorunum, HABER_ALINAMADI, KAP_NOTU } from '../../components/new/hisse/HaberlerSekmesi'

;(globalThis as { React?: typeof React }).React = React

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')
const metin = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const ciz = (el: React.ReactElement) => renderToStaticMarkup(el)

const mum = (date: string, close: number, volume = 1_000_000): OHLCVCandle => ({ date, open: close, high: close, low: close, close, volume })

describe('1 — Piyasa Değeri altında değişim satırı yok; yön işareti değerden', () => {
  it('düşüşte "+%" yazılmaz; piyasa değeri satırında yüzde yok', () => {
    const t = metin(ciz(createElement(IstatistikKutusu, { tlHacim: 6.8e9, hacimKati5: 1.8, piyasaDegeri: 432.1e9, seansSuruyor: false })))
    assert.match(t, /Piyasa Değeri 432,1 Mr ₺$/)
    assert.doesNotMatch(t, /▲|▼/)
  })
  it('yonOku + yuzdeIsaretli aynı değerden: negatifte ▼ ve "-%"', () => {
    assert.equal(`${yonOku(-1.82)}${yuzdeIsaretli(-1.82)}`, '▼ -%1,82')
    assert.equal(`${yonOku(1.82)}${yuzdeIsaretli(1.82)}`, '▲ +%1,82')
    assert.equal(`${yonOku(0.001)}${yuzdeIsaretli(0.001)}`, '%0,00')
    assert.equal(yonSinifi(-0.5), 'text-k2-kirmizi')
    assert.equal(yonSinifi(0.004), 'text-k2-t2')
  })
  it('yön sınıfları lib/hisse içinde: tailwind içerik taraması lib/hisse\'yi kapsar', () => {
    assert.match(oku('tailwind.config.js'), /lib\/hisse\/\*\*\/\*\.ts/)
  })
  it('K2 dosyalarında yüzde biçimleyiciye Math.abs verilmez', () => {
    for (const d of ['components/new/HisseDetayScreen.tsx', 'components/new/hisse/IstatistikKutusu.tsx', 'components/new/hisse/FinansalSekmesi.tsx']) {
      assert.doesNotMatch(oku(d), /yuzdeIsaretli\(Math\.abs/, d)
    }
  })
})

describe('2 — tatil tekrarı ve yarım gün (mumlardanKapanis, goreliHacim5)', () => {
  // 2026-10-28 Çar yarım gün, 2026-10-29 Per Cumhuriyet Bayramı, 2026-10-30 Cum tatil sonrası ilk gün.
  const once = ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-26', '2026-10-27']
  const taban = once.map((d) => mum(d, 100, 1_000_000))

  it('son mum tatil tekrarı (hacim 0) → atılır; fiyat ve gün son işlem gününden', () => {
    const m = [...taban, mum('2026-10-28', 101, 400_000), mum('2026-10-29', 101, 0)]
    const an = new Date('2026-10-29T19:00:00+03:00')
    assert.deepEqual(gunlukMumlar(m, an).map((c) => c.date).slice(-1), ['2026-10-28'])
    const g = gunlukOzet(m, an)
    assert.equal(g.tarih, '2026-10-28')
    assert.ok(Math.abs(g.chg! - 1) < 1e-9)
  })
  it('tatil sonrası ilk gün: önceki işlem günü tatilden önceki gün; araya giren tekrar mumu sayılmaz', () => {
    const m = [...taban, mum('2026-10-28', 101, 400_000), mum('2026-10-29', 101, 0), mum('2026-10-30', 103.02, 1_000_000)]
    const g = gunlukOzet(m, new Date('2026-10-30T19:00:00+03:00'))
    assert.equal(g.tarih, '2026-10-30')
    assert.equal(g.onceki, 101)
    assert.ok(Math.abs(g.chg! - 2) < 1e-9)
  })
  it('son mum yarım gün → hacim katı yazılmaz', () => {
    const m = [...taban, mum('2026-10-28', 101, 2_000_000)]
    assert.equal(gunlukOzet(m, new Date('2026-10-28T19:00:00+03:00')).hacimKati5, null)
  })
  it('tabanda yarım gün → ortalamaya girmez (önceki 5 tam gün)', () => {
    const m = [...taban, mum('2026-10-28', 101, 100_000), mum('2026-10-29', 101, 0), mum('2026-10-30', 102, 1_800_000)]
    assert.equal(gunlukOzet(m, new Date('2026-10-30T19:00:00+03:00')).hacimKati5, 1.8)
  })
  it('bugünün seans mumu hacimsiz gelse de korunur', () => {
    const m = [...taban, mum('2026-10-28', 101, 400_000), mum('2026-10-30', 102, 0)]
    const an = new Date('2026-10-30T11:00:00+03:00')
    assert.equal(gunlukMumlar(m, an).at(-1)!.date, '2026-10-30')
  })
  it('teknik seviyeler de aynı ayıklanmış seriyi kullanır (tekrar mumu son kapanış sayılmaz)', () => {
    const uzun = Array.from({ length: 40 }, (_, i) => mum(new Date(Date.UTC(2026, 8, 1) + i * 86_400_000).toISOString().slice(0, 10), 100 + i)).filter((c) => {
      const g = new Date(`${c.date as string}T12:00:00Z`).getUTCDay()
      return g !== 0 && g !== 6
    })
    const sonKapanis = uzun.at(-1)!.close
    const s = gecmisSeviyeler([...uzun, { ...uzun.at(-1)!, date: '2026-10-29', close: 999, volume: 0 }])
    assert.equal(s.kapanis, sonKapanis)
  })
})

describe('3 — seans sürerken "kapanış" denmez', () => {
  const m = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29'].map((d, i) => mum(d, 300 + i))
  it('gunlukOzet fiyat durumunu verir', () => {
    assert.equal(gunlukOzet(m, new Date('2026-12-29T12:00:00+03:00')).fiyatDurumu, 'seans')
    assert.equal(gunlukOzet(m, new Date('2026-12-29T18:20:00+03:00')).fiyatDurumu, 'seans_sonu')
    assert.equal(gunlukOzet(m, new Date('2026-12-29T19:00:00+03:00')).fiyatDurumu, 'kapanis')
  })
  it('etiketler', () => {
    assert.equal(fiyatAdi('seans'), 'Son fiyat')
    assert.equal(fiyatAdi('seans_sonu'), 'Son fiyat')
    assert.equal(fiyatAdi('kapanis'), 'Kapanış')
    assert.equal(gunEtiketi('seans', '2026-12-29'), '29 Ara · seans sürüyor')
    assert.equal(gunEtiketi('seans_sonu', '2026-12-29'), '29 Ara · kapanış kesinleşmedi')
    assert.equal(gunEtiketi('kapanis', '2026-12-29'), '29 Ara kapanışı')
  })
  it('özet seviye cümlesi seans içinde "Son fiyat"', () => {
    const c = hisseOzeti({ seviye: { fiyat: 318, uzaklikPct: 1.76 }, fiyatDurumu: 'seans' }).join(' ')
    assert.match(c, /^Son fiyat,/)
    assert.doesNotMatch(c, /Kapanış/)
  })
  it('Teknik sekmesi seans içinde "Son fiyat" ve "seans sürüyor"; kapanıştan sonra "Kapanış"', () => {
    const uzun = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 9, 1) + i * 86_400_000).toISOString().slice(0, 10))
      .filter((d) => { const g = new Date(`${d}T12:00:00Z`).getUTCDay(); return g !== 0 && g !== 6 && d !== '2026-10-29' })
      .map((d, i) => mum(d, 100 + Math.sin(i / 3) * 5))
    const sonGun = uzun.at(-1)!.date as string
    const seansAn = new Date(`${sonGun}T12:00:00+03:00`)
    const t = metin(ciz(createElement(TeknikSekmesi, { gunluk: { durum: 'tamam', mumlar: uzun }, mtf: { tur: 'yukleniyor' }, an: seansAn })))
    assert.match(t, /seans sürüyor/)
    assert.match(t, /Son fiyat/)
    assert.doesNotMatch(t, /Kapanış|kapanışı|kapanışın/)
    const t2 = metin(ciz(createElement(TeknikSekmesi, { gunluk: { durum: 'tamam', mumlar: uzun }, mtf: { tur: 'yukleniyor' }, an: new Date(`${sonGun}T20:00:00+03:00`) })))
    assert.match(t2, /kapanışı/)
  })
})

describe('4 — 1G grafik rengi önceki işlem günü kapanışına göre', () => {
  it('taban verilirse yön ona göre; yoksa ilk → son', () => {
    assert.equal(seriDusuyor([100, 99, 101], 102), true)
    assert.equal(seriDusuyor([100, 99, 101]), false)
    assert.equal(seriDusuyor([100, 101, 99], 98), false)
    assert.equal(seriDusuyor([]), false)
  })
  it('1G serisi günü ve saatli son zamanı verir; günlük aralıkta saat yok', () => {
    const s = grafikSerisi([{ date: Date.parse('2026-12-29T14:45:00Z') / 1000, open: 1, high: 1, low: 1, close: 1, volume: 1 }], '1G')
    assert.equal(s.gun, '2026-12-29')
    assert.match(s.sonZamanMetni!, /\d{2}:\d{2}$/)
    const d = grafikSerisi([mum('2026-12-28', 1), mum('2026-12-29', 2)], '1A')
    assert.doesNotMatch(d.sonZamanMetni!, /:/)
  })
})

describe('5 — sektör ortancası güvenilirliği', () => {
  it('güvenilirse "· N şirket"; değilse ortanca yazılmaz; hata ayrı', () => {
    assert.equal(ortancaMetni({ durum: 'tamam', veri: { pe: { value: 4.2, median: 6.8 }, pb: { value: 1, median: 1.4 }, reliable: true, count: 17 } }, 'pe'), 'sektör ortancası 6,8 · 17 şirket')
    assert.equal(ortancaMetni({ durum: 'tamam', veri: { pe: { value: 4.2, median: 6.8 }, pb: { value: 1, median: 1.4 }, reliable: false, count: 3 } }, 'pe'), 'emsal az (3 şirket); ortanca yazılmadı')
    assert.equal(ortancaMetni({ durum: 'hata', veri: null }, 'pe'), 'sektör ortancası alınamadı')
    assert.equal(ortancaMetni({ durum: 'yok', veri: null }, 'pe'), null)
  })
  it('özet F/K cümlesi yalnız güvenilir emsalde', () => {
    assert.equal(fkGirdisi({ durum: 'tamam', veri: { pe: { value: 4.2, median: 6.8 }, pb: { value: 1, median: 1 }, reliable: false, count: 3 } }), null)
    assert.deepEqual(fkGirdisi({ durum: 'tamam', veri: { pe: { value: 4.2, median: 6.8 }, pb: { value: 1, median: 1 }, reliable: true, count: 9 } }), { deger: 4.2, ortanca: 6.8, adet: 9 })
    assert.match(hisseOzeti({ fk: { deger: 4.2, ortanca: 6.8, adet: 9 } })[0]!, /sektör ortancası 6,8 \(9 şirket; ortancanın altında\)/)
  })
})

describe('6–7 — finansal etiketler ve tek çeyrek net kâr', () => {
  const seri = [
    { label: '2025Q2', netIncome: 50 }, { label: '2025Q3', netIncome: 100 }, { label: '2025Q4', netIncome: 90 },
    { label: '2026Q1', netIncome: 80 }, { label: '2026Q2', netIncome: 110 }, { label: '2026Q3', netIncome: 138 },
  ]
  it('çeyrek etiketi', () => {
    assert.equal(ceyrekEtiketi('2026Q3'), '2026/3. çeyrek')
    assert.equal(ceyrekEtiketi('bozuk'), 'bozuk')
  })
  it('yıllık (aynı çeyrek geçen yıl) ve çeyreklik (önceki çeyrek) değişim', () => {
    const d = netKarDegisimleri(seri)!
    assert.equal(d.etiket, '2026/3. çeyrek')
    assert.equal(d.netKar, 138)
    assert.ok(Math.abs(d.yillik!.oran! - 0.38) < 1e-9)
    assert.equal(d.yillik!.tabanEtiket, '2025/3. çeyrek')
    assert.ok(Math.abs(d.ceyreklik!.oran! - (138 - 110) / 110) < 1e-9)
  })
  it('taban ≤ 0 ya da |değişim| > %500 → yüzde yok; olgu cümlesi', () => {
    assert.deepEqual(karDegisimi(10, -5, 'x'), { oran: null, olgu: 'zarardan-kara', tabanEtiket: 'x' })
    assert.deepEqual(karDegisimi(-5, 10, 'x'), { oran: null, olgu: 'kardan-zarara', tabanEtiket: 'x' })
    assert.deepEqual(karDegisimi(-5, -3, 'x'), { oran: null, olgu: 'iki-donem-zarar', tabanEtiket: 'x' })
    assert.deepEqual(karDegisimi(700, 100, 'x'), { oran: null, olgu: null, tabanEtiket: 'x' })
    assert.equal(karDegisimi(5, 0, 'x')!.oran, null)
    assert.equal(karDegisimi(null, 1, 'x'), null)
  })
  it('çeyrek eksikse ilgili değişim null (ardışık olmayan çeyrek kıyaslanmaz)', () => {
    const d = netKarDegisimleri([{ label: '2026Q1', netIncome: 80 }, { label: '2026Q3', netIncome: 138 }])!
    assert.equal(d.yillik, null)
    assert.equal(d.ceyreklik, null)
  })
  it('kart: İş Yatırım tek çeyrek serisinden, çeyrek etiketli, "nominal"; Yahoo kullanılmaz', () => {
    const k = finansalKartlar({ kar: { durum: 'tamam', ceyrekler: seri }, fund: { earningsGrowth: 0.99, revenueGrowth: null, freeCashflow: null } as never, banka: false })
    const net = k.find((x) => x.baslik === 'Net kâr')!.satirlar
    const yillik = net.find((s) => /geçen yılın aynı çeyreğine/.test(s.etiket))!
    assert.equal(yillik.etiket, 'Yıllık değişim (2026/3. çeyrek, geçen yılın aynı çeyreğine göre)')
    assert.equal(yillik.deger, '+%38,0')
    assert.match(yillik.dipnot!, /nominal/)
    const ceyrek = net.find((s) => /önceki çeyreğe göre/.test(s.etiket))!
    assert.equal(ceyrek.etiket, 'Çeyreklik değişim (2026/3. çeyrek, önceki çeyreğe göre)')
    assert.equal(ceyrek.deger, '+%25,5')
    assert.ok(!net.some((s) => s.deger === '+%99,0'))
  })
  it('İş Yatırım serisi yoksa Yahoo "çeyrek belirtilmiyor" etiketiyle', () => {
    const k = finansalKartlar({ kar: { durum: 'tamam' }, fund: { earningsGrowth: 0.38, revenueGrowth: null, freeCashflow: null } as never, banka: false })
    const s = k.find((x) => x.baslik === 'Net kâr')!.satirlar.find((x) => /Yahoo/.test(x.dipnot ?? ''))!
    assert.equal(s.deger, '+%38,0')
    assert.match(s.dipnot!, /Yahoo, çeyrek belirtilmiyor/)
  })
  it('hasılat etiketi dönemi söyler', () => {
    const k = finansalKartlar({ kar: { durum: 'tamam', hasilatYoY: 0.21 }, fund: null, banka: false })
    assert.ok(k.find((x) => x.baslik === 'Satışlar')!.satirlar.some((s) => s.etiket === 'Hasılat yıllık değişim (son çeyrek, geçen yılın aynı çeyreğine göre)'))
  })
  it('özet kâr cümlesi çeyrek etiketiyle ve "nominal"; olgu cümlesi; yüzdesiz durumda cümle düşer', () => {
    assert.equal(hisseOzeti({ kar: { etiket: '2026/3. çeyrek', yillik: { oran: 0.38, olgu: null, tabanEtiket: '2025/3. çeyrek' } } })[0], '2026/3. çeyrekte net kâr, geçen yılın aynı çeyreğine göre %38 arttı (nominal).')
    assert.equal(hisseOzeti({ kar: { etiket: '2026/3. çeyrek', yillik: { oran: null, olgu: 'zarardan-kara', tabanEtiket: '2025/3. çeyrek' } } })[0], '2026/3. çeyrekte net kâr, geçen yılın aynı çeyreğindeki zarardan kâra döndü.')
    assert.deepEqual(hisseOzeti({ kar: { etiket: '2026/3. çeyrek', yillik: { oran: null, olgu: null, tabanEtiket: '2025/3. çeyrek' } } }), [])
  })
})

describe('10 — Kâr verisi okuyucu ve kart görünümü (G5 korumaları KarKalitesi\'nden taşındı)', () => {
  it('429 → hata, 400 evren_disi → evren_disi, 200 → tamam', async () => {
    assert.equal((await karVerisiOku(new Response('{"error":"Çok fazla istek."}', { status: 429 }))).durum, 'hata')
    assert.equal((await karVerisiOku(new Response('{"error":"evren_disi"}', { status: 400 }))).durum, 'evren_disi')
    assert.equal((await karVerisiOku(new Response('{"applicable":false,"reason":"error"}', { status: 200 }))).durum, 'hata')
    const ok = await karVerisiOku(new Response(JSON.stringify({ applicable: true, netIncome: 5, quarterlyNetIncome: [{ label: '2026Q3', netIncome: 2 }] }), { status: 200 }))
    assert.equal(ok.durum, 'tamam')
    assert.deepEqual(ok.ceyrekler, [{ label: '2026Q3', netIncome: 2 }])
  })
  it('hata → "şu an alınamadı" (bulunamadı değil); evren dışı → ortak liste dışı metni', () => {
    const hata = metin(ciz(createElement(FinansalKartlarGorunum, { kartlar: finansalKartlar({ kar: { durum: 'hata' }, fund: null, banka: false }) })))
    assert.ok(hata.includes(ISY_ALINAMADI))
    assert.doesNotMatch(hata, /bulunamadı/)
    const evren = metin(ciz(createElement(FinansalKartlarGorunum, { kartlar: finansalKartlar({ kar: { durum: 'evren_disi' }, fund: null, banka: false }) })))
    assert.ok(evren.includes(LISTE_DISI_METNI))
  })
  it('KarKalitesi ve BankaPaneli silindi', () => {
    assert.equal(existsSync(join(KOK, 'components/new/KarKalitesi.tsx')), false)
    assert.equal(existsSync(join(KOK, 'components/new/BankaPaneli.tsx')), false)
  })
})

describe('11 — Haberler sekmesi', () => {
  const haber = { durum: 'tamam' as const, liste: [{ baslik: 'Örnek başlık', link: 'https://example.com/a', tarih: '2026-12-29T08:00:00Z', kaynak: 'Örnek' }] }
  it('haber isteği başarısız → "Haberler şu an alınamadı"; boş → bulunamadı', () => {
    assert.match(metin(ciz(createElement(HaberlerGorunum, { sembol: 'THYAO', haber: { durum: 'hata', liste: [] }, kap: { durum: 'tamam', liste: [] } }))), new RegExp(HABER_ALINAMADI))
    assert.match(metin(ciz(createElement(HaberlerGorunum, { sembol: 'THYAO', haber: { durum: 'tamam', liste: [] }, kap: { durum: 'tamam', liste: [] } }))), /THYAO için güncel haber bulunamadı/)
  })
  it('KAP notu yalnız KAP okunamadığında; KAP doluysa duyurular', () => {
    // Son tur: okunamadı ("şu an alınamıyor") ile boş ("bulunamadı") ayrıldı (hisse-k2-son.test.ts).
    const bos = metin(ciz(createElement(HaberlerGorunum, { sembol: 'THYAO', haber, kap: { durum: 'hata', liste: [] } })))
    assert.ok(bos.includes(KAP_NOTU))
    assert.match(bos, /Örnek başlık/)
    const dolu = metin(ciz(createElement(HaberlerGorunum, {
      sembol: 'THYAO', haber,
      kap: { durum: 'tamam', liste: [{ id: 1, sirket: 'X', sembol: 'THYAO', baslik: 'Örnek KAP', kategori: 'ODA', kategoriAdi: 'Özel durum', tarih: '2026-12-29T08:00:00Z', url: 'https://example.com/k' }] },
    })))
    assert.ok(!dolu.includes(KAP_NOTU))
    assert.match(dolu, /Örnek KAP/)
  })
  it('ekran HisseDetailClient gömmüyor; sekme yalnız haber ve KAP uçlarını okuyor', () => {
    assert.doesNotMatch(oku('components/new/HisseDetayScreen.tsx'), /HisseDetailClient/)
    const src = oku('components/new/hisse/HaberlerSekmesi.tsx')
    const uclar = [...src.matchAll(/\/api\/[a-z-/]+/g)].map((m) => m[0]).sort()
    assert.deepEqual([...new Set(uclar)], ['/api/haber', '/api/kap'])
    assert.match(src, /HaberEtkisi/)
  })
})

describe('8–9 — Tarama ve HaberEtkisi dili', () => {
  it('Tarama: "AI skoru" yok; "Teknik eşleşme puanı (kural tabanlı)"; feragat', () => {
    const src = oku('components/new/TaramaScreen.tsx')
    assert.doesNotMatch(src, /AI skor/)
    assert.match(src, /Teknik eşleşme puanı \(kural tabanlı\)/)
    assert.match(src, /YasalFeragat/)
  })
  it('HaberEtkisi: "tepki bekleniyor" yok, taze haber nötr; AI duygu etiketi "AI tahmini"', () => {
    const src = oku('components/HaberEtkisi.tsx')
    assert.doesNotMatch(src, /tepki bekleniyor/)
    assert.match(src, /Taze haber; henüz anlamlı fiyat hareketi ölçülmedi/)
    const satir = src.split('\n').find((s) => s.includes("'henüz-fiyatlanmadı':"))!
    assert.doesNotMatch(satir, /emerald|green/)
    assert.doesNotMatch(src, /🟢/)
    assert.match(src, /AI tahmini/)
  })
})

describe('12–16 — özet seviyesi, hacim satırı, rozet, emsal sırası', () => {
  it('özet seviyesi yalnız ≥2 dönüşlü seviyelerden; cümlede "(geçmiş seviye)"', () => {
    const sev = [{ fiyat: 313, donus: 1 }, { fiyat: 318, donus: 2 }]
    assert.deepEqual(ozetSeviyesi(sev, 312.5), { fiyat: 318, uzaklikPct: ((318 - 312.5) / 312.5) * 100 })
    assert.equal(ozetSeviyesi([{ fiyat: 313, donus: 1 }], 312.5), null)
    assert.match(hisseOzeti({ seviye: { fiyat: 318, uzaklikPct: 1.76 } })[0]!, /318,00 ₺ seviyesinin \(geçmiş seviye\) %1,8 altında/)
  })
  it('gecmisSeviyeler dönüş sayısını taşır', () => {
    const uzun = Array.from({ length: 70 }, (_, i) => new Date(Date.UTC(2026, 8, 1) + i * 86_400_000).toISOString().slice(0, 10))
      .filter((d) => { const g = new Date(`${d}T12:00:00Z`).getUTCDay(); return g !== 0 && g !== 6 && d !== '2026-10-29' })
      .map((d, i) => mum(d, 100 + 8 * Math.sin(i / 4)))
    for (const s of gecmisSeviyeler(uzun).seviyeler) assert.ok(Number.isInteger(s.donus) && s.donus >= 1)
  })
  it('hacim katı satırı açık yazılır; seans içinde "seans içi"', () => {
    const t = metin(ciz(createElement(IstatistikKutusu, { tlHacim: 6.8e9, hacimKati5: 1.8, piyasaDegeri: null, seansSuruyor: false })))
    assert.match(t, /5 günlük ort\.nın 1,8 katı/)
    const s = metin(ciz(createElement(IstatistikKutusu, { tlHacim: 2e9, hacimKati5: null, piyasaDegeri: null, seansSuruyor: true })))
    assert.match(s, /seans içi/)
  })
  it('özet kartı: cümle yok + kaynak okunamadı → "alınamadı" (bulunamadı değil)', () => {
    const t = metin(ciz(createElement(OzetKarti, { cumleler: [], alinamadi: true })))
    assert.ok(t.includes(OZET_ALINAMADI))
    assert.ok(!t.includes(OZET_YOK))
  })
  it('özet kartının başlık satırında "kural tabanlı" rozeti', () => {
    const html = ciz(createElement(OzetKarti, { cumleler: ['Örnek cümle.'] }))
    assert.match(metin(html), /BISTAI Hisse Özeti kural tabanlı/)
  })
  it('emsaller sembol sırasıyla (getiriye göre değil)', () => {
    const e = emsalSirala([{ sembol: 'PGSUS', perf20d: 17 }, { sembol: 'ASELS', perf20d: 30, hata: false }, { sembol: 'THYAO', perf20d: 11 }])
    assert.deepEqual(e.map((x) => x.sembol), ['ASELS', 'PGSUS', 'THYAO'])
  })
})
