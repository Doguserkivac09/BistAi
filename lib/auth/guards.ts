/**
 * Cron / dev uçlarının TEK yetki kapısı (G-1, docs/specs/2026-12-13-g1-cron-kapisi.md).
 *
 * Yalnız `Authorization: Bearer <CRON_SECRET>` kabul edilir; başka başlık (Vercel'in
 * eklediği yönlendirme başlıkları dahil) yetki değildir (docs/DERSLER.md D31).
 *  - Karşılaştırma sabit zamanlı: iki değerin SHA-256 özeti `timingSafeEqual` ile.
 *    Uzunluk farkında istisna fırlamaz, uzunluk zamanlamayla sızmaz.
 *  - Biçim birebir: önek büyük/küçük harf duyarlı; kod gelen başlığı trim etmez (baş/son boşluk Fetch
 *    Headers katmanında normalize edilir).
 *  - Sır yoksa kapı KAPALI (503); ortam (geliştirme/üretim) ayrımı yok.
 *  - Sır ya da gelen başlık hiçbir log/yanıta yazılmaz (G6).
 *
 * `process.env.CRON_SECRET`'ı yalnız bu dosya okur (M1; `lib/env.ts` şeması hariç) —
 * `lib/__tests__/cron-guard.test.ts` bunu denetler.
 *
 * Node runtime'a özgü (`node:crypto`); edge (`middleware.ts`) bu modülü import etmez.
 *
 * Kullanım (her handler'ın İLK deyimi, `bistGuard`/`isUnderMaintenance`/ilk `await`'ten önce):
 *   const red = requireCron(req); if (red) return red;
 */

import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'

export type CronYetkiDurumu = 'ok' | 'sir-yok' | 'sir-bosluklu' | 'yetkisiz'

export interface CronYaniti {
  status: 401 | 503
  body: { error: string }
  /** Sunucu loguna yazılacak sabit metin (değer içermez). */
  log?: string
}

function ozet(deger: string): Buffer {
  return createHash('sha256').update(deger, 'utf8').digest()
}

function sirDurumu(secret: string | undefined): 'gecerli' | 'sir-yok' | 'sir-bosluklu' {
  if (secret === undefined || secret.trim() === '') return 'sir-yok'
  if (secret !== secret.trim()) return 'sir-bosluklu'
  return 'gecerli'
}

/**
 * Saf karar: gelen `Authorization` başlığı + tanımlı sır → durum.
 * - sır tanımsız / boş / yalnız boşluk → 'sir-yok'
 * - sır baş/son boşluk içeriyor → 'sir-bosluklu' (yapılandırma hatası; Vercel'e
 *   yapıştırılırken eklenen boşluk/satır sonu Vercel'in gönderdiği değerle uyuşmaz)
 * - başlık birebir `Bearer <sır>` → 'ok', değilse 'yetkisiz'
 */
export function cronYetkiDurumu(
  authorizationHeader: string | null | undefined,
  secret: string | undefined,
): CronYetkiDurumu {
  const sir = sirDurumu(secret)
  if (sir !== 'gecerli') return sir
  if (typeof authorizationHeader !== 'string') return 'yetkisiz'
  const esit = timingSafeEqual(ozet(authorizationHeader), ozet(`Bearer ${secret as string}`))
  return esit ? 'ok' : 'yetkisiz'
}

/** Saf eşleme: durum → HTTP yanıtı (ok → null). */
export function cronYaniti(durum: CronYetkiDurumu): CronYaniti | null {
  switch (durum) {
    case 'ok':
      return null
    case 'yetkisiz':
      return { status: 401, body: { error: 'Yetkisiz.' } }
    case 'sir-yok':
      return {
        status: 503,
        body: { error: 'Cron yapılandırılmamış.' },
        log: '[cron-guard] CRON_SECRET tanımlı değil',
      }
    case 'sir-bosluklu':
      return {
        status: 503,
        body: { error: 'Cron yapılandırılmamış.' },
        log: '[cron-guard] CRON_SECRET baş/son boşluk içeriyor',
      }
  }
}

function istekDurumu(req: Request): CronYetkiDurumu {
  return cronYetkiDurumu(req.headers.get('authorization'), process.env.CRON_SECRET)
}

/**
 * Cron/dev handler kapısı. `null` → devam; yanıt → hemen `return` edilir.
 * Sır yok/hatalı → 503 (+ sabit log), yetkisiz → 401.
 */
export function requireCron(req: Request): NextResponse | null {
  const yanit = cronYaniti(istekDurumu(req))
  if (!yanit) return null
  if (yanit.log) console.error(yanit.log)
  return NextResponse.json(yanit.body, { status: yanit.status })
}

/** Yalnız bakım istisnası için (`/api/firsatlar`): istek geçerli cron isteği mi? */
export function isCronAuthorized(req: Request): boolean {
  return istekDurumu(req) === 'ok'
}

/** İç cron→API çağrısının başlığı. Geçerli sır yoksa `{}` (kapı zaten 503 döner). */
export function cronAuthHeader(): Record<string, string> {
  const secret = process.env.CRON_SECRET
  if (secret === undefined || sirDurumu(secret) !== 'gecerli') return {}
  return { Authorization: `Bearer ${secret}` }
}
