/**
 * GET /api/dunya-gundemi — herkese açık okuma (spec "Güvenlik yüzeyi"). Çerezsiz anon istemci; RLS + sütun
 * GRANT'i geçerli; sütunlar açıkça listelenir. Dış kaynağa fan-out ve AI yok. Faz 1a: resmi açıklamalar, tazelik,
 * kaynak durumu sayaçları. `hikaye`/`durum` parametreleri Faz 1b içindir; şimdiden doğrulanır (M5).
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { checkRateLimit, getClientIP } from '@/lib/rate-limit'
import { HABER_SUTUNLARI, KOSU_SUTUNLARI, okumaYaniti, RESMI_GUN, type HaberSatiri, type KosuSatiri } from '@/lib/dunya-gundemi/okuma'

export const dynamic = 'force-dynamic'

const Sorgu = z.object({
  hikaye: z.string().uuid().optional(),
  durum: z.enum(['aktif', 'sonuk']).optional(),
})

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const sorgu = Sorgu.safeParse({ hikaye: sp.get('hikaye') ?? undefined, durum: sp.get('durum') ?? undefined })
  if (!sorgu.success) return NextResponse.json({ error: 'Geçersiz parametre.' }, { status: 400 })

  const rl = checkRateLimit(`dunya-gundemi:${getClientIP(req.headers)}`, 60, 60_000)
  if (!rl.allowed) return NextResponse.json({ error: 'Çok fazla istek.' }, { status: 429 })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) return NextResponse.json({ error: 'Veri şu an okunamadı.' }, { status: 503 })
  const sb = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } })

  const simdi = new Date()
  const [haberler, kosular] = await Promise.all([
    sb.from('dunya_haberleri').select(HABER_SUTUNLARI).eq('kaynak_turu', 'resmi')
      .gte('haber_zamani', new Date(simdi.getTime() - RESMI_GUN * 24 * 3600_000).toISOString())
      .order('haber_zamani', { ascending: false }).limit(100),
    sb.from('dunya_kosular').select(KOSU_SUTUNLARI).eq('parca', 'topla')
      .gte('baslangic', new Date(simdi.getTime() - 48 * 3600_000).toISOString())
      .order('baslangic', { ascending: false }).limit(20),
  ])
  if (haberler.error || kosular.error) {
    console.error('[dunya-gundemi] okuma hatası', haberler.error?.code ?? '-', kosular.error?.code ?? '-')
    return NextResponse.json({ error: 'Veri şu an okunamadı.' }, { status: 503 })
  }
  const yanit = okumaYaniti(haberler.data as unknown as HaberSatiri[], kosular.data as unknown as KosuSatiri[], simdi)
  return NextResponse.json(yanit, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=300' } })
}
