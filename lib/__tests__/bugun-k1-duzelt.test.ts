/**
 * K1 Faz 2 — denetçi düzeltmeleri (dürüstlük, veri, mimari DÜZELT; 2026-12-27).
 * Zaman kapıları (D35, D37, D38), gözlem cümleleri, hacim katı tabanı, /api/bugun yanıt şekli.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  buildOzet, buildHighlights, taramaDurumu, veriGunuBul, MIN_TL_HACIM, type Breadth, type ScanRow,
} from '../bugun-ozet'
import { summaryParcalari, type OzetZamani } from '../ozet-cumlesi/bugun'
import { kapanisKapisi } from '../ozet-cumlesi/piyasa'
import { gunlukDegisim, fiyatDurumu, trGun } from '../portfoy-ozet'
import { goreliHacim5 } from '../goreli-hacim'
import { taramaNotu, takipSatirlari, sektorSecimi, bugunPortfoyKarti } from '../bugun/gorunum'
import { K1_METINLERI } from '../k1-metinleri'
import type { OHLCVCandle } from '../../types'

const KOK = process.cwd()
const oku = (yol: string) => readFileSync(join(KOK, yol), 'utf8')

function r(over: Partial<ScanRow> & { sembol: string }): ScanRow {
  return { changePercent: 0.5, lastClose: 100, lastVolume: 1_000_000, relVol5: 1, pct52wHigh: -10, sector: 'banka', ...over }
}

/** 60 likit hisse, 3 sektör; %60 artıda. */
function genisRows(): ScanRow[] {
  return Array.from({ length: 60 }, (_, i) => r({
    sembol: `S${i}`, changePercent: i % 5 < 3 ? 1 : -1, sector: ['banka', 'holding', 'enerji'][i % 3]!,
  }))
}

const KAPALI: OzetZamani = { veriGunu: '2026-12-22', taramaDurumu: 'kapali', taramaSaati: '18:50', kapanis: 'kapali', sonIslemGunu: '2026-12-22' }
/** `genisRows` ile aynı sayım, süzgeçli breadth biçiminde (A1 DÜZELT: oran cümlesi `breadthHesapla` sonucundan). */
const B60: Breadth = { up: 36, down: 24, flat: 0, total: 60, disarida: 0, gun: '2026-12-22' }

