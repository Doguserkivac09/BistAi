import type { DunyaOkumaYaniti, DunyaSayaclari } from '@/lib/dunya-gundemi/okuma';
import { LISTE_SURUMU, TANINMIS_YAYINLAR } from '@/lib/dunya-gundemi/taninmis-yayinlar';
import { YASAKLI_SURUMU, YASAKLI_YAYINCILAR } from '@/lib/dunya-gundemi/yasakli-yayincilar';
import { tarihGun } from './bicim';
import { olcumAsamasi, SAYAC_YOK } from './metinler';

const Sayi = ({ v }: { v: number | null }) => <span className="tabular-nums font-semibold text-k1-ink">{v ?? '—'}</span>;

const OLCUM_CUMLESI = {
  baslamadi: 'İlk aşamada kaynakların yeterli olup olmadığı 7 gün ölçülecek; kaynak yeterliliği ölçümü henüz başlamadı.',
  suruyor: 'İlk aşamada kaynakların yeterli olup olmadığı 7 gün ölçülüyor.',
  tamamlandi: 'İlk aşamada kaynakların yeterli olup olmadığı ölçüldü: 7 günlük kaynak ölçümü tamamlandı, sonuç değerlendiriliyor.',
} as const;

/** Aday konu sayısı yalnız 7 günlük ölçüm dolunca gösterilir; öncesinde "ölçüm sürüyor (başlangıç: …)". */
function AdayKonu({ v, olcum }: { v: number | null; olcum: DunyaOkumaYaniti['olcum'] | null }) {
  if (olcum?.yediGunDoldu) return <Sayi v={v} />;
  if (olcum?.baslangic) return <span className="font-semibold text-k1-ink">ölçüm sürüyor (başlangıç: <span className="tabular-nums">{tarihGun(olcum.baslangic)}</span>)</span>;
  return <span className="font-semibold text-k1-ink">ölçüm başlamadı (veri yok)</span>;
}

