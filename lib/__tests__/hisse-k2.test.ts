/**
 * K2 Hisse Detay — saf hesaplar (docs/specs/2026-12-29-k2-hisse-detay.md).
 *  - Özet kartı (kullanıcı kararı 1, orta yol): olgu + ilişki/bağlam; yön/hüküm kelimesi yok;
 *    eksik veri → cümle düşer; hiç veri yoksa "Özet için yeterli veri bulunamadı."
 *  - Aralıklar (1G 1H 1A 3A 1Y Tümü) gerçek uç pencerelerine eşlenir; 1G yalnız son işlem günü.
 *  - Grafik ekseni: 4 yuvarlak adım, seri sınırların içinde.
 *  - Günlük özet: değişim yalnız ardışık işlem günlerinde; seans içinde hacim katı yok.
 *  - Teknik: ham gösterge değerleri; geçmiş seviyeler (kararı 2) fiyatın sık döndüğü noktalar.
 *  - Finansal: olmayan kalem "veri yok", okuma hatası "şu an alınamadı" (M4).
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import type { OHLCVCandle } from '@/types'
import {
  hisseOzeti, aralikKonumu, enYakinSeviye, yasakIfade, OZET_YOK, OZET_DIPNOT, OZET_YASAK, type OzetGirdisi,
} from '../hisse/ozet'
import { HISSE_ARALIKLARI, aralikAdresi, grafikSerisi } from '../hisse/aralik'
import { eksenOlcegi, grafikYollari } from '../hisse/grafik'
import { gunlukOzet } from '../hisse/gunluk'
import { fiyatMetni, yuzdeIsaretli, tlFarkMetni, buyukSayi } from '../hisse/bicim'
import { hamGostergeler, gecmisSeviyeler } from '../hisse/teknik'
import { finansalKartlar, VERI_YOK, ALINAMADI } from '../hisse/finansal'

// ── Örnek seriler (yalnız test; gerçek veri değil) ──────────────────────────
const GUN_MS = 86_400_000
/** `son` gününden geriye `adet` hafta içi gün (eskiden yeniye). Tatil takvimi sınanmaz: Aralık 2026 sonu. */
function haftaIci(son: string, adet: number): string[] {
  const out: string[] = []
  for (let t = Date.parse(`${son}T00:00:00Z`); out.length < adet; t -= GUN_MS) {
    const g = new Date(t).getUTCDay()
    if (g !== 0 && g !== 6) out.unshift(new Date(t).toISOString().slice(0, 10))
  }
  return out
}
function gunluk(son: string, kapanislar: number[], hacimler?: number[]): OHLCVCandle[] {
  const gunler = haftaIci(son, kapanislar.length)
  return kapanislar.map((c, i) => ({
    date: gunler[i]!, open: c, high: c * 1.01, low: c * 0.99, close: c, volume: hacimler?.[i] ?? 1_000_000,
  }))
}

