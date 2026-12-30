/**
 * K3 Faz A0-a — J2 doğrulayıcısı (`scripts/logolar/dogrula.mjs`) ve kaldırma komutu (`scripts/logolar/kaldir.ts`).
 * Spec: docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md, "Güvenlik denetçisi DÜZELT" maddeleri 1, 2 ve 8.
 * Geçici dizinlerde sahte aday çıktısı kurulur; ağ yok.
 */

import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { BIST_SYMBOLS } from '../../types'
import {
  SINIRLAR,
  bistSembolleriOku,
  raporDogrula,
  adayDizinDenetle,
  logolarTsUret,
  logGuvenli,
  kontrolHtmlUret,
  yayinDiziniHazirla,
} from '../../scripts/logolar/dogrula.mjs'
import { kaldirmaUygula } from '../../scripts/logolar/kaldir'

const KOK = process.cwd()
const BIST = new Set<string>(BIST_SYMBOLS)
const gecici: string[] = []
afterEach(() => { while (gecici.length) rmSync(gecici.pop()!, { recursive: true, force: true }) })

function dizin(): string {
  const d = mkdtempSync(join(tmpdir(), 'logolar-test-'))
  gecici.push(d)
  return d
}
function webp(boyut = 64): Buffer {
  const b = Buffer.alloc(boyut)
  b.write('RIFF', 0, 'latin1'); b.writeUInt32LE(boyut - 8, 4); b.write('WEBP', 8, 'latin1')
  return b
}
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const tarih = '2026-12-30T12:00:00.000Z'
function satir(sembol: string, ek: Record<string, unknown> = {}) {
  return { sembol, alanAdi: 'www.ornek.com.tr', sirket: 'Ornek A.S.', kaynakUrl: 'https://www.ornek.com.tr/apple.png', yontem: 'apple-touch-icon', boyut: { en: 180, boy: 180, bayt: 64 }, tarih, ...ek }
}
function aday(semboller = ['THYAO', 'AKBNK'], rapor?: unknown): string {
  const d = dizin()
  mkdirSync(join(d, 'logolar'))
  mkdirSync(join(d, 'kontak'))
  for (const s of semboller) writeFileSync(join(d, 'logolar', `${s}.webp`), webp())
  writeFileSync(join(d, 'kontak', 'kontak-1.png'), PNG)
  const r = rapor ?? { surum: 1, uretildi: tarih, satirlar: [...semboller.map((s) => satir(s)), { sembol: 'GARAN', yontem: 'yok', neden: 'robots', tarih }] }
  writeFileSync(join(d, 'rapor.json'), JSON.stringify(r))
  return d
}

describe('bistSembolleriOku', () => {
  it('types/index.ts kaynağından BIST_SYMBOLS listesini birebir çıkarır (yalnız Node yerleşik)', () => {
    const liste = bistSembolleriOku(readFileSync(join(KOK, 'types/index.ts'), 'utf8'))
    assert.deepEqual(liste, [...BIST_SYMBOLS])
    assert.equal(liste.length, 619)
  })
})

describe('raporDogrula', () => {
  const temel = { surum: 1, uretildi: tarih, satirlar: [satir('THYAO'), { sembol: 'GARAN', yontem: 'yok', neden: 'engel', tarih }] }
  it('izinli alanlarla geçerli rapor geçer', () => {
    const r = raporDogrula(temel, BIST)
    assert.equal(r.ok, true, JSON.stringify(r))
  })
  it('izinli olmayan alan (HTTP başlığı, çerez) reddedilir', () => {
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO', { basliklar: { 'set-cookie': 'a=b' } })] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, ek: 1 }, BIST).ok, false)
  })
  it('URL > 300 karakter, https olmayan URL ve kontrol karakteri reddedilir', () => {
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO', { kaynakUrl: `https://x.com/${'a'.repeat(300)}` })] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO', { kaynakUrl: 'http://x.com/a.png' })] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO', { sirket: 'Ornek\u0007A.S.' })] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO', { sirket: 'Ornek\nA.S.' })] }, BIST).ok, false)
  })
  it('BIST dışı ya da yinelenen sembol, bilinmeyen yöntem/neden/şüphe reddedilir', () => {
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('AAPL')] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO'), satir('THYAO')] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO', { yontem: 'og-image' })] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, satirlar: [{ sembol: 'THYAO', yontem: 'yok', neden: 'bilinmez', tarih }] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO', { supheli: ['uydurma'] })] }, BIST).ok, false)
    assert.equal(raporDogrula({ ...temel, satirlar: [satir('THYAO', { supheli: ['kare-degil', 'ayni-gorsel'] })] }, BIST).ok, true)
  })
})

