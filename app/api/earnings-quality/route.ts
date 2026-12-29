/**
 * Kâr Kalitesi API (Bilanço Öngörü B1).
 * GET /api/earnings-quality?symbol=ASELS
 *
 * İş Yatırım çeyreklik tablolarını çeker → standalone çeyreklere çevirir →
 * computeEarningsQuality ile "gerçekten kâr ediyor mu?" analizini döner.
 * ai_cache per-sembol (3 gün TTL — mali tablolar çeyreklik değişir, İş Yatırım'ı yorma).
 * Auth: gerekmez (public). Lisans: türetilmiş analiz döner, ham tablo DEĞİL.
 * Hız sınırı 20/dk/IP (örnek başına); evren kontrolü ai_cache okumasından önce — evren dışı
 * sembol için ne ai_cache okunur ne yazılır (spec 2026-12-22-hiz-siniri-g5).
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { fetchIsyFinancials, toStandaloneQuarters, recentQuarterRefs } from '@/lib/isyatirim-financials';
import { computeEarningsQuality } from '@/lib/earnings-quality-engine';
import { ceyrekKarOzeti } from '@/lib/hisse/ceyrek-kar';
import { tufeOlgusu } from '@/lib/hisse/tufe';
import { fetchTurkeyInflation } from '@/lib/turkey-macro';
import { checkRateLimit, getClientIP, hizSiniriYaniti } from '@/lib/rate-limit';
import { bistSembolu, evrenDisiYaniti } from '@/lib/sembol-evreni';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const TTL_MS = 3 * 24 * 60 * 60 * 1000;

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) : null;
}

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(`${getClientIP(req.headers)}:earnings-quality`, 20, 60_000);
  if (!rl.allowed) return hizSiniriYaniti(rl);

  const ham = req.nextUrl.searchParams.get('symbol');
  if (!ham?.trim()) return NextResponse.json({ error: 'symbol gerekli' }, { status: 400 });
  const sembol = bistSembolu(ham);
  if (!sembol) return evrenDisiYaniti();
  const sb = admin();
  const cacheKey = `earnings-quality:${sembol}`;

  // 1) Cache
  if (sb) {
    const { data } = await sb.from('ai_cache').select('explanation').eq('cache_key', cacheKey).gt('expires_at', new Date().toISOString()).maybeSingle();
    if (data?.explanation) {
      try { return NextResponse.json({ ...JSON.parse(data.explanation), cached: true }); } catch { /* düş */ }
    }
  }

  try {
    // 2) İş Yatırım — son 8 çeyrek (raporlama gecikmesi payı; yıllık kıyas için en az 5 gerekir)
    const now = new Date();
    const m = now.getUTCMonth();
    const nowQ = (m < 3 ? 1 : m < 6 ? 2 : m < 9 ? 3 : 4) as 1 | 2 | 3 | 4;
    const refs = recentQuarterRefs(now.getUTCFullYear(), nowQ, 8);
    const { isBank, periods } = await fetchIsyFinancials(sembol, refs);

    // 3) Yıllık TÜFE: motora oran (TMS-29 tahmini), yanıta tarih + kaynaklı olgu (Hisse Detay: nominal yıllık
    // değişimin yanında; reel yüzde hesaplanmaz). Sabit yedek değer olgu sayılmaz (`tufeOlgusu` → null).
    let inflationRate: number | undefined;
    let inflation: ReturnType<typeof tufeOlgusu> = null;
    try {
      const infl = await fetchTurkeyInflation();
      if (infl?.value) inflationRate = infl.value / 100;
      inflation = tufeOlgusu(infl);
    } catch (e) {
      console.warn(`[earnings-quality] TÜFE okunamadı:`, e instanceof Error ? e.message : e);
    }

    if (isBank) {
      const payload = { applicable: false, reason: 'bank', verdict: 'belirsiz', inflation, notes: ['Banka/finans — kâr kalitesi motoru sanayi/UFRS içindir (banka analizi ayrı faz).'] };
      return NextResponse.json(payload);
    }

    // Standalone çeyrekler → henüz açıklanmamış (hasılat null) olanları düş
    const quarters = toStandaloneQuarters(periods).filter((q) => q.fields.revenue != null);
    if (quarters.length === 0) {
      return NextResponse.json({ applicable: false, reason: 'no-data', verdict: 'belirsiz', inflation, notes: ['İş Yatırım\'da çeyreklik mali tablo bulunamadı.'] });
    }

    const result = computeEarningsQuality(quarters, { inflationRate });
    // Hisse Detay: yalnız son çeyrek net kârı + geçen yılın aynı çeyreğine göre oran ya da olgu (veri minimizasyonu).
    // Ham çeyrek serisi dışa verilmez — `lib/isyatirim-financials.ts` lisans kuralı (ham tablo değil türetilmiş değer).
    const quarterNetIncome = ceyrekKarOzeti(quarters.map((q) => ({ label: q.label, netIncome: q.fields.netIncome ?? null })));
    const payload = { ...result, sembol, lastQuarter: quarters[quarters.length - 1]!.label, quarterNetIncome, inflation, updatedAt: new Date().toISOString() };

    // 4) Cache yaz
    if (sb) {
      await sb.from('ai_cache').upsert({
        cache_key: cacheKey, explanation: JSON.stringify(payload), version: 1, hit_count: 0,
        expires_at: new Date(Date.now() + TTL_MS).toISOString(),
      }, { onConflict: 'cache_key' });
    }

    return NextResponse.json(payload, { headers: { 'Cache-Control': 'public, s-maxage=43200, stale-while-revalidate=3600' } });
  } catch (err) {
    // G4: iç ayrıntı yalnız sunucu loguna; gövdede sabit metin.
    console.error(`[earnings-quality] ${sembol}:`, err instanceof Error ? err.message : err);
    return NextResponse.json({ applicable: false, reason: 'error', notes: ['İş Yatırım verisi alınamadı.'] }, { status: 200 });
  }
}