describe('özet cümleleri: zaman kapısı (D35)', () => {
  const o = buildOzet(genisRows())
  const endeks = { chg: 0.8, tarih: '2026-12-22' }

  it('kapalı + veri son işlem gününün → "son işlem gününde (22 Ara) … yükseldi"; genişlik "artıda kapandı"', () => {
    const p = summaryParcalari(o, endeks, KAPALI, B60)
    assert.equal(p[0], 'BIST 100 son işlem gününde (22 Ara) %0,8 yükseldi.')
    assert.equal(p[1], "22 Ara işlem gününde hisselerin %60'ı artıda kapandı.")
  })
  it('seans içi → "seans içinde … yükseldi (gecikmeli)"; genişlik tarama saatiyle, "artıdaydı"', () => {
    const p = summaryParcalari(o, endeks, { ...KAPALI, taramaDurumu: 'seans', taramaSaati: '14:05', kapanis: 'seans' }, B60)
    assert.equal(p[0], 'BIST 100 seans içinde %0,8 yükseldi (gecikmeli).')
    assert.equal(p[1], "Seans içi taramada (14:05) hisselerin %60'ı artıdaydı (gecikmeli).")
  })
  it('seans sonu → "kapanış henüz kesinleşmedi"', () => {
    const p = summaryParcalari(o, { chg: -1.24, tarih: '2026-12-22' }, { ...KAPALI, taramaDurumu: 'seans_sonu', kapanis: 'seans_sonu' }, B60)
    assert.equal(p[0], 'BIST 100 %1,2 düştü; kapanış henüz kesinleşmedi.')
    assert.match(p[1]!, /kapanış henüz kesinleşmedi/)
  })
  it('değişim yuvarlanınca 0 → "değişimsiz kaldı"', () => {
    assert.equal(summaryParcalari(o, { chg: 0.04, tarih: '2026-12-22' }, KAPALI, B60)[0], 'BIST 100 son işlem gününde (22 Ara) değişimsiz kaldı.')
  })
  it('hafta sonu: veri Cuma, son işlem günü Cuma → kapandı (tarihli); veri eskiyse "son kayıtta"', () => {
    const cuma: OzetZamani = { veriGunu: '2026-12-25', taramaDurumu: 'kapali', taramaSaati: null, kapanis: 'kapali', sonIslemGunu: '2026-12-25' }
    assert.equal(summaryParcalari(o, { chg: 0.8, tarih: '2026-12-25' }, cuma, B60)[0], 'BIST 100 son işlem gününde (25 Ara) %0,8 yükseldi.')
    const eski: OzetZamani = { ...cuma, veriGunu: '2026-12-24' }
    assert.equal(summaryParcalari(o, { chg: 0.8, tarih: '2026-12-24' }, eski, B60)[0], 'BIST 100 son kayıtta (24 Ara) %0,8 yükseldi.')
  })
  it('endeks tarihi verinin gününden farklıysa endeks cümlesi yok (D8)', () => {
    assert.ok(!summaryParcalari(o, { chg: 0.8, tarih: '2026-12-19' }, KAPALI, B60).some((s) => s.startsWith('BIST 100')))
  })
  it('şimdiki zaman yok: "yükselişte", "seyrediyor", "artıda." kalıpları geçmez', () => {
    for (const z of [KAPALI, { ...KAPALI, taramaDurumu: 'seans' as const, kapanis: 'seans' as const }]) {
      const t = summaryParcalari(o, endeks, z, B60).join(' ')
      assert.ok(!/yükselişte|düşüşte|seyrediyor|artıda\.|ekside;/.test(t), t)
    }
  })
  it('sektör cümlesi geçmiş zaman', () => {
    const t = summaryParcalari(o, null, KAPALI, B60).join(' ')
    assert.match(t, /oldu\.|eksideydi|artıdaydı/)
  })
})

describe('yüzde iyelik eki (Türkçe okunuş)', () => {
  it("%60'ı, %25'i, %6'sı, %40'ı, %100'ü, %33'ü, %9'u", () => {
    const o = (up: number) => summaryParcalari(buildOzet([]), null, KAPALI, { up, down: 100 - up, flat: 0, total: 100, disarida: 0, gun: '2026-12-22' })[0]
    for (const [n, ek] of [[60, 'ı'], [25, 'i'], [6, 'sı'], [40, 'ı'], [100, 'ü'], [33, 'ü'], [9, 'u'], [50, 'si'], [0, 'ı']] as const) {
      assert.ok(o(n)!.includes(`%${n}'${ek} `), `${n}: ${o(n)}`)
    }
  })
})

describe('kapanisKapisi (Faz 1c kapısı tek kaynak, M1)', () => {
  it('eski / seans / seans_sonu / kapandi', () => {
    assert.equal(kapanisKapisi('kapali', '2026-12-19', '2026-12-22'), 'eski')
    assert.equal(kapanisKapisi('seans', '2026-12-22', '2026-12-22'), 'seans')
    assert.equal(kapanisKapisi('seans_sonu', '2026-12-22', '2026-12-22'), 'seans_sonu')
    assert.equal(kapanisKapisi('kapali', '2026-12-22', '2026-12-22'), 'kapandi')
    assert.equal(kapanisKapisi('kapali', '2026-02-30', '2026-02-30'), 'eski')
  })
})

