/**
 * Bugün toplayıcı API'si (K1 Faz 2; tek tüketici `components/new/BugunScreen.tsx`).
 * GET /api/bugun
 *
 * Ekranın kamuya açık bloklarını TEK istekte döndürür: öne çıkan gözlemler, hacmi olağan dışı
 * artanlar, en çok işlem görenler, sektörlerin günlük ortancası, günün özeti (cümle parçaları),
 * yaklaşan bilançolar, verinin günü (`veriGunu`, son mum — tarama günü değil, D37), `veriBayat` (Faz A0) ve
 * artıda/ekside/yatay sayısı (`breadth`, Faz A1: yalnız son mumu `veriGunu` olan satırlar; okunamazsa `null`).
 * Okunmayan alanlar (döviz/altın, BIST 30, endeks serisi) 2026-12 denetiminde kaldırıldı (M7).
 * Kişisel bloklar (portföy, takip listesi) oturum gerektirdiği için AYRI kalır.
 *
 * Hata ≠ boş (M4): tarama okunamazsa 503; bilanço verisi okunamazsa `earnings: null` +
 * `earningsDurum: 'hata'`, kayıt yok/süresi dolmuşsa `[]` + `'hazirlanmadi'`. `hacimOlcumu` yarım gün
 * ya da ölçülemeyen hacim katını boş listeden ayırır (D38).
 *
 * ⚠️ HÜKÜM ÜRETMEZ — bkz. `lib/bugun-ozet.ts` başlığı.
 *
 * ⚠️ BİLİNÇLİ OLARAK YOK: "Yabancı takas hareketi". Handoff bu bloğu içeriyor ama
 * ücretsiz, makine-okunur bir kaynağı yok (2026-09-12 ölçüldü: İş Yatırım günlük
 * yabancı oranları evrenin yalnız %2'si, KAP bot korumalı, kurum bazlı takas
 * ücretli — CLAUDE.md "Kaynak fizibilitesi"). Mock sayıyla doldurulmaz.
 */

import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { buildOzet, buildEarnings, breadthHesapla, veriGunuCoz, veriBayatMi, taramaDurumu, hacimOlcumu, type ScanRow, type TemsilciMum } from '@/lib/bugun-ozet';
import { summaryParcalari } from '@/lib/ozet-cumlesi/bugun';
import { kapanisDurumu, sonIslemGunu } from '@/lib/portfoy-ozet';
import { fetchCommodityQuote } from '@/lib/commodity';
import { fundamentalsOku } from '@/lib/firsatlar-fundamentals-runner';

export const dynamic = 'force-dynamic';

/** Verinin gününü okumak için temsilci likit sembol (son mumun tarihi). */
const TEMSILCI = 'THYAO';

function createAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

/** Temsilci satırın son mumu (tarih + hacim) ve tarama anı; `veriGunuCoz` kabul koşullarını uygular. */
function temsilciMum(satir: { candles_json?: unknown; scanned_at?: unknown } | undefined): TemsilciMum | null {
  if (!satir || !Array.isArray(satir.candles_json) || satir.candles_json.length === 0) return null;
  const son = satir.candles_json[satir.candles_json.length - 1] as { date?: unknown; volume?: unknown };
  return {
    tarih: typeof son?.date === 'string' ? son.date : null,
    hacim: typeof son?.volume === 'number' ? son.volume : null,
    scannedAt: typeof satir.scanned_at === 'string' ? satir.scanned_at : null,
  };
}

