'use client';

/**
 * Ana Sayfa ("Bugün", /bugun) — K2 referans tasarım (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A; referans
 * docs/tasarim/2026-12-k2/referans.png üst satır 1. telefon). K1 Faz 2'deki "C" kararı geçerli: ekran gözlem akışıdır,
 * hüküm vermez; çalışan bölümler kalır.
 *
 * Sıra: ana başlık (yalnız mobil: logo · zil · avatar) → selam (h1) + tarih/borsa durumu → vitrin kartı (kural tabanlı
 * günün özeti, "Piyasa özeti →") → gözlem notu → endeks kutuları (BIST 100 · BIST 30 · USD/TRY) → Radarım (takip
 * listesinin ilk 3'ü, olay çipi; Bugün'deki tam takip listesi) → Portföyün → Gözlemler → Piyasada bugün → Yaklaşan
 * bilançolar → feragat.
 *
 * ⚠️ HÜKÜM YOK: her satır ölçülen olguyu yazar (İ1, İ7). Bakımdaki/gizli özellikler burada hiç istenmez.
 *
 * Veri (her uç ayrı durum; hata ≠ boş): /api/bugun (tarama blokları + özet) · /api/portfolyo, /api/watchlist,
 * /api/profile, /api/price-alerts (401 → oturum yok) · /api/ohlcv/toplu (portföy + takip listesi için tek toplu istek;
 * tam liste açılınca kalanlar) · /api/ohlcv?symbol=XU100|XU030|USDTRY=X&days=365 (kutular; `Promise.allSettled`,
 * biri düşünce diğerleri görünür; /api/bugun XU030/USDTRY okumaz) · /api/haber (gündem).
 * Açık sekme (D41, Faz A0): görünür olunca / bfcache dönüşünde / focus'ta / 60 sn'lik saat tikinde son başarılı
 * çekim > 10 dk ise /api/bugun ve kutu uçları yeniden istenir (`lib/bugun/tazeleme.ts`; tek uçuş, hata sonrası 60 sn
 * bekleme); `veriBayat` → tarama notu "bayat", `veriGunuKaynak: 'tahmin'` → "veri günü doğrulanamadı" yazar.
 * Hesaplar saf modüllerde: `lib/bugun/gorunum.ts`, `lib/bugun/endeks-kutulari.ts`, `lib/alarm-sayaci.ts`.
 *
 * Masaüstü (Faz A1, docs/specs/2027-01-02-bugun-sinematik-akis.md): `useGenisEkran()` true iken aynı veriyle
 * `bugun/sinematik/SinematikBugun` (next/dynamic) çizilir; false iken yukarıdaki mobil akış (çıktı değişmedi); null
 * (yerleşim henüz bilinmiyor) iken yalnız zemin — yerleşime özel hiçbir şey çizilmez ve istenmez. Yerleşime özel
 * istekler `bugunIstekPlani`'ndan: 15 dk BIST 100 serisi yalnız masaüstünde ve bir kez; Radarım mobilde 3, masaüstünde 5.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { OHLCVCandle } from '@/types';
import type { Breadth, Gozlem, HacimOlcumu, SatirHacim, SatirIslem, SektorGunluk, YaklasanBilanco } from '@/lib/bugun-ozet';
import { borsaDurumu } from '@/lib/bugun-ozet';
import { taramaDurumu } from '@/lib/bugun/zaman';
import { gorunurlukTazeleyici, tazelemeCekici } from '@/lib/bugun/tazeleme';
import type { HaberItem } from '@/app/api/haber/route';
import type { SeritDurumu } from '@/lib/piyasa/tipler';
import { topluKapanisGetir, type TopluKapanisSonucu } from '@/lib/toplu-kapanis';
import { kayitci, kisiselGetir, kisiselOku, kisiselSemboller } from '@/lib/kisisel-oku';
import {
  bugunPortfoyKarti, bugunUstSatiri, eskiVeriGunu, radarCipi, selamAdi, selamMetni, takipSatirlari, taramaNotu, vitrinNotu, type BugunPozisyon,
} from '@/lib/bugun/gorunum';
import { dovizKutusu, endeksKutusu } from '@/lib/bugun/endeks-kutulari';
import { bugunTetiklenenSayisi, type AlarmKaydi } from '@/lib/alarm-sayaci';
import { K1_METINLERI } from '@/lib/k1-metinleri';
import { useGenisEkran } from '@/lib/use-genis-ekran';
import { bugunIstekPlani } from '@/lib/bugun/sinematik-plan';
import { gunAy } from '@/lib/portfoy-ozet';
import YasalFeragat from '@/components/new/YasalFeragat';
import { AnaBaslik, type ProfilGorunumu } from './bugun/AnaBaslik';
import { HeroKart } from './bugun/HeroKart';
import { EndeksKutulari, type KutuGorunumu } from './bugun/EndeksKutulari';
import { Radarim } from './bugun/Radarim';
import { PortfoyBolumu } from './bugun/PortfoyBolumu';
import { GozlemlerBolumu, BilancolarBolumu } from './bugun/GozlemBolumleri';
import { PiyasadaBugun } from './bugun/PiyasadaBugun';

// Masaüstü ağacı ayrı paket: mobilde hiç indirilmez (S-4).
const SinematikBugun = dynamic(() => import('./bugun/sinematik/SinematikBugun'), { ssr: false, loading: () => null });

interface BugunResp {
  asOf: string | null;
  /** Taramadaki verinin günü (son mum; YYYY-MM-DD, İstanbul) — tarama günü değil (D37). */
  veriGunu: string | null;
  /** Faz A0: veriGunu, tarama anında beklenen son işlem gününden eski (İ2). */
  veriBayat?: boolean;
  /** 'tahmin': veriGunu mumdan doğrulanamadı (tarama anından); ekran "veri günü doğrulanamadı" yazar. */
  veriGunuKaynak?: 'mum' | 'tahmin';
  highlights: Gozlem[];
  hacimliler?: SatirHacim[];
  traded: SatirIslem[];
  sectors: SektorGunluk[];
  summary: string | null;
  summaryParts?: string[];
  /** null: bilanço verisi okunamadı (hata ≠ boş). */
  earnings: YaklasanBilanco[] | null;
  earningsDurum?: 'hazir' | 'hazirlanmadi' | 'hata';
  /** D38: yarım gün / ölçülemeyen hacim katı. */
  hacimOlcumu?: HacimOlcumu;
  /** Faz A1: yalnız son mumu veriGunu olan satırlar; null = okunamadı, alan yok = eski yanıt. */
  breadth?: Breadth | null;
}

