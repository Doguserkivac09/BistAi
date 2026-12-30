'use client';

/**
 * Portföyüm "Özet" kartları — K2 referans dili (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz B; referans
 * docs/tasarim/2026-12-k2/referans-portfoy.png). Önceki sözleşme korunur (spec 2026-12-22-portfoy-hizi rev.2 C):
 *
 * - Fiyatlar gelene kadar (`ozet`/`dagilim` = null) fiyata bağlı hiçbir sayı gösterilmez (iskelet).
 * - Eksik fiyatta toplam maliyetle doldurulmaz; kapsam "n/N pozisyon" yazılır (İ3). Fiyatın kaynağı ve yaşı tek
 *   satırdır (İ2).
 * - Büyük değer + getiri (tek ondalık; maliyete göre, brüt, nominal; D10) ve hemen yanında AYNI punto ve ağırlıkta iki
 *   risk satırı (İ4): kısa penceredeki en derin düşüş (pencere tarihleriyle) ve en büyük sektör payı (`OZET_SATIRI`).
 *   En derin düşüş kırmızı: gerçekleşmiş değer değişimi (renk kuralı: yalnız gerçekleşmiş fiyat değişimi).
 * - Grafik yalnız 1H ve 1A; aralıkta alınmış pozisyon notu ve alış işareti (`PortfoyGrafigi.tsx`).
 * - Sektör halkası (`dagilimHesapla`); hisse/fon/nakit lejantı yok (fon/nakit verisi yok).
 * Hesaplar: lib/portfoy-ozet.ts, lib/portfoy-aralik.ts. Testler: portfoy-hizi*.test.ts, portfoy-k3.test.ts.
 */

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { Dagilim, PortfoyOzeti } from '@/lib/portfoy-ozet';
import { aralikGorunumu, dususOzeti, getiriNotu, type PortfoyAraligi } from '@/lib/portfoy-aralik';
import { sayiMetni } from '@/lib/bicim-cekirdek';
import { yonSinifi, yuzdeIsaretli } from '@/lib/hisse/bicim';
import { BilgiSatiri, Dipnot } from '@/components/new/k2/ortak';
import { BolumBasligi } from '@/components/new/k2/BolumBasligi';
import { Degisim } from '@/components/new/k2/Degisim';
import { ListeLogosu } from '@/components/new/k2/ListeLogosu';
import { AralikHaplari, AralikNotlari, PortfoyEgrisi } from './PortfoyGrafigi';

export interface Pozisyon {
  id: string;
  sembol: string;
  miktar: number;
  alis_fiyati: number;
  alis_tarihi: string;
  notlar: string | null;
  hedef_fiyat: number | null;
}
export interface Grup {
  sembol: string;
  sektor: string;
  totalLot: number;
  avgCost: number;
  maliyet: number;
  price: number | null;
  deger: number | null;
  kar: number | null;
  karPct: number | null;
  positions: Pozisyon[];
}

/** Sektör halkası dilimleri: ilk 5 sektör + "Diğer" (gri). Yeşil/kırmızı yok (renk yalnız fiyat değişiminde). */
const DILIM_RENKLERI = [
  { cizgi: 'stroke-k2-vurgu', nokta: 'bg-k2-vurgu' },
  { cizgi: 'stroke-k2-yildiz', nokta: 'bg-k2-yildiz' },
  { cizgi: 'stroke-k2-turuncu', nokta: 'bg-k2-turuncu' },
  { cizgi: 'stroke-k2-gok', nokta: 'bg-k2-gok' },
  { cizgi: 'stroke-k2-sari', nokta: 'bg-k2-sari' },
] as const;
const DIGER_RENK = { cizgi: 'stroke-k2-t3', nokta: 'bg-k2-t3' } as const;

/** Getiri ve iki risk satırı: aynı font boyutu ve ağırlık (İ4, kabul 12; test sınıfları karşılaştırır). */
const OZET_SATIRI = 'text-[15px] font-semibold leading-[1.4]';