describe('adayDizinDenetle', () => {
  it('beklenen düzen geçer; logolar ve kontak sayfaları listelenir', () => {
    const r = adayDizinDenetle(aday(), BIST)
    assert.equal(r.ok, true, r.hatalar?.join('\n'))
    assert.deepEqual(r.logolar.map((l: { sembol: string }) => l.sembol), ['AKBNK', 'THYAO'])
    assert.equal(r.kontaklar.length, 1)
  })
  it('symlink, beklenmeyen dosya ve "..": hepsi reddedilir', () => {
    const d1 = aday(); symlinkSync('/etc/passwd', join(d1, 'logolar', 'GARAN.webp'))
    assert.equal(adayDizinDenetle(d1, BIST).ok, false)
    const d2 = aday(); writeFileSync(join(d2, 'logolar', 'oku-beni.txt'), 'x')
    assert.equal(adayDizinDenetle(d2, BIST).ok, false)
    const d3 = aday(); writeFileSync(join(d3, 'kontrol.html'), '<script>')
    assert.equal(adayDizinDenetle(d3, BIST).ok, false)
    const d4 = aday(); mkdirSync(join(d4, 'logolar', 'alt'))
    assert.equal(adayDizinDenetle(d4, BIST).ok, false)
  })
  it('ad kalıbı, BIST dışı sembol, imza ve boyut sınırları', () => {
    const d1 = aday(); writeFileSync(join(d1, 'logolar', 'thyao.webp'), webp())
    assert.equal(adayDizinDenetle(d1, BIST).ok, false)
    const d2 = aday(['THYAO', 'AAPL'])
    assert.equal(adayDizinDenetle(d2, BIST).ok, false)
    const d3 = aday(); writeFileSync(join(d3, 'logolar', 'THYAO.webp'), PNG)
    assert.equal(adayDizinDenetle(d3, BIST).ok, false)
    const d4 = aday(); writeFileSync(join(d4, 'logolar', 'THYAO.webp'), webp(SINIRLAR.dosyaBayt + 1))
    assert.equal(adayDizinDenetle(d4, BIST).ok, false)
    const d5 = aday()
    assert.equal(adayDizinDenetle(d5, BIST, { ...SINIRLAR, toplamBayt: 100 }).ok, false)
    const d6 = aday(); writeFileSync(join(d6, 'kontak', 'kontak-2.png'), webp())
    assert.equal(adayDizinDenetle(d6, BIST).ok, false)
  })
  it('logo dosyası ile rapor satırı birebir eşleşir', () => {
    const r1 = { surum: 1, uretildi: tarih, satirlar: [satir('THYAO')] } // AKBNK dosyası var, satırı yok
    assert.equal(adayDizinDenetle(aday(['THYAO', 'AKBNK'], r1), BIST).ok, false)
    const r2 = { surum: 1, uretildi: tarih, satirlar: [satir('THYAO'), satir('AKBNK'), satir('GARAN')] } // GARAN satırı logolu, dosya yok
    assert.equal(adayDizinDenetle(aday(['THYAO', 'AKBNK'], r2), BIST).ok, false)
  })
  it('rapor.json yoksa ya da JSON değilse reddedilir', () => {
    const d = aday(); writeFileSync(join(d, 'rapor.json'), '{bozuk')
    assert.equal(adayDizinDenetle(d, BIST).ok, false)
  })
})

describe('logolarTsUret', () => {
  it('başlıkta "üretildi, elle düzenleme" uyarısı; sıralı ReadonlySet', () => {
    const bos = logolarTsUret([])
    assert.match(bos, /ÜRETİLDİ/)
    assert.match(bos, /elle düzenleme/)
    assert.match(bos, /export const LOGOLU_SEMBOLLER: ReadonlySet<string> = new Set<string>\(\[\]\)/)
    const dolu = logolarTsUret(['THYAO', 'AKBNK'])
    assert.ok(dolu.indexOf("'AKBNK'") < dolu.indexOf("'THYAO'"))
  })
})

