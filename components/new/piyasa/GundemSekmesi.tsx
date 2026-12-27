'use client';

import { useMemo, useState } from 'react';
import { ENABLE_ECONOMIC_CALENDAR } from '@/lib/flags';
import { EKONOMI_EVENTS } from '@/lib/ekonomi-takvimi';
import type { HaberItem } from '@/app/api/haber/route';
import type { KapDuyuru } from '@/lib/kap';
import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { CipSecici } from '@/components/new/k1/CipSecici';
import { GozlemMaddesi } from '@/components/new/k1/GozlemMaddesi';

/**
 * Piyasa › Gündem sekmesi (PiyasaScreen'den davranışı değişmeden taşındı; spec 2026-12-22-piyasa-buyuk-resim Faz 1b,
 * kabul 13: PiyasaScreen yalnız veri durumu + sekme + kompozisyon). Veri: /api/haber + /api/kap + lib/ekonomi-takvimi
 * (ENABLE_ECONOMIC_CALENDAR bayrağı arkasında — /haberler sayfasındaki ile aynı davranış).
 * K1 görünümü (docs/specs/2026-12-27-tasarim-k1.md Faz 1c): kaynak süzgeci `CipSecici`, her öğe `GozlemMaddesi`
 * (tür etiketi her türde aynı mavi — yalnız türü söyler, yön bildirmez).
 */
type GundemSrc = 'all' | 'haber' | 'kap' | 'takvim';

const TUR_ETIKETI: Record<'haber' | 'kap' | 'takvim', string> = { haber: 'Haber', kap: 'KAP', takvim: 'Takvim' };

const zamanMetni = (t: number) => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function GundemSekmesi({ haberler, kap, yukleniyor }: { haberler: HaberItem[]; kap: KapDuyuru[]; yukleniyor: boolean }) {
  const [gundemSrc, setGundemSrc] = useState<GundemSrc>('all');

  const gundemFeed = useMemo(() => {
    type Item = { type: 'haber' | 'kap' | 'takvim'; title: string; source: string; time: string; sortAt: number; importance?: string };
    const items: Item[] = [];
    for (const h of haberler) items.push({ type: 'haber', title: h.baslik, source: h.kaynak, time: zamanMetni(new Date(h.tarih).getTime()), sortAt: new Date(h.tarih).getTime() });
    for (const k of kap) items.push({ type: 'kap', title: `${k.sirket ?? k.sembol}: ${k.baslik}`, source: 'KAP', time: zamanMetni(new Date(k.tarih).getTime()), sortAt: new Date(k.tarih).getTime() });
    if (ENABLE_ECONOMIC_CALENDAR) {
      const now = Date.now();
      for (const e of EKONOMI_EVENTS) {
        const t = new Date(`${e.tarih}T${e.saat ?? '00:00'}`).getTime();
        if (t >= now) items.push({ type: 'takvim', title: e.baslik, source: e.ulke, time: zamanMetni(t), sortAt: t, importance: e.onem });
      }
    }
    return items.sort((a, b) => b.sortAt - a.sortAt);
  }, [haberler, kap]);
  const filteredFeed = gundemSrc === 'all' ? gundemFeed : gundemFeed.filter((x) => x.type === gundemSrc);
  const upcomingEvents = useMemo(() => {
    if (!ENABLE_ECONOMIC_CALENDAR) return [];
    const now = Date.now();
    return EKONOMI_EVENTS
      .map((e) => ({ ...e, t: new Date(`${e.tarih}T${e.saat ?? '00:00'}`).getTime() }))
      .filter((e) => e.t >= now)
      .sort((a, b) => a.t - b.t)
      .slice(0, 5);
  }, []);

  const secenekler: { key: GundemSrc; label: string }[] = [
    { key: 'all', label: 'Tümü' },
    { key: 'haber', label: 'Haber' },
    { key: 'kap', label: 'KAP' },
    ...(ENABLE_ECONOMIC_CALENDAR ? [{ key: 'takvim' as const, label: 'Takvim' }] : []),
  ];

  return (
    <div>
      <div className="mt-6">
        <CipSecici secenekler={secenekler} etkin={gundemSrc} onSec={setGundemSrc} etiket="Gündem kaynağı" />
      </div>
      <div className="mt-2">
        {yukleniyor ? (
          <div className="mt-2 flex flex-col gap-3">{[...Array(6)].map((_, i) => <div key={i} className="h-[64px] animate-pulse rounded-[10px] bg-k1-fill" />)}</div>
        ) : filteredFeed.length === 0 ? (
          <p className="py-8 text-center text-[15px] text-k1-t2">Bu kaynakta gösterilecek içerik yok.</p>
        ) : (
          <ul>
            {filteredFeed.slice(0, 30).map((item, i) => (
              <li key={i}>
                <GozlemMaddesi etiket={TUR_ETIKETI[item.type]} baslik={`“${item.title}”`} meta={[item.source, item.time]} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {ENABLE_ECONOMIC_CALENDAR && upcomingEvents.length > 0 && (
        <section>
          <BolumBasligi>Ekonomi takvimi</BolumBasligi>
          <ul className="divide-y divide-k1-cizgi border-b border-k1-cizgi">
            {upcomingEvents.map((e) => (
              <li key={e.id} className="py-3">
                <p className="text-[15px] font-semibold text-k1-ink">{e.baslik}</p>
                <p className="text-[13px] text-k1-t2">{e.ulke} · {e.saat} · {e.onem}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
