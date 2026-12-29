/**
 * K1 mobil alt menü (docs/specs/2026-12-27-tasarim-k1.md "AltMenu", kabul 5). Etiketler K2'de referanstaki
 * gibi değişti (docs/specs/2026-12-29-k2-hisse-detay.md "G"): Ana Sayfa · Piyasalar · Keşfet · Portföy · Daha Fazla.
 * Çalıştır: npm test
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { ALT_MENU, altMenuEtkin, dahaMenusu } from '../alt-menu'

describe('altMenuEtkin', () => {
  const durumlar: [string, string | null][] = [
    ['/bugun', 'bugun'],
    ['/makro', 'piyasa'],
    ['/makro/dunya', 'piyasa'],
    ['/hisse/THYAO', 'piyasa'],
    ['/sektorler/banka', 'piyasa'],
    ['/portfolyo', 'portfoy'],
    ['/sohbet', 'daha'],
    ['/fonlar', 'daha'],
    ['/fonlar/IPB', 'daha'],
    ['/tarama', 'kesfet'],
    ['/bilanco-tarama', 'daha'],
    ['/profil', 'daha'],
    ['/yardim', 'daha'],
    ['/firsatlar', 'daha'],
    ['/gecmis-firsatlar', 'daha'],
    ['/viop', 'daha'],
    ['/ai-portfoyler', 'daha'],
  ]
  for (const [yol, beklenen] of durumlar) {
    it(`${yol} → ${beklenen}`, () => assert.equal(altMenuEtkin(yol), beklenen))
  }
  it('önek segment sınırına bakar (/bugunler Bugün değil, /hisse kendisi Piyasa değil)', () => {
    assert.equal(altMenuEtkin('/bugunler'), null)
    assert.equal(altMenuEtkin('/hisse'), null)
  })
  it('sondaki eğik çizgi ve sorgu etkilemez', () => {
    assert.equal(altMenuEtkin('/makro/'), 'piyasa')
    assert.equal(altMenuEtkin('/makro?tab=emtia'), 'piyasa')
  })
  it('bilinmeyen yol → null', () => assert.equal(altMenuEtkin('/bilinmeyen'), null))
})

describe('ALT_MENU', () => {
  it('beş sekme, sıra ve adresler spec ile aynı', () => {
    assert.deepEqual(
      ALT_MENU.map((s) => [s.key, s.label, s.href]),
      [
        ['bugun', 'Ana Sayfa', '/bugun'],
        ['piyasa', 'Piyasalar', '/makro'],
        ['kesfet', 'Keşfet', '/tarama'],
        ['portfoy', 'Portföy', '/portfolyo'],
        ['daha', 'Daha Fazla', null],
      ],
    )
  })
})

describe('dahaMenusu', () => {
  const satirlar = (g: ReturnType<typeof dahaMenusu>) => g.flatMap((x) => x.satirlar)
  it('gruplar: Analiz, Kişisel, Bakımda (bakım bayrakları açıkken)', () => {
    const g = dahaMenusu({ viop: true, firsatlar: true, aiPortfoyler: true })
    assert.deepEqual(g.map((x) => x.baslik), ['Analiz', 'Kişisel', 'Bakımda'])
    assert.deepEqual(g[0].satirlar.map((s) => s.label), ['AI Asistan', 'Fonlar', 'Bilanço kalitesi'])
    assert.deepEqual(g[1].satirlar.map((s) => s.label), ['Alarmlar', 'Profil', 'Yardım'])
  })
  it('viop=true → VIOP satırında "bakımda"', () => {
    const viop = satirlar(dahaMenusu({ viop: true, firsatlar: false, aiPortfoyler: true })).find((s) => s.href === '/viop')
    assert.equal(viop?.not, 'bakımda')
  })
  it('viop=false → VIOP bakımda değil, Analiz grubunda', () => {
    const g = dahaMenusu({ viop: false, firsatlar: true, aiPortfoyler: true })
    const viop = g[0].satirlar.find((s) => s.href === '/viop')
    assert.ok(viop)
    assert.equal(viop.not, undefined)
  })
  it('aiPortfoyler=true → AI Portföyleri satırı yok', () => {
    assert.ok(!satirlar(dahaMenusu({ viop: true, firsatlar: true, aiPortfoyler: true })).some((s) => s.href === '/ai-portfoyler'))
  })
  it('aiPortfoyler=false → AI Portföyleri Kişisel grubunda', () => {
    const g = dahaMenusu({ viop: true, firsatlar: true, aiPortfoyler: false })
    assert.ok(g[1].satirlar.some((s) => s.href === '/ai-portfoyler'))
  })
  it('hiç bakım yoksa Bakımda grubu yok', () => {
    const g = dahaMenusu({ viop: false, firsatlar: false, aiPortfoyler: false })
    assert.ok(!g.some((x) => x.baslik === 'Bakımda'))
  })
  it('varsayılan lib/maintenance.ts bayraklarını okur', () => {
    assert.ok(dahaMenusu().length >= 2)
  })
})
