/**
 * Dünya Gündemi ekranı — resmi açıklama listesi, durum satırı, sabit notlar ve "Nasıl çalışır" (kabul 17'nin Faz 1a
 * parçası; dürüstlük denetçisi D1–D4, D-not). Sunucu tarafı statik render; tarayıcı yok.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { ResmiAciklamalar } from '../../components/new/dunya/ResmiAciklamalar'
import { NasilCalisir } from '../../components/new/dunya/NasilCalisir'
import { DurumSatiri } from '../../components/new/dunya/DurumSatiri'
import { hikayeDurumu, KAPSAM_NOTU, TURK_BASINI_NOTU } from '../../components/new/dunya/metinler'
import { PiyasaSekmeleri } from '../../components/new/PiyasaSekmeleri'
import type { DunyaOkumaYaniti, DunyaSayaclari } from '../dunya-gundemi/okuma'
import { RESMI_GUN } from '../dunya-gundemi/sabitler'

// tsx klasik JSX dönüşümü kullanır (tsconfig jsx: preserve); bileşenler global React bekler.
;(globalThis as { React?: typeof React }).React = React

const SAYAC: DunyaSayaclari = { islenenGdelt: 1500, yasakli: 20, taninmis: 9, kuyrugaAlinan: 0, kuyrugaAlinanResmi: 4, bayat: 3, kacirilanDosya: 0, kuyruk: 4, adayKume7g: 1, adayKume7gResmi: 2 }
const OLCUM_SURUYOR = { baslangic: '2026-12-18T03:00:00.000Z', yediGunDoldu: false }
const yanit = (o: Partial<DunyaOkumaYaniti> = {}): DunyaOkumaYaniti => ({
  resmi: [], kartHaberleri: null, gundem: null, tazelik: { kaynaklar: { zaman: '2026-12-20T11:02:00.000Z', bayat: false, sonKosuBasarisiz: false } },
  sayaclar: SAYAC, olcum: OLCUM_SURUYOR, uyarilar: [], ...o,
})
const metin = (html: string) => html.replace(/<[^>]+>/g, '')

describe('ResmiAciklamalar', () => {
  it('resmi başlık tırnak içinde ve "resmi kurum yayını · EN" etiketiyle; https link rel korumalı', () => {
    const html = renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [{ id: 'a', kaynak: 'Fed', url: 'https://www.federalreserve.gov/a.htm', baslik: 'Federal Reserve Board announces X', zaman: '2026-12-17T20:30:00.000Z', olay_turu: 'diger', konular: [] }] }))
    assert.match(html, /“Federal Reserve Board announces X”/)
    assert.match(html, /resmi kurum yayını · EN/)
    assert.ok(!html.includes('resmi açıklama · EN'))
    assert.match(html, /rel="noopener noreferrer nofollow"/)
  })
  it('URL\'si güvenli olmayan öğe linksiz gösterilir; metin kaçışlanır', () => {
    const html = renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [{ id: 'a', kaynak: 'ECB', url: null, baslik: '<img src=x onerror=alert(1)>', zaman: '2026-12-17T20:30:00.000Z', olay_turu: 'diger', konular: [] }] }))
    assert.ok(!html.includes('<a '))
    assert.ok(!html.includes('<img'))
    assert.ok(html.includes('&lt;img'))
  })
  it('"Son N gün" RESMI_GUN sabitinden (M4); veri varken boş liste "veri yok" der (İ3)', () => {
    const html = renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [] }))
    assert.match(metin(html), new RegExp(`Son ${RESMI_GUN} gün ·`))
    assert.match(metin(html), new RegExp(`Son ${RESMI_GUN} günde kayıtlı resmi kurum yayını yok \\(veri yok\\)`))
  })
  it('2: kaynak bayat ve liste boşsa son başarılı güncelleme tarihi söylenir', () => {
    const t = metin(renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [], sonGuncelleme: '2026-12-10T11:02:00.000Z', bayat: true })))
    assert.match(t, /Son başarılı güncelleme 10 Ara 14:02; o tarihten sonra veri toplanmadı\./)
    assert.ok(!t.includes('kayıtlı resmi kurum yayını yok'))
  })
  it('3: bölüm başlığı "Resmi kurum yayınları"', () => {
    assert.match(renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: true, liste: [] })), /<h2[^>]*>Resmi kurum yayınları<\/h2>/)
  })
  it('D3: hiç başarılı toplama yokken boş liste yerine "henüz veri toplanmadı"', () => {
    const t = metin(renderToStaticMarkup(createElement(ResmiAciklamalar, { veriVar: false, liste: [] })))
    assert.match(t, /Henüz veri toplanmadı; resmi kurum yayınları ilk güncellemeden sonra görünür/)
    assert.ok(!t.includes('kayıtlı resmi kurum yayını yok'))
  })
})

describe('DurumSatiri', () => {
  const r = (p: Parameters<typeof DurumSatiri>[0]) => metin(renderToStaticMarkup(createElement(DurumSatiri, p)))
  it('normal: kaynak zamanı, hikâye ölçüm notu, kuyruk açıklaması', () => {
    const t = r({ veri: yanit(), hata: false, yukleniyor: false })
    assert.match(t, /^Kaynaklar: /)
    assert.match(t, /Haber hikâyeleri bu aşamada yok; yeterli izinli kaynak bulunursa eklenecek, bulunmazsa eklenmeyecek\./)
    // BM-2: kuyruk sayısı üst satırda yok; yalnız "Nasıl çalışır" sayaçlarında.
    assert.ok(!t.includes('kuyruk'))
    assert.ok(!t.includes('henüz yayında değil'))
  })
  it('1: hikâye durumu ölçüme bağlı — başlamadı / sürüyor / tamamlandı', () => {
    const TABAN = 'Haber hikâyeleri bu aşamada yok; yeterli izinli kaynak bulunursa eklenecek, bulunmazsa eklenmeyecek.'
    assert.equal(hikayeDurumu({ baslangic: null, yediGunDoldu: false }), `${TABAN} Kaynak ölçümü henüz başlamadı.`)
    assert.equal(hikayeDurumu(OLCUM_SURUYOR), `${TABAN} Kaynak ölçümü 7 gün sürüyor.`)
    assert.equal(hikayeDurumu({ baslangic: '2026-12-01T03:00:00.000Z', yediGunDoldu: true }), `${TABAN} 7 günlük kaynak ölçümü tamamlandı; sonuç değerlendiriliyor.`)
    const t = r({ veri: yanit({ olcum: { baslangic: '2026-12-01T03:00:00.000Z', yediGunDoldu: true } }), hata: false, yukleniyor: false })
    assert.match(t, /7 günlük kaynak ölçümü tamamlandı; sonuç değerlendiriliyor/)
  })
  it('8: GDELT kayıt uyarısı', () => {
    assert.match(r({ veri: yanit({ uyarilar: [{ kaynak: 'GDELT kayıtları', kod: 'yazim' }] }), hata: false, yukleniyor: false }), /GDELT kayıtları: bazı haberler kaydedilemedi/)
  })
  it('D3: hiç başarılı güncelleme yoksa "henüz başarılı güncelleme yok (veri yok)"', () => {
    const t = r({ veri: yanit({ tazelik: { kaynaklar: { zaman: null, bayat: true, sonKosuBasarisiz: true } } }), hata: false, yukleniyor: false })
    assert.match(t, /Kaynaklar: henüz başarılı güncelleme yok \(veri yok\)/)
    assert.ok(!t.includes('(bayat)'))
  })
  it('D2: son 24 saatte tamamlanmış güncelleme yoksa söylenir, kuyruk sayısı gösterilmez', () => {
    const t = r({ veri: yanit({ sayaclar: null }), hata: false, yukleniyor: false })
    assert.match(t, /Son 24 saatte tamamlanmış güncelleme yok \(veri yok\)\./)
    assert.ok(!t.includes('kuyrukta'))
  })
  it('V1: kuyruk ölçülemediyse sayı yerine gösterilmez; V3: GDELT dosyaları uyarısı', () => {
    const t = r({ veri: yanit({ sayaclar: { ...SAYAC, kuyruk: null }, uyarilar: [{ kaynak: 'GDELT dosyaları', kod: 'dosya_hata' }] }), hata: false, yukleniyor: false })
    assert.ok(!t.includes('kuyrukta'))
    assert.match(t, /GDELT dosyaları: bazı dosyalar alınamadı/)
  })
  it('okuma hatası: veri yok', () => {
    assert.match(r({ veri: null, hata: true, yukleniyor: false }), /Veri şu an okunamadı \(veri yok\)/)
  })
})

describe('sabit notlar (D1, D-not)', () => {
  it('Türk basını notu Hürriyet Daily News istisnasını söyler', () => {
    assert.equal(TURK_BASINI_NOTU, "Kaynaklar çoğunlukla yabancı ve İngilizce. Türkçe yayın yapan Türk basını lisans nedeniyle dahil değil. Listedeki tek Türk yayını İngilizce Hürriyet Daily News; onun da kullanım şartı okunamadığı için başlık metni saklanmıyor, haberleri yalnız sayılıyor. Türkiye'ye özgü gelişmeler eksik kalabilir.")
  })
  it('kapsam satırı bu aşamada olmayanları söyler', () => {
    assert.equal(KAPSAM_NOTU, "Bu aşamada sayfada yalnız Fed, ECB, Avrupa Komisyonu ve ABD EIA'nın yayın başlıkları var; haber hikâyesi, sektörlere olası etki ve fiyat ölçümü yok.")
  })
})

describe('NasilCalisir', () => {
  const r = (sayaclar: DunyaSayaclari | null, olcum: DunyaOkumaYaniti['olcum'] = OLCUM_SURUYOR) => renderToStaticMarkup(createElement(NasilCalisir, { sayaclar, olcum }))
  it('B11 notu ilk cümle; sayaçlar; GDELT ve resmi kuyruk ayrı etiketli', () => {
    const html = r(SAYAC)
    assert.match(html, /<p>Bu sayfa yalnız dünya gündemini izler/)
    assert.match(html, /Son 24 saatte işlenen GDELT haberi: <span[^>]*>1500<\/span>/)
    // Faz 1a'da AI yok: "AI kuyruğu" ifadesi kullanılmaz.
    assert.ok(!metin(html).includes('AI kuyruğu'))
    assert.match(metin(html), /Bu aşamada ayrılan haberler işlenmiyor; hikâye aşaması açılmazsa süresi dolunca (?:'|&#x27;)bayat düşen(?:'|&#x27;) sayılır\. Son 24 saatte işlenen GDELT haberi/)
    // Hiçbir yayının şartı okunamadığı için GDELT ayrılan sayısı yerine açıklama.
    assert.match(metin(html), /hikâye aşaması için ayrılan GDELT haberi \(başlık metni saklanabilen yayınlardan\): — \(şu an başlık metni saklanabilen yayın yok\)/)
    assert.match(metin(html), /hikâye aşaması için ayrılan resmi kurum yayını: 4/)
    assert.match(metin(html), /ayrılmış, bekleyen \(metni olan, GDELT \+ resmi\): 4/)
    assert.match(metin(html), /tanınmış yayından gelen \(başlık metni olmadan\): 9/)
    assert.match(html, /aa\.com\.tr/)
  })
  it('D4: tanınmış liste metni — 7 yayın, ülkeleriyle, şartı okunamadı, liste neden küçük', () => {
    const t = metin(r(SAYAC))
    assert.match(t, /Tanınmış yayın listesi \(sürüm 1\) şu an yalnız 7 yayından oluşuyor: /)
    assert.match(t, /Middle East Eye \(Birleşik Krallık\)/)
    assert.match(t, /Hürriyet Daily News \(Türkiye\)/)
    assert.match(t, /Hiçbirinin kullanım şartı henüz okunamadı; bu yüzden başlık metinleri saklanmıyor, haberleri yalnız sayılıyor \(adres, yayın, zaman ve konu grubu tutulur\)\./)
    assert.match(t, /Şartını okuyabildiğimiz ticari yayıncıların tamamı ticari kullanımı ya da yapay zekâ ile işlemeyi kısıtladığı için liste küçük kaldı; hikâye özeti için gereken kaynak sayısına ulaşılamayabilir\./)
  })
  it('4: "Şartını okuyabildiğimiz…" cümlesi yalnız hiçbirinin şartı okunamadıysa', async () => {
    const { TANINMIS_YAYINLAR } = await import('../dunya-gundemi/taninmis-yayinlar')
    const eski = TANINMIS_YAYINLAR[0].sart
    try {
      TANINMIS_YAYINLAR[0].sart = 'okundu_uygun'
      const t = metin(r(SAYAC))
      assert.ok(!t.includes('Şartını okuyabildiğimiz'))
      assert.ok(!t.includes('Hiçbirinin'))
    } finally {
      TANINMIS_YAYINLAR[0].sart = eski
    }
    assert.match(metin(r(SAYAC)), /Şartını okuyabildiğimiz ticari yayıncıların tamamı/)
  })
  it('1: Nasıl çalışır hikâye paragrafı ölçüm durumuna bağlı', () => {
    assert.match(metin(r(SAYAC)), /Haber hikâyeleri bu aşamada yok\./)
    assert.ok(!metin(r(SAYAC)).includes('henüz yayında değil'))
    assert.match(metin(r(SAYAC)), /kaynakların yeterli olup olmadığı 7 gün ölçülüyor/)
    const t = metin(r(SAYAC, { baslangic: '2026-12-01T03:00:00.000Z', yediGunDoldu: true }))
    assert.match(t, /7 günlük kaynak ölçümü tamamlandı, sonuç değerlendiriliyor/)
    assert.ok(!t.includes('7 gün ölçülüyor'))
    assert.match(metin(r(SAYAC, { baslangic: null, yediGunDoldu: false })), /ölçümü henüz başlamadı/)
  })
  it('şartı okunan yayın varsa: GDELT ayrılan sayısı gösterilir, aday konu parantezinin ikinci kısmı çıkmaz', async () => {
    const { TANINMIS_YAYINLAR } = await import('../dunya-gundemi/taninmis-yayinlar')
    const eski = TANINMIS_YAYINLAR[0].sart
    try {
      TANINMIS_YAYINLAR[0].sart = 'okundu_uygun'
      const t = metin(r({ ...SAYAC, kuyrugaAlinan: 6 }))
      assert.match(t, /hikâye aşaması için ayrılan GDELT haberi \(başlık metni saklanabilen yayınlardan\): 6/)
      assert.match(t, /son 7 günde aday konu \(tanınmış GDELT yayınları\): ölçüm sürüyor/)
      assert.ok(!t.includes('hikâyeye dönüşemez'))
    } finally {
      TANINMIS_YAYINLAR[0].sart = eski
    }
  })
  it('hikâye şartı spec ile aynı: yalnız 2 tanınmış yayın; resmi sayı raporlanır, şartın yerine geçmez; karma sayılmaz', () => {
    const t = metin(r(SAYAC))
    assert.match(t, /aynı konuda en az 2 farklı tanınmış yayından haber gelmesi\./)
    assert.match(t, /ayrıca sayılır ve raporlanır, ama bu şartın yerine geçmez/)
    assert.match(t, /Karışık kaynaklı konular bu ölçüde sayılmaz/)
    assert.ok(!t.includes('ya da en az 2 farklı resmi kurumdan'))
  })
  it('7: bayat düşen sayacı GDELT + resmi olarak etiketli', () => {
    assert.match(metin(r(SAYAC)), /bayat düşen \(GDELT \+ resmi\): 3/)
  })
  it('D-not: kullanılmayan yayıncı gerekçesi "şartları belirsiz" durumunu da kapsar', () => {
    assert.match(metin(r(SAYAC)), /ya da şartları belirsiz olduğu için kullanılmayan/)
  })
  it('D2: sayaç yoksa 0 değil "tamamlanmış güncelleme yok"', () => {
    const t = metin(r(null))
    assert.match(t, /Son 24 saatte tamamlanmış güncelleme yok \(veri yok\)\./)
    assert.ok(!t.includes('işlenen GDELT haberi:'))
  })
  it('aday konu: 7 gün dolmadan "ölçüm sürüyor (başlangıç: …)"; dolunca sayı', () => {
    assert.match(metin(r(SAYAC)), /son 7 günde aday konu \(tanınmış GDELT yayınları; başlık metni saklanmadığı için şu an hikâyeye dönüşemez\): ölçüm sürüyor \(başlangıç: 18 Ara/)
    assert.match(metin(r(SAYAC, { baslangic: '2026-12-01T03:00:00.000Z', yediGunDoldu: true })), /son 7 günde aday konu \(tanınmış GDELT yayınları; başlık metni saklanmadığı için şu an hikâyeye dönüşemez\): 1 · yalnız resmi kaynaklarla aday konu: 2/)
    assert.match(metin(r(SAYAC)), /yalnız resmi kaynaklarla aday konu: ölçüm sürüyor/)
    assert.match(metin(r({ ...SAYAC, adayKume7g: null }, { baslangic: '2026-12-01T03:00:00.000Z', yediGunDoldu: true })), /son 7 günde aday konu \(tanınmış GDELT yayınları; başlık metni saklanmadığı için şu an hikâyeye dönüşemez\): —/)
  })
})

describe('PiyasaSekmeleri (M3)', () => {
  it('Dünya sayfasında: dört sekme /makro?tab=… bağlantısı, Dünya etkin', () => {
    const html = renderToStaticMarkup(createElement(PiyasaSekmeleri, { aktif: 'dunya' }))
    for (const t of ['buyuk', 'emtia', 'sektorler', 'gundem']) assert.ok(html.includes(`href="/makro?tab=${t}"`), t)
    assert.match(html, /aria-current="page"[^>]*>Dünya</)
  })
  it('Piyasa hub\'ında: sekmeler düğme, Dünya bağlantı', () => {
    const html = renderToStaticMarkup(createElement(PiyasaSekmeleri, { aktif: 'emtia', onSec: () => {} }))
    assert.equal((html.match(/<button/g) ?? []).length, 4)
    assert.ok(html.includes('href="/makro/dunya"'))
  })
})
