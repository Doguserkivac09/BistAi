/**
 * Bugün Faz A0 DÜZELT turu (docs/specs/2027-01-02-bugun-sinematik-akis.md "Faz A0"):
 *  1. Hiç gizlenmeyen sekme: saat tikinde ve `focus`ta da yaş kontrolü; çekim döngüsü saf yardımcıda
 *     (`tazelemeCekici`: yalnız başarıda sonCekim, tek uçuş, başarısızlıktan sonra 60 sn bekleme).
 *  2. Veri günü kaynağı: temsilci kapıdan geçemezse `veriGunuKaynak: 'tahmin'` → ekran "veri günü doğrulanamadı".
 *  3. Gün değişim eşiği tek sabit (10:30 TSİ), `sonIslemGunu` ile aynı.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { beklenenVeriGunu, veriGunuCoz } from '../bugun/zaman'
import { HATA_BEKLEME_MS, gorunurlukTazeleyici, tazelemeCekici } from '../bugun/tazeleme'
import { taramaNotu } from '../bugun/gorunum'
import { VERI_GUNU_ESIGI_DK, sonIslemGunu } from '../portfoy-ozet'

const oku = (yol: string) => readFileSync(join(process.cwd(), yol), 'utf8')
const DK = 60_000

function sahteOrtam(baslangic: number) {
  const belge = Object.assign(new EventTarget(), { visibilityState: 'visible' as 'visible' | 'hidden' })
  const pencere = new EventTarget()
  let saat = baslangic
  const cagrilar: number[] = []
  let tik: (() => void) | null = null
  let durduruldu = false
  const durdur = gorunurlukTazeleyici({
    belge, pencere,
    simdi: () => saat,
    sonCekim: () => baslangic,
    yukle: () => { cagrilar.push(saat) },
    aralik: (f) => { tik = f; return () => { durduruldu = true } },
  })
  return {
    belge, pencere, cagrilar, durdur,
    tikla: () => tik?.(),
    durdurulduMu: () => durduruldu,
    ilerlet: (ms: number) => { saat += ms },
  }
}

describe('hiç gizlenmeyen sekme (A0 DÜZELT 1)', () => {
  it('saat 11 dk ilerletme + tik → yeniden çekim; 5 dk → yok', () => {
    const o = sahteOrtam(Date.parse('2026-12-30T11:00:00Z'))
    o.ilerlet(5 * DK); o.tikla()
    assert.equal(o.cagrilar.length, 0)
    o.ilerlet(6 * DK); o.tikla()
    assert.equal(o.cagrilar.length, 1)
  })
  it('gizli sekmede tik istek atmaz', () => {
    const o = sahteOrtam(Date.parse('2026-12-30T11:00:00Z'))
    o.belge.visibilityState = 'hidden'
    o.ilerlet(30 * DK); o.tikla()
    assert.equal(o.cagrilar.length, 0)
  })
  it('focus olayı eşik aşıldıysa çeker', () => {
    const o = sahteOrtam(Date.parse('2026-12-30T11:00:00Z'))
    o.pencere.dispatchEvent(new Event('focus'))
    assert.equal(o.cagrilar.length, 0)
    o.ilerlet(11 * DK)
    o.pencere.dispatchEvent(new Event('focus'))
    assert.equal(o.cagrilar.length, 1)
  })
  it('durdur() focus dinleyicisini ve aralığı kaldırır', () => {
    const o = sahteOrtam(Date.parse('2026-12-30T11:00:00Z'))
    o.durdur()
    o.ilerlet(60 * DK); o.pencere.dispatchEvent(new Event('focus'))
    assert.equal(o.cagrilar.length, 0)
    assert.equal(o.durdurulduMu(), true)
  })
})

/** Elle çözülen sahte çekim: her çağrı bir söz döndürür; test sonucu seçer. */
function sahteCekici(baslangic: number) {
  let saat = baslangic
  const bekleyen: Array<(ok: boolean) => void> = []
  let istek = 0
  const c = tazelemeCekici({
    simdi: () => saat,
    cek: () => { istek++; return new Promise<boolean>((r) => bekleyen.push(r)) },
  })
  const bitir = async (ok: boolean) => { bekleyen.shift()!(ok); await new Promise((r) => setImmediate(r)) }
  return { c, bitir, istekSayisi: () => istek, ilerlet: (ms: number) => { saat += ms }, saat: () => saat }
}

