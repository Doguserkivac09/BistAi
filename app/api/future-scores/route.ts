export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase-server'
import { getBistSymbolsByTheme, isBistFutureTheme } from '@/lib/bist-future-themes'

export const revalidate = 3600 // 1 hour cache

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const tema = searchParams.get('tema') || ''
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 100)
    const sort = searchParams.get('sort') || 'desc' // desc = highest score first

    const sb = await createServerClient()
    // Yalnız BIST (ABD evreni 2026-12'de kaldırıldı; DB'deki eski ABD satırları dönmez)
    let query = sb.from('future_scores').select('*').eq('market', 'BIST')

    // Tema filtresi
    if (tema) {
      const symbols: string[] = isBistFutureTheme(tema) ? getBistSymbolsByTheme(tema) : []
      // Geçerli tema ama sembol yoksa boş sonuç döndür (yanlış tüm-liste değil)
      query = query.in('sembol', symbols.length ? symbols : ['__none__'])
    }

    query = query
      .order('score', { ascending: sort === 'asc' })
      .limit(limit)

    const { data, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      tema: tema || 'Tüm Temalar',
      market: 'BIST',
      count: data?.length || 0,
      scores: data || [],
    })
  } catch (error) {
    console.error('[future-scores API]', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
