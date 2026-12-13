/**
 * CI: `npm audit --omit=dev --json | npx tsx scripts/audit-kontrol.ts`
 * Bilinen listede olmayan yüksek/kritik açık varsa çıkış kodu 1.
 */
import { readFileSync } from 'node:fs'
import { BILINEN_ACIKLAR, kabulEdilmeyenAciklar } from '../lib/ci/audit-kontrol'

const rapor = JSON.parse(readFileSync(0, 'utf8'))
const kabulsuz = kabulEdilmeyenAciklar(rapor, BILINEN_ACIKLAR)
if (kabulsuz.length) {
  console.error(`Üretim bağımlılığında kabul edilmeyen açık:\n  ${kabulsuz.join('\n  ')}\nBkz. docs/MAIN-KORUMASI.md`)
  process.exit(1)
}
console.log(`Bağımlılık kapısı geçti (bilinen açıklar: ${BILINEN_ACIKLAR.join(', ')})`)
