import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import { getAllSectors, getSymbolsBySector, SECTORS } from '@/lib/sectors';
import { analyzeSector } from '@/lib/sector-engine';
import { fetchOHLCV } from '@/lib/yahoo';
import { getMacroScore } from '@/lib/macro-service';
import type { SectorId } from '@/lib/sectors';
import type { OHLCVCandle } from '@/types';
import { sektorlerCacheHeader, ONBELLEK_YOK } from '@/lib/cache-headers';
import { sinirliParalel } from '@/lib/havuz';
import { tumSektorlerOkumaKur } from '@/lib/sektorler-okuma';

/**
 * Sektör Momentum API.
 *
 * GET /api/sectors
 *   → Tüm sektörlerin listesi + momentum skorları
 *     + `asOf` (yanıtın üretildiği an), `semboller` (temsilci hisse 5/20/60g getiri + son fiyat),
 *     `eksik` (verisi gelmeyen ya da son mumundan sonra 2'den fazla BIST işlem günü geçmiş semboller).
 *     Sektörler sayfası yalnız bu ucu çağırır (61 ayrı /api/ohlcv yerine).
 *     Gövde paylaşımlı sunucu önbelleğinden gelir (lib/sektorler-okuma.ts); `asOf` hesap anıdır.
 *
 * GET /api/sectors?id=banka
 *   → Tek sektör detaylı analiz
 *
 * GET /api/sectors?list=true
 *   → Sadece sektör listesi (hızlı, veri çekme yok)
 *
 * Rate limit: 20 req/min per IP
 *
 * Phase 5.4
 */

const MAX_REQUESTS = 20;
const WINDOW_MS = 60 * 1000;
/** Yahoo'ya aynı anda en çok bu kadar istek (61 temsilci hisse tek seferde gitmesin). */
const SEKTOR_ESZAMANLILIK = 8;

export async function GET(request: NextRequest) {
  const ip = getClientIP(request.headers);
  const rl = checkRateLimit(`${ip}:sectors`, MAX_REQUESTS, WINDOW_MS);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Çok fazla istek. Lütfen bekleyin.' },
      { status: 429, headers: { 'Cache-Control': ONBELLEK_YOK, 'Retry-After': String(Math.ceil(rl.resetMs / 1000)) } }
    );
  }

  const { searchParams } = request.nextUrl;

  // Sadece sektör listesi (statik, uzun cache)
  if (searchParams.get('list') === 'true') {
    return NextResponse.json(
      { sectors: getAllSectors() },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } },
    );
  }

  // Tek sektör detay
  const sectorId = searchParams.get('id') as SectorId | null;
  if (sectorId && SECTORS[sectorId]) {
    return handleSingleSector(sectorId);
  }

  // Tüm sektörler özet
  return handleAllSectors();
}

async function handleSingleSector(sectorId: SectorId): Promise<NextResponse> {
  try {
    const symbols = getSymbolsBySector(sectorId);
    if (symbols.length === 0) {
      return NextResponse.json({ error: 'Sektörde hisse bulunamadı.' }, { status: 404, headers: { 'Cache-Control': ONBELLEK_YOK } });
    }

    const [sectorData, macroScore] = await Promise.all([
      fetchSectorData(symbols),
      getMacroScore().catch(() => null),
    ]);

    const analysis = analyzeSector(sectorId, sectorData, macroScore);
    return NextResponse.json(
      analysis,
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bilinmeyen hata';
    console.error(`[api/sectors] Hata (${sectorId}):`, message);
    return NextResponse.json({ error: message }, { status: 500, headers: { 'Cache-Control': ONBELLEK_YOK } });
  }
}

/** Paylaşımlı sunucu önbellekli okuma yolu (modül düzeyinde bir kez kurulur). */
const tumSektorlerOkuma = tumSektorlerOkumaKur(fetchSectorData);

async function handleAllSectors(): Promise<NextResponse> {
  try {
    const govde = await tumSektorlerOkuma();
    return NextResponse.json(govde, {
      headers: {
        'Cache-Control': sektorlerCacheHeader(Object.keys(govde.semboller).length > 0, govde.eksik.length > 0, new Date(govde.asOf)),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Bilinmeyen hata';
    console.error('[api/sectors] Hata:', message);
    return NextResponse.json({ error: message }, { status: 500, headers: { 'Cache-Control': ONBELLEK_YOK } });
  }
}

// ── Yardımcı ────────────────────────────────────────────────────────

async function fetchSectorData(
  symbols: string[]
): Promise<Record<string, OHLCVCandle[]>> {
  const results = await sinirliParalel(symbols, SEKTOR_ESZAMANLILIK, async (s) => {
    // 60 işlem günü için en az ~90 takvim günü gerek; 120 güvenli (B1 fix)
    const { candles: data } = await fetchOHLCV(s, 120);
    return { symbol: s, data };
  });

  const out: Record<string, OHLCVCandle[]> = {};
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value.data.length > 0) {
      out[r.value.symbol] = r.value.data;
    }
  }
  return out;
}
