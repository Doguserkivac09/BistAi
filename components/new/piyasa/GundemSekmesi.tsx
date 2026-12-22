'use client';

import { useMemo, useState } from 'react';
import { ENABLE_ECONOMIC_CALENDAR } from '@/lib/flags';
import { EKONOMI_EVENTS } from '@/lib/ekonomi-takvimi';
import type { HaberItem } from '@/app/api/haber/route';
import type { KapDuyuru } from '@/lib/kap';

/**
 * Piyasa › Gündem sekmesi (PiyasaScreen'den davranışı değişmeden taşındı; spec 2026-12-22-piyasa-buyuk-resim Faz 1b,
 * kabul 13: PiyasaScreen yalnız veri durumu + sekme + kompozisyon). Veri: /api/haber + /api/kap + lib/ekonomi-takvimi
 * (ENABLE_ECONOMIC_CALENDAR bayrağı arkasında — /haberler sayfasındaki ile aynı davranış).
 */
type GundemSrc = 'all' | 'haber' | 'kap' | 'takvim';

const feedTypeMeta: Record<'haber' | 'kap' | 'takvim', { label: string; color: string; bg: string }> = {
  haber: { label: 'Haber', color: '#16a35b', bg: 'rgba(22,163,91,0.12)' },
  kap: { label: 'KAP', color: '#6b6ff5', bg: 'rgba(107,111,245,0.12)' },
  takvim: { label: 'Takvim', color: '#c98a00', bg: 'rgba(201,138,0,0.12)' },
};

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

  return (
    <div className="flex flex-col gap-3.5 lg:flex-row lg:gap-6">
      <div className="min-w-0 lg:flex-[1.7]">
        <div className="flex flex-wrap gap-1.5">
          {([['all', 'Tümü'], ['haber', 'Haber'], ['kap', 'KAP'], ...(ENABLE_ECONOMIC_CALENDAR ? [['takvim', 'Takvim'] as const] : [])] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setGundemSrc(key)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-bold transition-colors ${gundemSrc === key ? 'bg-ink text-onink' : 'bg-fill text-t3 hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {yukleniyor ? (
            [...Array(6)].map((_, i) => <div key={i} className="ie-glass h-[64px] animate-pulse rounded-[16px]" />)
          ) : filteredFeed.length === 0 ? (
            <div className="ie-glass rounded-[16px] px-4 py-8 text-center text-[13px] font-medium text-t3">Bu kaynakta gösterilecek içerik yok.</div>
          ) : (
            filteredFeed.slice(0, 30).map((item, i) => {
              const m = feedTypeMeta[item.type];
              return (
                <div key={i} className="ie-glass flex items-start gap-3 rounded-[14px] px-4 py-3">
                  <span className="shrink-0 rounded-[7px] px-2 py-1 text-[10px] font-extrabold" style={{ background: m.bg, color: m.color }}>{m.label}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-ink">{item.title}</div>
                    <div className="mt-0.5 text-[11px] font-medium text-t3">{item.source} · {item.time}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      {ENABLE_ECONOMIC_CALENDAR && upcomingEvents.length > 0 && (
        <div className="mt-1 lg:mt-0 lg:w-[300px] lg:shrink-0">
          <div className="ie-glass rounded-[16px] px-[17px] py-[15px]">
            <div className="mb-2.5 text-[14px] font-extrabold text-ink">Ekonomi takvimi</div>
            <div className="flex flex-col gap-2">
              {upcomingEvents.map((e) => (
                <div key={e.id} className="border-t border-hairline pt-2 first:border-0 first:pt-0">
                  <div className="text-[12px] font-bold text-ink">{e.baslik}</div>
                  <div className="mt-0.5 text-[11px] font-medium text-t3">{e.ulke} · {e.saat} · {e.onem}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
