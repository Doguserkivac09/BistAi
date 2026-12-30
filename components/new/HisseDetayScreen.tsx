'use client';

/**
 * Hisse Detay — K2 (docs/specs/2026-12-29-k2-hisse-detay.md; referans docs/tasarim/2026-12-k2/referans-hisse.png).
 * Sıra: başlık (geri · takip yıldızı · paylaş · logo (yoksa harf dairesi, `k2/SembolLogosu`) + sembol + ad · BIST 100 rozeti · fiyat ·
 * değişim · gecikme/tarih) → hap sekmeler (Genel · Finansal · Takas · Teknik · Haberler) → sekme içeriği.
 * Bu dosya orkestratör: başlık, sekme seçimi, takip listesi, temel veri okuması, eylemler. Parçalar
 * `components/new/hisse/*`, saf hesaplar `lib/hisse/*`, veri kancası `hisse/useHisseVerisi.ts`.
 *
 * İ1: AI Sinyal kartı (Pozitif/Zayıf/Riskli, güven %, hedef), "en güvenilir sinyal" oranı, teknik skor
 * yıldızları, zaman dilimi etiketleri, Temel "GÜÇLÜ AL", sektör "ucuz/pahalı" etiketi ve mum renginden
 * "alıcı %" baskısı kaldırıldı (dürüstlük envanteri Hisse Detay satırları). Yerine kural tabanlı özet.
 * Rakamlar yalnız gerçek veriden; fiyatın tarihi/gecikmesi `fiyatYasiSatiri` (D35); hata ≠ boş (M4).
 * Kök `k2 dark`: K2 token'ları + gömülü eski bileşenler (haber etkisi, alarm, aracı kurum) koyu temada.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Share, Star } from 'lucide-react';
import { toast } from 'sonner';
import type { YahooFundamentals } from '@/lib/yahoo-fundamentals';
import { addToWatchlist, removeFromWatchlist } from '@/app/hisse/[sembol]/actions';
import { BrokerLinkButton } from '@/components/BrokerLinkButton';
import { PriceAlertButton } from '@/components/PriceAlertButton';
import { GelismisAiAnaliz } from '@/components/GelismisAiAnaliz';
import YasalFeragat from '@/components/new/YasalFeragat';
import { bistDisiVeriYok, hisseBaslikEylemleri, KAPSAM_DISI_METNI } from '@/lib/hisse-kapsam';
import { LISTE_DISI_METNI } from '@/lib/sembol-evreni';
import { panelYanitiOku, TEMEL_VERI_ALINAMADI } from '@/lib/panel-yaniti';
import { fiyatYasiSatiri } from '@/lib/portfoy-ozet';
import { endeksOzeti } from '@/lib/piyasa/endeks';
import { grafikSerisi, HISSE_ARALIKLARI, type HisseAraligi } from '@/lib/hisse/aralik';
import { endeksTarihNotu, gunlukOzet } from '@/lib/hisse/gunluk';
import { gecmisSeviyeler } from '@/lib/hisse/teknik';
import { hisseOzeti, ozetSeviyesi, fkGirdisi } from '@/lib/hisse/ozet';
import { fiyatMetni, tlFarkMetni, yonOku, yonSinifi, yuzdeIsaretli } from '@/lib/hisse/bicim';
import { useHisseVerisi } from '@/components/new/hisse/useHisseVerisi';
import { SembolLogosu } from '@/components/new/k2/SembolLogosu';
import { HisseSekmeleri, type HisseSekmesi } from '@/components/new/hisse/HisseSekmeleri';
import { GenelSekmesi } from '@/components/new/hisse/GenelSekmesi';
import { FinansalSekmesi } from '@/components/new/hisse/FinansalSekmesi';
import { TakasSekmesi } from '@/components/new/hisse/TakasSekmesi';
import { TeknikSekmesi } from '@/components/new/hisse/TeknikSekmesi';
import { HaberlerSekmesi } from '@/components/new/hisse/HaberlerSekmesi';
import { PortfoyeEkleModal } from '@/components/new/hisse/PortfoyeEkleModal';
import { DurumKarti } from '@/components/new/k2/ortak';

interface HisseDetayScreenProps {
  sembol: string;
  isInWatchlist: boolean;
  /** Sayfa hâlâ geçiriyor; K2 ekranı kayıtlı sinyal türlerini göstermez. */
  savedSignalTypes?: string[];
}

