/**
 * Hisse detay kapsam kararı (saf). Spec docs/specs/2026-12-14-abd-portfoy-temizligi.md Kabul 16.
 *
 * ABD evreni kaldırıldıktan sonra `/hisse/AAPL` gibi BIST dışı bir sembol "— ₺" ve
 * "Sektör medyanı henüz hesaplanmadı" gibi yanıltıcı boş durumlar gösteriyordu (İ3).
 * Karar iki koşulun birlikte sağlanmasına bağlıdır: sembol BIST listesinde değil VE fiyat/mum
 * verisi boş. Yalnız liste üyeliğiyle karar verilmez — listede henüz olmayan yeni halka arzlar
 * verisi geldiği sürece normal ekranı görür.
 */

import { BIST_KUMESI } from '@/lib/sembol-evreni';

export const KAPSAM_DISI_METNI =
  'Bu sembol için Borsa İstanbul verisi bulunamadı. Uygulama şimdilik yalnız Borsa İstanbul hisselerini kapsıyor.';

export function bistDisiVeriYok(p: {
  sembol: string;
  /** Mum verisi hâlâ yükleniyor mu */
  yukleniyor: boolean;
  /** Elde edilen toplam mum sayısı */
  mumSayisi: number;
  /** Bilinen güncel fiyat (yoksa null) */
  fiyat: number | null;
}): boolean {
  if (p.yukleniyor) return false;
  if (BIST_KUMESI.has(p.sembol.trim().toUpperCase())) return false;
  return p.mumSayisi === 0 && p.fiyat == null;
}

/** Hisse detay başlığında hangi eylemlerin görüneceği. */
export interface HisseBaslikEylemleri {
  /** Fiyat alarmı düğmesi (yeni alarm kurma) */
  fiyatAlarmi: boolean;
  /** Aracı kurum bağlantısı */
  araciKurum: boolean;
  /** "Portföye Ekle" düğmeleri + hızlı ekleme penceresi */
  portfoyeEkle: boolean;
  /** İzleme listesi yıldızı (BIST dışında yalnız açılışta izlemedeyse — çıkarma yolu) */
  izleme: boolean;
  /** Başlık alt satırı (kısa ad · sektör) */
  altSatir: boolean;
}

/**
 * Kullanıcı kararı (2026-12-14): BIST dışı ve verisi boş sembolde yeni alarm/portföy kaydı
 * açılmasın ve "… · Diğer" gibi boş bilgi gösterilmesin. İzleme yıldızı yalnız ÇIKARMA için
 * kalır: sembol sayfa açıldığında izleme listesindeyse görünür (eski ABD kaydı çıkarılabilsin),
 * değilse gizlenir (yeni BIST dışı kayıt açılmasın). `izlemedeyken` çağıranda açılıştaki durumdan
 * başlar ve yalnız true'ya kilitlenir — yanlışlıkla çıkaran kullanıcı aynı oturumda geri ekleyebilir.
 * BIST hissesinde yıldız her zaman görünür. Sunucu tarafı sembol doğrulaması: G5 uçlarında
 * `lib/sembol-evreni.ts` (spec 2026-12-22-hiz-siniri-g5).
 */
export function hisseBaslikEylemleri(kapsamDisi: boolean, izlemedeyken?: boolean): HisseBaslikEylemleri {
  return {
    fiyatAlarmi: !kapsamDisi,
    araciKurum: !kapsamDisi,
    portfoyeEkle: !kapsamDisi,
    izleme: !kapsamDisi || izlemedeyken === true,
    altSatir: !kapsamDisi,
  };
}
