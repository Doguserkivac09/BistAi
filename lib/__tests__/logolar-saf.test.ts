/**
 * K3 Faz A0-a — logo toplayıcının saf parçaları (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md, Faz A0 +
 * "Güvenlik denetçisi DÜZELT" bölümü). Ağ testi yok: IP sınıflandırma, URL indirgeme, robots.txt,
 * HTML aday seçimi, magic byte, SVG izin modeli, engel sayfası ve şüphe kuralları.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  UA,
  ipEngelliMi,
  urlDenetle,
  alanAdiIndirge,
  robotsIzinVerirMi,
  adayGorseller,
  bicimAlgila,
  svgDenetle,
  engelSayfasiMi,
  kareDegilMi,
  alanAdiUyumsuzMu,
  unvanFarkliMi,
  hashCakismalari,
} from '../../scripts/logolar/saf'
import { guvenliLookup } from '../../scripts/logolar/ag'

const bayt = (...b: number[]) => Uint8Array.from(b)
const metinBayt = (s: string) => new TextEncoder().encode(s)

describe('ipEngelliMi (SSRF aralıkları)', () => {
  it('özel, yerel ve özel amaçlı IPv4 aralıklarını reddeder', () => {
    for (const ip of [
      '127.0.0.1', '127.255.255.254', '10.0.0.1', '10.255.1.1', '172.16.0.1', '172.31.255.255',
      '192.168.1.1', '100.64.0.1', '100.127.255.255', '0.0.0.0', '0.1.2.3', '169.254.169.254',
      '168.63.129.16', '224.0.0.1', '255.255.255.255',
    ]) assert.equal(ipEngelliMi(ip), true, ip)
  })
  it('genel IPv4 adreslerine izin verir (aralık sınırları dahil)', () => {
    for (const ip of ['8.8.8.8', '1.1.1.1', '172.15.255.255', '172.32.0.1', '100.63.255.255', '100.128.0.1', '168.63.129.17', '11.0.0.1'])
      assert.equal(ipEngelliMi(ip), false, ip)
  })
  it('IPv6: ::1, ::, fc00::/7, fe80::/10, ::ffff: eşlemeli ve 64:ff9b::/96 reddedilir', () => {
    for (const ip of [
      '::1', '::', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'febf::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1',
      '::ffff:7f00:1', '64:ff9b::808:808', '0:0:0:0:0:0:0:1', 'ff02::1',
    ]) assert.equal(ipEngelliMi(ip), true, ip)
  })
  it('genel IPv6 adresine izin verir', () => {
    assert.equal(ipEngelliMi('2606:4700:4700::1111'), false)
    assert.equal(ipEngelliMi('2a00:1450:4017:80b::200e'), false)
  })
  it('çözümlenemeyen girdi engellidir', () => {
    for (const ip of ['', 'localhost', '999.1.1.1', '1.2.3', 'abc::xyz']) assert.equal(ipEngelliMi(ip), true, ip)
  })
})

describe('urlDenetle', () => {
  it('yalnız https, port ve userinfo yok, IP-literal host yok', () => {
    assert.equal(urlDenetle('https://www.thy.com/logo.svg').ok, true)
    for (const u of [
      'http://www.thy.com/', 'ftp://thy.com/', 'file:///etc/passwd', 'data:image/svg+xml,<svg/>',
      'https://kullanici:sifre@thy.com/', 'https://thy.com:8443/', 'https://127.0.0.1/', 'https://[::1]/',
      'https://2130706433/', 'https://0x7f.1/', 'https://localhost/', 'javascript:alert(1)',
    ]) assert.equal(urlDenetle(u).ok, false, u)
  })
  it('göreli adres tabana göre çözülür; protokolsüz adres https olur', () => {
    const r = urlDenetle('/img/logo.svg', 'https://www.akbank.com/tr/')
    assert.ok(r.ok && r.url.href === 'https://www.akbank.com/img/logo.svg')
    const p = urlDenetle('//cdn.akbank.com/a.png', 'https://www.akbank.com/')
    assert.ok(p.ok && p.url.href === 'https://cdn.akbank.com/a.png')
  })
  it('300 karakteri aşan adres reddedilir', () => {
    assert.equal(urlDenetle(`https://thy.com/${'a'.repeat(300)}`).ok, false)
  })
})

describe('alanAdiIndirge (Yahoo website → hostname)', () => {
  it('yol, sorgu ve şema atılır; küçük harfe iner', () => {
    assert.equal(alanAdiIndirge('https://www.THY.com/tr/kurumsal?a=1'), 'www.thy.com')
    assert.equal(alanAdiIndirge('http://www.akbank.com'), 'www.akbank.com')
    assert.equal(alanAdiIndirge('www.garantibbva.com.tr'), 'www.garantibbva.com.tr')
  })
  it('port, userinfo, IP ve geçersiz değer → null', () => {
    for (const w of [undefined, null, 42, '', 'http://a:b@x.com', 'http://x.com:8080', 'http://10.0.0.1', 'localhost', 'not a url', 'http://[::1]'])
      assert.equal(alanAdiIndirge(w), null, String(w))
  })
})

describe('robotsIzinVerirMi', () => {
  const robots = [
    'User-agent: *',
    'Disallow: /ozel/',
    'Allow: /ozel/logo.png',
    '',
    'User-agent: BadBot',
    'Disallow: /',
  ].join('\n')
  it('* grubu uygulanır; en uzun eşleşme kazanır', () => {
    assert.equal(robotsIzinVerirMi(robots, UA, '/'), true)
    assert.equal(robotsIzinVerirMi(robots, UA, '/ozel/a.png'), false)
    assert.equal(robotsIzinVerirMi(robots, UA, '/ozel/logo.png'), true)
  })
  it('bize özel grup * grubunun yerine geçer', () => {
    const r = 'User-agent: *\nDisallow:\n\nUser-agent: bistai-logo-toplayici\nDisallow: /'
    assert.equal(robotsIzinVerirMi(r, UA, '/logo.svg'), false)
  })
  it('joker ve $ çapası', () => {
    const r = 'User-agent: *\nDisallow: /*.svg$'
    assert.equal(robotsIzinVerirMi(r, UA, '/a/logo.svg'), false)
    assert.equal(robotsIzinVerirMi(r, UA, '/a/logo.svg?v=1'), true)
  })
  it('ardışık * tek joker sayılır (geri izleme patlaması yok)', () => {
    const r = `User-agent: *\nDisallow: /a${'*'.repeat(40)}b$`
    assert.equal(robotsIzinVerirMi(r, UA, '/axxb'), false)
    const bas = Date.now()
    assert.equal(robotsIzinVerirMi(r, UA, `/a${'x'.repeat(5000)}c`), true)
    assert.ok(Date.now() - bas < 200)
  })
  it('Disallow: / her şeyi kapatır; boş dosya her şeyi açar', () => {
    assert.equal(robotsIzinVerirMi('User-agent: *\nDisallow: /', UA, '/favicon.png'), false)
    assert.equal(robotsIzinVerirMi('', UA, '/x'), true)
  })
})

describe('adayGorseller', () => {
  const html = `<!doctype html><html><head>
    <link rel="icon" href="/favicon.ico">
    <link rel="icon" type="image/png" sizes="32x32" href="/f32.png">
    <link rel="icon" type="image/png" sizes="192x192" href="/f192.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/apple.png?v=2&amp;x=1">
    <link rel="mask-icon" href="/mask.svg">
    <meta property="og:image" content="https://www.ornek.com.tr/og.jpg">
    </head><body><header><a href="/"><img class="site-logo" src="/assets/logo.svg" alt="Örnek"></a></header>
    <img src="/banner.svg" alt="kampanya"><img src="http://www.ornek.com.tr/logo2.svg" class="logo"></body></html>`
  const adaylar = adayGorseller(html, 'https://www.ornek.com.tr/')
  it('sıra: SVG logo → apple-touch-icon → ≥128 px ikon', () => {
    assert.deepEqual(adaylar.map((a) => [a.yontem, a.url]), [
      ['svg', 'https://www.ornek.com.tr/assets/logo.svg'],
      ['apple-touch-icon', 'https://www.ornek.com.tr/apple.png?v=2&x=1'],
      ['icon', 'https://www.ornek.com.tr/f192.png'],
    ])
  })
  it('og:image, .ico, 128 px altı ikon, logo olmayan SVG ve http adresi aday olmaz', () => {
    const urller = adaylar.map((a) => a.url).join(' ')
    for (const yok of ['og.jpg', 'favicon.ico', 'f32.png', 'banner.svg', 'logo2.svg', 'mask.svg']) assert.ok(!urller.includes(yok), yok)
  })
  it('SVG tipli ikon boyutsuz kabul edilir', () => {
    const a = adayGorseller('<link rel="icon" type="image/svg+xml" href="/i.svg">', 'https://x.com.tr/')
    assert.deepEqual(a.map((x) => x.yontem), ['icon'])
  })
})

describe('bicimAlgila (magic byte)', () => {
  it('PNG, JPEG, WebP, gzip, ICO', () => {
    assert.equal(bicimAlgila(bayt(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0)), 'png')
    assert.equal(bicimAlgila(bayt(0xff, 0xd8, 0xff, 0xe0)), 'jpeg')
    assert.equal(bicimAlgila(metinBayt('RIFF\u0000\u0000\u0000\u0000WEBPVP8 ')), 'webp')
    assert.equal(bicimAlgila(bayt(0x1f, 0x8b, 8, 0)), 'gzip')
    assert.equal(bicimAlgila(bayt(0, 0, 1, 0, 1, 0)), 'ico')
  })
  it('SVG uzantıdan değil içerikten anlaşılır', () => {
    assert.equal(bicimAlgila(metinBayt('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>')), 'svg')
    assert.equal(bicimAlgila(metinBayt('\ufeff  <svg viewBox="0 0 1 1"/>')), 'svg')
    assert.equal(bicimAlgila(metinBayt('<html><body>logo.svg</body></html>')), 'bilinmiyor')
    assert.equal(bicimAlgila(bayt(1, 2, 3)), 'bilinmiyor')
  })
})

describe('svgDenetle (izin modeli, büyük/küçük harf duyarsız)', () => {
  const temiz = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10" version="1.1"><defs><linearGradient id="g"/></defs><rect fill="url(#g)" width="10" height="10"/><use xlink:href="#g"/><use href="#g"/></svg>'
  it('yerel referanslı temiz SVG geçer', () => {
    assert.deepEqual(svgDenetle(temiz), { ok: true })
  })
  it('tehlikeli yapılar reddedilir', () => {
    const kotu = [
      '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg/>',
      '<svg><!-- yorum --></svg>',
      '<svg><SCRIPT>alert(1)</SCRIPT></svg>',
      '<svg><foreignObject><div/></foreignObject></svg>',
      '<svg><image href="#a"/></svg>',
      '<svg><use href="https://kotu.example/a.svg#x"/></svg>',
      '<svg><use xlink:href="data:image/svg+xml;base64,AAAA"/></svg>',
      '<svg><a href="javascript:alert(1)"/></svg>',
      '<svg><use href=x.svg /></svg>',
      '<svg><rect fill="url(https://kotu.example/p)"/></svg>',
      '<svg><style>@import url(#a);</style></svg>',
      '<svg onload="alert(1)"/>',
      '<svg><rect\nONCLICK = "x"/></svg>',
      '<svg><use href="file:///etc/passwd"/></svg>',
    ]
    for (const s of kotu) assert.equal(svgDenetle(s).ok, false, s)
  })
})

describe('engelSayfasiMi', () => {
  it('403/429/503 ve challenge sayfaları engeldir', () => {
    assert.equal(engelSayfasiMi(403, ''), true)
    assert.equal(engelSayfasiMi(429, ''), true)
    assert.equal(engelSayfasiMi(503, ''), true)
    assert.equal(engelSayfasiMi(200, '<title>Just a moment...</title><script src="/cdn-cgi/challenge-platform/x.js">'), true)
    assert.equal(engelSayfasiMi(200, '<div class="g-recaptcha"></div>'), true)
    assert.equal(engelSayfasiMi(200, '<html><head><title>Akbank</title></head></html>'), false)
  })
})

describe('şüphe kuralları', () => {
  it('kare olmayan görsel (oran > 1,25)', () => {
    assert.equal(kareDegilMi(128, 128), false)
    assert.equal(kareDegilMi(120, 100), false)
    assert.equal(kareDegilMi(400, 100), true)
    assert.equal(kareDegilMi(100, 300), true)
  })
  it('alan adı şirket adı ya da sembolle uyuşmuyorsa işaretlenir', () => {
    assert.equal(alanAdiUyumsuzMu('www.akbank.com', 'Akbank T.A.S.', 'AKBNK'), false)
    assert.equal(alanAdiUyumsuzMu('www.garantibbva.com.tr', 'Turkiye Garanti Bankasi A.S.', 'GARAN'), false)
    assert.equal(alanAdiUyumsuzMu('www.thy.com', 'Türk Hava Yollari Anonim Ortakligi', 'THYAO'), false)
    assert.equal(alanAdiUyumsuzMu('www.aselsan.com', 'ASELSAN Elektronik Sanayi ve Ticaret Anonim Sirketi', 'ASELS'), false)
    assert.equal(alanAdiUyumsuzMu('www.koc.com.tr', 'Ford Otomotiv Sanayi A.S.', 'FROTO'), true)
    assert.equal(alanAdiUyumsuzMu('www.ornek.com', null, 'XYZAB'), true)
  })
  it('Yahoo kısa ve uzun adı ortak belirteç taşımıyorsa unvan farkı işaretlenir', () => {
    assert.equal(unvanFarkliMi('AKBANK', 'Akbank T.A.S.'), false)
    assert.equal(unvanFarkliMi('KOZA ALTIN', 'TR Anadolu Metal Madencilik'), true)
    assert.equal(unvanFarkliMi(null, 'Akbank'), false)
  })
  it('aynı görsel özeti taşıyan semboller birbirine bağlanır', () => {
    const c = hashCakismalari([
      { sembol: 'KCHOL', hash: 'a' }, { sembol: 'FROTO', hash: 'a' }, { sembol: 'AKBNK', hash: 'b' }, { sembol: 'TOASO', hash: 'a' },
    ])
    assert.deepEqual(c.get('FROTO'), ['KCHOL', 'TOASO'])
    assert.deepEqual(c.get('KCHOL'), ['FROTO', 'TOASO'])
    assert.equal(c.has('AKBNK'), false)
  })
})

describe('guvenliLookup (bağlantı adresinde doğrulama; ağ yok, /etc/hosts)', () => {
  const sor = (all: boolean) =>
    new Promise<{ hata: (Error & { code?: string }) | null }>((coz) => {
      guvenliLookup('localhost', all ? ({ all: true } as never) : {}, (hata) => coz({ hata: hata as (Error & { code?: string }) | null }))
    })
  it('localhost (127.0.0.1/::1) tek ve çoklu modda reddedilir', async () => {
    for (const all of [false, true]) {
      const { hata } = await sor(all)
      assert.ok(hata, `all=${all}`)
      assert.equal(hata.code, 'EENGEL')
    }
  })
})