describe('kontrolHtmlUret', () => {
  const rapor = {
    surum: 1, uretildi: tarih,
    satirlar: [
      satir('AKBNK'),
      satir('THYAO', { sirket: '<script>alert(1)</script> & "x"', supheli: ['alan-adi-uyumsuz'] }),
      satir('ZOREN'),
      { sembol: 'GARAN', yontem: 'yok', neden: 'robots', tarih },
    ],
  }
  const logolar = ['AKBNK', 'THYAO', 'ZOREN'].map((sembol) => ({ sembol, hash: sembol === 'AKBNK' ? 'h1' : 'h2' }))
  it('metin HTML kaçışlı; script çalıştırmayan CSP', () => {
    const html = kontrolHtmlUret({ rapor, logolar, bist30: null })
    assert.ok(!html.includes('<script>alert'))
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;x&quot;'))
    assert.match(html, /Content-Security-Policy/)
    assert.match(html, /default-src 'none'/)
  })
  it('BIST 30 üstte, dönemi yazılı; şüpheli satırlar grubunun üstünde; aynı hash raporlanır', () => {
    const html = kontrolHtmlUret({ rapor, logolar, bist30: { donem: 'BIST 30, 2027/1. dönem', kaynak: 'test', semboller: ['ZOREN'] } })
    assert.match(html, /BIST 30, 2027\/1\. dönem/)
    const i = (s: string) => html.indexOf(`id="satir-${s}"`)
    assert.ok(i('ZOREN') > 0 && i('ZOREN') < i('THYAO'), 'BIST 30 en üstte')
    assert.ok(i('THYAO') < i('AKBNK'), 'şüpheli satır önce')
    assert.match(html, /ayni-gorsel/)
  })
  it('BIST 30 listesi yoksa bunu açıkça yazar', () => {
    assert.match(kontrolHtmlUret({ rapor, logolar, bist30: null }), /BIST 30 listesi verilmedi/)
  })
})

describe('yayinDiziniHazirla (J2)', () => {
  it('doğrulanmış dosyaları kopyalar, lib/logolar.ts ve kontrol.html üretir, vercel.json yazar', () => {
    const a = aday()
    const c = join(dizin(), 'dal')
    const r = yayinDiziniHazirla(a, c, join(KOK, 'types/index.ts'), null)
    assert.equal(r.ok, true, r.hatalar?.join('\n'))
    assert.ok(existsSync(join(c, 'public/logolar/THYAO.webp')))
    assert.ok(existsSync(join(c, 'kontrol/kontrol.html')))
    assert.ok(existsSync(join(c, 'kontrol/kontak-1.png')))
    assert.equal(readFileSync(join(c, 'lib/logolar.ts'), 'utf8'), logolarTsUret(['AKBNK', 'THYAO']))
    assert.equal(readFileSync(join(c, 'vercel.json'), 'utf8').trim(), '{"git":{"deploymentEnabled":false}}')
    const rapor = JSON.parse(readFileSync(join(c, 'scripts/logolar/rapor.json'), 'utf8'))
    assert.equal(rapor.satirlar.length, 3)
  })
  it('doğrulama başarısızsa çıktı dizini oluşturulmaz', () => {
    const a = aday(); writeFileSync(join(a, 'beklenmeyen.sh'), 'echo')
    const c = join(dizin(), 'dal')
    const r = yayinDiziniHazirla(a, c, join(KOK, 'types/index.ts'), null)
    assert.equal(r.ok, false)
    assert.equal(existsSync(c), false)
  })
})

describe('kaldirmaUygula (tek komutla kaldırma)', () => {
  it('rapor satırı "yok/kaldirildi" olur, onay "red" + neden', () => {
    const rapor = { surum: 1, uretildi: tarih, satirlar: [satir('THYAO'), satir('AKBNK')] }
    const onay = { THYAO: { durum: 'onay' as const, kural: 'onay' as const, tarih: '2026-12-30' }, AKBNK: { durum: 'onay' as const, kural: 'onay' as const, tarih: '2026-12-30' } }
    const s = kaldirmaUygula(rapor, onay, 'THYAO')
    const t = s.rapor.satirlar.find((x: { sembol: string }) => x.sembol === 'THYAO')!
    assert.equal(t.yontem, 'yok')
    assert.equal(t.neden, 'kaldirildi')
    assert.equal(t.kaynakUrl, undefined)
    // A0-b onay.json biçimi: durum + kural + neden + tarih (YYYY-MM-DD); kaldırma kalıcıdır (onayla.ts korur).
    const k = s.onay.THYAO!
    assert.equal(k.durum, 'red')
    assert.equal(k.kural, 'kaldirildi')
    assert.equal(k.neden, 'kaldırma talebi')
    assert.match(k.tarih ?? '', /^\d{4}-\d{2}-\d{2}$/)
    assert.deepEqual(s.onay.AKBNK, onay.AKBNK)
    assert.equal(raporDogrula(s.rapor, BIST).ok, true)
  })
  it('geçersiz sembol reddedilir', () => {
    assert.throws(() => kaldirmaUygula({ surum: 1, uretildi: tarih, satirlar: [] }, {}, '../etc'))
    assert.throws(() => kaldirmaUygula({ surum: 1, uretildi: tarih, satirlar: [] }, {}, 'AAPL'))
  })
})