describe('hisse özeti — yasak kelimeler ve eksik veri', () => {
  const dolu: OzetGirdisi = {
    kar: { etiket: '2026/3. çeyrek', yillik: { oran: 0.38, olgu: null, tabanEtiket: '2025/3. çeyrek' } },
    gunluk: { chg: 1.82, hacimKati5: 1.8, tarih: '2026-12-29' },
    fiyat: 312.5,
    hafta52: { dusuk: 240.1, yuksek: 330.5 },
    fk: { deger: 6.1, ortanca: 9.4 },
    seviye: { fiyat: 318, uzaklikPct: 1.76 },
  }

  it('dolu girdide olgu + bağlam cümleleri üretir', () => {
    const c = hisseOzeti(dolu)
    assert.ok(c.length >= 4, c.join(' | '))
    assert.match(c[0]!, /2026\/3\. çeyrekte net kâr, geçen yılın aynı çeyreğine göre %38 arttı \(nominal\)/)
    assert.match(c.join(' '), /hacim 5 günlük ortalamanın 1,8 katıydı; fiyat aynı gün %1,8 yükseldi/)
    assert.match(c.join(' '), /sık döndüğü 318,00 ₺ seviyesinin \(geçmiş seviye\) %1,8 altında/)
    assert.match(c.join(' '), /52 haftalık aralığının \(240,10–330,50 ₺\) üst çeyreğinde/)
    assert.match(c.join(' '), /F\/K 6,1; sektör ortancası 9,4 \(ortancanın altında\)/)
  })

  it('hiçbir kombinasyonda yön/hüküm kelimesi yok', () => {
    const varyant: OzetGirdisi[] = [
      dolu,
      { ...dolu, kar: { etiket: '2026/3. çeyrek', yillik: { oran: -0.52, olgu: null, tabanEtiket: '2025/3. çeyrek' } }, gunluk: { chg: -3.4, hacimKati5: 0.4, tarih: '2026-12-29' } },
      { ...dolu, fk: { deger: 14, ortanca: 9 }, seviye: { fiyat: 300, uzaklikPct: -4 } },
      { ...dolu, hafta52: { dusuk: 300, yuksek: 400 }, fiyat: 310 },
      { ...dolu, kar: { etiket: '2026/3. çeyrek', yillik: { oran: 0, olgu: null, tabanEtiket: '2025/3. çeyrek' } }, gunluk: { chg: 0, hacimKati5: 1, tarih: '2026-12-29' } },
    ]
    for (const g of varyant) {
      for (const cumle of hisseOzeti(g)) assert.equal(yasakIfade(cumle), null, cumle)
    }
  })

  it('yasak liste kararın kelimelerini içerir ve sözcük sınırına bakar', () => {
    for (const k of ['destekliyor', 'pozitif', 'negatif', 'güçlü', 'zayıf', 'devam edebilir', 'fırsat', 'al', 'sat', 'hedef', 'güven']) {
      assert.ok(OZET_YASAK.includes(k), k)
    }
    assert.equal(yasakIfade('Teknik görünümü destekliyor.'), 'destekliyor')
    assert.equal(yasakIfade('Güçlü görünüm'), 'güçlü')
    assert.equal(yasakIfade('AL sinyali'), 'al')
    assert.equal(yasakIfade('Satışlar arttı, alanında lider, salı günü'), null)
    assert.equal(yasakIfade('Fiyat %2 yükseldi.'), null)
  })

  it('eksik veri: ilgili cümle düşer, diğerleri kalır', () => {
    const c = hisseOzeti({ ...dolu, kar: null, fk: { deger: null, ortanca: 9 } })
    assert.ok(!c.some((s) => /net kâr/.test(s)))
    assert.ok(!c.some((s) => /F\/K/.test(s)))
    assert.ok(c.some((s) => /52 haftalık/.test(s)))
  })

  it('hacim katı yoksa fiyat cümlesi tek başına yazılmaz (başlıkta zaten var)', () => {
    const c = hisseOzeti({ gunluk: { chg: 2, hacimKati5: null, tarih: '2026-12-29' } })
    assert.deepEqual(c, [])
  })

  it('hiç veri yok → boş dizi; sabit metin ve dipnot', () => {
    assert.deepEqual(hisseOzeti({}), [])
    assert.equal(OZET_YOK, 'Özet için yeterli veri bulunamadı.')
    assert.equal(OZET_DIPNOT, 'kural tabanlı özet · al/sat önerisi değil')
  })
})

describe('52 hafta aralığı eşlemesi', () => {
  it('çeyrek ve yarı bölgeleri', () => {
    assert.equal(aralikKonumu(110, 100, 200)?.bolge, 'alt çeyreğinde')
    assert.equal(aralikKonumu(140, 100, 200)?.bolge, 'alt yarısında')
    assert.equal(aralikKonumu(160, 100, 200)?.bolge, 'üst yarısında')
    assert.equal(aralikKonumu(190, 100, 200)?.bolge, 'üst çeyreğinde')
    assert.equal(aralikKonumu(200, 100, 200)?.oran, 1)
  })
  it('geçersiz aralık → null; aralık dışı fiyat sınıra kırpılır', () => {
    assert.equal(aralikKonumu(150, 200, 100), null)
    assert.equal(aralikKonumu(150, 100, 100), null)
    assert.equal(aralikKonumu(null, 100, 200), null)
    assert.equal(aralikKonumu(250, 100, 200)?.oran, 1)
  })
})

