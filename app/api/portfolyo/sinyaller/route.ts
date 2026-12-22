/**
 * Portföydeki hisseler için aktif sinyaller.
 * GET /api/portfolyo/sinyaller?semboller=THYAO,GARAN,ASELS
 * Yanıt: { sinyaller: Record<sembol, { type, direction, severity }[]>, kapsamDisi, alinamadi, sinirDisi }
 *  - Biçime (`SEMBOL_BICIMI`) uymayan girdi yanıta yansıtılmadan düşer.
 *  - sinirDisi:  tekrar ayıklandıktan sonra ilk 20'yi aşanlar — hiç istenmedi
 *  - kapsamDisi: sembol evreninde değil, dış çağrı yapılmadı
 *  - alinamadi:  Yahoo verisi alınamadı (hata ya da boş mum) — "sinyal yok" ile karışmaz (İ3)
 * Hız sınırı 10/dk/IP (örnek başına), spec 2026-12-22-hiz-siniri-g5.
 */

import { NextRequest, NextResponse } from 'next/server';
import { fetchOHLCV } from '@/lib/yahoo';
import { detectAllSignals } from '@/lib/signals';
import { checkRateLimit, getClientIP, hizSiniriYaniti } from '@/lib/rate-limit';
import { bistSembolu } from '@/lib/sembol-evreni';
import type { PortfolyoSinyalYaniti, SinyalOzeti } from '@/lib/portfolyo-sinyal';

const EN_COK = 20;
/** Yansıtılabilir girdi biçimi (büyük harfe çevrildikten sonra). */
const SEMBOL_BICIMI = /^[A-Z0-9.]{1,12}$/;

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`${getClientIP(request.headers)}:portfolyo-sinyaller`, 10, 60_000);
  if (!rl.allowed) return hizSiniriYaniti(rl);

  const out: PortfolyoSinyalYaniti = { sinyaller: {}, kapsamDisi: [], alinamadi: [], sinirDisi: [] };
  const param = request.nextUrl.searchParams.get('semboller');
  if (!param) return NextResponse.json(out);

  const tekil = Array.from(new Set(
    param.split(',').map((s) => s.trim().toUpperCase()).filter((s) => SEMBOL_BICIMI.test(s)),
  ));
  out.sinirDisi = tekil.slice(EN_COK);

  const semboller: string[] = [];
  for (const s of tekil.slice(0, EN_COK)) {
    const b = bistSembolu(s);
    if (!b) out.kapsamDisi.push(s);
    else if (!semboller.includes(b)) semboller.push(b); // THYAO ve THYAO.IS tek istek
  }

  const results = await Promise.allSettled(
    semboller.map(async (sembol) => {
      const { candles } = await fetchOHLCV(sembol, 90);
      if (candles.length === 0) return { sembol, signals: null };
      const signals: SinyalOzeti[] = detectAllSignals(sembol, candles).map((s) => ({
        type:      s.type,
        direction: s.direction,
        severity:  s.severity,
      }));
      return { sembol, signals };
    })
  );

  results.forEach((r, i) => {
    const sembol = semboller[i]!;
    if (r.status === 'fulfilled' && r.value.signals) {
      out.sinyaller[sembol] = r.value.signals;
    } else {
      if (r.status === 'rejected') {
        console.error(`[portfolyo/sinyaller] ${sembol}:`, r.reason instanceof Error ? r.reason.message : r.reason);
      }
      out.alinamadi.push(sembol);
    }
  });

  return NextResponse.json(out);
}
