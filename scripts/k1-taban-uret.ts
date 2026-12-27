/**
 * K1 öncesi taban fixture'ını üretir (docs/specs/2026-12-27-tasarim-k1.md kabul 1).
 * Çıktı: lib/__tests__/fixtures/k1-taban.json — `:root`/`.dark` değişkenleri, Tailwind'in ürettiği
 * sınıflar ve opaklık sınıflarının bildirimleri. Normalde YENİDEN ÜRETİLMEZ; ayrıştırıcı
 * (lib/__tests__/yardimci/k1-css.ts) değişirse K1 öncesi ağaçtan, değişiklik yapmadan çalıştırılır:
 *
 *   T=$(mktemp -d) && git archive 272bcfa app components tailwind.config.js | tar -x -C "$T" \
 *     && ln -s "$PWD/node_modules" "$T/node_modules" \
 *     && W=$PWD && (cd "$T" && "$W/node_modules/.bin/tsx" "$W/scripts/k1-taban-uret.ts" "$W/lib/__tests__/fixtures/k1-taban.json")
 *
 * Çalışma dizini K1 öncesi ağaçtır (globals.css ve tailwind.config.js oradan okunur).
 */
import { writeFileSync } from 'node:fs'
import { degiskenBlogu, globalsCss, tailwindDerle } from '../lib/__tests__/yardimci/k1-css'

const ACIKLAMA =
  'K1 öncesi taban (docs/specs/2026-12-27-tasarim-k1.md kabul 1); 272bcfa ağacından, değişiklik öncesi üretildi. ' +
  'ELLE DEĞİŞTİRİLMEZ. Yeniden üretim: scripts/k1-taban-uret.ts başındaki komut. ' +
  'Eski ad temizliğinde (envanter) yalnız kaldırılan adların satırları silinir; başka satır eklenmez/değişmez.'

async function main() {
  const cikti = process.argv[2]
  if (!cikti) throw new Error('kullanım: k1-taban-uret.ts <çıktı.json>')
  const css = globalsCss()
  const t = await tailwindDerle()
  const veri = {
    aciklama: ACIKLAMA,
    root: degiskenBlogu(css, ':root'),
    dark: degiskenBlogu(css, '.dark'),
    siniflar: [...t.siniflar].sort(),
    opaklik: Object.fromEntries(Object.entries(t.opaklik).sort()),
  }
  writeFileSync(cikti, JSON.stringify(veri, null, 1) + '\n')
  console.log(`root ${Object.keys(veri.root).length} · dark ${Object.keys(veri.dark).length} · sınıf ${veri.siniflar.length} · opaklık ${Object.keys(veri.opaklik).length}`)
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