export function HisseDetayScreen({ sembol, isInWatchlist }: HisseDetayScreenProps) {
  const router = useRouter();
  const [tab, setTab] = useState<HisseSekmesi>('genel');
  const [aralik, setAralik] = useState<HisseAraligi>('1G');
  const { gunluk, grafikMum, endeks, analiz: analizOkuma, mtf, peer, kar } = useHisseVerisi(sembol, aralik);

  // Gelişmiş AI raporu (LLM, premium) — tercih localStorage'da; varsayılan kapalı.
  const [advanced, setAdvanced] = useState(false);
  useEffect(() => { try { setAdvanced(localStorage.getItem('ie-hisse-advanced') === '1'); } catch { /* localStorage kapalı: varsayılan kapalı */ } }, []);
  const setMode = useCallback((v: boolean) => { setAdvanced(v); try { localStorage.setItem('ie-hisse-advanced', v ? '1' : '0'); } catch { /* localStorage kapalı: tercih yalnız bu oturumda */ } }, []);

  const [watching, setWatching] = useState(isInWatchlist);
  // Sayfa açıldığında izlemedeyse true; yalnız true'ya kilitlenir (BIST dışı sembolde yıldız = çıkarma yolu, aynı oturumda geri eklenebilir)
  const [izlemedeyken, setIzlemedeyken] = useState(isInWatchlist);
  useEffect(() => { if (watching) setIzlemedeyken(true); }, [watching]);
  const [watchBusy, setWatchBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [fund, setFund] = useState<YahooFundamentals | null>(null);
  /** Temel veri alanının yerine tek satır: liste dışı ya da alınamadı (İ3). */
  const [fundSorun, setFundSorun] = useState<'evren_disi' | 'hata' | null>(null);
  const [fundBitti, setFundBitti] = useState(false);

  // Temel veriler (Yahoo) — piyasa değeri, F/K, PD/DD, temettü, 52 hafta, kâr değişimi
  useEffect(() => {
    let cancelled = false;
    setFundBitti(false);
    fetch(`/api/fundamentals/${encodeURIComponent(sembol)}`)
      .then((r) => panelYanitiOku<YahooFundamentals>(r))
      .then((d) => {
        if (cancelled) return;
        setFund(d.tur === 'tamam' ? d.veri : null);
        setFundSorun(d.tur === 'evren_disi' || d.tur === 'hata' ? d.tur : null);
        setFundBitti(true);
      })
      .catch((err) => {
        console.warn('[HisseDetay] temel veri isteği başarısız:', err instanceof Error ? err.message : err);
        if (!cancelled) { setFund(null); setFundSorun('hata'); setFundBitti(true); }
      });
    return () => { cancelled = true; };
  }, [sembol]);

  const toggleWatch = useCallback(async () => {
    setWatchBusy(true);
    try {
      if (watching) { await removeFromWatchlist(sembol); setWatching(false); toast.success(`${sembol} izleme listesinden çıkarıldı`); }
      else { await addToWatchlist(sembol); setWatching(true); toast.success(`${sembol} izleme listesine eklendi`); }
    } catch (err) {
      console.warn('[HisseDetay] izleme listesi işlemi başarısız:', err instanceof Error ? err.message : err);
      toast.error('İşlem başarısız oldu');
    } finally { setWatchBusy(false); }
  }, [sembol, watching]);

  const paylas = useCallback(async () => {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title: `${sembol} · BistAI`, url }); return; }
      await navigator.clipboard.writeText(url);
      toast.success('Bağlantı kopyalandı');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return; // kullanıcı paylaşım penceresini kapattı
      console.warn('[HisseDetay] paylaşım başarısız:', err instanceof Error ? err.message : err);
      toast.error('Bağlantı paylaşılamadı');
    }
  }, [sembol]);

  // Verinin alındığı an: gecikme etiketi ve "seans sürüyor" kararı buna göre (sabit saat yazılmaz).
  const an = useMemo(() => new Date(), [gunluk]);
  const gun = useMemo(() => gunlukOzet(gunluk.mumlar, an), [gunluk.mumlar, an]);
  const endeksOz = useMemo(() => endeksOzeti(endeks.mumlar), [endeks.mumlar]);
  const endeksDegisim = endeksOz.chg;
  const seri = useMemo(() => grafikSerisi(grafikMum.mumlar, aralik), [grafikMum.mumlar, aralik]);
  const seviyeler = useMemo(() => gecmisSeviyeler(gunluk.mumlar).seviyeler, [gunluk.mumlar]);
  const endeksTarihi = endeksTarihNotu(endeksOz.asOfDate, gun.tarih);
  const fiyatYasi = gun.tarih ? fiyatYasiSatiri(an.toISOString(), gun.tarih) : null;
  // 1G grafik rengi başlıktaki değişimle aynı tabandan: gün içi seri başlığın günüyse önceki işlem günü kapanışı.
  const grafikTaban = aralik === '1G' && seri.gun != null && seri.gun === gun.tarih ? gun.onceki : null;

  // BIST dışı sembol + veri yok → Genel/Finansal/Teknik yerine kapsam mesajı; Haberler'de haberlerin üstünde ("— ₺" gösterilmez; Kabul 16)
  const kapsamDisi = bistDisiVeriYok({
    sembol,
    yukleniyor: gunluk.durum === 'yukleniyor',
    mumSayisi: gunluk.mumlar.length + grafikMum.mumlar.length,
    fiyat: gun.fiyat,
  });
  // BIST dışı sayfada yeni alarm/portföy kaydı ve kısa ad satırı yok; izleme yıldızı yalnız açılışta izlemedeyse (kullanıcı kararı 2026-12-14)
  const eylemler = hisseBaslikEylemleri(kapsamDisi, izlemedeyken);

  const ozet = useMemo(
    () =>
      hisseOzeti({
        // Kâr cümlesi yalnız İş Yatırım kümülatif tablolarından türetilen çeyrek özetinden (çeyrek etiketli); Yahoo'nun etiketsiz büyümesi kullanılmaz.
        kar: kar.durum === 'tamam' && kar.ceyrekKar ? { etiket: kar.ceyrekKar.etiket, yillik: kar.ceyrekKar.yillik, tufe: kar.tufe ?? null } : null,
        fiyatDurumu: gun.fiyatDurumu,
        gunluk: { chg: gun.chg, hacimKati5: gun.hacimKati5, tarih: gun.tarih },
        fiyat: gun.fiyat,
        hafta52: { dusuk: fund?.week52Low ?? null, yuksek: fund?.week52High ?? null },
        // F/K ve ortanca aynı kaynaktan (sektör değerleme cron'u); yalnız ≥ 5 emsalde.
        fk: fkGirdisi(peer),
        seviye: ozetSeviyesi(seviyeler, gun.fiyat),
      }),
    [fund, gun, peer, seviyeler, kar],
  );
  // Kısa ad: hisse-analiz, yoksa temel veri; ikisi de okunamadıysa "alınamadı" (hata ≠ boş).
  const analiz = { shortName: analizOkuma.veri?.shortName ?? fund?.shortName ?? (analizOkuma.durum === 'hata' && fundBitti ? 'şirket adı alınamadı' : undefined) };
  const fundMesaji = fundSorun === 'evren_disi' ? LISTE_DISI_METNI : fundSorun === 'hata' ? TEMEL_VERI_ALINAMADI : null;
  const aralikAdi = HISSE_ARALIKLARI.find((a) => a.key === aralik)?.ad ?? '';

  return (
    <div className="k2 dark relative min-h-full overflow-clip bg-k2-zemin font-sans text-k2-ink lg:rounded-[20px]">
      <div aria-hidden className="pointer-events-none absolute -right-28 top-40 h-[380px] w-[260px] rounded-full bg-k2-isik/30 blur-[90px]" />
      <div className="relative mx-auto max-w-[1180px] px-5 pb-8 pt-1.5 lg:px-8 lg:pt-5">
        {/* A. Başlık */}
        <div className="flex h-11 items-center justify-between">
          <button type="button" onClick={() => router.back()} aria-label="Geri" className="-ml-1.5 p-1 text-k2-ink">
            <ChevronLeft className="h-[27px] w-[27px]" strokeWidth={2} />
          </button>
          <div className="flex items-center gap-[22px] pr-2">
            {eylemler.izleme && (
              <button type="button" onClick={toggleWatch} disabled={watchBusy} aria-label="İzleme listesi" aria-pressed={watching} className="text-k2-ink disabled:opacity-50">
                <Star className={`h-[24px] w-[24px] ${watching ? 'fill-k2-vurgu-acik text-k2-vurgu-acik' : ''}`} strokeWidth={1.7} />
              </button>
            )}
            <button type="button" onClick={paylas} aria-label="Paylaş" className="text-k2-ink">
              <Share className="h-[23px] w-[23px]" strokeWidth={1.7} />
            </button>
            {eylemler.portfoyeEkle && (
              <button type="button" onClick={() => setAddOpen(true)} className="hidden h-9 items-center rounded-full border border-k2-hap-kenar/80 bg-k2-hap px-4 text-[14px] font-semibold text-k2-ink lg:flex">
                Portföye Ekle
              </button>
            )}
          </div>
        </div>

        <div className="mt-[8px] flex items-center pl-1.5">
          <SembolLogosu
            sembol={sembol}
            boyut={44}
            kutuSinifi="h-[44px] w-[44px] rounded-full shadow-[0_0_0_2px_rgb(var(--k2-ink)/0.08)]"
            harfSinifi="bg-k2-logo text-[15px] font-bold tracking-[-0.02em] text-k2-ink"
            logoSinifi="bg-k2-ink"
          />
          <div className="ml-3.5 min-w-0 flex-1">
            <h1 className="text-[22px] font-bold leading-[1.15] tracking-[-0.01em] text-k2-ink">{sembol}</h1>
            <p className="mt-0.5 truncate text-[14px] leading-[1.3] text-k2-t2">{eylemler.altSatir && `${analiz?.shortName ?? '…'}`}</p>
          </div>
          <div className="ml-3 mr-1 flex h-[42px] min-w-[78px] shrink-0 flex-col items-center justify-center rounded-[12px] border border-k2-kenar bg-k2-kart px-3">
            <span className="text-[12.5px] font-semibold leading-[1.2] text-k2-ink">BIST 100</span>
            <span className={`text-[12.5px] font-semibold leading-[1.25] tabular-nums ${yonSinifi(endeksDegisim)}`}>
              {endeks.durum === 'hata' ? 'alınamadı' : endeks.durum === 'yukleniyor' ? '…' : endeksDegisim == null ? 'veri yok' : yuzdeIsaretli(endeksDegisim)}
            </span>
            {/* Endeks günü hissenin gününden farklıysa (ör. hisse bugün, endeks dün) tarih yazılır. */}
            {endeksDegisim != null && endeksTarihi && <span className="text-[10.5px] leading-[1.2] tabular-nums text-k2-t3">{endeksTarihi}</span>}
          </div>
        </div>

        {!kapsamDisi && (
          <div className="mt-[14px] pl-1.5">
            <div className="text-[28px] font-bold leading-[1.15] tracking-[-0.02em] tabular-nums text-k2-ink">
              {gunluk.durum === 'yukleniyor' ? '…' : gunluk.durum === 'hata' ? 'Fiyat şu an alınamadı' : fiyatMetni(gun.fiyat)}
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5">
              {gun.chg != null && (
                <span className={`text-[16px] font-semibold tabular-nums ${yonSinifi(gun.chg)}`}>
                  {yonOku(gun.chg)}{yuzdeIsaretli(gun.chg)} ({tlFarkMetni(gun.fark)})
                </span>
              )}
              {fiyatYasi && <span className="text-[11.5px] text-k2-t3">{fiyatYasi}</span>}
            </div>
          </div>
        )}

        {/* B. Sekmeler */}
        <div className="mt-[16px]">
          <HisseSekmeleri etkin={tab} onSec={setTab} />
        </div>

        <div className="mt-4">
          {kapsamDisi && tab !== 'haberler' && <DurumKarti>{KAPSAM_DISI_METNI}</DurumKarti>}
          {!kapsamDisi && tab === 'genel' && (
            <GenelSekmesi
              grafik={{ seri, durum: grafikMum.durum, aralik, onAralik: setAralik, etiket: `${sembol} fiyatı, ${aralikAdi}`, taban: grafikTaban }}
              istatistik={{ tlHacim: gun.tlHacim, hacimKati5: gun.hacimKati5, piyasaDegeri: fund?.marketCap ?? null, seansSuruyor: gun.fiyatDurumu !== 'kapanis' }}
              ozet={ozet}
              ozetAlinamadi={gunluk.durum === 'hata' || fundSorun === 'hata' || kar.durum === 'hata' || peer.durum === 'hata'}
              ozetYukleniyor={gunluk.durum === 'yukleniyor' || !fundBitti || kar.durum === 'yukleniyor' || peer.durum === 'yukleniyor'}
              fund={fund}
              fundMesaji={fundMesaji}
              peer={peer}
              fiyat={gun.fiyat}
            >
              <button
                type="button"
                onClick={() => setMode(!advanced)}
                aria-expanded={advanced}
                className="flex items-center justify-between rounded-[13px] border border-k2-kenar bg-k2-kart px-4 py-3 text-left"
              >
                <span>
                  <span className="block text-[14px] font-semibold text-k2-ink">Gelişmiş AI raporu</span>
                  <span className="block text-[12px] text-k2-t3">yapay zekâ ile yazılır · premium</span>
                </span>
                <ChevronRight className={`h-[18px] w-[18px] text-k2-t2 transition-transform ${advanced ? 'rotate-90' : ''}`} />
              </button>
              {advanced && <GelismisAiAnaliz sembol={sembol} />}
            </GenelSekmesi>
          )}
          {!kapsamDisi && tab === 'finansal' && <FinansalSekmesi sembol={sembol} kar={kar} fund={fund} fundMesaji={fundMesaji} peer={peer} />}
          {!kapsamDisi && tab === 'takas' && <TakasSekmesi />}
          {!kapsamDisi && tab === 'teknik' && <TeknikSekmesi gunluk={gunluk} mtf={mtf} an={an} />}
          {tab === 'haberler' && (
            <div className="flex flex-col gap-3">
              {kapsamDisi && <DurumKarti>{KAPSAM_DISI_METNI}</DurumKarti>}
              <HaberlerSekmesi sembol={sembol} />
            </div>
          )}
        </div>

        {/* Eylemler: fiyat alarmı, aracı kurum, portföy (emir dili değil, işlevsel) */}
        <div className="mt-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {eylemler.fiyatAlarmi && <PriceAlertButton sembol={sembol} currentPrice={gun.fiyat ?? undefined} />}
            {eylemler.araciKurum && <BrokerLinkButton sembol={sembol} />}
          </div>
          <div className="flex gap-2.5 lg:hidden">
            <Link href="/portfolyo" className="flex h-[46px] flex-1 items-center justify-center rounded-[13px] border border-k2-kenar text-[15px] font-semibold text-k2-ink">
              Portföyüm
            </Link>
            {eylemler.portfoyeEkle && (
              <button type="button" onClick={() => setAddOpen(true)} className="flex h-[46px] flex-[1.4] items-center justify-center rounded-[13px] border border-k2-hap-kenar/80 bg-k2-hap text-[15px] font-semibold text-k2-ink">
                Portföye Ekle
              </button>
            )}
          </div>
        </div>

        <YasalFeragat gorunum="k2" className="mt-5" />
      </div>

      {addOpen && eylemler.portfoyeEkle && (
        <PortfoyeEkleModal sembol={sembol} varsayilanFiyat={gun.fiyat} onKapat={() => setAddOpen(false)} onKaydedildi={() => setAddOpen(false)} />
      )}
    </div>
  );
}
