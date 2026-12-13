/**
 * Ürün ilkeleri — otomatik kontrol (docs/ILKELER.md)
 *  - İ5: kullanıcıya görünen metinde manipülatif dil yok
 *  - İ1: sicili olmayan karar etiketi literal'i ('AL'/'SAT'/'TUT'...) yeni eklenemez
 *  - G1: Vercel cron başlığı yetki değildir — kodda (yorum dahil) sabit tavan 0
 *
 * Repo testi mevcut ihlalleri `fixtures/bilinen-ihlaller.json` tabanıyla karşılaştırır:
 * fazlası → yeni ihlal (kırmızı); eksiği → taban güncellenmeli (liste yalnız küçülür).
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  taraYasakKelime,
  taraKararEtiketi,
  repoTara,
  ozetle,
} from '../ilkeler/tarama'
import { cronBasligiSay, kodDosyalari } from './yardimci/cron-kapisi'

describe('İ5 — yasak kelime taraması', () => {
  it('aciliyet dilini yakalar', () => {
    const r = taraYasakKelime('<p>Bu fırsatı kaçırmayın!</p>', 'a.tsx')
    assert.equal(r.length, 1)
    assert.equal(r[0].kural, 'I5')
    assert.equal(r[0].satir, 1)
  })

  it('Garanti banka adını ihlal saymaz', () => {
    assert.equal(taraYasakKelime('const s = "Garanti BBVA hissesi"', 'a.tsx').length, 0)
  })

  it('feragat metnindeki olumsuz kalıpları ihlal saymaz', () => {
    assert.equal(
      taraYasakKelime('<p>Getiri garanti edilmez, kesin değildir.</p>', 'a.tsx').length,
      0,
    )
  })

  it('"garantisi değildir" kalıbını ihlal saymaz', () => {
    assert.equal(
      taraYasakKelime('<p>Geçmiş performans gelecekteki sonuçların garantisi değildir.</p>', 'a.tsx').length,
      0,
    )
  })

  it('olumsuzlama sonraki satırdaysa kesinlik kelimesini ihlal saymaz', () => {
    assert.equal(
      taraYasakKelime('<p>analizler teknik veriye dayanır; kesin getiri\nveya kayıp garantisi verilmez.</p>', 'a.tsx').length,
      0,
    )
  })

  it('"-memektedir" olumsuzlamasını tanır', () => {
    assert.equal(
      taraYasakKelime('herhangi bir kâr garantisi, belirli bir amaca uygunluk\nveya erişim vaadi verilmemektedir.', 'a.tsx').length,
      0,
    )
  })

  it("'Garanti' string literal'ini (banka adı) ihlal saymaz", () => {
    assert.equal(taraYasakKelime("GARAN: ['Garanti', 'GARAN'],", 'a.ts').length, 0)
  })

  it('olumsuzlamasız kesinlik vaadini yakalar', () => {
    assert.equal(taraYasakKelime('<h2>Garantili kazanç sizi bekliyor</h2>', 'a.tsx').length, 1)
  })

  it('yorum satırını taramaz', () => {
    assert.equal(taraYasakKelime('// roket gibi yükselir\nconst x = 1', 'a.tsx').length, 0)
  })

  // Son inceleme (2026-12-13): feragat cümlesi başlıktaki vaadi gizliyordu.
  it('başlıktaki vaadi alttaki "yatırım tavsiyesi değildir" feragati gizlemez', () => {
    assert.equal(taraYasakKelime('<h1>Kesin kazanç!</h1>\n<p>Yatırım tavsiyesi değildir.</p>', 'a.tsx').length, 1)
    assert.equal(taraYasakKelime('kaçınılmaz olarak yükselecek, tavsiye değildir', 'a.tsx').length, 1)
  })

  it('"garantisi ya da yatırım tavsiyesi değildir" ortak olumsuzlamasını ihlal saymaz', () => {
    assert.equal(
      taraYasakKelime('<p>geleceğe dönük getiri garantisi\nya da yatırım tavsiyesi değildir.</p>', 'a.tsx').length,
      0,
    )
  })

  it('"riski yoktur" vaadi olumsuzlama sayılmaz', () => {
    assert.equal(taraYasakKelime('<p>Garantili getiri, kayıp riski yoktur</p>', 'a.tsx').length, 1)
  })

  it('Türkçe büyük harfi (İ) yakalar', () => {
    assert.equal(taraYasakKelime('<span>KESİN KAZANÇ</span>', 'a.tsx').length, 1)
  })
})

describe('İ1 — karar etiketi taraması', () => {
  it("'AL' literal'ini yakalar", () => {
    const r = taraKararEtiketi("const v = 'AL'", 'b.ts')
    assert.equal(r.length, 1)
    assert.equal(r[0].kural, 'I1')
    assert.equal(r[0].eslesme, "'AL'")
  })

  it('JSX metnindeki <span>AL</span> etiketini yakalar', () => {
    assert.equal(taraKararEtiketi('<span className="x">GÜÇLÜ AL</span>', 'c.tsx').length, 1)
  })

  // Dürüstlük denetçisi (Görev 8): lib/investment-score.ts 'Güçlü Al' | 'Tut' etiketi
  // .toUpperCase() ile ekranda "GÜÇLÜ AL" olarak çıkıyordu; tarama yalnız büyük harfi arıyordu.
  it("baş harfi büyük 'Güçlü Al' ve 'Tut' literal'ini de yakalar", () => {
    assert.equal(taraKararEtiketi("if (s >= 80) return 'Güçlü Al'", 'd.ts').length, 1)
    assert.equal(taraKararEtiketi("return 'Tut'", 'd.ts').length, 1)
    assert.equal(taraKararEtiketi('<b>Sat</b>', 'd.tsx').length, 1)
  })

  // Son inceleme (2026-12-13): karışık harf, bileşik etiket, çok satırlı JSX ve İngilizce etiketler kaçıyordu.
  it("karışık harfli 'Güçlü AL' ve bileşik 'Güçlü AL sinyali' literal'ini yakalar", () => {
    assert.equal(taraKararEtiketi("label: 'Güçlü AL'", 'e.ts').length, 1)
    assert.equal(taraKararEtiketi("label = 'Güçlü AL uyumu'", 'e.ts').length, 1)
    assert.equal(taraKararEtiketi("text: 'Güçlü AL sinyali — pozisyon açılabilir'", 'e.ts').length, 1)
    assert.equal(taraKararEtiketi("const t = 'AL sinyali'", 'e.ts').length, 1)
  })

  it('satırlara bölünmüş JSX etiketini doğru satır numarasıyla yakalar', () => {
    const r = taraKararEtiketi('<span>\n  AL\n</span>', 'e.tsx')
    assert.equal(r.length, 1)
    assert.equal(r[0].satir, 1)
  })

  it("'KISMI SAT' ve İngilizce BUY/SELL/STRONG_BUY etiketlerini yakalar", () => {
    assert.equal(taraKararEtiketi("const a = 'KISMI SAT'", 'e.ts').length, 1)
    assert.equal(taraKararEtiketi("if (x === 'BUY') y = 'SELL'", 'e.ts').length, 2)
    assert.equal(taraKararEtiketi("case 'STRONG_BUY':", 'e.ts').length, 1)
  })

  it('LLM talimatındaki küçük harfli "al"/"sat" yasağını etiket saymaz', () => {
    assert.equal(taraKararEtiketi('- Kesinlikle "al" veya "sat" tavsiyesi verme', 'e.ts').length, 0)
  })

  it("'Satın al' ve 'Satış' gibi metinleri etiket saymaz", () => {
    assert.equal(taraKararEtiketi("const a = 'Satın al'; const b = 'Satış'; const c = 'Alım'", 'e.ts').length, 0)
  })

  it("'Altın' gibi uzun kelimeyi yine yakalamaz", () => {
    assert.equal(taraKararEtiketi("const v = 'Altın'", 'b.ts').length, 0)
  })

  it("'ALTIN' gibi uzun kelimeyi yakalamaz", () => {
    assert.equal(taraKararEtiketi("const v = 'ALTIN'", 'b.ts').length, 0)
  })

  it('yorumdaki etiketi saymaz', () => {
    assert.equal(taraKararEtiketi("// 'SAT' eski", 'b.ts').length, 0)
  })

  it('lib/sicil.ts muaftır', () => {
    assert.equal(taraKararEtiketi("const v = 'AL'", 'lib/sicil.ts').length, 0)
  })
})

describe('Repo geneli — bilinen ihlaller tabanı', () => {
  it('yeni ilke ihlali yok ve taban güncel', () => {
    const kok = process.cwd()
    const gercek = ozetle(repoTara(kok))
    const taban = JSON.parse(
      readFileSync(join(kok, 'lib/__tests__/fixtures/bilinen-ihlaller.json'), 'utf8'),
    ) as Record<string, Record<string, number>>

    const fazla: string[] = []
    const eksik: string[] = []
    for (const kural of ['I1', 'I5'] as const) {
      const g = gercek[kural] ?? {}
      const t = taban[kural] ?? {}
      for (const [dosya, n] of Object.entries(g)) {
        if (n > (t[dosya] ?? 0)) fazla.push(`${dosya} (${kural}: ${t[dosya] ?? 0} → ${n})`)
      }
      for (const [dosya, n] of Object.entries(t)) {
        if ((g[dosya] ?? 0) < n) eksik.push(`${dosya} (${kural}: ${n} → ${g[dosya] ?? 0})`)
      }
    }
    assert.deepEqual(
      fazla,
      [],
      `Yeni ilke ihlali — docs/ILKELER.md:\n  ${fazla.join('\n  ')}`,
    )
    assert.deepEqual(
      eksik,
      [],
      `İhlal azaldı, lib/__tests__/fixtures/bilinen-ihlaller.json'u güncelle (liste yalnız küçülür):\n  ${eksik.join('\n  ')}`,
    )
  })
})

// G-1 (docs/specs/2026-12-13-g1-cron-kapisi.md, Y5): başlık herkesçe taklit edilebilir, yetki değildir.
// Tavan 0 ve sabit: bilinen-ihlaller.json'a girmez. Yorumlar da sayılır (yorum atlaması yok).
describe('G1 — cron başlığı tavanı = 0', () => {
  it('sayaç başlığı her biçimde yakalar, -schedule başlığını saymaz (negatif örnekler)', () => {
    assert.equal(cronBasligiSay("const v = req.headers.get('x-vercel-cron') === '1'"), 1)
    assert.equal(cronBasligiSay('// x-vercel-cron: 1 ile de çalışır'), 1)
    assert.equal(cronBasligiSay('/* X-Vercel-Cron */'), 1)
    assert.equal(cronBasligiSay("headers.get('x-vercel-cron-schedule')"), 0)
  })

  it('app/ lib/ components/ types/ middleware.ts içinde 0 geçiş', () => {
    const kok = process.cwd()
    const gecen = kodDosyalari(kok, ['app', 'lib', 'components', 'types', 'middleware.ts'])
      .map((d) => [d, cronBasligiSay(readFileSync(join(kok, d), 'utf8'))] as const)
      .filter(([, n]) => n > 0)
      .map(([d, n]) => `${d} (${n})`)
    assert.deepEqual(gecen, [], `Cron başlığı yetki değildir; tek kapı requireCron (docs/DERSLER.md D31):\n  ${gecen.join('\n  ')}`)
  })
})
