import { NextRequest, NextResponse } from 'next/server';
import { fetchOHLCV, fetchOHLCVByTimeframe, type YahooTimeframe } from '@/lib/yahoo';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import { ohlcvCacheHeader, ONBELLEK_YOK } from '@/lib/cache-headers';
import type { OHLCVCandle } from '@/types';

// IP başına dakikada 400 istek (tarama 164 sembol × birden fazla zaman dilimi)
const RATE_LIMIT = 400;
const WINDOW_MS = 60_000;

export async function GET(request: NextRequest) {
  const ip = getClientIP(request.headers);
  const { allowed, remaining, resetMs } = checkRateLimit(`ohlcv:${ip}`, RATE_LIMIT, WINDOW_MS);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Çok fazla istek. Lütfen biraz bekleyin.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(Math.ceil(resetMs / 1000)),
          'X-RateLimit-Remaining': '0',
          'Cache-Control': ONBELLEK_YOK,
        },
      }
    );
  }
  const symbol   = request.nextUrl.searchParams.get('symbol');
  const tfParam  = request.nextUrl.searchParams.get('tf');
  const daysParam = request.nextUrl.searchParams.get('days');
  // Sayı olmayan `days` → 90 (NaN önbellek anahtarı üretmesin)
  const daysRaw  = daysParam ? parseInt(daysParam, 10) : NaN;
  const days     = Number.isFinite(daysRaw) ? Math.min(365, Math.max(1, daysRaw)) : 90;

  if (!symbol || !symbol.trim()) {
    return NextResponse.json(
      { error: 'Sembol gerekli (örn: symbol=THYAO).' },
      { status: 400, headers: { 'Cache-Control': ONBELLEK_YOK } }
    );
  }

  // Sembol validasyonu: sadece harf, rakam, ^, ., - karakterlerine izin ver
  const trimmed = symbol.trim().toUpperCase();
  if (!/^[\w^.\-=]{1,20}$/i.test(trimmed)) {
    return NextResponse.json(
      { error: 'Geçersiz sembol formatı.' },
      { status: 400, headers: { 'Cache-Control': ONBELLEK_YOK } }
    );
  }

  try {

    if (tfParam) {
      const tf = tfParam.toLowerCase() as YahooTimeframe;
      const allowed: YahooTimeframe[] = ['15m', '30m', '1h', '1d', '1wk', '1mo'];
      if (!allowed.includes(tf)) {
        return NextResponse.json(
          { error: 'Geçersiz timeframe parametresi.' },
          { status: 400, headers: { 'Cache-Control': ONBELLEK_YOK } }
        );
      }

      const candles = await fetchOHLCVByTimeframe(trimmed, tf);
      return NextResponse.json({ candles } as { candles: OHLCVCandle[] }, {
        headers: { 'Cache-Control': ohlcvCacheHeader(tf, candles.length === 0, new Date()) },
      });
    }

    const { candles, changePercent, currentPrice } = await fetchOHLCV(trimmed, days);
    return NextResponse.json({ candles, changePercent, currentPrice }, {
      headers: { 'Cache-Control': ohlcvCacheHeader(null, candles.length === 0, new Date()) },
    });
  } catch (err) {
    console.error('[ohlcv] Hata:', err instanceof Error ? err.message : err);
    return NextResponse.json({ candles: [] }, { headers: { 'Cache-Control': ONBELLEK_YOK } });
  }
}
