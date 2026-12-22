'use client';

/**
 * İzleme listesi "Aktif Sinyaller" hücresi (app/watchlist/page.tsx'ten ayrıldı).
 * Spec docs/specs/2026-12-22-hiz-siniri-g5.md kapsam 5 (İ3): yükleniyor / alınamadı /
 * kapsam dışı / 20 sınırı dışı / sinyal yok ayrı görünür; eskiden 429 ve ağ hatası "Sinyal yok" diye görünüyordu.
 * Renkli ▲/▼ + şiddet rozeti olduğu gibi taşındı (sicilsiz yön algısı — dürüstlük envanteri, ayrı iş).
 */

import type { SinyalHucreDurumu } from '@/lib/portfolyo-sinyal';

function dirColor(d: string) {
  if (d === 'yukari') return 'text-emerald-400';
  if (d === 'asagi')  return 'text-red-400';
  return 'text-zinc-400';
}

function sevBadge(s: string) {
  if (s === 'güçlü') return 'bg-red-500/20 text-red-400';
  if (s === 'orta')  return 'bg-amber-500/20 text-amber-400';
  return 'bg-zinc-500/20 text-zinc-400';
}

export function SinyalHucresi({ durum }: { durum: SinyalHucreDurumu }) {
  switch (durum.tur) {
    case 'yukleniyor':
      return <span className="text-xs text-text-muted" title="Yükleniyor">—</span>;
    case 'alinamadi':
      return (
        <span className="text-xs text-text-muted" title="Sinyal verisi şu an alınamadı">
          — <span className="text-[10px]">alınamadı</span>
        </span>
      );
    case 'kapsam_disi':
      return <span className="text-xs text-text-muted" title="Bu sembol uygulamanın hisse listesinde değil">kapsam dışı</span>;
    case 'sinir_disi':
      return (
        <span className="text-xs text-text-muted" title="Sinyal taraması izleme listesindeki ilk 20 hisse için yapılır; bu hisse taranmadı">
          — <span className="text-[10px]">ilk 20 hisse taranır</span>
        </span>
      );
    case 'yok':
      return <span className="text-xs text-text-muted">Sinyal yok</span>;
    case 'var': {
      const sinyaller = durum.sinyaller;
      return (
        <div className="flex flex-wrap gap-1">
          {sinyaller.slice(0, 2).map((sig, i) => (
            <span key={i} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${sevBadge(sig.severity)}`}>
              <span className={dirColor(sig.direction)}>
                {sig.direction === 'yukari' ? '▲' : sig.direction === 'asagi' ? '▼' : '→'}
              </span>
              {sig.type}
            </span>
          ))}
          {sinyaller.length > 2 && (
            <span className="text-xs text-text-muted">+{sinyaller.length - 2}</span>
          )}
        </div>
      );
    }
  }
}