/** "Bu sayfa nasıl çalışır" — kaynaklar, lisans, başlık politikası, listeler ve son 24 saat sayaçları. */
export function NasilCalisir({ sayaclar, olcum }: { sayaclar: DunyaSayaclari | null; olcum: DunyaOkumaYaniti['olcum'] | null }) {
  const yayinlar = TANINMIS_YAYINLAR.map((y) => `${y.ad} (${y.ulke})`);
  const okunmamis = TANINMIS_YAYINLAR.filter((y) => y.sart === 'okunmadi').map((y) => y.ad);
  const hicOkunmadi = okunmamis.length === TANINMIS_YAYINLAR.length;
  const yasakli = YASAKLI_YAYINCILAR.flatMap((y) => y.alanlar);
  return (
    <details className="mt-8 border-y border-k1-cizgi py-3">
      <summary className="cursor-pointer text-[16px] font-semibold text-k1-ink">Bu sayfa nasıl çalışır</summary>
      <div className="mt-3 space-y-2.5 text-[14px] leading-[1.55] text-k1-t2">
        <p>
          Bu sayfa yalnız dünya gündemini izler; BIST&apos;in başlıca sürücüleri olan TCMB kararları, iç siyaset ve ülke
          risk primi burada yok, Piyasa &gt; Gündem sekmesindedir.
        </p>
        <p>
          <span className="font-semibold text-k1-ink">Kaynaklar:</span> GDELT Project&apos;in 15 dakikalık haber meta veri
          dosyaları (GKG; ticari kullanım dahil serbest, atıf zorunlu) ve resmi kurum akışları: Fed, ECB, Avrupa Komisyonu
          (CC BY 4.0), ABD Enerji Bilgi İdaresi (EIA). Sayfa günde 3 kez güncellenir; gerçek zamanlı değildir.
        </p>
        <p>
          <span className="font-semibold text-k1-ink">Başlık politikası:</span> haber yayıncılarının başlıkları gösterilmez.
          Resmi kurum başlıkları olduğu gibi gösterilir. Haber tarihleri, yayın zamanı değil GDELT&apos;in haberi gördüğü
          zamandır.
        </p>
        <p>
          <span className="font-semibold text-k1-ink">
            Tanınmış yayın listesi (sürüm {LISTE_SURUMU}) şu an yalnız {TANINMIS_YAYINLAR.length} yayından oluşuyor:
          </span>{' '}
          {yayinlar.join(', ')}.{' '}
          {hicOkunmadi
            ? 'Hiçbirinin kullanım şartı henüz okunamadı; bu yüzden başlık metinleri saklanmıyor, haberleri yalnız sayılıyor (adres, yayın, zaman ve konu grubu tutulur).'
            : okunmamis.length > 0 &&
              `Kullanım şartı henüz okunamayanlar (başlık metni saklanmıyor, haberleri yalnız sayılıyor): ${okunmamis.join(', ')}.`}{' '}
          {hicOkunmadi &&
            'Şartını okuyabildiğimiz ticari yayıncıların tamamı ticari kullanımı ya da yapay zekâ ile işlemeyi kısıtladığı için liste küçük kaldı; hikâye özeti için gereken kaynak sayısına ulaşılamayabilir. '}
          Yalnız bu listedeki yayınların haber kaydı tutulur; diğerleri yalnız sayılır.
        </p>
        <p>
          <span className="font-semibold text-k1-ink">Kullanılmayan yayıncılar (sürüm {YASAKLI_SURUMU}):</span> kullanım
          şartları ticari kullanımı ya da yapay zekâ ile işlemeyi yasaklayan, izne bağlayan, yalnız kişisel kullanıma izin
          veren ya da şartları belirsiz olduğu için kullanılmayan yayıncılar; haberleri saklanmaz ve işlenmez:{' '}
          {yasakli.join(', ')}.
        </p>
        <p>
          <span className="font-semibold text-k1-ink">Kaynak sayımı:</span> aynı kuruluşun farklı siteleri, aynı içeriği çok
          alan adıyla yayımlayan ağlar ve birebir aynı ajans metnini basan yayınlar tek kaynak sayılır.
        </p>
        <p>
          <span className="font-semibold text-k1-ink">Haber hikâyeleri bu aşamada yok.</span> {OLCUM_CUMLESI[olcumAsamasi(olcum)]}
          Şart: haftada en az 5 kez, aynı konuda en az 2 farklı tanınmış yayından haber gelmesi. Yalnız resmi kurumlardan
          (en az 2 farklı kurum) gelen konular ayrıca sayılır ve raporlanır, ama bu şartın yerine geçmez. Karışık kaynaklı
          konular bu ölçüde sayılmaz. Bu şart sağlanmazsa
          hikâye özeti yayınlanmaz.
        </p>
        {sayaclar === null ? (
          <p className="rounded-[10px] bg-k1-fill px-3 py-2">{SAYAC_YOK}</p>
        ) : (
          <p className="rounded-[10px] bg-k1-fill px-3 py-2">
            Bu aşamada ayrılan haberler işlenmiyor; hikâye aşaması açılmazsa süresi dolunca &apos;bayat düşen&apos; sayılır.{' '}
            Son 24 saatte işlenen GDELT haberi: <Sayi v={sayaclar.islenenGdelt} /> · kullanılmayan yayıncılardan
            atılan: <Sayi v={sayaclar.yasakli} /> · tanınmış yayından gelen{hicOkunmadi ? ' (başlık metni olmadan)' : ''}:{' '}
            <Sayi v={sayaclar.taninmis} /> · hikâye aşaması için ayrılan GDELT haberi (başlık metni saklanabilen
            yayınlardan):{' '}
            {hicOkunmadi ? (
              <span className="font-semibold text-k1-ink">— (şu an başlık metni saklanabilen yayın yok)</span>
            ) : (
              <Sayi v={sayaclar.kuyrugaAlinan} />
            )}{' '}
            · hikâye aşaması için ayrılan resmi kurum yayını: <Sayi v={sayaclar.kuyrugaAlinanResmi} /> · ayrılmış, bekleyen
            (metni olan, GDELT + resmi): <Sayi v={sayaclar.kuyruk} /> · bayat düşen (GDELT + resmi):{' '}
            <Sayi v={sayaclar.bayat} /> · kaçırılan dosya: <Sayi v={sayaclar.kacirilanDosya} /> · son 7 günde aday konu
            (tanınmış GDELT yayınları
            {hicOkunmadi ? '; başlık metni saklanmadığı için şu an hikâyeye dönüşemez' : ''}):{' '}
            <AdayKonu v={sayaclar.adayKume7g} olcum={olcum} /> · yalnız resmi kaynaklarla aday konu:{' '}
            <AdayKonu v={sayaclar.adayKume7gResmi} olcum={olcum} />
          </p>
        )}
      </div>
    </details>
  );
}
