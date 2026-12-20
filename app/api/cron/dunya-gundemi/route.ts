/**
 * GET /api/cron/dunya-gundemi?part=topla — Dünya Gündemi kaynak toplama (spec "Akış ve cron", Faz 1a: yalnız topla,
 * AI yok). Yetki: cron (CRON_SECRET, `requireCron` ilk deyim). Service-role yalnız burada, `lib/supabase-admin.ts`
 * üzerinden (G2). Takvim: vercel.json 03/11/19 UTC.
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { requireCron } from '@/lib/auth/guards'
import { supabaseToplaDepo } from '@/lib/dunya-gundemi/depo'
import { toplaCalistir } from '@/lib/dunya-gundemi/topla'
import { createAdminClient } from '@/lib/supabase-admin'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const Sorgu = z.object({ part: z.enum(['topla']) })

export async function GET(req: NextRequest) {
  const red = requireCron(req)
  if (red) return red

  const sorgu = Sorgu.safeParse({ part: req.nextUrl.searchParams.get('part') })
  if (!sorgu.success) return NextResponse.json({ error: 'Geçersiz part.' }, { status: 400 })

  try {
    const sonuc = await toplaCalistir({
      depo: supabaseToplaDepo(createAdminClient(), maxDuration),
      getir: fetch,
      saat: () => performance.now(),
      simdi: () => new Date(),
      // kosuBitir ve yanıt için 5 sn pay
      maxSureMs: maxDuration * 1000 - 5_000,
    })
    const hata = sonuc.durum === 'basarisiz' || sonuc.durum === 'kilit_hatasi'
    return NextResponse.json({ durum: sonuc.durum, kaynakDurumu: sonuc.kaynakDurumu ?? null }, { status: hata ? 500 : 200 })
  } catch (e) {
    console.error('[dunya-gundemi] cron hatası', e instanceof Error ? e.name : 'bilinmeyen')
    return NextResponse.json({ error: 'Koşu başarısız.' }, { status: 500 })
  }
}
