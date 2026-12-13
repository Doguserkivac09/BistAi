import { NextRequest, NextResponse } from 'next/server';
import { requireCron } from '@/lib/auth/guards';
import { runEvaluateEngine } from '@/lib/evaluate-engine';
import { bistGuard } from '@/lib/bist-guard';

// MAX_BATCH=200 kayıt × sembol başına OHLCV fetch + 300ms gecikme — Vercel
// varsayılanı (15s) ile koşu yarıda kesiliyor, günde ancak ~30-50 kayıt
// işlenebiliyordu ve backlog büyüyordu (BUG-A denetimi, 2026-06-11).
export const maxDuration = 300;

/**
 * Cron endpoint: Sinyal performans değerlendirmesi.
 * GET /api/cron/evaluate
 *
 * Yetki: Authorization: Bearer <CRON_SECRET> (Vercel cron ve elle çağrı; lib/auth/guards.ts requireCron)
 * CRON_SECRET tanımlı değilse uç kapalıdır (503).
 */

export async function GET(request: NextRequest) {
  const red = requireCron(request);
  if (red) return red;

  const guard = bistGuard();
  if (guard) return guard;

  const result = await runEvaluateEngine();

  if (result.error) {
    console.error('[cron/evaluate] Hata:', result.error);
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    updated: result.updated,
    remaining: result.remaining ?? null,
    deadMarked: result.deadMarked ?? 0,
    symbolsProcessed: result.symbolsProcessed ?? 0,
    durationMs: result.durationMs ?? null,
    timestamp: new Date().toISOString(),
  });
}
