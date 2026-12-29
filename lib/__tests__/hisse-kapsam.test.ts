/**
 * Hisse detay kapsam kararı — spec docs/specs/2026-12-14-abd-portfoy-temizligi.md Kabul 16
 * (borsa müdürü DÜZELT A2). BIST listesinde olmayan VE verisi boş sembolde "— ₺" yerine
 * kapsam mesajı gösterilir. Yalnız liste üyeliğiyle karar verilmez (yeni halka arzlar).
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { bistDisiVeriYok, hisseBaslikEylemleri, KAPSAM_DISI_METNI } from '../hisse-kapsam'

const BOS = { yukleniyor: false, mumSayisi: 0, fiyat: null }

describe('bistDisiVeriYok', () => {
  it('BIST dışı + veri yok + yükleme bitti → true', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'AAPL', ...BOS }), true)
  })
  it('küçük harf / boşluklu BIST dışı sembol de yakalanır', () => {
    assert.equal(bistDisiVeriYok({ sembol: ' aapl ', ...BOS }), true)
  })
  it('BIST listesindeki sembol veri boş olsa da → false (bugünkü ekran)', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'THYAO', ...BOS }), false)
  })
  it('BIST dışı ama mum verisi var (yeni halka arz) → false', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'YENIHA', yukleniyor: false, mumSayisi: 12, fiyat: null }), false)
  })
  it('BIST dışı ama fiyat var → false', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'YENIHA', yukleniyor: false, mumSayisi: 0, fiyat: 10.5 }), false)
  })
  it('yükleme sürerken → false (mesaj erken görünmez)', () => {
    assert.equal(bistDisiVeriYok({ sembol: 'AAPL', yukleniyor: true, mumSayisi: 0, fiyat: null }), false)
  })
  it('metin birebir', () => {
    assert.equal(
      KAPSAM_DISI_METNI,
      'Bu sembol için Borsa İstanbul verisi bulunamadı. Uygulama şimdilik yalnız Borsa İstanbul hisselerini kapsıyor.',
    )
  })
})

describe('HisseDetayScreen — Haberler sekmesinde kapsam mesajı (statik)', () => {
  it('kapsamDisi iken Haberler sekmesinde KAPSAM_DISI_METNI haber bileşeninin ÜSTÜNDE', async () => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const kaynak = readFileSync(join(process.cwd(), 'components/new/HisseDetayScreen.tsx'), 'utf8')
    const bas = kaynak.indexOf("tab === 'haberler' && (")
    assert.ok(bas > 0, 'Haberler sekmesi bloğu bulunamadı')
    // K2 DÜZELT 11: haber bileşeni HisseDetailClient yerine HaberlerSekmesi (aynı sıra koruması).
    const bilesen = kaynak.indexOf('<HaberlerSekmesi', bas)
    assert.ok(bilesen > bas, 'Haberler bloğunda HaberlerSekmesi bulunamadı')
    const arasi = kaynak.slice(bas, bilesen)
    assert.match(arasi, /kapsamDisi\s*&&/, 'Haberler bloğunda kapsamDisi koşulu yok')
    assert.match(arasi, /\{KAPSAM_DISI_METNI\}/, 'Haberler bloğunda metin haber bileşeninden önce yok')
  })
})

describe('hisseBaslikEylemleri — BIST dışı sayfada düğmeler (kullanıcı kararı 2026-12-14)', () => {
  it('BIST hissesi (kapsamDisi=false) → her şey görünür (bugünkü ekran)', () => {
    assert.deepEqual(hisseBaslikEylemleri(false), {
      fiyatAlarmi: true,
      araciKurum: true,
      portfoyeEkle: true,
      izleme: true,
      altSatir: true,
    })
  })
  it('BIST hissesi izlemede olsa da olmasa da yıldız görünür', () => {
    assert.equal(hisseBaslikEylemleri(false, false).izleme, true)
    assert.equal(hisseBaslikEylemleri(false, true).izleme, true)
  })
  it('kapsamDisi + izlemede değil → alarm, aracı kurum, Portföye Ekle, alt satır VE izleme yıldızı gizli', () => {
    const beklenen = {
      fiyatAlarmi: false,
      araciKurum: false,
      portfoyeEkle: false,
      izleme: false,
      altSatir: false,
    }
    assert.deepEqual(hisseBaslikEylemleri(true), beklenen)
    assert.deepEqual(hisseBaslikEylemleri(true, false), beklenen)
  })
  it('kapsamDisi + sayfa açıldığında izlemede → yalnız izleme yıldızı kalır (çıkarma yolu)', () => {
    assert.deepEqual(hisseBaslikEylemleri(true, true), {
      fiyatAlarmi: false,
      araciKurum: false,
      portfoyeEkle: false,
      izleme: true,
      altSatir: false,
    })
  })
})

describe('HisseDetayScreen — başlık eylemleri hisseBaslikEylemleri ile koşullu (statik)', () => {
  async function kaynak(): Promise<string> {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    return readFileSync(join(process.cwd(), 'components/new/HisseDetayScreen.tsx'), 'utf8')
  }

  it('eylemler kapsamDisi kararından ve açılıştaki izleme durumundan türetilir', async () => {
    const k = await kaynak()
    assert.match(k, /const eylemler = hisseBaslikEylemleri\(kapsamDisi, izlemedeyken\)/)
    // izlemedeyken açılıştaki prop'tan başlar ve yalnız true'ya kilitlenir (aynı oturumda geri eklenebilsin)
    assert.match(k, /const \[izlemedeyken, setIzlemedeyken\] = useState\(isInWatchlist\)/)
    assert.match(k, /if \(watching\) setIzlemedeyken\(true\)/)
    assert.doesNotMatch(k, /setIzlemedeyken\(false\)/, 'izlemedeyken false\'a dönmemeli')
  })
  it('PriceAlertButton ve BrokerLinkButton yalnız koşullu render edilir', async () => {
    const k = await kaynak()
    const alarm = k.match(/<PriceAlertButton\b/g) ?? []
    const broker = k.match(/<BrokerLinkButton\b/g) ?? []
    assert.equal(alarm.length, 1, 'PriceAlertButton tek yerde olmalı')
    assert.equal(broker.length, 1, 'BrokerLinkButton tek yerde olmalı')
    assert.match(k, /eylemler\.fiyatAlarmi\s*&&\s*<PriceAlertButton\b/)
    assert.match(k, /eylemler\.araciKurum\s*&&\s*<BrokerLinkButton\b/)
  })
  it('her "Portföye Ekle" düğmesi ve hızlı ekleme penceresi eylemler.portfoyeEkle ile koşullu', async () => {
    const k = await kaynak()
    const etiketler = [...k.matchAll(/Portföye Ekle/g)].map((m) => m.index ?? 0)
    assert.ok(etiketler.length >= 2, 'mobil + masaüstü Portföye Ekle bulunamadı')
    for (const i of etiketler) {
      const once = k.slice(Math.max(0, i - 400), i)
      assert.match(once, /eylemler\.portfoyeEkle\s*&&/, `Portföye Ekle (konum ${i}) koşulsuz`)
    }
    assert.match(k, /addOpen\s*&&\s*eylemler\.portfoyeEkle\s*&&/)
  })
  it('izleme yıldızı eylemler.izleme ile koşullu; alt satır (kısa ad + sektör) eylemler.altSatir ile koşullu', async () => {
    const k = await kaynak()
    const yildizlar = [...k.matchAll(/aria-label="İzleme listesi"/g)]
    assert.equal(yildizlar.length, 1, 'izleme düğmesi tek yerde olmalı')
    const yildiz = yildizlar[0].index ?? 0
    const dugme = k.lastIndexOf('<button', yildiz)
    const oncesi = k.slice(Math.max(0, dugme - 80), yildiz)
    assert.match(oncesi, /\{eylemler\.izleme\s*&&\s*\(?\s*<button\b/, 'izleme düğmesi eylemler.izleme ile koşullu olmalı')
    assert.match(k, /eylemler\.altSatir\s*&&\s*`\$\{analiz\?\.shortName \?\? '…'\}/)
  })
})
