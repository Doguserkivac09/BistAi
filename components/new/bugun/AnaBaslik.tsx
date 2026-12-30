import { useState } from 'react';
import Link from 'next/link';
import { Bell, User } from 'lucide-react';
import { Wordmark } from '@/components/new/brand';

/**
 * Ana Sayfa üst satırı (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz A madde 1, kabul 3–4): solda logo, sağda
 * zil ve avatar. Yalnız mobilde (`lg:hidden`); masaüstünde kabuğun üst çubuğu ve kenar çubuğu var.
 * - Zil Alarmlar sekmesine gider. Rozet = bugün (İstanbul günü) tetiklenen fiyat alarmı sayısı (`bugunTetiklenenSayisi`);
 *   0 ya da uç hatasında rozet yok. Mavi: kırmızı yalnız düşüşte (K1 kararı 1). Gelen kutusu yok, uydurma sayı yok.
 * - Avatar düz `<img referrerPolicy="no-referrer">` (ProfilScreen deseni; next/image değil); yüklenemezse baş harf.
 *   Oturum yoksa (401) "Giriş yap".
 */
export interface ProfilGorunumu {
  durum: 'yukleniyor' | 'hazir' | 'yok' | 'hata';
  /** Profil adı ya da e-posta (yalnız baş harf için). */
  ad: string | null;
  avatar: string | null;
}

function Avatar({ profil }: { profil: ProfilGorunumu }) {
  const [hata, setHata] = useState(false);
  const harf = profil.ad?.trim().charAt(0).toLocaleUpperCase('tr-TR') || null;
  const kutu = 'flex h-[38px] w-[38px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-k2-kenar bg-k2-balon text-[15px] font-bold text-k2-ink';
  if (profil.durum === 'hazir' && profil.avatar && !hata) {
    return (
      <Link href="/profil" aria-label="Profil" className={kutu}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={profil.avatar} alt="" referrerPolicy="no-referrer" onError={() => setHata(true)} className="h-full w-full object-cover" />
      </Link>
    );
  }
  return (
    <Link href="/profil" aria-label="Profil" className={kutu}>
      {profil.durum === 'yukleniyor' ? null : harf ?? <User aria-hidden className="h-[18px] w-[18px] text-k2-t2" strokeWidth={1.8} />}
    </Link>
  );
}

export function AnaBaslik({ profil, zil }: { profil: ProfilGorunumu; zil: number }) {
  return (
    <div className="flex h-[52px] items-center justify-between lg:hidden">
      <Link href="/bugun" className="flex items-center" aria-label="Ana Sayfa">
        <Wordmark onDark size={16} markSize={26} />
      </Link>
      <div className="flex items-center gap-4">
        <Link href="/portfolyo?tab=alarmlar" aria-label={zil > 0 ? `Alarmlar, bugün tetiklenen ${zil}` : 'Alarmlar'} className="relative p-1 text-k2-ink">
          <Bell aria-hidden className="h-[23px] w-[23px]" strokeWidth={1.8} />
          {zil > 0 && (
            <span className="absolute -right-1 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-k2-logo px-1 text-[11px] font-bold tabular-nums text-k2-ink">
              {zil}
            </span>
          )}
        </Link>
        {profil.durum === 'yok' ? (
          <Link href="/giris" className="rounded-full border border-k2-hap-kenar bg-k2-hap px-3.5 py-1.5 text-[13px] font-semibold text-k2-ink">
            Giriş yap
          </Link>
        ) : (
          <Avatar profil={profil} />
        )}
      </div>
    </div>
  );
}
