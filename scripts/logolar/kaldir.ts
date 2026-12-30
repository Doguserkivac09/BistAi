/**
 * Logo kaldırma talebi — tek komut (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A0 madde 5):
 *
 *   npx tsx scripts/logolar/kaldir.ts <SEMBOL>
 *
 * `public/logolar/<SEMBOL>.webp` silinir, `lib/logolar.ts` kalan dosyalardan yeniden üretilir,
 * `scripts/logolar/rapor.json` satırı "yok / kaldirildi" olur, `onay.json` kaydı "red / kaldirildi" olur (onayla.ts yeniden koşuda bu kaydı korur).
 * Sembol o andan itibaren harf dairesiyle görünür.
 */

import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { BIST_SYMBOLS } from '../../types'
import { logolarTsUret, raporDogrula } from './dogrula.mjs'
import { oncekiOnayDogrula, type OnayKaydi, type OnayKurali } from './onay-kurallari'

interface RaporSatiri { sembol: string; yontem: string; tarih: string; [alan: string]: unknown }
interface Rapor { surum: number; uretildi: string; satirlar: RaporSatiri[] }
type OnayKayitlari = Record<string, OnayKaydi>
const KALDIRMA_KURALI: OnayKurali = 'kaldirildi'

const BIST = new Set<string>(BIST_SYMBOLS)

/** Saf: rapor ve onay kayıtlarına kaldırmayı uygular (girdileri değiştirmez). */
export function kaldirmaUygula(rapor: Rapor, onay: OnayKayitlari, sembol: string): { rapor: Rapor; onay: OnayKayitlari } {
  if (!/^[A-Z0-9]{1,10}$/.test(sembol) || !BIST.has(sembol)) throw new Error(`geçersiz sembol: ${sembol}`)
  const tarih = new Date().toISOString()
  const satirlar = rapor.satirlar.map((s) => {
    if (s.sembol !== sembol) return s
    const yeni: RaporSatiri = { sembol: s.sembol, yontem: 'yok', neden: 'kaldirildi', tarih }
    if (s.alanAdi !== undefined) yeni.alanAdi = s.alanAdi
    if (s.sirket !== undefined) yeni.sirket = s.sirket
    return yeni
  })
  return {
    rapor: { ...rapor, satirlar },
    onay: { ...onay, [sembol]: { durum: 'red', kural: KALDIRMA_KURALI, neden: 'kaldırma talebi', tarih: tarih.slice(0, 10) } },
  }
}

function calistir(sembol: string | undefined): void {
  if (!sembol) {
    console.error('kullanım: npx tsx scripts/logolar/kaldir.ts <SEMBOL>')
    process.exit(2)
  }
  const kok = process.cwd()
  const logoDizini = join(kok, 'public/logolar')
  const raporYolu = join(kok, 'scripts/logolar/rapor.json')
  const onayYolu = join(kok, 'scripts/logolar/onay.json')
  const rapor: Rapor = existsSync(raporYolu) ? JSON.parse(readFileSync(raporYolu, 'utf8')) : { surum: 1, uretildi: new Date().toISOString(), satirlar: [] }
  const onay: OnayKayitlari = existsSync(onayYolu) ? oncekiOnayDogrula(JSON.parse(readFileSync(onayYolu, 'utf8'))) : {}
  const sonuc = kaldirmaUygula(rapor, onay, sembol)
  const denetim = raporDogrula(sonuc.rapor, BIST)
  if (!denetim.ok) throw new Error(`rapor doğrulanamadı: ${(denetim.hatalar ?? []).join('; ')}`)

  const dosya = join(logoDizini, `${sembol}.webp`)
  if (existsSync(dosya)) rmSync(dosya)
  const kalan = existsSync(logoDizini) ? readdirSync(logoDizini).filter((a) => /^[A-Z0-9]{1,10}\.webp$/.test(a)).map((a) => a.slice(0, -5)) : []
  writeFileSync(join(kok, 'lib/logolar.ts'), logolarTsUret(kalan))
  if (existsSync(raporYolu)) writeFileSync(raporYolu, `${JSON.stringify(sonuc.rapor, null, 2)}\n`)
  writeFileSync(onayYolu, `${JSON.stringify(sonuc.onay, null, 2)}\n`)
  console.log(`${sembol} kaldırıldı. Kalan logo: ${kalan.length}. Testleri çalıştırın (npm test) ve değişikliği PR ile gönderin.`)
}

// tsx bu projede CJS üretir (import.meta.url yok); doğrudan çalıştırma dosya adından anlaşılır.
if (process.argv[1] && /kaldir\.ts$/.test(process.argv[1])) calistir(process.argv[2])
