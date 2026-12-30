'use client';

/**
 * Portföyüm · Sinyal Takip — K2 dili (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "Faz C"; dürüstlük envanteri 46-47).
 * Kullanıcının kendi evreni: portföy + takip listesi (tüm BIST değil). Her hisse için akıllı para motorunun
 * (`/api/smart-signal`, cron + `ai_cache`) son taramadaki kural eşiklerinden hangisini geçtiği GÖZLEM olarak yazılır:
 *  - hüküm yok (İ1): "Verdict" türü, `action` etiketi ve skora göre sıra kalktı (`lib/portfoy-sekme.ts`);
 *  - "Akıllı para (tahmini, OHLCV)": gerçek takas/kurum verisi değil, günlük fiyat ve hacimden türetilir (İ3);
 *  - "✦" yok (İ6): yan karttaki sayım kural tabanlıdır; motorun `summary` alanı (şablon ya da Haiku, hangisi olduğu
 *    yanıtta yazmaz) gösterilmez, yerine kuralın tanımı yazılır;
 *  - bakımdaki Fırsatlar'a yönlendirme kalktı;
 *  - "Teknik kalıp": puan ve tavanı yazılmaz (yalnız yükseliş koşullarını sayar, sicili yok; DÜZELT D1);
 *  - metinler "bugün" demez, taramanın gününü yazar (`sinyalTaramaGunu`; eskiyse "(eski)", D2);
 *  - değişim sütunu yok: tarama anındaki (`scan_cache`, seans içi kısmi gün) değişim Takip Listem'in kapanış
 *    değişimiyle çelişir (DÜZELT V3).
 * Hata, giriş gerekli, boş ve "tarama verisi yok" ayrı metinler (M4).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SmartSignalResult } from '@/lib/smart-signal/types';
import {
  AKILLI_PARA_ETIKETI, SINYAL_TURLERI, SINYAL_TURU_ETIKETI, sinyalAciklamasi, sinyalOzetMetni, sinyalSatirlari, sinyalTaramaGunu, tsiZaman,
  type SinyalSatiri, type SinyalTuru,
} from '@/lib/portfoy-sekme';
import { kisiselSemboller } from '@/lib/kisisel-oku';
import { BolumBasligi } from '@/components/new/k2/BolumBasligi';
import { ListeLogosu } from '@/components/new/k2/ListeLogosu';
import { BosMetni, Iskelet } from '@/components/new/k2/durum';
import YasalFeragat from '@/components/new/YasalFeragat';
import Link from 'next/link';
import { GirisGerekli, RayKarti, SekmeHatasi, SekmeIskeleti, SekmeNotu, kayit, type SekmeDurumu } from './sekmeOrtak';

export type SinyalFiltresi = 'all' | SinyalTuru;
type ListeDurumu = SekmeDurumu | 'tarama-yok';

function FiltreHaplari({ filtre, onFiltre }: { filtre: SinyalFiltresi; onFiltre: (f: SinyalFiltresi) => void }) {
  const secenekler: Array<{ key: SinyalFiltresi; label: string }> = [
    { key: 'all', label: 'Tümü' },
    ...SINYAL_TURLERI.map((t) => ({ key: t, label: SINYAL_TURU_ETIKETI[t] })),
  ];
  return (
    <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Gözlem türü">
      {secenekler.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={filtre === s.key}
          onClick={() => onFiltre(s.key)}
          className={`rounded-full border px-3 py-1 text-[13px] transition-colors ${filtre === s.key ? 'border-k2-hap-kenar/80 bg-k2-hap font-semibold text-k2-ink' : 'border-k2-kenar font-medium text-k2-t2 hover:text-k2-ink'}`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

export function SinyalListesi({ durum, satirlar, filtre, onFiltre, onYenile, gun, hataMetni = 'Tarama sonuçları şu an alınamadı.' }: {
  durum: ListeDurumu;
  /** Taramanın günü ("29 Ara"), bilinmiyorsa null. */
  gun: string | null;
  satirlar: readonly SinyalSatiri[];
  filtre: SinyalFiltresi;
  onFiltre: (f: SinyalFiltresi) => void;
  onYenile: () => void;
  hataMetni?: string;
}) {
  if (durum === 'yukleniyor') return <Iskelet yukseklik={260} />;
  if (durum === 'giris') return <GirisGerekli sekme="sinyal">Portföyündeki ve takip listendeki hisseleri görmek için giriş yap.</GirisGerekli>;
  if (durum === 'hata') return <SekmeHatasi onYenile={onYenile}>{hataMetni}</SekmeHatasi>;
  if (satirlar.length === 0) {
    return <BosMetni>Portföyün ve takip listen boş. Hisse ekle ya da hisse detayındaki yıldız düğmesiyle takibe al.</BosMetni>;
  }
  if (durum === 'tarama-yok') return <BosMetni>Taramada veri bulunamadı: günlük tarama henüz koşmadı.</BosMetni>;
  const gorunen = filtre === 'all' ? satirlar : satirlar.filter((s) => s.tur === filtre);
  return (
    <>
      <FiltreHaplari filtre={filtre} onFiltre={onFiltre} />
      {gorunen.length === 0 ? (
        <BosMetni>{gun ? `${gun} taramasında` : 'Son taramada'} bu türde gözlem yok.</BosMetni>
      ) : (
        <ul className="divide-y divide-k2-cizgi rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-0.5" aria-label="Hisselerindeki gözlemler">
          {gorunen.map((s) => (
            <li key={s.sym}>
              <Link href={`/hisse/${s.sym}`} prefetch={false} className="flex items-center gap-3 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-k2-vurgu-acik">
                <ListeLogosu sembol={s.sym} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[15px] font-bold text-k2-ink">{s.sym}</span>
                    <span className="shrink-0 rounded-full border border-k2-kenar px-2 py-px text-[11px] font-semibold text-k2-t2">{s.portfoyde ? 'Portföy' : 'Takip'}</span>
                  </span>
                  <span className={`line-clamp-2 block text-[12.5px] leading-[1.4] ${s.tur ? 'text-k2-ink' : 'text-k2-t2'}`}>{sinyalAciklamasi(s.r, s.tur, gun)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <SekmeNotu>
        {AKILLI_PARA_ETIKETI}: gerçek takas ya da kurum verisi değil, günlük fiyat ve
        hacimden (OHLCV) türetilen bir tahmindir. Bu kuralların geçmiş başarısı ölçülmedi; gözlemler al/sat önerisi değildir
        ve tek başına yön göstermez. Teknik kalıp yalnız yükseliş tarafındaki koşulları tarar; düşüş tarafında karşılığı yok.
      </SekmeNotu>
    </>
  );
}

interface SinyalYaniti { results?: SmartSignalResult[]; scoredAt?: string | null; pending?: boolean }

export function SinyalTakipSekmesi() {
  const [durum, setDurum] = useState<ListeDurumu>('yukleniyor');
  const [hataMetni, setHataMetni] = useState<string | undefined>(undefined);
  const [sonuclar, setSonuclar] = useState<SmartSignalResult[]>([]);
  const [taramaAni, setTaramaAni] = useState<string | null>(null);
  const [portfoy, setPortfoy] = useState<string[]>([]);
  const [takip, setTakip] = useState<string[]>([]);
  const [filtre, setFiltre] = useState<SinyalFiltresi>('all');

  const yukle = useCallback(async (iptal: { v: boolean }) => {
    setDurum('yukleniyor');
    const [s, p, w] = await Promise.allSettled([
      fetch('/api/smart-signal').then(async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return (await r.json()) as SinyalYaniti; }),
      kisiselSemboller('/api/portfolyo'),
      kisiselSemboller('/api/watchlist'),
    ]);
    if (iptal.v) return;
    const liste = (x: PromiseSettledResult<string[] | null>, uc: string): string[] | null | 'hata' => {
      if (x.status === 'rejected') { kayit(uc)(x.reason); return 'hata'; }
      return x.value;
    };
    const pl = liste(p, '/api/portfolyo');
    const wl = liste(w, '/api/watchlist');
    if (pl === null && wl === null) { setDurum('giris'); return; }
    if (pl === 'hata' || wl === 'hata') { setHataMetni('Portföyün ya da takip listen şu an alınamadı.'); setDurum('hata'); return; }
    setPortfoy(pl ?? []);
    setTakip(wl ?? []);
    if (s.status === 'rejected') { kayit('/api/smart-signal')(s.reason); setHataMetni(undefined); setDurum('hata'); return; }
    const sonuc = Array.isArray(s.value?.results) ? s.value.results : [];
    setSonuclar(sonuc);
    setTaramaAni(s.value?.scoredAt ?? null);
    setDurum(s.value?.pending || sonuc.length === 0 ? 'tarama-yok' : 'hazir');
  }, []);

  useEffect(() => {
    const iptal = { v: false };
    void yukle(iptal);
    return () => { iptal.v = true; };
  }, [yukle]);

  const satirlar = useMemo(() => sinyalSatirlari(portfoy, takip, sonuclar), [portfoy, takip, sonuclar]);
  const zaman = tsiZaman(taramaAni);
  // Gün ve "eski" ekranın açıldığı ana göre (istemci; yükleme bitince hesaplanır).
  const tarama = useMemo(() => (durum === 'hazir' ? sinyalTaramaGunu(taramaAni, new Date()) : null), [durum, taramaAni]);
  const gun = tarama?.gun ?? null;
  const taramaNotu = zaman ? `son tarama ${zaman}${tarama?.eski ? ' (eski)' : ''}` : undefined;

  return (
    <SekmeIskeleti
      ana={
        <section aria-labelledby="sinyal-baslik">
          <BolumBasligi id="sinyal-baslik" not={durum === 'hazir' ? taramaNotu : undefined}>Hisselerindeki gözlemler</BolumBasligi>
          <SinyalListesi durum={durum} satirlar={satirlar} gun={gun} filtre={filtre} onFiltre={setFiltre} onYenile={() => { void yukle({ v: false }); }} hataMetni={hataMetni} />
        </section>
      }
      alt={<YasalFeragat gorunum="k2" className="mt-6 border-t border-k2-cizgi pt-4" />}
      ray={durum === 'hazir' ? (
        <RayKarti baslik={gun ? `${gun} taraması` : 'Son tarama'}>
          <p className="text-[13.5px] leading-[1.5] text-k2-t2">{sinyalOzetMetni(satirlar, gun)}</p>
          <p className="mt-2 text-[12px] leading-[1.5] text-k2-t3">
            Kural tabanlı sayım. Bu sekme yalnız portföyündeki ve takip listendeki hisseleri gösterir.
            {taramaNotu && ` ${taramaNotu.charAt(0).toUpperCase()}${taramaNotu.slice(1)}.`}
          </p>
        </RayKarti>
      ) : undefined}
    />
  );
}
