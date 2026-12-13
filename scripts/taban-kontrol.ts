/**
 * CI: `npx tsx scripts/taban-kontrol.ts <hedef-daldaki-taban.json>`
 * Çalışma ağacındaki bilinen-ihlaller.json hedef daldakinden büyükse çıkış kodu 1.
 */
import { readFileSync } from 'node:fs'
import { tabanBuyumeleri } from '../lib/ci/taban-kontrol'

const eskiYol = process.argv[2]
if (!eskiYol) {
  console.error('Kullanım: npx tsx scripts/taban-kontrol.ts <eski-taban.json>')
  process.exit(2)
}
const eski = JSON.parse(readFileSync(eskiYol, 'utf8'))
const yeni = JSON.parse(readFileSync('lib/__tests__/fixtures/bilinen-ihlaller.json', 'utf8'))
const buyume = tabanBuyumeleri(eski, yeni)
if (buyume.length) {
  console.error(`Bilinen ihlaller tabanı büyüdü (liste yalnız küçülür — ihlali düzelt, tabanı artırma):\n  ${buyume.join('\n  ')}`)
  process.exit(1)
}
console.log('İhlal tabanı büyümedi.')