/** Kişisel uç durumu: 'yok' = oturum yok (401) → blok gizli. */
type KisiselDurum = 'yukleniyor' | 'yok' | 'hata' | 'hazir';

type MumDurumu = { durum: SeritDurumu; mumlar: OHLCVCandle[] };
const MUM_YUKLENIYOR: MumDurumu = { durum: 'yukleniyor', mumlar: [] };

/** Kutuların uçları — Piyasa ekranıyla aynı CDN anahtarı (`days=365`). */
const KUTU_UCLARI = [
  '/api/ohlcv?symbol=XU100&days=365',
  '/api/ohlcv?symbol=XU030&days=365',
  '/api/ohlcv?symbol=USDTRY=X&days=365',
] as const;

/** BIST 100 gün içi (15 dk) — yalnız masaüstünde, bir kez; kahraman arka planı ve (A2) 1G sekmesi bu tek kaynaktan. */
const GUN_ICI_UCU = '/api/ohlcv?symbol=XU100&tf=15m';

async function getir<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

const kayit = kayitci('bugun');

interface ProfilYaniti { display_name: string | null; avatar_url: string | null; email: string | null }

export function BugunScreen() {
  // Tarih, borsa durumu, selam ve göreli zamanlar bu ana göre; yalnız istemcide (hydration uyuşmazlığı olmasın).
  const [an, setAn] = useState<Date | null>(null);
  const [ozet, setOzet] = useState<{ durum: SeritDurumu; veri: BugunResp | null }>({ durum: 'yukleniyor', veri: null });
  const [haber, setHaber] = useState<{ durum: SeritDurumu; liste: HaberItem[] }>({ durum: 'yukleniyor', liste: [] });
  const [portfoy, setPortfoy] = useState<{ durum: KisiselDurum; liste: BugunPozisyon[] }>({ durum: 'yukleniyor', liste: [] });
  const [takip, setTakip] = useState<{ durum: KisiselDurum; liste: string[] }>({ durum: 'yukleniyor', liste: [] });
  const [fiyat, setFiyat] = useState<TopluKapanisSonucu | null>(null);
  const [endeks, setEndeks] = useState<{ xu100: MumDurumu; xu030: MumDurumu; usd: MumDurumu; alindi: Date | null }>({
    xu100: MUM_YUKLENIYOR, xu030: MUM_YUKLENIYOR, usd: MUM_YUKLENIYOR, alindi: null,
  });
  const [profil, setProfil] = useState<{ durum: KisiselDurum; veri: ProfilYaniti | null }>({ durum: 'yukleniyor', veri: null });
  const [alarmlar, setAlarmlar] = useState<AlarmKaydi[]>([]);
  const [kisisel, setKisisel] = useState<{ pozisyonlar: BugunPozisyon[]; semboller: string[] } | null>(null);
  const [gunIci, setGunIci] = useState<MumDurumu>(MUM_YUKLENIYOR);
  const gunIciIstendi = useRef(false);
  const genis = useGenisEkran();
  const plan = useMemo(() => bugunIstekPlani(genis), [genis]);

  useEffect(() => {
    let canli = true;
    setAn(new Date());

    // Tarama özeti + endeks kutuları: ilk yüklemede ve yenilemede aynı yol. Sonuç yalnız /api/bugun'un başarısıdır
    // (D41: sonCekim yalnız başarıda güncellenir; tek uçuş ve 60 sn hata beklemesi `tazelemeCekici`de). Yenileme
    // hatasında eldeki (tarihli) özet kalır; hiç özet yoksa hata (M4). Çekici efekt kapsamında (ref değil): Strict
    // Mode'un çift efektinde ikinci tur temiz başlar.
    const cek = async (): Promise<boolean> => {
      setAn(new Date());
      const ozetIstegi = getir<BugunResp>('/api/bugun')
        .then((v) => { if (!canli) return false; setOzet({ durum: 'hazir', veri: v }); return true; })
        .catch((e: unknown) => {
          kayit('/api/bugun')(e);
          if (canli) setOzet((o) => (o.veri ? o : { durum: 'hata', veri: null }));
          return false;
        });
      // Kutular birbirinden bağımsız: biri düşerse yalnız o kutu "alınamadı" yazar. Kutuların tazelik etiketi tek
      // `alindi` anından (D33/D35), bu yüzden yenileme üçünü birlikte değiştirir.
      const kutuIstegi = Promise.allSettled(KUTU_UCLARI.map((u) => getir<{ candles?: OHLCVCandle[] }>(u))).then((s) => {
        if (!canli) return;
        const oku = (r: PromiseSettledResult<{ candles?: OHLCVCandle[] }>, uc: string): MumDurumu => {
          if (r.status === 'fulfilled') return { durum: 'hazir', mumlar: r.value.candles ?? [] };
          kayit(uc)(r.reason);
          return { durum: 'hata', mumlar: [] };
        };
        setEndeks({ xu100: oku(s[0]!, KUTU_UCLARI[0]), xu030: oku(s[1]!, KUTU_UCLARI[1]), usd: oku(s[2]!, KUTU_UCLARI[2]), alindi: new Date() });
      });
      const [ozetSonucu] = await Promise.all([ozetIstegi, kutuIstegi]);
      return ozetSonucu;
    };
    const cekici = tazelemeCekici({ simdi: () => Date.now(), cek });
    void cekici.yukle();
    // Görünür olma, bfcache dönüşü, focus ve 60 sn'lik saat tiki (hiç gizlenmeyen sekme de tazelenir).
    const tazeleyiciyiDurdur = gorunurlukTazeleyici({
      belge: document, pencere: window, simdi: () => Date.now(), sonCekim: cekici.sonCekim,
      yukle: () => { void cekici.gerekirseYukle(); },
      aralik: (f) => {
        const t = setInterval(() => { setAn(new Date()); f(); }, 60_000);
        return () => clearInterval(t);
      },
    });

    getir<{ haberler?: HaberItem[] }>('/api/haber')
      .then((v) => setHaber({ durum: 'hazir', liste: v.haberler ?? [] }))
      .catch((e: unknown) => { kayit('/api/haber')(e); setHaber({ durum: 'hata', liste: [] }); });

    kisiselOku<ProfilYaniti>('/api/profile')
      .then((p) => setProfil(p ? { durum: 'hazir', veri: p } : { durum: 'yok', veri: null }))
      .catch((e: unknown) => { kayit('/api/profile')(e); setProfil({ durum: 'hata', veri: null }); });
    // Zil rozeti: uç hatasında rozet yok (sayı uydurulmaz).
    kisiselOku<{ alerts?: AlarmKaydi[] }>('/api/price-alerts')
      .then((a) => setAlarmlar(Array.isArray(a?.alerts) ? a.alerts : []))
      .catch((e: unknown) => kayit('/api/price-alerts')(e));

    // Portföy ve takip listesi ayrı durum taşır; fiyatlar ikisinin sembolleri için TEK toplu istekte.
    const pf = kisiselGetir<BugunPozisyon>('/api/portfolyo')
      .then((l) => { setPortfoy(l ? { durum: 'hazir', liste: l } : { durum: 'yok', liste: [] }); return l ?? []; })
      .catch((e: unknown) => { kayit('/api/portfolyo')(e); setPortfoy({ durum: 'hata', liste: [] }); return [] as BugunPozisyon[]; });
    const wl = kisiselSemboller('/api/watchlist')
      .then((s) => { setTakip(s ? { durum: 'hazir', liste: s } : { durum: 'yok', liste: [] }); return s ?? []; })
      .catch((e: unknown) => { kayit('/api/watchlist')(e); setTakip({ durum: 'hata', liste: [] }); return [] as string[]; });
    // Fiyat isteği yerleşim bilinince (Radarım satır sayısı plana bağlı): aşağıdaki efekt.
    void Promise.all([pf, wl]).then(([pozisyonlar, semboller]) => { if (canli) setKisisel({ pozisyonlar, semboller }); });

    return () => { canli = false; tazeleyiciyiDurdur(); };
  }, []);

  // Portföy + takip listesinin ilk `radarAdet` sembolü için TEK toplu istek (mobil 3, masaüstü 5); plan yokken istek yok.
  useEffect(() => {
    if (!plan) return;
    if (!kisisel) return;
    const istenen = [...kisisel.pozisyonlar.map((p) => p.sembol), ...kisisel.semboller.slice(0, plan.radarAdet)];
    if (istenen.length === 0) return;
    let canli = true;
    void topluKapanisGetir(istenen).then((f) => { if (canli) setFiyat(f); });
    return () => { canli = false; };
  }, [plan, kisisel]);

  // 15 dk serisi: yalnız plan?.gunIci (masaüstü) iken, oturum boyunca bir kez (ref Strict Mode çift efektinde de tek istek).
  useEffect(() => {
    if (!plan?.gunIci || gunIciIstendi.current) return;
    gunIciIstendi.current = true;
    getir<{ candles?: OHLCVCandle[] }>(GUN_ICI_UCU)
      .then((v) => setGunIci({ durum: 'hazir', mumlar: v.candles ?? [] }))
      .catch((e: unknown) => { kayit(GUN_ICI_UCU)(e); setGunIci({ durum: 'hata', mumlar: [] }); });
  }, [plan]);

  const veri = ozet.veri;
  const ust = an ? bugunUstSatiri(an, borsaDurumu(an).etiket, eskiVeriGunu(veri?.veriGunu ?? null, an)) : 'Bugün';
  const ad = profil.veri ? selamAdi(profil.veri.display_name, profil.veri.email) : null;
  const selam = an ? selamMetni(an) : null;

  const kart = useMemo(
    () => (fiyat && portfoy.liste.length > 0 ? bugunPortfoyKarti(portfoy.liste, fiyat) : null),
    [fiyat, portfoy.liste],
  );
  const notu = an ? taramaNotu(veri?.asOf ?? null, veri?.veriGunu ?? null, an, veri?.veriBayat === true, veri?.veriGunuKaynak === 'tahmin') : null;
  const tarama = taramaDurumu(veri?.asOf ?? null, veri?.veriGunu ?? null);
  const radarSatir = useMemo(() => {
    if (!fiyat || !an || !plan) return [];
    const satirlar = takipSatirlari(takip.liste, fiyat.seriler, fiyat.alindi, plan.radarAdet);
    const baglam = {
      hacimliler: veri?.hacimliler, hacimOlcumu: veri?.hacimOlcumu ?? 'olculdu', tarama, veriGunu: veri?.veriGunu ?? null,
      highlights: veri?.highlights ?? [], earnings: veri?.earnings, an,
    };
    return satirlar.map((s) => ({ ...s, cip: veri ? radarCipi(s.sym, baglam, s.tarih) : null }));
  }, [fiyat, takip.liste, veri, tarama, an, plan]);

  const kutular: KutuGorunumu[] = useMemo(() => {
    const kutu = (ad: string, m: MumDurumu, hesap: (mumlar: OHLCVCandle[]) => ReturnType<typeof endeksKutusu>): KutuGorunumu =>
      m.durum === 'hazir' ? { ad, ...hesap(m.mumlar) } : { ad, durum: m.durum };
    // Tazelik etiketi verinin ALINDIĞI andan (ekran saati değil; D33/D35).
    const simdi = an ?? new Date(0);
    return [
      kutu('BIST 100', endeks.xu100, (x) => endeksKutusu(x, endeks.alindi ?? simdi)),
      kutu('BIST 30', endeks.xu030, (x) => endeksKutusu(x, endeks.alindi ?? simdi)),
      kutu('USD/TRY', endeks.usd, (x) => dovizKutusu(x, endeks.alindi ?? simdi)),
    ];
  }, [endeks, an]);

  const zil = an ? bugunTetiklenenSayisi(alarmlar, an) : 0;
  const portfoyGoster = portfoy.durum === 'hata' || (portfoy.durum === 'hazir' && portfoy.liste.length > 0 && fiyat != null);
  const takipHazir = takip.durum === 'hazir' && (takip.liste.length === 0 || fiyat != null);
  const profilGorunumu: ProfilGorunumu = {
    durum: profil.durum,
    ad: profil.veri?.display_name || profil.veri?.email || null,
    avatar: profil.veri?.avatar_url ?? null,
  };

  const zemin = 'k2 relative min-h-full overflow-clip bg-k2-zemin text-[15px] leading-[1.55] text-k2-ink';
  // Yerleşim bilinmeden (sunucu çizimi ve ilk istemci çizimi) yalnız zemin: ne mobil ne masaüstü ağacı (S-4).
  if (genis === null) return <div className={zemin} />;

  if (genis) {
    const veriGunu = veri?.veriGunu ?? null;
    return (
      <div className={zemin}>
        <SinematikBugun
          kahraman={{
            selam, ad, an, veriGunu, veriBayat: veri?.veriBayat === true,
            xu100: endeks.xu100, alindi: endeks.alindi, gunIci,
            ozetDurum: ozet.durum,
            ozet: veri?.summaryParts?.length ? veri.summaryParts.join(' ') : (veri?.summary ?? null),
            ozetNotu: vitrinNotu(notu, veriGunu, kutular[0]?.tarih ?? null),
            bist30: kutular[1]!,
            usd: kutular[2]!,
            breadth: { durum: ozet.durum, veri: veri?.breadth, zaman: notu },
          }}
          altSerit={{
            portfoy: portfoyGoster ? { durum: portfoy.durum === 'hata' ? 'hata' : 'hazir', kart } : null,
            radar: {
              durum: takip.durum === 'hata' || takip.durum === 'yok' ? takip.durum : takipHazir ? 'hazir' : 'yukleniyor',
              satirlar: radarSatir,
              toplam: takip.liste.length,
            },
            gozlem: {
              durum: ozet.durum, gozlemler: veri?.highlights ?? [], tarama, hacimOlcumu: veri?.hacimOlcumu ?? 'olculdu',
              taramaNotu: notu, veriGunu, bayat: veri?.veriBayat === true,
            },
            sektor: { durum: ozet.durum, sektorler: veri?.sectors ?? [], not: veriGunu ? `ortanca değişim · ${gunAy(veriGunu)}` : 'ortanca değişim' },
            bilanco: { durum: ozet.durum, bilancolar: veri ? (veri.earnings ?? null) : [], bilancoDurum: veri?.earningsDurum ?? 'hazir' },
          }}
          piyasa={{
            durum: ozet.durum,
            hacimliler: veri ? (veri.hacimliler ?? null) : [],
            traded: veri?.traded ?? [],
            sectors: veri?.sectors ?? [],
            haberDurumu: an ? haber.durum : 'yukleniyor',
            haberler: haber.liste,
            an: an ?? new Date(0),
            hacimOlcumu: veri?.hacimOlcumu ?? 'olculdu',
            tazelik: notu,
            tarama,
          }}
        />
      </div>
    );
  }

  return (
    <div className={zemin}>
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-16 h-[320px] w-[300px] rounded-full bg-k2-isik/40 blur-[90px]" />
      <div className="relative mx-auto w-full max-w-[760px] px-5 pb-10 pt-1 lg:pt-6">
        <AnaBaslik profil={profilGorunumu} zil={zil} />

        <div className="pb-4 pt-3 lg:pt-0">
          <h1 className="min-h-[31px] text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-k2-ink">
            {selam ?? ' '}
            {selam && ad ? ` ${ad}` : ''}
          </h1>
          <p className="mt-1 text-[14px] text-k2-t2">{ust}</p>
        </div>

        <HeroKart
          durum={ozet.durum}
          parcalar={veri?.summaryParts}
          summary={veri?.summary ?? null}
          not={vitrinNotu(notu, veri?.veriGunu ?? null, kutular[0]?.tarih ?? null)}
        />
        <p className="pt-2 text-[12px] text-k2-t3" title={K1_METINLERI.bugun.gozlemCercevesi}>{K1_METINLERI.bugun.gozlemNotu}</p>

        <div className="pt-4">
          <EndeksKutulari kutular={kutular} />
        </div>

        {(takip.durum === 'hata' || takipHazir) && (
          <Radarim durum={takip.durum === 'hata' ? 'hata' : 'hazir'} satirlar={radarSatir} toplam={takip.liste.length} taramaGunu={veri?.veriGunu ?? null} />
        )}
        {portfoyGoster && <PortfoyBolumu durum={portfoy.durum === 'hata' ? 'hata' : 'hazir'} kart={kart} />}

        <GozlemlerBolumu
          durum={ozet.durum}
          gozlemler={veri?.highlights ?? []}
          tazelik={notu}
          tarama={tarama}
          hacimOlcumu={veri?.hacimOlcumu ?? 'olculdu'}
        />

        <PiyasadaBugun
          durum={ozet.durum}
          hacimliler={veri ? (veri.hacimliler ?? null) : []}
          traded={veri?.traded ?? []}
          sectors={veri?.sectors ?? []}
          haberDurumu={an ? haber.durum : 'yukleniyor'}
          haberler={haber.liste}
          an={an ?? new Date(0)}
          hacimOlcumu={veri?.hacimOlcumu ?? 'olculdu'}
          tazelik={notu}
          tarama={tarama}
        />

        <BilancolarBolumu durum={ozet.durum} bilancolar={veri ? (veri.earnings ?? null) : []} bilancoDurum={veri?.earningsDurum ?? 'hazir'} />

        <YasalFeragat gorunum="k2" className="mt-10 border-t border-k2-cizgi pt-5" />
      </div>
    </div>
  );
}

export default BugunScreen;
