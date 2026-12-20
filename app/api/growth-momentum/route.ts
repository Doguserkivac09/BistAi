/**
 * Büyüme Momentumu okuma API'si — ai_cache'ten precompute edilmiş skorları okur.
 * GET /api/growth-momentum?limit=50 (yalnız BIST)
 * İstek-zamanı fetch YOK; cron'un yazdığı sıralı listeyi döndürür.
 */

export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase-server'
import { getStoredGrowthMomentum } from '@/lib/growth-momentum-runner'

export const revalidate = 1800 // 30 dk

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams
    const limit = Math.min(parseInt(sp.get('limit') || '60'), 250)

    const sb = await createServerClient()
    const store = await getStoredGrowthMomentum(sb, 'BIST')

    return NextResponse.json({
      market: 'BIST',
      updatedAt: store?.scoredAt || null,
      inflationYoy: store?.inflationYoy ?? null,
      count: store?.rows.length ?? 0,
      scores: (store?.rows ?? []).slice(0, limit),
    })
  } catch (error) {
    console.error('[growth-momentum API]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