export async function GET() {
  const sb = createAdmin();

  const [scan, temsilci, xu100, fund, sonMumlar] = await Promise.all([
    sb.from('scan_cache')
      .select('sembol, change_percent, last_close, last_volume, rel_vol5, pct_from_52w_high, sector, scanned_at')
      .or('market.eq.BIST,market.is.null')
      .limit(2000),
    sb.from('scan_cache').select('candles_json, scanned_at').eq('sembol', TEMSILCI).or('market.eq.BIST,market.is.null').limit(1),
    fetchCommodityQuote('XU100.IS', 'BIST 100', '').catch(() => null),
    fundamentalsOku(sb),
    // Faz A1 breadth: satır başına yalnız son mumun günü (PostgREST JSON yolu; candles_json'un tamamı taşınmaz).
    // Ayrı sorgu: hata yalnız breadth'i düşürür (null → ekranda "alınamadı"), tarama yanıtını değil. postgrest-js'in
    // tip ayrıştırıcısı negatif diziniyi tanımıyor (yalnız tip); sunucu yanıtı aşağıda alan alan doğrulanır.
    sb.from('scan_cache')
      .select('change_percent, son_mum:candles_json->-1->>date')
      .or('market.eq.BIST,market.is.null')
      .limit(2000),
  ]);

  if (scan.error) {
    console.error('[api/bugun] scan_cache okunamadı', scan.error.message);
    return NextResponse.json({ error: 'Piyasa taraması şu an okunamadı.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  type Row = {
    sembol: string; change_percent: number | null; last_close: number | null; last_volume: number | null;
    rel_vol5: number | null; pct_from_52w_high: number | null; sector: string | null; scanned_at: string | null;
  };
  const raw = (scan.data ?? []) as Row[];
  const rows: ScanRow[] = raw.map((x) => ({
    sembol: x.sembol,
    changePercent: x.change_percent,
    lastClose: x.last_close,
    lastVolume: x.last_volume,
    relVol5: x.rel_vol5,
    pct52wHigh: x.pct_from_52w_high,
    sector: x.sector,
  }));
  const asOf = raw.reduce<string | null>((m, x) => (x.scanned_at && (!m || x.scanned_at > m) ? x.scanned_at : m), null);
  // Temsilci okunamazsa tarama anından türetilir (veriGunuCoz → 'tahmin'); hata ekranı düşürmez.
  if (temsilci.error) console.error('[api/bugun] temsilci mum okunamadı', temsilci.error.message);
  const { gun: veriGunu, kaynak: veriGunuKaynak } = veriGunuCoz(temsilciMum(temsilci.data?.[0] as { candles_json?: unknown; scanned_at?: unknown } | undefined), asOf);

  const ozet = buildOzet(rows);
  if (sonMumlar.error) console.error('[api/bugun] son mum günleri okunamadı', sonMumlar.error.message);
  const breadth = sonMumlar.error
    ? null
    : breadthHesapla(
      ((sonMumlar.data ?? []) as unknown as { change_percent: unknown; son_mum: unknown }[]).map((x) => ({
        changePercent: typeof x.change_percent === 'number' ? x.change_percent : null,
        sonMum: typeof x.son_mum === 'string' ? x.son_mum : null,
      })),
      veriGunu,
    );
  const an = new Date();
  const taramaAni = asOf ? new Date(asOf) : null;
  const summaryParts = summaryParcalari(
    ozet,
    xu100 ? { chg: xu100.change1d, tarih: xu100.asOfDate ?? null } : null,
    {
      veriGunu,
      taramaDurumu: taramaDurumu(asOf, veriGunu),
      taramaSaati: taramaAni
        ? taramaAni.toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' })
        : null,
      kapanis: kapanisDurumu(an),
      sonIslemGunu: sonIslemGunu(an),
    },
  );

  return NextResponse.json(
    {
      asOf,
      veriGunu,
      // A0 DÜZELT: 'mum' = temsilci son mumdan doğrulandı; 'tahmin' = tarama anından türetildi (bayatlık ölçülemez).
      veriGunuKaynak,
      // Faz A0 (İ2): veriGunu, tarama anında beklenen son işlem gününden eskiyse true; ekran "bayat" yazar.
      veriBayat: veriBayatMi(veriGunu, asOf),
      // Faz A1: yalnız son mumu veriGunu olan satırlar; `disarida` sayılmayanlar. null = okunamadı / veri günü yok.
      breadth,
      highlights: ozet.highlights,
      hacimliler: ozet.hacimliler,
      // D38: yarım günde / relVol5 hiç yoksa liste boşluğu ölçüm sonucu değildir.
      hacimOlcumu: hacimOlcumu(rows, veriGunu),
      traded: ozet.traded,
      sectors: ozet.sectors,
      summary: summaryParts.length ? summaryParts.join(' ') : null,
      summaryParts,
      // M4: okuma hatası → null + 'hata'; kayıt yok/süresi dolmuş → [] + 'hazirlanmadi'.
      earnings: fund.durum === 'hazir' ? buildEarnings(fund.veri.items ?? {}) : fund.durum === 'yok' ? [] : null,
      earningsDurum: fund.durum === 'hazir' ? 'hazir' : fund.durum === 'yok' ? 'hazirlanmadi' : 'hata',
    },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=300' } },
  );
}
