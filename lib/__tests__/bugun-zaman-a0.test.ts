/**
 * Bugün Faz A0 — Günün Özeti'nin eski tarih göstermesi (docs/specs/2027-01-02-bugun-sinematik-akis.md "Faz A0",
 * "Müdür kararları"). Kök neden (D41): açık sekme veriyi yalnız ilk yüklemede çekiyordu; saat ilerliyor, veri kalıyordu.
 *  - `yenidenCekilmeli` + `gorunurlukTazeleyici`: görünür olma / bfcache dönüşünde son çekim > 10 dk ise yeniden çek.
 *  - `veriBayatMi`: veriGunu, tarama anından beklenen son işlem gününden (tatil takvimiyle) eskiyse bayat.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { beklenenVeriGunu, veriBayatMi, veriGunuBul } from '../bugun/zaman'
import { YENIDEN_CEKME_ESIGI_MS, gorunurlukTazeleyici, yenidenCekilmeli } from '../bugun/tazeleme'
import { taramaNotu, vitrinNotu } from '../bugun/gorunum'

const oku = (yol: string) => readFileSync(join(process.cwd(), yol), 'utf8')
const DK = 60_000

describe('yenidenCekilmeli (A0 kabul 3)', () => {
  const an = Date.parse('2026-12-30T11:50:00Z')
  it('eşik 10 dk', () => assert.equal(YENIDEN_CEKME_ESIGI_MS, 10 * DK))
  it('11 dk önce → yeniden çek; 5 dk önce → çekme; tam 10 dk → çekme', () => {
    assert.equal(yenidenCekilmeli(an - 11 * DK, an), true)
    assert.equal(yenidenCekilmeli(an - 5 * DK, an), false)
    assert.equal(yenidenCekilmeli(an - 10 * DK, an), false)
  })
  it('hiç başarılı çekim yoksa → çek; saat geri gitmişse → çek (ölçülemeyen yaş taze sayılmaz)', () => {
    assert.equal(yenidenCekilmeli(null, an), true)
    assert.equal(yenidenCekilmeli(an + 60 * DK, an), true)
  })
})

/** Tarayıcıdaki `document` / `window` yerine: olay hedefi + görünürlük durumu. */
function sahteOrtam(baslangic: number) {
  const belge = Object.assign(new EventTarget(), { visibilityState: 'visible' as 'visible' | 'hidden' })
  const pencere = new EventTarget()
  let saat = baslangic
  let sonCekim: number | null = baslangic
  const cagrilar: number[] = []
  const durdur = gorunurlukTazeleyici({
    belge, pencere,
    simdi: () => saat,
    sonCekim: () => sonCekim,
    yukle: () => { cagrilar.push(saat) },
  })
  const pageshow = (persisted: boolean) => pencere.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }))
  return {
    belge, cagrilar, durdur, pageshow,
    ilerlet: (ms: number) => { saat += ms },
    gorunur: (g: 'visible' | 'hidden') => { belge.visibilityState = g; belge.dispatchEvent(new Event('visibilitychange')) },
    basarili: () => { sonCekim = saat },
  }
}