const fmtTL = (v: number | null, d = 2) => (v == null ? '—' : sayiMetni(v, d));
const isaretli = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${sayiMetni(Math.abs(v), 0)}`;

/** SVG halka dilimleri — stroke-dasharray/dashoffset. */
function halkaDilimleri(items: readonly { pct: number }[], r: number) {
  const C = 2 * Math.PI * r;
  let acc = 0;
  return items.map((a) => {
    const frac = a.pct / 100;
    const dash = frac * C;
    const offset = -acc * C;
    acc += frac;
    return { dashArray: `${dash.toFixed(2)} ${(C - dash).toFixed(2)}`, offset: offset.toFixed(2) };
  });
}

/** Satır içi iskelet parçası (K2 kart rengi; dekoratif). */
function Parca({ className }: { className: string }) {
  return <span aria-hidden className={`block animate-pulse rounded-[6px] bg-k2-balon ${className}`} />;
}

/** "(8/9 pozisyon)" — tam kapsamda boş. */
function kapsamMetni(n: number, toplam: number): string {
  return n < toplam ? ` (${n}/${toplam} pozisyon)` : '';
}

function eksikMetni(eksik: string[]): string {
  if (eksik.length === 0) return '';
  const ilk = eksik.slice(0, 3).join(', ');
  return ` · ${ilk}${eksik.length > 3 ? ` +${eksik.length - 3}` : ''} fiyatı alınamadı`;
}

export function DegerKarti({ ozet, fiyatYasi, gunlukEtiket, bayatSayisi = 0, dagilim = null, ilkAlim = null, alimlar = [] }: {
  ozet: PortfoyOzeti | null;
  fiyatYasi: string | null;
  gunlukEtiket: string | null;
  /** Son fiyatı beklenen son işlem gününden eski sembol sayısı; > 0 ise fiyat yaşı satırına eklenir. */
  bayatSayisi?: number;
  /** En büyük pay satırı için (İ4). */
  dagilim?: Dagilim | null;
  /** En eski `alis_tarihi` (getiri notu). */
  ilkAlim?: string | null;
  /** Aralıkta alınmış pozisyon notu ve alış işaretleri için. */
  alimlar?: readonly { sembol: string; alis_tarihi?: string | null }[];
}) {
  const [aralik, setAralik] = useState<PortfoyAraligi | null>(null);
  if (!ozet) {
    return (
      <section aria-label="Portföy değeri" className="pt-1">
        <div aria-busy="true">
          <p className="text-[12.5px] text-k2-t2">Toplam değer</p>
          <Parca className="mt-2 h-[30px] w-[170px]" />
          <Parca className="mt-3 h-[16px] w-full" />
          <Parca className="mt-2 h-[16px] w-4/5" />
          <Parca className="mt-4 h-[27px] w-[120px]" />
        </div>
      </section>
    );
  }
  const kapsam = kapsamMetni(ozet.fiyatliPozisyon, ozet.toplamPozisyon);
  const g = ozet.gunluk;
  const gorunum = aralikGorunumu(ozet.egri, aralik, alimlar);
  const dusus = dususOzeti(ozet.egri);
  const enBuyuk = dagilim?.dilimler[0] ?? null;
  const dususKapsam = kapsam ? `; ${ozet.fiyatliPozisyon}/${ozet.toplamPozisyon} pozisyon` : '';
  return (
    // Referanstaki gibi kutusuz (Hisse Detay fiyat başlığı dili); satırlar ince çizgiyle ayrılır.
    <section aria-label="Portföy değeri" className="pt-1">
      <p className="text-[12.5px] text-k2-t2">
        Toplam değer{kapsam}{eksikMetni(ozet.eksik)}
      </p>
      <div className="mt-1 flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className="text-[28px] font-bold leading-[1.15] tracking-[-0.02em] tabular-nums text-k2-ink">
            {fmtTL(ozet.toplamDeger, 0)}{ozet.toplamDeger != null && ' ₺'}
          </span>
          <span data-ozet="getiri" className={OZET_SATIRI}>
            <Degisim deger={ozet.karPct} renkli ondalik={1} />
          </span>
        </div>
        {gorunum && <PortfoyEgrisi gorunum={gorunum} />}
      </div>
      {ozet.toplamDeger == null && <p className="mt-1 text-[13px] text-k2-t2">fiyatlar şu an alınamadı</p>}
      <Dipnot className="mt-1">Getiri{kapsam} · {getiriNotu(ilkAlim)}</Dipnot>

      <div className="mt-2.5 flex flex-col gap-1">
        <p data-ozet="dusus" className={OZET_SATIRI}>
          <span className="text-k2-t2">
            {dusus ? `En derin düşüş · ${dusus.pencere} (kısa pencere${dususKapsam}):` : 'En derin düşüş:'}
          </span>{' '}
          {dusus ? <span className={`tabular-nums ${yonSinifi(dusus.pct, 1)}`}>{yuzdeIsaretli(dusus.pct, 1)}</span> : <span className="text-k2-t2">veri yok</span>}
        </p>
        <p data-ozet="pay" className={OZET_SATIRI}>
          <span className="text-k2-t2">En büyük pay:</span>{' '}
          {enBuyuk ? (
            <span className="text-k2-ink">
              {enBuyuk.ad} <span className="tabular-nums">%{enBuyuk.pct.toFixed(0)}</span>
              {dagilim?.baz === 'maliyet' && <span className="text-k2-t2"> (maliyete göre)</span>}
            </span>
          ) : (
            <span className="text-k2-t2">veri yok</span>
          )}
        </p>
      </div>

      {gorunum && (
        <>
          <AralikHaplari gorunum={gorunum} onSec={setAralik} />
          <AralikNotlari gorunum={gorunum} />
        </>
      )}

      <div className="mt-3 border-t border-k2-cizgi pt-1">
        <BilgiSatiri
          etiket={`Toplam K/Z${kapsam}`}
          deger={ozet.kar == null ? '—' : `${isaretli(ozet.kar)} ₺`}
          degerSinifi={yonSinifi(ozet.kar, 0)}
        />
        {g && (
          <BilgiSatiri
            etiket={`Günlük değişim · ${gunlukEtiket ?? ''}`}
            alt={g.kapsam < ozet.toplamPozisyon ? `${g.kapsam}/${ozet.toplamPozisyon} pozisyon` : undefined}
            deger={<><Degisim deger={g.pct} renkli ok={false} /> <span className={yonSinifi(g.pct)}>· {isaretli(g.kar)} ₺</span></>}
          />
        )}
        <BilgiSatiri etiket="Maliyet (tümü)" deger={`${fmtTL(ozet.toplamMaliyet, 0)} ₺`} />
      </div>
      {fiyatYasi && (
        <Dipnot className="mt-1.5">
          {fiyatYasi}{bayatSayisi > 0 && ` · ${bayatSayisi} fiyat bayat`}
        </Dipnot>
      )}
    </section>
  );
}

/** Sektör halkası (kabul 14). `dagilim` null → iskelet (değer bazlı yüzde fiyat gelmeden gösterilmez). */
export function DagilimKarti({ dagilim }: { dagilim: Dagilim | null }) {
  if (!dagilim) {
    return (
      <section aria-busy="true" aria-labelledby="portfoy-sektor">
        <BolumBasligi id="portfoy-sektor">Sektör dağılımı</BolumBasligi>
        <Parca className="mt-1 h-[96px] w-full" />
      </section>
    );
  }
  if (dagilim.dilimler.length === 0) return null;
  const ilk = dagilim.dilimler.slice(0, DILIM_RENKLERI.length);
  const kalan = dagilim.dilimler.slice(DILIM_RENKLERI.length);
  const dilimler = [
    ...ilk.map((d, i) => ({ ad: d.ad, pct: d.pct, renk: DILIM_RENKLERI[i]! })),
    ...(kalan.length > 0 ? [{ ad: `Diğer (${kalan.length} sektör)`, pct: kalan.reduce((a, d) => a + d.pct, 0), renk: DIGER_RENK }] : []),
  ];
  const halka = halkaDilimleri(dilimler, 34);
  return (
    // Referanstaki "Varlık Dağılımı" gibi bölüm başlığı + kutusuz halka ve lejant.
    <section aria-labelledby="portfoy-sektor">
      <BolumBasligi id="portfoy-sektor" not={dagilim.baz === 'maliyet' ? 'maliyete göre' : 'güncel değere göre'}>Sektör dağılımı</BolumBasligi>
      <div className="mt-1 flex items-center gap-5">
        <svg width="96" height="96" viewBox="0 0 96 96" className="shrink-0" aria-hidden focusable="false">
          {halka.map((d, i) => (
            <circle key={i} cx="48" cy="48" r="34" fill="none" className={dilimler[i]!.renk.cizgi} strokeWidth="14" strokeDasharray={d.dashArray} strokeDashoffset={d.offset} transform="rotate(-90 48 48)" />
          ))}
        </svg>
        <ul className="flex min-w-0 flex-1 flex-col gap-2" aria-label="Sektör payları">
          {dilimler.map((d) => (
            <li key={d.ad} className="flex items-center gap-2.5">
              <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${d.renk.nokta}`} />
              <span className="min-w-0 flex-1 truncate text-[13.5px] text-k2-ink">{d.ad}</span>
              <span className="text-[13.5px] font-semibold tabular-nums text-k2-ink">%{d.pct.toFixed(0)}</span>
            </li>
          ))}
        </ul>
      </div>
      {dagilim.baz === 'maliyet' && (
        <Dipnot className="mt-2.5">Bazı fiyatlar alınamadığı için dağılım maliyet bazlı: yüzdeler maliyete göre.</Dipnot>
      )}
    </section>
  );
}