describe('verinin günü ≠ taramanın günü (D37)', () => {
  // Tur 2 (B1): temsilci kayıt aynı koşudan, işlem günü ve hacimli olmalı (bugun-k1-tur2.test.ts).
  it('son mum tarihi (aynı koşu, hacimli) varsa o', () => {
    assert.equal(veriGunuBul({ tarih: '2026-12-25', hacim: 1e6, scannedAt: '2026-12-28T04:31:00Z' }, '2026-12-28T04:30:00Z'), '2026-12-25')
  })
  it('Pazartesi 07:30 taraması → veriler Cuma', () => {
    assert.equal(veriGunuBul(null, '2026-12-28T04:30:00Z'), '2026-12-25')
  })
  it('seans içi tarama → o gün; hafta sonu taraması → Cuma; geçersiz → null', () => {
    assert.equal(veriGunuBul(null, '2026-12-22T11:00:00Z'), '2026-12-22')
    assert.equal(veriGunuBul(null, '2026-12-27T09:00:00Z'), '2026-12-25')
    assert.equal(veriGunuBul(null, null), null)
    assert.equal(veriGunuBul({ tarih: 'bozuk', hacim: 1, scannedAt: null }, null), null)
  })
  it('taramaDurumu: taramanın anındaki kapanış durumu; verinin gününde değilse kapalı', () => {
    assert.equal(taramaDurumu('2026-12-22T11:00:00Z', '2026-12-22'), 'seans')
    assert.equal(taramaDurumu('2026-12-22T15:20:00Z', '2026-12-22'), 'seans_sonu')
    assert.equal(taramaDurumu('2026-12-22T16:00:00Z', '2026-12-22'), 'kapali')
    assert.equal(taramaDurumu('2026-12-28T04:30:00Z', '2026-12-25'), 'kapali')
    assert.equal(taramaDurumu(null, null), 'kapali')
  })
  it('taramaNotu: seans içi saatli, seans sonu kesinleşmedi, gün sonu / son işlem günü tarihli', () => {
    const an = new Date('2026-12-22T19:00:00+03:00')
    assert.equal(taramaNotu('2026-12-22T11:05:00Z', '2026-12-22', an), 'seans içi tarama 14:05, gecikmeli')
    assert.equal(taramaNotu('2026-12-22T15:20:00Z', '2026-12-22', an), 'seans sonu taraması; kapanış kesinleşmedi')
    assert.equal(taramaNotu('2026-12-22T15:50:00Z', '2026-12-22', an), 'gün sonu, 22 Ara')
    assert.equal(taramaNotu('2026-12-28T04:30:00Z', '2026-12-25', new Date('2026-12-28T07:40:00+03:00')), 'son işlem günü, 25 Ara')
    assert.equal(taramaNotu(null, null, an), null)
  })
})

describe('gözlem cümleleri ölçülen olguyu yazar (şimdiki zaman / yön iması yok)', () => {
  it('hacimli düşüş: kat ve düşüş oranı', () => {
    const g = buildHighlights([r({ sembol: 'D', changePercent: -4.6, relVol5: 2.04 })])
    assert.equal(g[0]!.note, 'Son 5 günün ortalamasının 2,0 katı hacimle %4,6 düştü')
  })
  it('zirve: eşiği söyler', () => {
    const g = buildHighlights([r({ sembol: 'Z', pct52wHigh: -0.2 })])
    assert.equal(g[0]!.note, "52 haftanın zirvesine %0,5'ten yakın")
  })
  it('hiçbir gözlem notu "işlem görüyor", "çekiliyor" gibi süregiden kalıp taşımaz', () => {
    const g = buildHighlights([
      r({ sembol: 'A', relVol5: 4 }), r({ sembol: 'B', pct52wHigh: 0 }),
      r({ sembol: 'C', changePercent: 9.8 }), r({ sembol: 'E', changePercent: 7.5 }), r({ sembol: 'D', changePercent: -5, relVol5: 2 }),
    ])
    for (const x of g) assert.ok(!/görüyor|çekiliyor|yükseliyor|düşüyor/.test(x.note), x.note)
  })
})

describe('hacmi olağan dışı artanlar: taban ve sıralama', () => {
  it('önceki 5 günün ortalama TL hacmi likitlik tabanının altındaysa girmez (küçük taban katı)', () => {
    // son gün 30 mn TL, kat 6 → önceki ortalama 5 mn TL < taban
    const kucuk = r({ sembol: 'KUCUK', lastClose: 10, lastVolume: 3_000_000, relVol5: 6 })
    const buyuk = r({ sembol: 'BUYUK', lastClose: 100, lastVolume: 6_000_000, relVol5: 3 })
    assert.ok(10 * 3_000_000 >= MIN_TL_HACIM)
    assert.deepEqual(buildOzet([kucuk, buyuk]).hacimliler.map((x) => x.sym), ['BUYUK'])
  })
  it('eşitlikte sembol sırası', () => {
    const o = buildOzet([r({ sembol: 'ZZZ', relVol5: 3, lastVolume: 9e6 }), r({ sembol: 'AAA', relVol5: 3, lastVolume: 9e6 })])
    assert.deepEqual(o.hacimliler.map((x) => x.sym), ['AAA', 'ZZZ'])
  })
})

