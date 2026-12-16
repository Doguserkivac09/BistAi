/**
 * Cron: Tarayıcı sinyallerinin sonucunu ölçer.
 * GET /api/cron/scanner-evaluate
 *
 * `scanner_signals` tablosundaki değerlendirilmemiş sinyalleri alır, sinyal
 * barından SONRAKİ mumlarla çift bariyer testi uygular (hedef mi stop mu önce)
 * ve sonuç kolonlarını doldurur. Sonrasında /api/scanner-stats sıralama üretir.
 *
 * Yetki: Authorization: Bearer <CRON_SECRET> (Vercel cron ve elle çağrı; lib/auth/guards.ts requireCron)
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireCron } from '@/lib/auth/guards';
import { runScannerEvaluate } from '@/lib/scanner-evaluate';

// Sembol başına Yahoo fetch + gecikme — varsayılan 15s yetmez.
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const red = requireCron(request);
  if (red) return red;

  const result = await runScannerEvaluate();

  if (result.error) {
    console.error('[cron/scanner-evaluate] Hata:', result.error);
    return NextResponse.json({ ok: false, ...result }, { status: 500 });
  }

  return NextResponse.json(
    { ok: true, ...result },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