/** Varlık satırı (mobil kart / masaüstü tablo). Modül düzeyinde: üst bileşen yeniden çizince sökülüp takılmaz. */
export function HoldingCard({ g, acik, fiyatYukleniyor, bayat, onToggle, onEdit, onRemove }: {
  g: Grup;
  acik: boolean;
  fiyatYukleniyor: boolean;
  bayat: string | null;
  onToggle: () => void;
  onEdit: (p: Pozisyon) => void;
  onRemove: (id: string) => void;
}) {
  const deger = fiyatYukleniyor ? <Parca className="ml-auto h-[14px] w-[64px]" /> : <>{fmtTL(g.deger, 0)}{g.deger != null && ' ₺'}</>;
  const durum = !fiyatYukleniyor && g.price == null ? 'fiyat alınamadı' : bayat;
  return (
    <li className="py-0.5">
      <div className="flex items-center gap-3 py-2.5">
        {/* prefetch kapalı: yükleme sırasında (iskelet kısa) bütün satırlar görünür alana girip hisse sayfalarını önceden
            istemesin — Portföy istek sayısı K3 öncesinin üstüne çıkmasın (K3 Faz B ölçümü). */}
        <Link href={`/hisse/${g.sembol}`} prefetch={false} className="flex min-w-0 flex-1 items-center gap-3 rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-k2-vurgu-acik">
          <ListeLogosu sembol={g.sembol} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-k2-ink">{g.sembol}</span>
            <span className="block text-[12.5px] tabular-nums text-k2-t2 lg:hidden">{fmtTL(g.totalLot, 0)} lot · ort. {fmtTL(g.avgCost)}</span>
            <span className="hidden truncate text-[12.5px] text-k2-t2 lg:block">{g.sektor}</span>
            {durum && <span className="block text-[11.5px] text-k2-t3">{durum}</span>}
          </span>
          {/* Masaüstü tablo sütunları */}
          <span className="hidden w-[70px] text-right text-[13.5px] tabular-nums text-k2-t2 lg:block">{fmtTL(g.totalLot, 0)}</span>
          <span className="hidden w-[90px] text-right text-[13.5px] tabular-nums text-k2-t2 lg:block">{fmtTL(g.avgCost)}</span>
          <span className="hidden w-[110px] text-right text-[13.5px] font-semibold tabular-nums text-k2-ink lg:block">{deger}</span>
          <span className="w-[92px] text-right">
            <span className="block text-[14px] font-semibold tabular-nums text-k2-ink lg:hidden">{deger}</span>
            {fiyatYukleniyor ? (
              <Parca className="ml-auto mt-1 h-[14px] w-[50px]" />
            ) : (
              <Degisim deger={g.karPct} renkli ok={false} ondalik={1} className="block text-[13px] font-semibold" />
            )}
          </span>
        </Link>
        <button
          type="button"
          onClick={onToggle}
          className="shrink-0 rounded-[8px] px-2 py-1 text-[16px] leading-none text-k2-t2 hover:bg-k2-balon hover:text-k2-ink"
          aria-label={`${g.sembol} pozisyonlarını yönet`}
          aria-expanded={acik}
        >
          ⋯
        </button>
      </div>
      {acik && (
        <div className="mb-2 rounded-[10px] border border-k2-cizgi bg-k2-balon px-3 py-1.5">
          {g.positions.map((p) => {
            const kalan = p.hedef_fiyat && g.price ? ((p.hedef_fiyat - g.price) / g.price) * 100 : null;
            return (
              <div key={p.id} className="flex items-center justify-between gap-2 py-1.5 text-[12.5px]">
                <span className="min-w-0">
                  <span className="tabular-nums text-k2-t2">{fmtTL(p.miktar, 0)} lot × {fmtTL(p.alis_fiyati)} ₺ · {p.alis_tarihi}</span>
                  {p.hedef_fiyat && (
                    <span className="ml-2 tabular-nums text-k2-t3">
                      kendi hedefin {fmtTL(p.hedef_fiyat)} ₺{kalan != null ? ` (${yuzdeIsaretli(kalan, 1)})` : ''}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 gap-3">
                  <button type="button" onClick={() => onEdit(p)} className="font-semibold text-k2-vurgu-acik hover:underline">Düzenle</button>
                  <button type="button" onClick={() => onRemove(p.id)} className="font-semibold text-k2-kirmizi hover:underline">Sil</button>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </li>
  );
}

const AI_ANALIZ = '/sohbet?q=Portf%C3%B6y%C3%BCm%C3%BC%20detayl%C4%B1%20analiz%20et';

/**
 * AI Asistan'a geçiş — ayrı, açıkça "AI" etiketli tek satır (İ6). Kural tabanlı rakamlar bu bağlantının içinde yazılmaz:
 * kullanıcı hesaplanan değeri AI yorumu sanmasın (K3 Faz B dürüstlük DÜZELT).
 */
export function AiAnalizSatiri() {
  return (
    <Link
      href={AI_ANALIZ}
      className="flex items-center gap-2.5 rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-3 transition-colors hover:border-k2-hap-kenar focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-k2-vurgu-acik"
    >
      <span className="shrink-0 rounded-full border border-k2-vurgu/70 px-2 py-0.5 text-[11.5px] font-bold text-k2-vurgu-acik">AI</span>
      <span className="min-w-0 flex-1 text-[14px] font-semibold text-k2-ink">Portföyünü AI Asistan&apos;la incele</span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-k2-t2" strokeWidth={1.8} />
    </Link>
  );
}