describe('goreliHacim5 (scan-cache relVol5; D36/D7)', () => {
  const mum = (date: string, volume: number): OHLCVCandle => ({ date, open: 1, high: 1, low: 1, close: 1, volume })
  it('son hacim ÷ önceki 5 geçerli günün ortalaması', () => {
    const c = ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22'].map((d, i) => mum(d, i === 5 ? 300 : 100))
    assert.equal(goreliHacim5(c), 3)
  })
  it('hacmi 0/null mum (tatil tekrarı) ve yarım gün önceki günlerden ayıklanır', () => {
    // 2026-05-26 yarım gün (Kurban arifesi) → atılır
    const c = [
      mum('2026-05-19', 100), mum('2026-05-20', 100), mum('2026-05-21', 100), mum('2026-05-22', 100),
      mum('2026-05-25', 100), mum('2026-05-26', 20), mum('2026-05-27', 0), mum('2026-06-01', 200),
    ]
    assert.equal(goreliHacim5(c), 2)
  })
  it('yeterli geçerli gün yoksa ya da son mum hacimsiz / yarım günse null', () => {
    assert.equal(goreliHacim5([mum('2026-12-21', 100), mum('2026-12-22', 100)]), null)
    const c = ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-21'].map((d) => mum(d, 100))
    assert.equal(goreliHacim5([...c, mum('2026-12-22', 0)]), null)
    assert.equal(goreliHacim5([...c.slice(0, 4), mum('2026-05-25', 100), mum('2026-05-26', 100)]), null)
  })
  it('scan-cache cron yardımcıyı kullanır', () => {
    assert.match(oku('app/api/cron/scan-cache/route.ts'), /goreliHacim5\(candles\)/)
  })
})

describe('günlük değişim ve fiyat durumu tek kaynak (M1)', () => {
  it('gunlukDegisim: ardışık işlem günü şartı, ref kapısı', () => {
    const s = [{ tarih: '2026-12-21', kapanis: 100 }, { tarih: '2026-12-22', kapanis: 101 }]
    assert.ok(Math.abs(gunlukDegisim(s)!.pct - 1) < 1e-9)
    assert.equal(gunlukDegisim(s, '2026-12-23'), null)
    assert.equal(gunlukDegisim([{ tarih: '2026-12-15', kapanis: 100 }, { tarih: '2026-12-22', kapanis: 101 }]), null)
    assert.equal(gunlukDegisim([s[1]!]), null)
  })
  it('fiyatDurumu: seans / seans_sonu / kapanis', () => {
    assert.equal(fiyatDurumu('2026-12-22T11:00:00Z', '2026-12-22'), 'seans')
    assert.equal(fiyatDurumu('2026-12-22T15:20:00Z', '2026-12-22'), 'seans_sonu')
    assert.equal(fiyatDurumu('2026-12-22T16:00:00Z', '2026-12-22'), 'kapanis')
    assert.equal(fiyatDurumu('2026-12-23T11:00:00Z', '2026-12-22'), 'kapanis')
    assert.equal(fiyatDurumu('bozuk', '2026-12-22'), null)
  })
  it('trGun dışa açık; gorunum.ts kopya tutmaz', () => {
    assert.equal(trGun(new Date('2026-12-22T22:30:00Z')), '2026-12-23')
    assert.ok(!/const trGun\s*=/.test(oku('lib/bugun/gorunum.ts')))
    for (const d of ['lib/portfoy-ozet.ts', 'lib/bugun/gorunum.ts']) assert.ok(oku(d).includes('gunlukDegisim('), d)
  })
  it('takip: seans sonunda "kapanış henüz kesinleşmedi"', () => {
    const seri = { X: [{ tarih: '2026-12-21', kapanis: 10 }, { tarih: '2026-12-22', kapanis: 11 }] }
    assert.equal(takipSatirlari(['X'], seri, '2026-12-22T15:20:00Z')[0]!.aciklama, 'kapanış henüz kesinleşmedi')
    assert.equal(takipSatirlari(['X'], seri, '2026-12-22T11:00:00Z')[0]!.aciklama, 'seans içi, gecikmeli')
    assert.equal(takipSatirlari(['X'], seri, '2026-12-22T16:00:00Z')[0]!.aciklama, 'kapanış 22 Ara')
  })
})

