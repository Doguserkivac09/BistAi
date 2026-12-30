/**
 * AI Asistan bağlamının veri erişimi (sunucu) — docs/specs/2026-12-30-ai-asistan-talimati.md PR-1a madde 3.
 * Biçim `lib/sohbet/baglam.ts`'teki saf fonksiyonlarda.
 *
 *  - Makro: `getMacroFullOkuma()` doğrudan çağrılır (kendi `/api/macro` ucuna HTTP yok, D23); paylaşımlı önbellekli.
 *  - Portföy: oturumlu istemciyle (RLS: `auth.uid() = user_id`) okunur; service-role gerekmez (G2).
 *    Açık üst sınır `PORTFOY_SATIR_SINIRI`; aşılırsa blok "ilk N / toplam M" der.
 *  - Hata: sessiz değil (M4) — sunucu loguna kod/ad yazılır, modele "okunamadı" notu gider (İ3: boşluk doldurulmaz,
 *    "portföy yok" gibi yanlış bir olgu da söylenmez).
 */

import type { SupabaseClient } from '@supabase/supabase-js'

import { formatMacroResponse, getMacroFullOkuma } from '@/lib/macro-service'
import { makroSatirlari, portfoyBlogu, type PortfoySatiri } from '@/lib/sohbet/baglam'

export const PORTFOY_SATIR_SINIRI = 200

export const PORTFOY_OKUNAMADI = 'Portföy kaydı şu an okunamadı; portföy hakkında bilgi verilemez.'
export const PORTFOY_BOS = 'Portföyde kayıtlı pozisyon yok.'
export const MAKRO_ALINAMADI = 'Makro veriler şu an alınamadı.'

export async function makroBaglami(): Promise<string> {
  try {
    const satirlar = makroSatirlari(formatMacroResponse(await getMacroFullOkuma()))
    return satirlar.length > 0 ? satirlar.join('\n') : MAKRO_ALINAMADI
  } catch (err) {
    console.error(`[chat] makro bağlamı alınamadı: ${err instanceof Error ? err.name : 'bilinmeyen'}`)
    return MAKRO_ALINAMADI
  }
}

export async function portfoyBaglami(supabase: SupabaseClient, userId: string): Promise<string> {
  const { data, error, count } = await supabase
    .from('portfolyo_pozisyonlar')
    .select('sembol, miktar, alis_fiyati', { count: 'exact' })
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(PORTFOY_SATIR_SINIRI)

  if (error) {
    console.error(`[chat] portföy okunamadı: ${error.code ?? 'kod yok'}`)
    return PORTFOY_OKUNAMADI
  }
  const satirlar: PortfoySatiri[] = (data ?? []).map((r) => ({
    sembol: String(r.sembol ?? ''),
    miktar: Number(r.miktar),
    alis_fiyati: Number(r.alis_fiyati),
  }))
  if (satirlar.length === 0) return PORTFOY_BOS
  return portfoyBlogu(satirlar, { toplam: count ?? satirlar.length, sinir: PORTFOY_SATIR_SINIRI }) || PORTFOY_BOS
}
