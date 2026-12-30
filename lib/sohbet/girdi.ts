/**
 * `/api/chat` girdi doğrulama (G4, M5) ve kota metni — saf fonksiyonlar
 * (docs/specs/2026-12-30-ai-asistan-talimati.md PR-1a madde 4 ve 6). Test: lib/__tests__/sohbet-girdi.test.ts
 *
 *  - `messages`: dizi; her öğe `role ∈ {user, assistant}` ve `content` string. Değilse 400.
 *  - Son 20 mesaj alınır; toplam uzunluk `TOPLAM_KARAKTER_SINIRI`'ni aşarsa en eski mesajlar düşer, son kullanıcı
 *    mesajı kalır. Kullanıcı ve asistan içeriği `sanitizeUserInput` ile temizlenir.
 *  - İstemci bağlamından yalnız `sembol` kabul edilir (`sanitizeTicker`); `portfolyoOzet`, `makroOzet`,
 *    `sinyalOzet` yok sayılır (bağlamı yalnız sunucu üretir).
 */

import { sanitizeTicker, sanitizeUserInput } from '@/lib/sanitize'

/**
 * Günlük mesaj sınırı (tier başına) — `/api/chat` route'u ve limit hata metni için tek kaynak (kullanıcı kararı 6).
 * Ekranlardaki kopyalar henüz buradan türemiyor (`DashboardClient.tsx`, `app/fiyatlandirma/page.tsx`); spec "Açık işler".
 */
export const DAILY_LIMITS: Readonly<Record<string, number>> = { free: 7, pro: 20, premium: 50 }

export const SON_MESAJ_SINIRI = 2000
export const TOPLAM_KARAKTER_SINIRI = 12_000
export const MESAJ_GECMISI = 20

export interface SohbetMesaji {
  role: 'user' | 'assistant'
  content: string
}

export type SohbetGirdisi =
  | { tamam: true; messages: SohbetMesaji[]; sembol: string }
  | { tamam: false; durum: 400; hata: string }

const hata = (h: string): SohbetGirdisi => ({ tamam: false, durum: 400, hata: h })

function mesajMi(m: unknown): m is SohbetMesaji {
  if (!m || typeof m !== 'object') return false
  const { role, content } = m as Record<string, unknown>
  return (role === 'user' || role === 'assistant') && typeof content === 'string'
}

export function sohbetGirdisi(govde: unknown): SohbetGirdisi {
  if (!govde || typeof govde !== 'object') return hata('Geçersiz istek.')
  const { messages, context } = govde as Record<string, unknown>
  if (!Array.isArray(messages) || messages.length === 0) return hata('Mesaj boş olamaz.')

  const son20 = messages.slice(-MESAJ_GECMISI)
  if (!son20.every(mesajMi)) return hata('Geçersiz mesaj biçimi.')

  const sonMesaj = son20[son20.length - 1]!
  if (sonMesaj.role !== 'user' || !sonMesaj.content.trim()) return hata('Son mesaj kullanıcıdan gelmelidir.')
  if (sonMesaj.content.length > SON_MESAJ_SINIRI) return hata(`Mesaj çok uzun (max ${SON_MESAJ_SINIRI} karakter).`)

  const temiz: SohbetMesaji[] = son20
    .map((m) => ({ role: m.role, content: sanitizeUserInput(m.content, m.role === 'user' ? SON_MESAJ_SINIRI : TOPLAM_KARAKTER_SINIRI) }))
  const sonTemiz = temiz.pop()!
  if (!sonTemiz.content) return hata('Son mesaj kullanıcıdan gelmelidir.')

  // En yeniden eskiye: toplam sınır dolana kadar geçmiş eklenir; boş içerik atlanır.
  const gecmis: SohbetMesaji[] = []
  let toplam = sonTemiz.content.length
  for (let i = temiz.length - 1; i >= 0; i--) {
    const m = temiz[i]!
    if (!m.content) continue
    if (toplam + m.content.length > TOPLAM_KARAKTER_SINIRI) break
    toplam += m.content.length
    gecmis.unshift(m)
  }
  // Model geçmişi kullanıcı mesajıyla başlar.
  while (gecmis.length > 0 && gecmis[0]!.role !== 'user') gecmis.shift()

  const sembol = context && typeof context === 'object' ? sanitizeTicker((context as Record<string, unknown>).sembol) : ''
  return { tamam: true, messages: [...gecmis, sonTemiz], sembol }
}

export function limitMetni(gunlukSinir: number): string {
  return `Günlük ${gunlukSinir} mesaj limitine ulaştın; yarın tekrar deneyebilirsin.`
}