describe('en yakın geçmiş seviye', () => {
  it('%5 içindeki en yakın seviyeyi işaretli uzaklıkla verir', () => {
    assert.deepEqual(enYakinSeviye([300, 318, 340], 312.5), { fiyat: 318, uzaklikPct: (318 - 312.5) / 312.5 * 100 })
    assert.equal(enYakinSeviye([400], 312.5), null)
    assert.equal(enYakinSeviye([], 312.5), null)
  })
})

describe('aralıklar', () => {
  it('sıra 1G 1H 1A 3A 1Y Tümü', () => {
    assert.deepEqual(HISSE_ARALIKLARI.map((a) => a.label), ['1G', '1H', '1A', '3A', '1Y', 'Tümü'])
  })
  it('her aralık uçun gerçekten verdiği pencereye gider', () => {
    assert.equal(aralikAdresi('THYAO', '1G'), '/api/ohlcv?symbol=THYAO&tf=15m')
    assert.equal(aralikAdresi('THYAO', '1H'), '/api/ohlcv?symbol=THYAO&days=120')
    assert.equal(aralikAdresi('THYAO', '3A'), '/api/ohlcv?symbol=THYAO&days=120')
    assert.equal(aralikAdresi('THYAO', '1Y'), '/api/ohlcv?symbol=THYAO&days=365')
    assert.equal(aralikAdresi('THYAO', 'Tümü'), '/api/ohlcv?symbol=THYAO&tf=1wk')
  })
  it('1G yalnız son TR işlem gününün 15 dk mumları; son zaman İstanbul saatiyle', () => {
    const t = (iso: string) => Date.parse(iso) / 1000
    const mumlar: OHLCVCandle[] = [
      { date: t('2026-12-28T14:00:00Z'), open: 1, high: 1, low: 1, close: 300, volume: 1 },
      { date: t('2026-12-29T07:00:00Z'), open: 1, high: 1, low: 1, close: 310, volume: 1 },
      { date: t('2026-12-29T13:00:00Z'), open: 1, high: 1, low: 1, close: 312.5, volume: 1 },
    ]
    const s = grafikSerisi(mumlar, '1G')
    assert.deepEqual(s.degerler, [310, 312.5])
    assert.equal(s.sonZamanMetni, '29 Ara 16:00')
  })
  it('günlük aralık son mumdan geriye takvim günüyle keser', () => {
    const m = gunluk('2026-12-29', Array.from({ length: 40 }, (_, i) => 100 + i))
    const s = grafikSerisi(m, '1H')
    assert.equal(s.degerler.length, 6) // 22–29 Ara: 6 hafta içi gün (7 takvim günü + son gün)
    assert.equal(s.sonZamanMetni, '29 Ara')
    assert.equal(grafikSerisi(m, '1A').degerler.at(-1), 139)
  })
})

describe('grafik ekseni', () => {
  it('4 yuvarlak adım, serinin tamamını kapsar', () => {
    const o = eksenOlcegi([303.2, 309.9, 313.8])!
    assert.equal(o.adimlar.length, 4)
    assert.ok(o.alt <= 303.2 && o.ust >= 313.8)
    assert.deepEqual(o.adimlar, [302, 306, 310, 314])
  })
  it('düz seri ve boş seri', () => {
    assert.equal(eksenOlcegi([]), null)
    const o = eksenOlcegi([50, 50])!
    assert.ok(o.alt < 50 && o.ust > 50)
  })
  it('yollar çizim alanının içinde; son nokta verilir', () => {
    const o = eksenOlcegi([10, 12, 11, 14])!
    const y = grafikYollari([10, 12, 11, 14], { genislik: 300, yukseklik: 160 }, o)
    assert.ok(y.cizgi.startsWith('M0 '))
    assert.ok(y.alan.endsWith('Z'))
    assert.equal(y.son?.x, 300)
    assert.ok(y.son!.y >= 0 && y.son!.y <= 160)
  })
})