describe('portföy kartı bağlamı (İ2/D8)', () => {
  const seri = (son: string, a: number, b: number) => [{ tarih: '2026-12-21', kapanis: a }, { tarih: son, kapanis: b }]
  it('fiyat yaşı satırı ve bayat sayısı Portföy ekranıyla aynı fonksiyonlardan', () => {
    const seriler = { THYAO: seri('2026-12-22', 300, 303), ESKI: [{ tarih: '2026-12-18', kapanis: 10 }, { tarih: '2026-12-19', kapanis: 10 }] }
    const k = bugunPortfoyKarti([{ sembol: 'THYAO', miktar: 1 }, { sembol: 'ESKI', miktar: 1 }],
      { seriler, sonTarih: { THYAO: '2026-12-22', ESKI: '2026-12-19' }, alindi: '2026-12-22T15:20:00Z' })!
    assert.match(k.fiyatYasi!, /kapanış henüz kesinleşmedi/)
    assert.equal(k.bayat, 1)
  })
})

describe('sektör seçimi: en yüksek 2 + en düşük 1', () => {
  const s = (id: string, chg: number) => ({ id, name: id, chg, n: 3 })
  it('dört ve üstü sektörde ilk iki + son; üç ve altında hepsi', () => {
    assert.deepEqual(sektorSecimi([s('a', 2), s('b', 1), s('c', 0), s('d', -1)]).map((x) => x.id), ['a', 'b', 'd'])
    assert.deepEqual(sektorSecimi([s('a', 2), s('b', 1)]).map((x) => x.id), ['a', 'b'])
  })
})

describe('/api/bugun yanıtı (M4, M7)', () => {
  const t = oku('app/api/bugun/route.ts')
  it('okunmayan alanlar ve Yahoo çağrıları yok', () => {
    for (const k of ['XU030', 'USDTRY', 'EURTRY', 'GC=F', 'GRAM_PER_ONS', 'bist30', 'series:']) assert.ok(!t.includes(k), k)
    assert.ok(!/\bfx\b/.test(t))
    assert.ok(!/\bmovers\b|\buniverse\b/.test(oku('lib/bugun-ozet.ts').replace(/\/\*[\s\S]*?\*\//g, '')))
  })
  it('tarama hatası 5xx; bilanço okunamazsa earnings null', () => {
    assert.match(t, /scan\.error/)
    assert.match(t, /status: 50[0-9]/)
    // Tur 2 (M4): okuma sonucu ayrılıyor (fundamentalsOku) — hata → null, kayıt yok → [].
    assert.match(t, /earnings: fund\.durum === 'hazir' \? buildEarnings\(fund\.veri\.items \?\? \{\}\) : fund\.durum === 'yok' \? \[\] : null/)
  })
  it('yanıtta veriGunu (taramaGunu değil)', () => {
    assert.match(t, /veriGunu/)
    assert.ok(!t.includes('taramaGunu'))
  })
})

describe('TDK yazımı ve metinler', () => {
  it('"olağandışı" yok (olağan dışı)', () => {
    for (const d of ['components/new/bugun/PiyasadaBugun.tsx', 'lib/k1-metinleri.ts', 'lib/bugun-ozet.ts', 'changelog.json']) {
      assert.ok(!/olağandışı/i.test(oku(d)), d)
    }
  })
  it('kısmi gün hacim notu metni', () => {
    assert.equal(K1_METINLERI.bugun.kismiGunNotu, 'seans içi tarama, kısmi gün hacmi; kat gün sonunda değişir')
  })
})
