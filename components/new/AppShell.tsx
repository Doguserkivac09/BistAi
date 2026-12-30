'use client';

/**
 * Uygulama kabuğu — K1 dili (docs/specs/2026-12-27-tasarim-k1.md Faz 1b).
 *
 * Masaüstü: solda kenar çubuğu (`k1/KenarCubugu`, zemin + sağda ince çizgi) ve üst bar
 * (sembol arama + borsa durumu). K1 Faz 2'den beri Bugün dahil her ekranda (Bugün eskiden kendi
 * aramasını taşıyordu).
 *
 * Mobil: beş sekmeli alt menü `Ana Sayfa · Piyasalar · Keşfet · Portföy · Daha Fazla` (`k1/AltMenu`);
 * "Daha Fazla" alttan kutusuz gruplu bir liste açar (`k1/DahaPenceresi`). Sekme ve liste kuralları
 * tek kaynakta: `lib/alt-menu.ts`.
 *
 * K2 (docs/specs/2026-12-29-k2-hisse-detay.md, 2026-12-30-k3-ana-sayfa-portfoy.md): K2 ekranlarında (`lib/k2.ts`
 * `k2EkraniMi`: hisse detay, Bugün, Portföy) mobil üst bar gizlenir (ekranın kendi başlık satırı var, referanstaki
 * gibi), alt menü ikonlu K2 görünümde, içerik zemini K2. Diğer ekranlar değişmez.
 *
 * İçerik alanı: K1'e geçmemiş ekranlar bugünkü zeminde kalır (`EskiEkranZemini`, geçiş dönemi);
 * K1'e geçmiş ekranlarda (`lib/k1-ekranlar.ts`) K1 zemini.
 *
 * Kalıcı kabuk (docs/specs/2026-12-20-sayfa-gecisi.md): `app/(uygulama)/layout.tsx` kabuğu
 * BİR KEZ sarar; sayfa geçişinde menü/üst bar yerinde kalır, yalnız içerik değişir.
 * `data-baglanma` kaç kez bağlandığını gösterir (e2e: iki geçişten sonra 1 kalmalı).
 * Geçiş çizgisi ve `gecisBaslat()` bağlamı: `SayfaGecisiSaglayici`.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wordmark } from '@/components/new/brand';
import { SymbolSearch } from '@/components/new/SymbolSearch';
import { MisafirSeridi } from '@/components/new/MisafirSeridi';
import { SayfaGecisiSaglayici } from '@/components/new/SayfaGecisi';
import { EskiEkranZemini } from '@/components/new/EskiEkranZemini';
import { k1EkraniMi } from '@/lib/k1-ekranlar';
import { k2EkraniMi } from '@/lib/k2';
import { AltMenu } from '@/components/new/k1/AltMenu';
import { DahaPenceresi } from '@/components/new/k1/DahaPenceresi';
import { KenarCubugu } from '@/components/new/k1/KenarCubugu';
import { BorsaDurumu } from '@/components/new/k1/BorsaDurumu';

// Oturum (sekme) boyunca kabuğun kaç kez bağlandığı — yalnız test/teşhis için DOM'a yazılır.
let kabukBaglanmaSayisi = 0;

/**
 * Gerçek bağlanmaları sayar. React StrictMode geliştirmede efekti iki kez çalıştırır ama
 * ref'i korur; ref bayrağı bu sahte ikinci çalışmayı saymaz. Yeni bağlanma = yeni ref.
 */
function useBaglanmaSayaci(): number {
  const sayildi = useRef(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (sayildi.current) return;
    sayildi.current = true;
    kabukBaglanmaSayisi += 1;
    setN(kabukBaglanmaSayisi);
  }, []);
  return n;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const baglanma = useBaglanmaSayaci();
  const yol = usePathname() ?? '';
  const k2 = k2EkraniMi(yol);
  const [dahaAcik, setDahaAcik] = useState(false);
  // Sabit referans: pencerenin Escape/kaydırma kilidi efekti her boyamada yeniden kurulmasın.
  const kapat = useCallback(() => setDahaAcik(false), []);
  const ac = useCallback(() => setDahaAcik(true), []);

  // Sayfa değişince pencere kapansın (geri tuşu vb. yollarla gezinmede açık kalmasın).
  useEffect(() => {
    setDahaAcik(false);
  }, [yol]);

  return (
    <SayfaGecisiSaglayici>
      <div data-testid="app-shell" data-baglanma={baglanma} className="min-h-screen bg-k1-zemin font-manrope text-k1-ink">
        {/* Misafir oturumunda en üstte uyarı + hesaba geçiş (yalnız misafirde görünür) */}
        <MisafirSeridi />
        <div className="flex min-h-screen w-full lg:items-start">
          <KenarCubugu pathname={yol} />

          <div className="flex min-h-screen min-w-0 flex-1 flex-col">
            {/* Üst bar (masaüstü) — hızlı sembol arama + borsa durumu */}
            <div className="hidden h-[64px] items-center justify-between border-b border-k1-cizgi bg-k1-zemin px-7 lg:flex">
              <SymbolSearch className="w-[320px]" />
              <BorsaDurumu />
            </div>

            {/* Mobil üst bar (logo + borsa durumu) */}
            <div className={`${k2 ? 'hidden' : 'flex'} h-[56px] items-center justify-between border-b border-k1-cizgi bg-k1-zemin px-5 lg:hidden`}>
              <Link href="/bugun" className="flex items-center">
                <Wordmark size={16} markSize={26} />
              </Link>
              <BorsaDurumu />
            </div>

            {/* İçerik — mobilde sabit alt menünün altında kalmasın */}
            <EskiEkranZemini k1={k1EkraniMi(yol)} k2={k2} className="flex-1 pb-28 lg:pb-0">{children}</EskiEkranZemini>
          </div>
        </div>

        <AltMenu pathname={yol} dahaAcik={dahaAcik} onDaha={ac} k2={k2} />
        <DahaPenceresi open={dahaAcik} onClose={kapat} />
      </div>
    </SayfaGecisiSaglayici>
  );
}
