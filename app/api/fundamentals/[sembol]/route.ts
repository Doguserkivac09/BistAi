/**
 * Temel Analiz API
 *
 * GET /api/fundamentals/[sembol]
 *
 * Yahoo Finance (yahoo-finance2) üzerinden değerleme + bilanço verisi çeker.
 * AlphaVantage BIST'i desteklemediğinden yahoo-finance2 birincil kaynak olarak kullanılır.
 *
 * Auth: gerekmez (public) · Hız sınırı 60/dk/IP (örnek başına) · yalnız sembol evreni
 * (spec 2026-12-22-hiz-siniri-g5).
 * Cache: 24 saat CDN + in-memory
 */

import { fetchYahooFundamentals } from '@/lib/yahoo-fundamentals';
import { checkRateLimit, getClientIP, hizSiniriYaniti } from '@/lib/rate-limit';
import { bistSembolu, evrenDisiYaniti } from '@/lib/sembol-evreni';

export async function GET(
  request: Request,
  { params }: { params: { sembol: string } }
) {
  const rl = checkRateLimit(`${getClientIP(request.headers)}:fundamentals`, 60, 60_000);
  if (!rl.allowed) return hizSiniriYaniti(rl);

  const sembol = bistSembolu(params.sembol);
  if (!sembol) return evrenDisiYaniti();

  try {
    const data = await fetchYahooFundamentals(sembol);
    return Response.json(data, {
      headers: {
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600',
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Veri alınamadı';
    console.error(`[fundamentals] ${sembol}:`, msg);
    return Response.json({ error: msg }, { status: 404 });
  }
}