describe('HOST_KALIBI tek kaynak (mimari M1)', () => {
  it('saf.ts host kalıbını kendisi tanımlamaz; dogrula.mjs dışa açar ve saf.ts oradan alır', () => {
    const saf = readFileSync(join(__dirname, '../../scripts/logolar/saf.ts'), 'utf8')
    const dogrula = readFileSync(join(__dirname, '../../scripts/logolar/dogrula.mjs'), 'utf8')
    assert.match(dogrula, /export const HOST_KALIBI = /)
    assert.doesNotMatch(saf, /const HOST_KALIBI = \//)
    assert.match(saf, /HOST_KALIBI[^\n]*from '\.\/dogrula\.mjs'|import \{[^}]*HOST_KALIBI[^}]*\} from '\.\/dogrula\.mjs'/)
  })
})

describe('Güvenlik NOT düzeltmeleri (A0-a denetimi)', () => {
  it('loglanan güvenilmeyen değer tek satırdır (workflow-command enjeksiyonu yok)', () => {
    assert.equal(logGuvenli('a\n::error::x\r\u2028y'), '"a\\n::error::x\\r\\u2028y"')
    const d = aday(); writeFileSync(join(d, 'logolar', 'X\n::add-mask::y.webp'), webp())
    const r = adayDizinDenetle(d, BIST)
    assert.equal(r.ok, false)
    for (const h of r.hatalar) assert.ok(!/[\r\n\u2028\u2029]/.test(h), h)
    const k = raporDogrula({ surum: 1, uretildi: tarih, satirlar: [satir('THYAO', { 'a\n::set-env name=X::1': 1 })] }, BIST)
    assert.equal(k.ok, false)
    for (const h of k.hatalar!) assert.ok(!/[\r\n]/.test(h), h)
    const b = aday(); writeFileSync(join(b, 'rapor.json'), '{"a":\n')
    for (const h of adayDizinDenetle(b, BIST).hatalar) assert.ok(!/[\r\n]/.test(h), h)
  })
  it('bidi denetim karakterleri metin alanında reddedilir', () => {
    for (const c of ['\u202a', '\u202b', '\u202c', '\u202d', '\u202e', '\u2066', '\u2067', '\u2068', '\u2069']) {
      assert.equal(raporDogrula({ surum: 1, uretildi: tarih, satirlar: [satir('THYAO', { sirket: `Ornek${c}A.S.` })] }, BIST).ok, false, c.codePointAt(0)!.toString(16))
    }
  })
  it('rapordaki boyut.bayt gerçek dosya boyutuyla eşleşmeli', () => {
    const r = { surum: 1, uretildi: tarih, satirlar: [satir('THYAO'), satir('AKBNK', { boyut: { en: 180, boy: 180, bayt: 65 } })] }
    const sonuc = adayDizinDenetle(aday(['THYAO', 'AKBNK'], r), BIST)
    assert.equal(sonuc.ok, false)
    assert.ok(sonuc.hatalar.some((h: string) => h.includes('AKBNK')))
  })
  it('kontak dosyalarının toplamı sınırlı', () => {
    assert.ok(SINIRLAR.kontakToplamBayt <= 10 * 1024 * 1024)
    const d = aday(); writeFileSync(join(d, 'kontak', 'kontak-2.png'), PNG)
    assert.equal(adayDizinDenetle(d, BIST, { ...SINIRLAR, kontakToplamBayt: PNG.length + 1 }).ok, false)
    assert.equal(adayDizinDenetle(d, BIST).ok, true)
  })
})
