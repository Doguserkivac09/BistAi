'use client';

/**
 * Sayfa geçişi — "Edge çizgisi" (docs/specs/2026-12-20-sayfa-gecisi.md madde 3).
 *
 * Tıklama anında üst kenarda markanın yeşiliyle ince bir çizgi soldan sağa ilerler; ucunda
 * logodaki küçük kare taşınır. Sayfa hazır olunca çizgi tamamlanıp söner. Yapay bekleme
 * yok: çizgi yalnız gerçek bekleme süresince görünür. Mantık saf fonksiyonlarda
 * (`lib/sayfa-gecisi.ts`, birim testli); burada yalnız React bağlantısı ve görünüm.
 *
 * Tetikleme (Next 14'te router olayı yok):
 *  - belgeye **yakalama aşamasında** tıklama dinleyicisi (`<Link>`'in preventDefault'undan önce)
 *  - `router.push` geçişleri için `useSayfaGecisi().gecisBaslat()`
 *  - bitiş: `usePathname` değişimi; içerik alanında `loading.tsx` bağlıysa o sökülene kadar sürer
 *  - 8 sn'de yanıt yoksa kendiliğinden söner
 *
 * Görsel: `app/globals.css` (`.ie-edge-*`); `prefers-reduced-motion` altında hareket yok.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  gecisKontrolcusu,
  gecisTiklamasiMi,
  type GecisEvresi,
  type GecisKontrolcusu,
} from '@/lib/sayfa-gecisi';

interface SayfaGecisiApi {
  /** `router.push` gibi bağlantısız geçişlerden hemen önce çağrılır. */
  gecisBaslat: () => void;
  yuklemeBasladi: () => void;
  yuklemeBitti: () => void;
}

// Kabuk dışında (sağlayıcısız) kullanımda sessizce etkisiz.
const ETKISIZ: SayfaGecisiApi = {
  gecisBaslat: () => undefined,
  yuklemeBasladi: () => undefined,
  yuklemeBitti: () => undefined,
};

const SayfaGecisiBaglami = createContext<SayfaGecisiApi>(ETKISIZ);

export function useSayfaGecisi(): SayfaGecisiApi {
  return useContext(SayfaGecisiBaglami);
}

export function SayfaGecisiSaglayici({ children }: { children: React.ReactNode }) {
  const [evre, setEvre] = useState<GecisEvresi>('bos');
  // Her yeni başlangıçta çizgi baştan çizilsin (sönerken gelen tıklama dahil).
  const [tur, setTur] = useState(0);
  const kontrolcu = useRef<GecisKontrolcusu | null>(null);
  if (kontrolcu.current === null) {
    kontrolcu.current = gecisKontrolcusu((yeni) => {
      if (yeni === 'ilerliyor') setTur((t) => t + 1);
      setEvre(yeni);
    });
  }

  const gecisBaslat = useCallback(() => kontrolcu.current?.basla(), []);
  const yuklemeBasladi = useCallback(() => kontrolcu.current?.yuklemeBasladi(), []);
  const yuklemeBitti = useCallback(() => kontrolcu.current?.yuklemeBitti(), []);

  // Yakalama aşaması: Next <Link> kendi tıklama işleyicisinde preventDefault eder; ondan önce yakalanır.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const hedef = e.target instanceof Element ? e.target.closest('a') : null;
      if (!(hedef instanceof HTMLAnchorElement) || !hedef.href) return;
      const gecis = gecisTiklamasiMi(
        e,
        { href: hedef.href, target: hedef.getAttribute('target'), download: hedef.hasAttribute('download') },
        window.location.href,
      );
      if (gecis) kontrolcu.current?.basla();
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  const pathname = usePathname();
  const oncekiYol = useRef(pathname);
  useEffect(() => {
    if (oncekiYol.current === pathname) return;
    oncekiYol.current = pathname;
    kontrolcu.current?.yolDegisti();
  }, [pathname]);

  useEffect(() => () => kontrolcu.current?.temizle(), []);

  const api = useMemo(() => ({ gecisBaslat, yuklemeBasladi, yuklemeBitti }), [gecisBaslat, yuklemeBasladi, yuklemeBitti]);

  return (
    <SayfaGecisiBaglami.Provider value={api}>
      {evre !== 'bos' && <EdgeCizgisi key={tur} evre={evre} />}
      {children}
    </SayfaGecisiBaglami.Provider>
  );
}

function EdgeCizgisi({ evre }: { evre: GecisEvresi }) {
  // İlk boyamada çizgi solda ince bir parça; bir sonraki stil hesabında hedefe "koşar"
  // (CSS transition). Geçiş hedefi değişince transition kaldığı yerden devam eder:
  // "bitiyor" anında çizgi bulunduğu noktadan sona tamamlanır.
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el || el.dataset.faz === 'kosu') return;
    void el.getBoundingClientRect(); // başlangıç stilini sabitle (transition tetiklensin)
    el.dataset.faz = 'kosu';
  }, []);

  return (
    <div ref={ref} aria-hidden data-testid="edge-cizgi" data-evre={evre} className="ie-edge-cizgi">
      <div className="ie-edge-ilerleme">
        <span className="ie-edge-kare" />
      </div>
    </div>
  );
}

/**
 * İçerik alanındaki yükleme ekranı (`app/(uygulama)/loading.tsx`) bağlı olduğu sürece
 * çizgi bitmez. Görünmez işaret.
 */
export function YuklemeIsareti() {
  const { yuklemeBasladi, yuklemeBitti } = useSayfaGecisi();
  useEffect(() => {
    yuklemeBasladi();
    return () => yuklemeBitti();
  }, [yuklemeBasladi, yuklemeBitti]);
  return null;
}
