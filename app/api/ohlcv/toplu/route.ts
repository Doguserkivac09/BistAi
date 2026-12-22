/**
 * GET /api/ohlcv/toplu?semboller=A,B,… — birden çok sembolün son ~30 günlük kapanışı
 * (spec docs/specs/2026-12-22-portfoy-hizi.md rev.2 A). Oturumsuz: herkese açık piyasa verisi.
 *
 * - Sunucu listeyi kanonik biçime getirir (büyük harf, tekrarsız, sıralı); 400 yalnız biçim hatası,
 *   boş liste ya da 25'ten fazla sembol.
 * - Evren dışı semboller 400 değil: `evren_disi`'da döner, Yahoo'ya gidilmez (istemci tekil uca düşer).
 * - Ayrı hız sınırı kovası `ohlcv-toplu:${ip}` (20/dk); Yahoo'ya aynı anda en çok 8 istek.
 * - Bir sembolün hatası diğerlerini düşürmez → `alinamadi`. Fiyat uydurulmaz.
 * - CDN: hepsi alınamadı → no-store; kısmi → kısa (swr yok); tam → seans kuralı.
 * Sembol listesi URL'de (CDN anahtarı/log) — herkese açık veri, spec'te kabul edildi.
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { fetchOHLCV } from '@/lib/yahoo';
import { checkRateLimit, getClientIP, hizSiniriYaniti } from '@/lib/rate-limit';
import { ohlcvCacheHeader, EKSIK_ONBELLEK, ONBELLEK_YOK } from '@/lib/cache-headers';
import { bistSembolu } from '@/lib/sembol-evreni';
import { sinirliParalel } from '@/lib/havuz';
import { kanonikSemboller, mumlardanKapanis, TOPLU_EN_COK, type KapanisNoktasi } from '@/lib/toplu-kapanis';

const RL_SINIRI = 20;
const RL_PENCERE_MS = 60_000;
const YAHOO_ESZAMANLI = 8;
const GUN = 30;

const Sorgu = z
  .string()
  .max(TOPLU_EN_COK * 16)
  .transform((ham) => kanonikSemboller(ham.split(',')))
  .pipe(z.array(z.string().regex(/^[A-Z0-9]{1,12}$/)).min(1).max(TOPLU_EN_COK));

function hata(mesaj: string) {
  return NextResponse.json({ error: mesaj }, { status: 400, headers: { 'Cache-Control': ONBELLEK_YOK } });
}

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`ohlcv-toplu:${getClientIP(request.headers)}`, RL_SINIRI, RL_PENCERE_MS);
  if (!rl.allowed) return hizSiniriYaniti(rl);

  const sorgu = Sorgu.safeParse(request.nextUrl.searchParams.get('semboller') ?? '');
  if (!sorgu.success) return hata(`Geçersiz sembol listesi (1-${TOPLU_EN_COK} sembol, virgülle ayrılmış).`);

  const istenen = sorgu.data;
  const gecerli = istenen.filter((s) => bistSembolu(s) === s);
  const evren_disi = istenen.filter((s) => bistSembolu(s) !== s);

  const sonuclar = await sinirliParalel(gecerli, YAHOO_ESZAMANLI, (s) => fetchOHLCV(s, GUN));

  const seriler: Record<string, KapanisNoktasi[]> = {};
  const sonTarih: Record<string, string> = {};
  const alinamadi: string[] = [];
  sonuclar.forEach((r, i) => {
    const s = gecerli[i]!;
    if (r.status === 'rejected') {
      console.error('[ohlcv-toplu] Yahoo hatası', s, r.reason instanceof Error ? r.reason.message : r.reason);
      alinamadi.push(s);
      return;
    }
    const seri = mumlardanKapanis(r.value.candles);
    if (seri.length === 0) {
      alinamadi.push(s);
      return;
    }
    seriler[s] = seri;
    sonTarih[s] = seri[seri.length - 1]!.tarih;
  });

  const simdi = new Date();
  const cacheControl =
    Object.keys(seriler).length === 0
      ? ONBELLEK_YOK
      : alinamadi.length > 0 || evren_disi.length > 0
        ? EKSIK_ONBELLEK
        : ohlcvCacheHeader(null, false, simdi);

  return NextResponse.json(
    { seriler, sonTarih, alindi: simdi.toISOString(), alinamadi, evren_disi },
    { headers: { 'Cache-Control': cacheControl } },
  );
}
