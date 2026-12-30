'use client';

/**
 * K2 "Haberler" sekmesi (spec "F", kullanıcı kararı 3; DÜZELT 11). Eski HisseDetailClient gömülmez; yalnız
 * iki uç okunur: `/api/haber?sembol=` (hisse haberleri) ve `/api/kap?sembol=` (KAP duyuruları). Üstte mevcut
 * "Haber fiyatlandı mı?" bileşeni (`components/HaberEtkisi`, kendi ucunu okur). Hata ≠ boş (M4): haber
 * isteği başarısızsa "Haberler şu an alınamadı"; boşsa "güncel haber bulunamadı". KAP bot korumalı olduğu
 * için çoğu zaman okunamaz ve lib/kap.ts hatayı 200 + [] olarak döndürür: boş liste de KAP notu gösterir, varsa duyurular.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import type { KapDuyuru } from '@/lib/kap';
import HaberEtkisi from '@/components/HaberEtkisi';
import { Kart, KartBasligi, DurumKarti, Iskelet } from '@/components/new/k2/ortak';

export const KAP_NOTU = 'KAP açıklamaları şu an alınamıyor; aşağıda hisseyle ilgili haber akışı var.';
export const HABER_ALINAMADI = 'Haberler şu an alınamadı.';

/** `/api/haber` yanıt satırı (uçtaki `HaberItem` ile aynı alanlar). */
interface HaberItem { baslik: string; link: string; tarih: string; kaynak: string }

type Okuma<T> = { durum: 'yukleniyor' | 'tamam' | 'hata'; liste: T[] };

const TARIH = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', year: 'numeric' });
function tarihMetni(iso: string | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? TARIH.format(new Date(t)) : '';
}

async function listeOku<T>(adres: string, alan: 'haberler' | 'duyurular'): Promise<T[]> {
  const r = await fetch(adres);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const d = (await r.json()) as Record<string, unknown>;
  const l = d?.[alan];
  if (!Array.isArray(l)) throw new Error('beklenmeyen yanıt');
  return l as T[];
}

function useListe<T>(adres: string, alan: 'haberler' | 'duyurular', ad: string): Okuma<T> {
  const [s, setS] = useState<Okuma<T>>({ durum: 'yukleniyor', liste: [] });
  useEffect(() => {
    let iptal = false;
    setS({ durum: 'yukleniyor', liste: [] });
    listeOku<T>(adres, alan)
      .then((liste) => { if (!iptal) setS({ durum: 'tamam', liste }); })
      .catch((e: unknown) => {
        console.warn(`[HisseDetay] ${ad} okunamadı:`, e instanceof Error ? e.message : e);
        if (!iptal) setS({ durum: 'hata', liste: [] });
      });
    return () => { iptal = true; };
  }, [adres, alan, ad]);
  return s;
}

function Satir({ href, baslik, alt }: { href: string; baslik: string; alt: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 border-t border-k2-cizgi py-2.5 first:border-t-0 first:pt-1">
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[13.5px] font-medium leading-[1.35] text-k2-ink">{baslik}</span>
        {alt && <span className="mt-0.5 block text-[11.5px] text-k2-t3">{alt}</span>}
      </span>
      <ExternalLink aria-hidden className="mt-0.5 h-[14px] w-[14px] shrink-0 text-k2-t3" />
    </a>
  );
}

/** Saf görünüm (test bunu çizer). */
export function HaberlerGorunum({ sembol, haber, kap }: { sembol: string; haber: Okuma<HaberItem>; kap: Okuma<KapDuyuru> }) {
  return (
    <div className="flex flex-col gap-3">
      {/* lib/kap.ts hatayı 200 + [] olarak yutuyor (KAP bot korumalı): boş liste "duyuru yok" demek değil. */}
      {(kap.durum === 'hata' || (kap.durum === 'tamam' && kap.liste.length === 0)) && <DurumKarti>{KAP_NOTU}</DurumKarti>}
      {kap.liste.length > 0 && (
        <Kart>
          <KartBasligi>KAP duyuruları</KartBasligi>
          {kap.liste.slice(0, 6).map((d) => (
            <Satir key={d.id} href={d.url} baslik={d.baslik} alt={[d.kategoriAdi, tarihMetni(d.tarih)].filter(Boolean).join(' · ')} />
          ))}
        </Kart>
      )}
      {haber.durum === 'yukleniyor' ? (
        <Iskelet yukseklik={160} />
      ) : haber.durum === 'hata' ? (
        <DurumKarti>{HABER_ALINAMADI}</DurumKarti>
      ) : haber.liste.length === 0 ? (
        <Kart>
          <p className="text-[14px] text-k2-t2">{sembol} için güncel haber bulunamadı.</p>
          <Link href="/haberler" className="mt-2 inline-block text-[13px] font-semibold text-k2-vurgu-acik">Günün tüm haberleri →</Link>
        </Kart>
      ) : (
        <Kart>
          <KartBasligi>{sembol} haberleri</KartBasligi>
          {haber.liste.map((h, i) => (
            <Satir key={`${h.link}-${i}`} href={h.link} baslik={h.baslik} alt={[h.kaynak, tarihMetni(h.tarih)].filter(Boolean).join(' · ')} />
          ))}
        </Kart>
      )}
    </div>
  );
}

export function HaberlerSekmesi({ sembol }: { sembol: string }) {
  const s = encodeURIComponent(sembol);
  const haber = useListe<HaberItem>(`/api/haber?sembol=${s}`, 'haberler', 'haberler');
  const kap = useListe<KapDuyuru>(`/api/kap?sembol=${s}`, 'duyurular', 'KAP duyuruları');
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-[14px] border border-k2-kenar bg-k2-kart p-4 empty:hidden">
        <HaberEtkisi sembol={sembol} />
      </div>
      <HaberlerGorunum sembol={sembol} haber={haber} kap={kap} />
    </div>
  );
}