describe('tazelemeCekici (genelYukle döngüsü, A0 DÜZELT 1 + 5)', () => {
  const t0 = Date.parse('2026-12-30T11:00:00Z')
  it('ilk yükleme her zaman çeker; tek uçuşta ikinci istek yok', async () => {
    const s = sahteCekici(t0)
    s.c.gerekirseYukle(); s.c.gerekirseYukle(); s.c.yukle()
    assert.equal(s.istekSayisi(), 1)
    await s.bitir(true)
    assert.equal(s.c.sonCekim(), t0)
  })
  it('yalnız başarıda sonCekim güncellenir', async () => {
    const s = sahteCekici(t0)
    s.c.yukle(); await s.bitir(true)
    s.ilerlet(11 * DK)
    s.c.gerekirseYukle(); await s.bitir(false)
    assert.equal(s.c.sonCekim(), t0)
  })
  it('bekleme 60 sn', () => assert.equal(HATA_BEKLEME_MS, 60_000))
  it('başarısız çekimden sonra 60 sn dolmadan yeniden deneme yok, dolunca var', async () => {
    const s = sahteCekici(t0)
    s.c.gerekirseYukle(); await s.bitir(false)
    s.ilerlet(30_000); s.c.gerekirseYukle()
    assert.equal(s.istekSayisi(), 1)
    s.ilerlet(30_000); s.c.gerekirseYukle()
    assert.equal(s.istekSayisi(), 2)
    await s.bitir(true)
    assert.equal(s.c.sonCekim(), s.saat())
  })
  it('çekim reddederse başarısız sayılır, uçuş kilidi açılır', async () => {
    let saat = t0
    let n = 0
    const c = tazelemeCekici({ simdi: () => saat, cek: () => { n++; return Promise.reject(new Error('503')) } })
    await c.yukle()
    assert.equal(c.sonCekim(), null)
    saat += HATA_BEKLEME_MS
    await c.gerekirseYukle()
    assert.equal(n, 2)
  })
  it('BugunScreen saat aralığını ve çekiciyi tazeleyiciye bağlar', () => {
    const t = oku('components/new/BugunScreen.tsx')
    assert.match(t, /tazelemeCekici\(/)
    assert.match(t, /aralik:/)
  })
})

describe('veri günü kaynağı (A0 DÜZELT 2)', () => {
  const asOf = '2026-12-30T14:50:00Z'
  it('temsilci kapıdan geçerse mum', () => {
    assert.deepEqual(veriGunuCoz({ tarih: '2026-12-30', hacim: 1e6, scannedAt: asOf }, asOf), { gun: '2026-12-30', kaynak: 'mum' })
  })
  it('temsilci yok / eski tur / hacimsiz → tahmin (beklenen gün)', () => {
    assert.deepEqual(veriGunuCoz(null, asOf), { gun: '2026-12-30', kaynak: 'tahmin' })
    assert.deepEqual(veriGunuCoz({ tarih: '2026-12-25', hacim: 1e6, scannedAt: '2026-12-25T14:00:00Z' }, asOf), { gun: '2026-12-30', kaynak: 'tahmin' })
    assert.deepEqual(veriGunuCoz({ tarih: '2026-12-30', hacim: 0, scannedAt: asOf }, asOf), { gun: '2026-12-30', kaynak: 'tahmin' })
  })
  it('an da yoksa gün null, kaynak tahmin', () => {
    assert.deepEqual(veriGunuCoz(null, null), { gun: null, kaynak: 'tahmin' })
  })
  it('taramaNotu: tahmin → "veri günü doğrulanamadı" eki; bayat değil', () => {
    const an = new Date('2026-12-30T15:00:00Z')
    assert.equal(taramaNotu('2026-12-28T04:30:00Z', '2026-12-25', an, false, true), 'son işlem günü, 25 Ara · veri günü doğrulanamadı')
    assert.equal(taramaNotu('2026-12-28T04:30:00Z', '2026-12-25', an, false, false), 'son işlem günü, 25 Ara')
  })
  it('/api/bugun yanıtı veriGunuKaynak taşır; ekran notu ona bağlar', () => {
    assert.match(oku('app/api/bugun/route.ts'), /veriGunuKaynak/)
    assert.match(oku('components/new/BugunScreen.tsx'), /veriGunuKaynak === 'tahmin'/)
  })
})

describe('gün değişim eşiği tek sabit (A0 DÜZELT 3)', () => {
  it('eşik 10:30 TSİ', () => assert.equal(VERI_GUNU_ESIGI_DK, 10 * 60 + 30))
  it('30 Ara 10:15 TSİ → beklenen 29 Ara; 10:30 → 30 Ara (sonIslemGunu ile aynı)', () => {
    assert.equal(beklenenVeriGunu('2026-12-30T07:15:00Z'), '2026-12-29')
    assert.equal(beklenenVeriGunu('2026-12-30T07:30:00Z'), '2026-12-30')
    assert.equal(sonIslemGunu(new Date('2026-12-30T07:15:00Z')), '2026-12-29')
    assert.equal(sonIslemGunu(new Date('2026-12-30T07:30:00Z')), '2026-12-30')
  })
  it('zaman.ts kendi açılış sabitini tutmaz', () => {
    assert.doesNotMatch(oku('lib/bugun/zaman.ts'), /ACILIS_DK\s*=/)
  })
})
