/**
 * GET /api/dunya-gundemi — herkese açık okuma (spec "Güvenlik yüzeyi"). Çerezsiz anon istemci; RLS + sütun
 * GRANT'i geçerli; sütunlar açıkça listelenir. Dış kaynağa fan-out ve AI yok. Faz 1a: resmi açıklamalar, tazelik,
 * kaynak durumu sayaçları. `hikaye`/`durum` parametreleri Faz 1b içindir; şimdiden doğrulanır (M5).
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { checkRateLimit, getClientIP } from '@/lib/rate-limit'
import { HABER_SUTUNLARI, KOSU_SUTUNLARI, okumaYaniti, type HaberSatiri, type KosuSatiri } from '@/lib/dunya-gundemi/okuma'
import { RESMI_GUN } from '@/lib/dunya-gundemi/sabitler'
import { KART_HABER_GUN, KART_HABER_SATIR } from '@/lib/dunya-gundemi/sabitler'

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
  const [haberler, kosular, sonVerili, ilkKosu, kartHaber] = await Promise.all([
    sb.from('dunya_haberleri').select(HABER_SUTUNLARI).eq('kaynak_turu', 'resmi')
      .gte('haber_zamani', new Date(simdi.getTime() - RESMI_GUN * 24 * 3600_000).toISOString())
      .order('haber_zamani', { ascending: false }).limit(100),
    sb.from('dunya_kosular').select(KOSU_SUTUNLARI).eq('parca', 'topla')
      .gte('baslangic', new Date(simdi.getTime() - 48 * 3600_000).toISOString())
      .order('baslangic', { ascending: false }).limit(20),
    // Tazelik: son veri alınan koşu, 48 saatlik pencereden bağımsız (uzun kesintide "henüz yok" denmesin).
    sb.from('dunya_kosular').select(KOSU_SUTUNLARI).eq('parca', 'topla').in('durum', ['tam', 'kismi'])
      .eq('kaynak_durumu->>veri_alindi', 'true')
      .order('baslangic', { ascending: false }).limit(1),
    // Faz 1b geçiş ölçümünün başlangıcı: ilk topla koşusu.
    sb.from('dunya_kosular').select('baslangic').eq('parca', 'topla')
      .order('baslangic', { ascending: true }).limit(1),
    // Emtia kartı haberleri: ana listeden (en yeni 60) bağımsız, kesmeden önce süzülsün diye ayrı ve geniş okuma (D6/D12).
    sb.from('dunya_haberleri').select(HABER_SUTUNLARI).eq('kaynak_turu', 'resmi')
      .gte('haber_zamani', new Date(simdi.getTime() - KART_HABER_GUN * 24 * 3600_000).toISOString())
      .order('haber_zamani', { ascending: false }).limit(KART_HABER_SATIR),
  ])
  const hata = haberler.error ?? kosular.error ?? sonVerili.error ?? ilkKosu.error
  if (hata) {
    console.error('[dunya-gundemi] okuma hatası', hata.code ?? '-')
    return NextResponse.json({ error: 'Veri şu an okunamadı.' }, { status: 503 })
  }
  // Kart okuması başarısızsa yalnız kart bölümü "alınamadı" der; ana liste etkilenmez.
  if (kartHaber.error) console.error('[dunya-gundemi] kart haberleri okunamadı', kartHaber.error.code ?? '-')
  const yanit = okumaYaniti(haberler.data as unknown as HaberSatiri[], kosular.data as unknown as KosuSatiri[], simdi, {
    sonVeriliKosu: ((sonVerili.data ?? []) as unknown as KosuSatiri[])[0] ?? null,
    ilkKosuBaslangic: ((ilkKosu.data ?? []) as { baslangic: string }[])[0]?.baslangic ?? null,
    kartSatirlari: kartHaber.error ? null : ((kartHaber.data ?? []) as unknown as HaberSatiri[]),
  })
  return NextResponse.json(yanit, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=300' } })
}