describe('günlük özet', () => {
  it('ardışık işlem günlerinde değişim, fark ve 5 günlük hacim katı', () => {
    const m = gunluk('2026-12-29', [300, 300, 300, 300, 300, 306.9, 312.5], [1, 1, 1, 1, 1, 1, 1.8].map((x) => x * 1e7))
    const g = gunlukOzet(m, new Date('2026-12-29T19:00:00+03:00'))
    assert.equal(g.fiyat, 312.5)
    assert.equal(g.tarih, '2026-12-29')
    assert.ok(Math.abs(g.chg! - ((312.5 - 306.9) / 306.9) * 100) < 1e-9)
    assert.ok(Math.abs(g.fark! - 5.6) < 1e-9)
    assert.ok(Math.abs(g.hacimKati5! - 1.8) < 1e-9)
    assert.equal(g.tlHacim, 312.5 * 1.8e7)
  })
  it('arada işlem günü eksikse değişim yok', () => {
    const m = gunluk('2026-12-29', [300, 310, 320])
    m.splice(1, 1)
    assert.equal(gunlukOzet(m, new Date('2026-12-29T19:00:00+03:00')).chg, null)
  })
  it('seans sürerken bugünün hacmi tamamlanmadı → hacim katı yok', () => {
    const m = gunluk('2026-12-29', [300, 300, 300, 300, 300, 300, 310])
    assert.equal(gunlukOzet(m, new Date('2026-12-29T12:00:00+03:00')).hacimKati5, null)
  })
  it('boş seri', () => {
    assert.equal(gunlukOzet([], new Date()).fiyat, null)
  })
})

describe('biçim', () => {
  it('fiyat, yüzde, fark, büyük sayı', () => {
    assert.equal(fiyatMetni(312.5), '312,50 ₺')
    assert.equal(fiyatMetni(null), '—')
    assert.equal(yuzdeIsaretli(1.82), '+%1,82')
    assert.equal(yuzdeIsaretli(-0.5), '-%0,50')
    assert.equal(tlFarkMetni(5.6), '+5,60 ₺')
    assert.equal(buyukSayi(6.8e9, '₺'), '6,8 Mr ₺')
    assert.equal(buyukSayi(214.3e6), '214,3 Mn')
    assert.equal(buyukSayi(1.25e12, '₺'), '1,3 Tn ₺')
    assert.equal(buyukSayi(null), 'veri yok')
  })
})

describe('teknik — ham göstergeler ve geçmiş seviyeler', () => {
  const kapanis = Array.from({ length: 80 }, (_, i) => 100 + 8 * Math.sin(i / 4) + i * 0.1)
  const m = gunluk('2026-12-29', kapanis)

  it('EMA20, RSI14 (Wilder), MACD değerleri; hüküm alanı yok', () => {
    const g = hamGostergeler(m)!
    assert.equal(g.tarih, '2026-12-29')
    assert.ok(g.ema20 != null && g.rsi14 != null && g.macd != null && g.macdSinyal != null && g.macdHist != null)
    assert.ok(g.rsi14! >= 0 && g.rsi14! <= 100)
    assert.ok(Math.abs(g.ema20FarkPct! - ((g.kapanis - g.ema20!) / g.ema20!) * 100) < 1e-9)
    assert.deepEqual(Object.keys(g).sort(), ['ema20', 'ema20FarkPct', 'kapanis', 'macd', 'macdHist', 'macdSinyal', 'rsi14', 'tarih'])
  })
  it('kısa seride eksik göstergeler null', () => {
    const g = hamGostergeler(gunluk('2026-12-29', [1, 2, 3, 4, 5]))!
    assert.equal(g.ema20, null)
    assert.equal(g.macd, null)
    assert.equal(hamGostergeler([]), null)
  })
  it('geçmiş seviyeler fiyata göre azalan, kapanışa göre işaretli uzaklıkla', () => {
    const s = gecmisSeviyeler(m)
    assert.ok(s.seviyeler.length > 0)
    for (let i = 1; i < s.seviyeler.length; i++) assert.ok(s.seviyeler[i - 1]!.fiyat > s.seviyeler[i]!.fiyat)
    for (const v of s.seviyeler) {
      assert.ok(Math.abs(v.farkPct - ((v.fiyat - s.kapanis!) / s.kapanis!) * 100) < 1e-9)
      assert.match(v.donusMetni, /^\d\+? dönüş$/)
    }
  })
  it('20 günden kısa seri → seviye yok', () => {
    assert.deepEqual(gecmisSeviyeler(gunluk('2026-12-29', [1, 2, 3])).seviyeler, [])
  })
})

