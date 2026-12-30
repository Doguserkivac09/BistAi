/**
 * K3 Faz A0-b DÜZELT turu — onay betiğinin korumaları (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "A0-b DÜZELT turu").
 * kurum-rozet otomatik şüphesi, kötü koşu koruması (onay sayısı düşüşü + dosyası değişen onaylılar), kaldırma
 * kaydının her yolda korunması (kurallar, eksik sembol doldurma, rapor.json), önceki onay.json'un kural denetimi.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  ONAY_KURALLARI,
  eksikleriDoldur,
  gozKontroluListesi,
  kotuKosuDenetle,
  kurumRozetMi,
  oncekiOnayDogrula,
  onayKurallariUygula,
  raporaKaldirmalariUygula,
  type OnayGirdiSatiri,
  type OnayKaydi,
} from '../../scripts/logolar/onay-kurallari'

const satir = (s: Partial<OnayGirdiSatiri> & { sembol: string }): OnayGirdiSatiri => ({
  yontem: 'apple-touch-icon', kaynakUrl: `https://x.com.tr/${s.sembol}.png`, alanAdi: 'x.com.tr', sirket: `${s.sembol} A.S.`, supheli: [], ...s,
})
const ortak = { elleRed: {}, esik: 0.06, tarih: '2026-12-30' }

describe('kurumRozetMi (saf; kaynak yolunda kurum mührü / rozet / eklenti işareti)', () => {
  it('tur 2: "_" sınırlı kap, büyük Türkçe İ ve "kapı" sözcüğü', () => {
    assert.ok(kurumRozetMi('https://x.com.tr/img/kap_logo.png'))
    assert.ok(kurumRozetMi('https://x.com.tr/img/B%C4%B0ST-rozet.png'))
    assert.ok(!kurumRozetMi('https://x.com.tr/img/kapi-logo.png'))
    assert.ok(!kurumRozetMi('https://x.com.tr/img/kapı-logo.png'))
  })
  it('gerçek vakalar yakalanır: SPK mührü, yıldönümü rozeti, site eklentisinin logosu', () => {
    assert.ok(kurumRozetMi('https://www.idealistgyo.com/logo/kurumlar/spk.svg'))
    assert.ok(kurumRozetMi('https://www.isgyo.com.tr/images/25-yil.svg'))
    assert.ok(kurumRozetMi('https://www.unluco.com/media/x/u-nlu-_logo_30yil_2.svg'))
    assert.ok(kurumRozetMi('https://www.orge.com.tr/wp-content/plugins/visual-portfolio/assets/images/logo-dark.svg'))
  })
  it('diğer kurum/rozet işaretleri: BIST, Borsa İstanbul, TSPB, KAP, sertifika, ISO, ödül, award, anniversary', () => {
    for (const yol of [
      '/img/bist-logo.png', '/borsaistanbul.svg', '/uyelik/tspb.png', '/kap.png', '/img/kap/logo.png', '/sertifika/a.png',
      '/iso-9001.png', '/ISO_27001.png', '/iso9001.svg', '/odul/2024.png', '/img/award.png', '/anniversary-logo.png',
      '/yıl-logo.png', '/ödül.png', '/10YIL.png',
    ]) assert.ok(kurumRozetMi(`https://ornek.com.tr${yol}`), yol)
  })
  it('alan adı bakılmaz (yalnız yol); büyük harf yolu da yakalanır', () => {
    assert.ok(!kurumRozetMi('https://www.spk-gyo.com.tr/favicon.png'))
    assert.ok(!kurumRozetMi('https://bistas.com.tr/logo.png'))
    assert.ok(kurumRozetMi('https://ornek.com.tr/Logo/SPK.svg'))
  })
  it('daraltma: "modules", "yildiz", "kapak", PWA eklentisinin uygulama ikonu yanlış pozitif değil', () => {
    assert.ok(!kurumRozetMi('https://www.batiegegyo.com.tr/assets/modules/Theme/images/logo.svg'))
    assert.ok(!kurumRozetMi('https://ornek.com.tr/images/yildiz-logo.png'))
    assert.ok(!kurumRozetMi('https://ornek.com.tr/images/kapak.png'))
    assert.ok(!kurumRozetMi('https://suwencompany.com/wp-content/plugins/pwa-for-wp/images/logo-512x512.png'))
  })
  it('bozuk ya da boş URL şüphe sayılmaz (başka kurallar karar verir)', () => {
    assert.ok(!kurumRozetMi(undefined))
    assert.ok(!kurumRozetMi('::bozuk'))
  })
})

describe('onayKurallariUygula — kurum-rozet ve kaldirildi önceliği', () => {
  it('kurum-rozet ONAY_KURALLARI listesinde, alan-adi-uyumsuz ile yan yana', () => {
    const i = ONAY_KURALLARI.indexOf('kurum-rozet')
    assert.ok(i > 0)
    assert.equal(ONAY_KURALLARI[i - 1], 'alan-adi-uyumsuz')
  })
  it('kaynak yolu kurum mührü olan logo red: kurum-rozet (görünür kare ikon olsa da)', () => {
    const r = onayKurallariUygula({
      ...ortak,
      satirlar: [satir({ sembol: 'MUHUR', kaynakUrl: 'https://m.com.tr/logo/kurumlar/spk.svg' }), satir({ sembol: 'IYI' })],
      hashler: new Map([['MUHUR', 'a'], ['IYI', 'b']]),
      kontrast: new Map([['MUHUR', 0.5], ['IYI', 0.5]]),
    })
    assert.equal(r.MUHUR?.durum, 'red')
    assert.equal(r.MUHUR?.kural, 'kurum-rozet')
    assert.ok(r.MUHUR?.neden)
    assert.equal(r.IYI?.kural, 'onay')
  })
  it('kaldırılan sembol elle-red / onay koşullarını sağlasa bile red: kaldirildi', () => {
    const r = onayKurallariUygula({
      ...ortak,
      elleRed: { ELLE: 'bayi markası' },
      satirlar: [satir({ sembol: 'ELLE' }), satir({ sembol: 'TEMIZ' }), satir({ sembol: 'YOKK', yontem: 'yok', kaynakUrl: undefined, neden: 'engel' })],
      hashler: new Map([['ELLE', 'a'], ['TEMIZ', 'b']]),
      kontrast: new Map([['ELLE', 0.5], ['TEMIZ', 0.5]]),
      kaldirilan: new Set(['ELLE', 'TEMIZ', 'YOKK']),
    })
    for (const s of ['ELLE', 'TEMIZ', 'YOKK']) assert.equal(`${r[s]?.durum}:${r[s]?.kural}`, 'red:kaldirildi', s)
  })
})

describe('eksikleriDoldur (aday raporunda olmayan semboller)', () => {
  const onceki: Record<string, OnayKaydi> = { KALD: { durum: 'red', kural: 'kaldirildi', neden: 'kaldırma talebi', tarih: '2026-11-01' } }
  it('kaldırılan sembolün önceki kaydı aynen korunur; diğer eksikler logo-yok', () => {
    const r = eksikleriDoldur({ VAR: { durum: 'onay', kural: 'onay', tarih: '2026-12-30' } }, ['VAR', 'KALD', 'EKSIK'], onceki, '2026-12-30')
    assert.deepEqual(r.KALD, onceki.KALD)
    assert.equal(`${r.EKSIK?.durum}:${r.EKSIK?.kural}:${r.EKSIK?.neden}`, 'yok:logo-yok:aday-raporunda-yok')
    assert.equal(r.VAR?.kural, 'onay')
  })
})

describe('raporaKaldirmalariUygula (rapor.json kaldırma satırını korur)', () => {
  type S = { sembol: string; yontem: string; tarih: string; [k: string]: unknown }
  const aday = { surum: 1 as const, uretildi: 't', satirlar: [
    { sembol: 'KALD', yontem: 'svg', kaynakUrl: 'https://k.com.tr/l.svg', alanAdi: 'k.com.tr', sirket: 'K A.S.', boyut: { en: 1, boy: 1, bayt: 1 }, tarih: '2026-12-30T00:00:00Z' },
    { sembol: 'DIGER', yontem: 'svg', kaynakUrl: 'https://d.com.tr/l.svg', tarih: '2026-12-30T00:00:00Z' },
  ] as S[] }
  it('önceki yerel rapordaki yontem:yok / neden:kaldirildi satırı aynen kalır', () => {
    const eski: S = { sembol: 'KALD', yontem: 'yok', neden: 'kaldirildi', alanAdi: 'k.com.tr', tarih: '2026-11-01T00:00:00Z' }
    const r = raporaKaldirmalariUygula(aday, [eski], new Set(['KALD']), '2026-12-30T10:00:00Z')
    assert.deepEqual(r.satirlar.find((x) => x.sembol === 'KALD'), eski)
    assert.equal(r.satirlar.find((x) => x.sembol === 'DIGER')?.yontem, 'svg')
  })
  it('önceki satır yoksa kaldırma satırı kurulur (kaynak/boyut taşınmaz, alanAdi/sirket kalır)', () => {
    const r = raporaKaldirmalariUygula(aday, [], new Set(['KALD']), '2026-12-30T10:00:00Z')
    assert.deepEqual(r.satirlar.find((x) => x.sembol === 'KALD'), { sembol: 'KALD', yontem: 'yok', neden: 'kaldirildi', alanAdi: 'k.com.tr', sirket: 'K A.S.', tarih: '2026-12-30T10:00:00Z' })
  })
  it('girdi değişmez', () => {
    raporaKaldirmalariUygula(aday, [], new Set(['KALD']), 't')
    assert.equal(aday.satirlar[0]?.yontem, 'svg')
  })
})

describe('kotuKosuDenetle (onay sayısı %10’dan fazla düşerse dur)', () => {
  it('düşüş %10 ve altı geçer; fazlası durur, mesaj sayıları söyler', () => {
    assert.equal(kotuKosuDenetle({ onceki: 100, yeni: 90, dususKabul: false }).dur, false)
    const d = kotuKosuDenetle({ onceki: 100, yeni: 89, dususKabul: false })
    assert.equal(d.dur, true)
    assert.match(d.mesaj, /100/)
    assert.match(d.mesaj, /89/)
    assert.match(d.mesaj, /--dusus-kabul/)
  })
  it('--dusus-kabul ile geçer; önceki onay yoksa (ilk koşu) ya da artışta denetim yok', () => {
    assert.equal(kotuKosuDenetle({ onceki: 100, yeni: 10, dususKabul: true }).dur, false)
    assert.equal(kotuKosuDenetle({ onceki: 0, yeni: 0, dususKabul: false }).dur, false)
    assert.equal(kotuKosuDenetle({ onceki: 100, yeni: 130, dususKabul: false }).dur, false)
  })
  it('bu turun koşusu (115 → 106) koruma sınırının içinde', () => {
    assert.equal(kotuKosuDenetle({ onceki: 115, yeni: 106, dususKabul: false }).dur, false)
  })
})

describe('gozKontroluListesi (dosyası değişen ve yeni onaylılar gözle kontrole)', () => {
  it('önceki onaylı dosyadan farklı sha256 → degisen; önceden onaysız → yeni; aynı → listede yok', () => {
    const onceki = new Map([['AYNI', 'h1'], ['DEGIS', 'h2'], ['DUSEN', 'h3']])
    const yeni = new Map([['AYNI', 'h1'], ['DEGIS', 'hX'], ['YENI', 'h4'], ['ONAYSIZ', 'h5']])
    const r = gozKontroluListesi(onceki, ['AYNI', 'DEGIS', 'YENI'], yeni)
    assert.deepEqual(r, { degisen: ['DEGIS'], yeni: ['YENI'] })
  })
})

describe('oncekiOnayDogrula (önceki onay.json)', () => {
  it('geçerli kayıtları döndürür', () => {
    const v = { A: { durum: 'onay', kural: 'onay', tarih: '2026-12-30' }, B: { durum: 'red', kural: 'kaldirildi', neden: 'kaldırma talebi', tarih: '2026-12-01' } }
    assert.deepEqual(oncekiOnayDogrula(v), v)
  })
  it('bilinmeyen kural, nesne olmayan girdi ya da kayıt → fırlatır', () => {
    assert.throws(() => oncekiOnayDogrula({ A: { durum: 'onay', kural: 'uydurma', tarih: '2026-12-30' } }), /A/)
    assert.throws(() => oncekiOnayDogrula([]))
    assert.throws(() => oncekiOnayDogrula(null))
    assert.throws(() => oncekiOnayDogrula({ A: 'onay' }))
    assert.throws(() => oncekiOnayDogrula({ A: { durum: 'belki', kural: 'onay', tarih: '2026-12-30' } }))
  })
  it('depodaki onay.json denetimden geçer', () => {
    oncekiOnayDogrula(JSON.parse(readFileSync(join(process.cwd(), 'scripts/logolar/onay.json'), 'utf8')))
  })
})

describe('onayla.ts / kaldir.ts bağlantıları (statik)', () => {
  const oku = (y: string) => readFileSync(join(process.cwd(), y), 'utf8')
  it('onayla.ts korumaları kullanır: önceki onay denetimi, kötü koşu, --dusus-kabul, gözle kontrol, kaldırma doldurma ve rapor', () => {
    const k = oku('scripts/logolar/onayla.ts')
    for (const ad of ['oncekiOnayDogrula(', 'kotuKosuDenetle(', "'--dusus-kabul'", 'gozKontroluListesi(', 'eksikleriDoldur(', 'raporaKaldirmalariUygula(']) assert.ok(k.includes(ad), ad)
  })
  it('kotuKosuDenetle dosya silme/yazmadan önce çağrılır', () => {
    const k = oku('scripts/logolar/onayla.ts')
    const denetim = k.indexOf('kotuKosuDenetle(')
    assert.ok(denetim > 0)
    for (const yazim of ['rmSync(', 'writeFileSync(onayYolu']) assert.ok(denetim < k.indexOf(yazim), yazim)
  })
  it('kaldir.ts onay tipini onay-kurallari.ts’den alır (yerel Onay tipi yok)', () => {
    const k = oku('scripts/logolar/kaldir.ts')
    assert.match(k, /import \{[^}]*\bOnayKaydi\b[^}]*\} from '\.\/onay-kurallari'/)
    assert.ok(!/type Onay = /.test(k))
  })
})
