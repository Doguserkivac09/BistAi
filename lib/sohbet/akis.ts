/**
 * `/api/chat` SSE akışı (docs/specs/2026-12-30-ai-asistan-talimati.md PR-1a madde 5).
 * Model parçalarını `data: {"text": …}` olarak yazar; sonda `{ done, remaining, dailyLimit }`.
 * Hata olursa istemciye yalnız sabit `AKIS_HATA_METNI` gider; ayrıntı sunucu loguna, içerik ve sır olmadan
 * (yalnız hata adı ve HTTP durumu). PR-1b'nin çıktı denetimi bu katmana eklenecek.
 * Test: lib/__tests__/sohbet-girdi.test.ts ("Akış hata metni")
 */

export const AKIS_HATA_METNI = 'AI yanıt üretemedi.'

function metinParcasi(chunk: unknown): string | null {
  if (!chunk || typeof chunk !== 'object') return null
  const c = chunk as { type?: unknown; delta?: { type?: unknown; text?: unknown } }
  if (c.type !== 'content_block_delta' || c.delta?.type !== 'text_delta') return null
  return typeof c.delta.text === 'string' ? c.delta.text : null
}

function hataOzeti(err: unknown): string {
  if (!(err instanceof Error)) return 'bilinmeyen'
  const durum = (err as { status?: unknown }).status
  return typeof durum === 'number' ? `${err.name} (HTTP ${durum})` : err.name
}

export function sseAkisi(
  kaynak: () => AsyncIterable<unknown>,
  bitis: { remaining: number; dailyLimit: number },
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  const yaz = (c: ReadableStreamDefaultController<Uint8Array>, veri: unknown) =>
    c.enqueue(encoder.encode(`data: ${JSON.stringify(veri)}\n\n`))

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of kaynak()) {
          const text = metinParcasi(chunk)
          if (text) yaz(controller, { text })
        }
        yaz(controller, { done: true, remaining: bitis.remaining, dailyLimit: bitis.dailyLimit })
      } catch (err) {
        console.error(`[chat] model akışı başarısız: ${hataOzeti(err)}`)
        yaz(controller, { error: AKIS_HATA_METNI })
      } finally {
        controller.close()
      }
    },
  })
}
