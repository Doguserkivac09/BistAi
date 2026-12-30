// Ortak yasal feragat şeridi — karar-yoğun ekranlarda (Hisse Detay, Fırsatlar, VIOP, Bugün).
// Footer'daki global uyarıya ek olarak, kullanıcının skor/sinyal görüp aksiyon aldığı
// noktada görünür. Emir dili nötrleştirmesiyle (getDecisionTr vb.) aynı yasal hedef:
// analiz ≠ yatırım tavsiyesi. Tek kaynak — metni burada değiştir, her ekran güncellenir.
// `gorunum="k1"`: K1'e geçmiş ekranlarda kutusuz, yalnız k1-* token'larıyla (docs/specs/2026-12-27-tasarim-k1.md İ8).
// `gorunum="k2"`: K2 ekranında (Hisse Detay) aynı metin, yalnız k2-* token'larıyla (docs/specs/2026-12-29-k2-hisse-detay.md).
// Varsayılan görünüm geçmemiş ekranlar için değişmeden kalır.
// Şirket logoları marka notu (K3 Faz A0-b, A0-7) tek kaynaktan: `lib/marka-notu.ts`.

import { MARKA_NOTU } from '@/lib/marka-notu';

function Metin({ vurgu }: { vurgu: string }) {
  return (
    <>
      <span className={`font-bold ${vurgu}`}>Yatırım tavsiyesi değildir.</span>{' '}
      Bu sayfadaki skorlar, sinyaller ve analizler yalnızca bilgilendirme amaçlıdır;
      alım-satım önerisi veya kesinlik içermez. Yatırım kararları{' '}
      <span className="font-semibold">kişisel sorumluluğunuzdadır</span> ve geçmiş
      performans gelecek getiriyi garanti etmez. {MARKA_NOTU}
    </>
  );
}

export default function YasalFeragat({ className = '', gorunum }: { className?: string; gorunum?: 'k1' | 'k2' }) {
  if (gorunum === 'k2') {
    return (
      <p role="note" className={`text-[12px] leading-[1.55] text-k2-t3 ${className}`}>
        <Metin vurgu="text-k2-t2" />
      </p>
    );
  }
  if (gorunum === 'k1') {
    return (
      <p role="note" className={`text-[13px] leading-[1.55] text-k1-t2 ${className}`}>
        <Metin vurgu="text-k1-govde" />
      </p>
    );
  }
  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 rounded-[14px] border border-warn/30 bg-warn/[0.07] px-4 py-3 ${className}`}
    >
      <span aria-hidden className="mt-[1px] text-[15px] leading-none">⚠️</span>
      <p className="text-[12.5px] leading-relaxed text-t2">
        <Metin vurgu="text-ink" />
      </p>
    </div>
  );
}
