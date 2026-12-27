import Link from 'next/link';
import { Wordmark } from '@/components/new/brand';
import { MAINTENANCE } from '@/lib/maintenance';

/**
 * Masaüstü kenar çubuğu, K1 dili (docs/specs/2026-12-27-tasarim-k1.md "Masaüstü"): cam ada
 * yerine zemin rengi ve sağda 1px `k1-cizgi`; etkin öğede solda 2px `k1-up` çizgi (yön rengi
 * değil, vurgu) ve kalın yazı. Öğeler ve bakım davranışı K1 öncesiyle aynı; "AI Asistan"
 * yazısı kalır (İ6). `aside nav` yapısı e2e/05-sayfa-gecisi.spec.ts'in seçicisi.
 */

interface KenarOgesi {
  href: string;
  label: string;
  /** Bakımdaki bölüm — bağlantı kalır, durumu yazıyla görünür (lib/maintenance.ts). */
  bakim?: boolean;
}

const KENAR_MENU: KenarOgesi[] = [
  { href: '/bugun', label: 'Bugün' },
  { href: '/firsatlar', label: 'Fırsatlar', bakim: MAINTENANCE.firsatlar },
  { href: '/portfolyo', label: 'Portföyüm' },
  { href: '/makro', label: 'Piyasa' },
  { href: '/viop', label: 'VIOP', bakim: MAINTENANCE.viop },
  { href: '/fonlar', label: 'Fonlar' },
  // AI Portföyleri bakımda link TAMAMEN gizlenir (rozetle kalmaz) — lib/maintenance.ts `aiPortfoyler`.
  ...(MAINTENANCE.aiPortfoyler ? [] : [{ href: '/ai-portfoyler', label: 'AI Portföyleri' }]),
  { href: '/sohbet', label: 'AI Asistan' },
];

const etkinMi = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function KenarCubugu({ pathname }: { pathname: string }) {
  return (
    <aside className="hidden w-[230px] shrink-0 flex-col border-r border-k1-cizgi bg-k1-zemin px-4 py-5 font-sans lg:sticky lg:top-0 lg:flex lg:h-screen">
      <Link href="/bugun" className="flex items-center px-3">
        <Wordmark size={16} markSize={28} />
      </Link>

      <nav aria-label="Bölümler" className="mt-7 flex flex-col">
        {KENAR_MENU.map((it) => {
          const aktif = etkinMi(pathname, it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={aktif ? 'page' : undefined}
              className={`relative flex items-center px-3 py-2.5 text-[15px] transition-colors ${
                aktif ? 'font-semibold text-k1-ink' : 'font-medium text-k1-t2 hover:text-k1-ink'
              }`}
            >
              {aktif && <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-k1-up" aria-hidden />}
              {it.label}
              {it.bakim && <span className="ml-auto text-[12px] font-normal text-k1-t2">bakımda</span>}
            </Link>
          );
        })}
      </nav>

      <div className="flex-1" />
      <Link
        href="/profil"
        aria-current={etkinMi(pathname, '/profil') ? 'page' : undefined}
        className="flex flex-col border-t border-k1-cizgi px-3 pt-4"
      >
        <span className="text-[14px] font-semibold text-k1-ink">Hesabım</span>
        <span className="text-[13px] text-k1-t2">Hesap ve ayarlar</span>
      </Link>
    </aside>
  );
}
