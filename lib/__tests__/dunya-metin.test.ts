/**
 * Dünya Gündemi — metin, alan adı ve liste yardımcıları (spec 2026-12-20-dunya-gundemi.md, kabul 7, süzgeç adım 5).
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { baslikHash, htmlTemizle, normalizeMetin, urlNormalize } from '../dunya-gundemi/metin'
import { yasakliMi, YASAKLI_SURUMU } from '../dunya-gundemi/yasakli-yayincilar'
import { taninmisKimlik, TANINMIS_YAYINLAR, LISTE_SURUMU } from '../dunya-gundemi/taninmis-yayinlar'
import { agAilesi } from '../dunya-gundemi/ag-aileleri'
import { alanEslesir } from '../dunya-gundemi/alan-adi'

describe('normalizeMetin (D17 + aksan katlama)', () => {
  it('Türkçe büyük harf ve aksanları katlar', () => {
    assert.equal(normalizeMetin('HÜRMÜZ Boğazı'), 'hurmuz bogazi')
    assert.equal(normalizeMetin('IRAN'), 'iran')
    assert.equal(normalizeMetin('İran’ın'), 'iran in')
  })
  it('noktalama boşluğa döner, boşluklar sadeleşir', () => {
    assert.equal(normalizeMetin('  Strait   of\tHormuz — oil! '), 'strait of hormuz oil')
  })
})

describe('htmlTemizle (süzgeç 5)', () => {
  it('HTML varlıklarını çözer', () => {
    assert.equal(htmlTemizle('T&#xFC;rkiye &amp; AB &#252; &quot;x&quot; &#39;y&#39;'), 'Türkiye & AB ü "x" \'y\'')
  })
  it('etiketleri temizler, kaçışlı etiketi de', () => {
    assert.equal(htmlTemizle('<b>Fed</b> &lt;script&gt;alert(1)&lt;/script&gt; karar'), 'Fed alert(1) karar')
  })
  it('300 karakterle sınırlar', () => {
    assert.equal(htmlTemizle('a'.repeat(400)).length, 300)
  })
  it('kesim vekil çifti (surrogate) bölmez; sınır kod noktası sayısıdır (V5)', () => {
    const t = htmlTemizle('a'.repeat(299) + '😀'.repeat(5))
    assert.equal(Array.from(t).length, 300)
    assert.ok(t.endsWith('😀'))
    assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(t), 'yalnız kalmış vekil yok')
    const t2 = htmlTemizle('😀'.repeat(400))
    assert.equal(Array.from(t2).length, 300)
    assert.ok(!/[\uD800-\uDBFF]$/.test(t2))
  })
})

describe('baslikHash', () => {
  it('normalize başlık aynıysa hash aynı', () => {
    assert.equal(baslikHash('Iran issues threat!'), baslikHash('IRAN  issues threat'))
    assert.notEqual(baslikHash('a b'), baslikHash('a c'))
    assert.match(baslikHash('x'), /^[0-9a-f]{64}$/)
  })
})

describe('urlNormalize', () => {
  it('yalnız http/https kabul eder', () => {
    assert.equal(urlNormalize('javascript:alert(1)'), null)
    assert.equal(urlNormalize('ftp://a.com/x'), null)
    assert.equal(urlNormalize('nota url'), null)
  })
  it('host küçük harf, fragman ve utm_ parametreleri atılır', () => {
    assert.equal(urlNormalize('https://WWW.Example.com/a?utm_source=x&id=3#b'), 'https://www.example.com/a?id=3')
  })
})

describe('alanEslesir — nokta sınırlı sonek', () => {
  it('alt alan adını yakalar, benzer adı yakalamaz', () => {
    assert.equal(alanEslesir('news.un.org', 'un.org'), true)
    assert.equal(alanEslesir('un.org', 'un.org'), true)
    assert.equal(alanEslesir('notun.org', 'un.org'), false)
    assert.equal(alanEslesir('UN.ORG.', 'un.org'), true)
  })
})

describe('yasakliMi (Ek B, kabul 7)', () => {
  it('yasaklı alan adlarını ve alt alan adlarını atar', () => {
    for (const h of ['news.un.org', 'www.bbc.co.uk', 'tr.aljazeera.com', 'www.aa.com.tr', 'www.france24.com']) {
      assert.equal(yasakliMi(h), true, h)
    }
  })
  it('notun.org yasaklı değildir', () => {
    assert.equal(yasakliMi('notun.org'), false)
    assert.equal(yasakliMi('www.arabnews.com'), false)
  })
  it('sürüm sayıdır', () => {
    assert.ok(Number.isInteger(YASAKLI_SURUMU) && YASAKLI_SURUMU >= 1)
  })
})

describe('taninmisKimlik (Ek A, kabul 7)', () => {
  it('yayıncı grubu: arabnews.com ve english.aawsat.com aynı kimlik (srmg)', () => {
    assert.equal(taninmisKimlik('www.arabnews.com')?.kimlik, 'srmg')
    assert.equal(taninmisKimlik('english.aawsat.com')?.kimlik, 'srmg')
  })
  it('nokta sınırlı sonek: evilarabnews.com tanınmış değil', () => {
    assert.equal(taninmisKimlik('evilarabnews.com'), null)
  })
  it('şartı okunup Ek B\'ye taşınan yayıncı (thehindu.com) tanınmış değil, yasaklı', () => {
    assert.equal(taninmisKimlik('www.thehindu.com'), null)
    assert.equal(yasakliMi('www.thehindu.com'), true)
  })
  it('Ek B ile kesişim yok; ağ ailesi tanınmış listede yok', () => {
    for (const y of TANINMIS_YAYINLAR) {
      for (const a of y.alanlar) {
        assert.equal(yasakliMi(a), false, `${a} hem Ek A hem Ek B`)
        assert.equal(agAilesi(a), null, `${a} ağ ailesinde`)
      }
    }
  })
  it('kimlikler tekil, alanlar tekil, alanlar küçük harf ve şart alanı geçerli', () => {
    const kimlikler = TANINMIS_YAYINLAR.map((y) => y.kimlik)
    assert.equal(new Set(kimlikler).size, kimlikler.length)
    const alanlar = TANINMIS_YAYINLAR.flatMap((y) => y.alanlar)
    assert.equal(new Set(alanlar).size, alanlar.length)
    for (const y of TANINMIS_YAYINLAR) {
      for (const a of y.alanlar) assert.equal(a, a.toLowerCase())
      assert.ok(['okunmadi', 'okundu_uygun'].includes(y.sart))
      assert.ok(/^[a-z]{2}$/.test(y.dil))
      assert.ok(y.ulke.length > 0)
    }
    assert.ok(Number.isInteger(LISTE_SURUMU))
  })
})

describe('agAilesi (Big News Network)', () => {
  it('ailedeki alan adları tek kimlik', () => {
    assert.equal(agAilesi('www.middleeaststar.com'), 'ag:bignewsnetwork')
    assert.equal(agAilesi('kenyastar.com'), 'ag:bignewsnetwork')
    assert.equal(agAilesi('bignewsnetwork.com'), 'ag:bignewsnetwork')
    assert.equal(agAilesi('thehindu.com'), null)
  })
})
