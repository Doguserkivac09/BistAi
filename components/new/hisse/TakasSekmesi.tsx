/**
 * K2 "Takas" sekmesi (kullanıcı kararı 3): sekme kalır, veri gösterilmez. Takas ve aracı kurum dağılımı
 * lisanslı veridir; ücretsiz/izinli kaynak yok (CLAUDE.md "Bilinen veri sınırları"). Uydurma ya da
 * vekil veri yok (İ3).
 */

import { Kart, KartBasligi, Dipnot } from '@/components/new/k2/ortak';

export const TAKAS_METNI = 'Takas ve kurum verisi lisanslı; şimdilik gösterilemiyor.';

export function TakasSekmesi() {
  return (
    <Kart>
      <KartBasligi>Takas ve kurum hareketleri</KartBasligi>
      <p className="text-[14px] leading-[1.5] text-k2-ink/90">{TAKAS_METNI}</p>
      <Dipnot className="mt-2">Lisanslı bir kaynak bağlandığında bu bölüm açılacak; o zamana kadar tahmini ya da vekil bir değer gösterilmez.</Dipnot>
    </Kart>
  );
}