describe('D41 yeniden üretim: eski sekme + saat ilerletme', () => {
  it('25 Ara akşamı açılan sekme 30 Ara\'da görünür olunca veri yeniden istenir', () => {
    const o = sahteOrtam(Date.parse('2026-12-25T16:00:00Z'))
    o.gorunur('hidden')
    o.ilerlet(5 * 24 * 60 * DK)
    o.gorunur('visible')
    assert.deepEqual(o.cagrilar, [Date.parse('2026-12-30T16:00:00Z')])
  })
  it('5 dk sonra geri dönüş → istek yok; gizlenme olayı istek atmaz', () => {
    const o = sahteOrtam(Date.parse('2026-12-30T11:00:00Z'))
    o.gorunur('hidden')
    o.ilerlet(5 * DK)
    o.gorunur('visible')
    assert.equal(o.cagrilar.length, 0)
    o.ilerlet(20 * DK)
    o.gorunur('hidden')
    assert.equal(o.cagrilar.length, 0)
  })
  it('bfcache dönüşü (pageshow persisted) → eşik aşıldıysa çek; ilk yükleme pageshow\'u (persisted=false) çekmez', () => {
    const o = sahteOrtam(Date.parse('2026-12-30T11:00:00Z'))
    o.ilerlet(11 * DK)
    o.pageshow(false)
    assert.equal(o.cagrilar.length, 0)
    o.pageshow(true)
    assert.equal(o.cagrilar.length, 1)
  })
  it('başarılı çekimden sonra sayaç sıfırlanır; başarısız çekim bir sonraki dönüşte tekrar denenir', () => {
    const o = sahteOrtam(Date.parse('2026-12-30T11:00:00Z'))
    o.ilerlet(11 * DK); o.gorunur('visible')
    assert.equal(o.cagrilar.length, 1)
    o.basarili()
    o.ilerlet(3 * DK); o.gorunur('visible')
    assert.equal(o.cagrilar.length, 1)
    o.ilerlet(11 * DK); o.gorunur('visible') // bu çekim başarısız (basarili() çağrılmadı)
    o.ilerlet(1 * DK); o.gorunur('visible')
    assert.equal(o.cagrilar.length, 3)
  })
  it('durdur() dinleyicileri kaldırır', () => {
    const o = sahteOrtam(Date.parse('2026-12-30T11:00:00Z'))
    o.durdur()
    o.ilerlet(60 * DK); o.gorunur('visible'); o.pageshow(true)
    assert.equal(o.cagrilar.length, 0)
  })
  it('BugunScreen tazeleyiciyi kullanır (ilk yüklemeyle sınırlı değil)', () => {
    const t = oku('components/new/BugunScreen.tsx')
    assert.match(t, /gorunurlukTazeleyici\(/)
    assert.match(t, /veriBayat/)
  })
})

describe('veriBayatMi (A0 kabul 2, tatil takvimiyle)', () => {
  it('tüm temsilci 25 Ara, tarama 30 Ara 17:50 TSİ → veriGunu 25 Ara, bayat', () => {
    const asOf = '2026-12-30T14:50:00Z'
    const gun = veriGunuBul({ tarih: '2026-12-25', hacim: 1e6, scannedAt: asOf }, asOf)
    assert.equal(gun, '2026-12-25')
    assert.equal(beklenenVeriGunu(asOf), '2026-12-30')
    assert.equal(veriBayatMi(gun, asOf), true)
  })
  it('Pazartesi 07:30 taraması Cuma verisi → bayat değil (A0 kabul 4 ile aynı kapı)', () => {
    assert.equal(veriBayatMi('2026-12-25', '2026-12-28T04:30:00Z'), false)
    assert.equal(veriGunuBul(null, '2026-12-28T04:30:00Z'), '2026-12-25')
  })
  it('seans içi tarama o günün mumu → bayat değil; bilinmeyen → bayat değil (uydurma yok)', () => {
    assert.equal(veriBayatMi('2026-12-30', '2026-12-30T09:00:00Z'), false)
    assert.equal(veriBayatMi(null, '2026-12-30T09:00:00Z'), false)
    assert.equal(veriBayatMi('2026-12-25', null), false)
  })
  it('tatil + hafta sonu: 4 Oca 2027 (Pzt) 07:30 taraması → beklenen 31 Ara (1 Oca Cuma tatil); 30 Ara verisi bayat', () => {
    assert.equal(beklenenVeriGunu('2027-01-04T04:30:00Z'), '2026-12-31')
    assert.equal(veriBayatMi('2026-12-31', '2027-01-04T04:30:00Z'), false)
    assert.equal(veriBayatMi('2026-12-30', '2027-01-04T04:30:00Z'), true)
  })
})

describe('bayat notu (mevcut tazelik dili; tarih gizlenmez)', () => {
  const an = new Date('2026-12-30T15:00:00Z')
  it('taramaNotu bayatsa "tarama verisi 25 Ara · bayat, beklenen veri günü 30 Ara"', () => {
    assert.equal(taramaNotu('2026-12-30T14:50:00Z', '2026-12-25', an, true), 'tarama verisi 25 Ara · bayat, beklenen veri günü 30 Ara')
  })
  it('bayat değilse bugünkü metin değişmez', () => {
    assert.equal(taramaNotu('2026-12-28T04:30:00Z', '2026-12-25', an, false), 'son işlem günü, 25 Ara')
    assert.equal(taramaNotu('2026-12-28T04:30:00Z', '2026-12-25', an), 'son işlem günü, 25 Ara')
  })
  it('vitrin notu bayatlığı taşır', () => {
    const not = vitrinNotu(taramaNotu('2026-12-30T14:50:00Z', '2026-12-25', an, true), '2026-12-25', '2026-12-25')
    assert.equal(not, 'Tarama özeti · tarama verisi 25 Ara · bayat, beklenen veri günü 30 Ara')
  })
  it('/api/bugun yanıtı veriBayat taşır', () => {
    const t = oku('app/api/bugun/route.ts')
    assert.match(t, /veriBayat: veriBayatMi\(veriGunu, asOf\)/)
  })
})