describe('finansal kartlar', () => {
  it('veri yokken her kalem "veri yok"; çeyreklik değişim satırı yok (borsa müdürü son tur 2)', () => {
    const k = finansalKartlar({ kar: { durum: 'tamam' }, fund: null, banka: false })
    const satirlar = k.flatMap((x) => x.satirlar)
    assert.ok(satirlar.length >= 6)
    for (const s of satirlar) assert.equal(s.deger, VERI_YOK, s.etiket)
    assert.ok(!satirlar.some((s) => /önceki çeyreğe göre/.test(s.etiket)))
  })
  it('okuma hatası ≠ boş: İş Yatırım kalemleri "şu an alınamadı"', () => {
    const k = finansalKartlar({ kar: { durum: 'hata' }, fund: null, banka: false })
    const netKar = k.find((x) => x.baslik === 'Net kâr')!.satirlar[0]!
    assert.equal(netKar.deger, ALINAMADI)
  })
  it('dolu değerler biçimlenir, renk/hüküm yok', () => {
    const k = finansalKartlar({
      kar: { durum: 'tamam', netKar: 12.4e9, donem: 'ttm', sonCeyrek: '2026/9', hasilat: 210e9, hasilatYoY: 0.21, fcfDonusum: 1.35 },
      fund: { earningsGrowth: 0.38, revenueGrowth: 0.2, freeCashflow: 3.1e9 } as never,
      banka: false,
    })
    const tum = k.flatMap((x) => x.satirlar)
    assert.equal(tum.find((s) => s.etiket === 'Net kâr (son 12 ay)')?.deger, '12,4 Mr ₺')
    // DÜZELT 7: İş Yatırım tek çeyrek serisi yokken Yahoo büyümesi "çeyrek belirtilmiyor" etiketiyle.
    assert.equal(tum.find((s) => /Yahoo, çeyrek belirtilmiyor/.test(s.dipnot ?? ''))?.deger, '+%38,0')
    assert.equal(tum.find((s) => s.etiket === 'Hasılat (son 12 ay)')?.deger, '210,0 Mr ₺')
    assert.equal(tum.find((s) => s.etiket === 'Serbest nakit akışı')?.deger, '3,1 Mr ₺')
    assert.equal(tum.find((s) => /Faaliyet nakdi/.test(s.etiket))?.deger, '1,35 kat')
    for (const s of tum) assert.equal(yasakIfade(`${s.etiket} ${s.deger} ${s.dipnot ?? ''}`), null)
  })
  it('bankada net kâr yıllık değişimi banka verisinden; hasılat/nakit akışı kalemi uygulanmaz', () => {
    const k = finansalKartlar({ kar: { durum: 'tamam' }, fund: null, banka: { netKarYoYPct: 24.3, sonCeyrek: '2026/9', durum: 'tamam' } })
    const tum = k.flatMap((x) => x.satirlar)
    assert.equal(tum.find((s) => /bir yıl öncesine göre/.test(s.etiket))?.deger, '+%24,3')
    assert.ok(tum.some((s) => s.deger === 'bankada uygulanmaz'))
  })
})
