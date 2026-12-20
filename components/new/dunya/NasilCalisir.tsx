import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import { LISTE_SURUMU, TANINMIS_YAYINLAR } from '@/lib/dunya-gundemi/taninmis-yayinlar';
import { YASAKLI_SURUMU, YASAKLI_YAYINCILAR } from '@/lib/dunya-gundemi/yasakli-yayincilar';

const Sayi = ({ v }: { v: number | null }) => <span className="font-mono font-semibold text-ink">{v ?? '—'}</span>;

/** "Bu sayfa nasıl çalışır" — kaynaklar, lisans, başlık politikası, listeler ve son 24 saat sayaçları. */
export function NasilCalisir({ sayaclar }: { sayaclar: DunyaOkumaYaniti['sayaclar'] | null }) {
  const okunmamis = TANINMIS_YAYINLAR.filter((y) => y.sart === 'okunmadi').map((y) => y.ad);
  const yasakli = YASAKLI_YAYINCILAR.flatMap((y) => y.alanlar);
  return (
    <details className="mt-5 rounded-[14px] border border-hairline bg-panel px-4 py-3">
      <summary className="cursor-pointer text-[14px] font-bold text-ink">Bu sayfa nasıl çalışır</summary>
      <div className="mt-3 space-y-2.5 text-[12.5px] leading-[1.55] text-t2">
        <p>
          Bu sayfa yalnız dünya gündemini izler; BIST&apos;in başlıca sürücüleri olan TCMB kararları, iç siyaset ve ülke
          risk primi burada yok, Piyasa &gt; Gündem sekmesindedir.
        </p>
        <p>
          <span className="font-semibold text-ink">Kaynaklar:</span> GDELT Project&apos;in 15 dakikalık haber meta veri
          dosyaları (GKG; ticari kullanım dahil serbest, atıf zorunlu) ve resmi kurum akışları: Fed, ECB, Avrupa Komisyonu
          (CC BY 4.0), ABD Enerji Bilgi İdaresi (EIA). Sayfa günde 3 kez güncellenir; gerçek zamanlı değildir.
        </p>
        <p>
          <span className="font-semibold text-ink">Başlık politikası:</span> haber yayıncılarının başlıkları gösterilmez.
          Resmi kurum başlıkları olduğu gibi gösterilir. Haber tarihleri, yayın zamanı değil GDELT&apos;in haberi gördüğü
          zamandır.
        </p>
        <p>
          <span className="font-semibold text-ink">Tanınmış yayın listesi (sürüm {LISTE_SURUMU}):</span> kendi editoryal
          kadrosuyla haber üreten, toplayıcı, ilan sitesi ya da devlet propaganda organı olmayan ulusal/uluslararası
          yayınlar. Yalnız bu listedeki yayınların haberleri saklanır; diğerleri yalnız sayılır. Kullanım şartı henüz
          okunmamış olanlar: {okunmamis.join(', ')}.
        </p>
        <p>
          <span className="font-semibold text-ink">Kullanılmayan yayıncılar (sürüm {YASAKLI_SURUMU}):</span> kullanım
          şartları ticari kullanımı ya da yapay zekâ ile işlemeyi yasaklayan, izne bağlayan ya da yalnız kişisel kullanıma
          izin veren yayıncıların haberleri saklanmaz ve işlenmez: {yasakli.join(', ')}.
        </p>
        <p>
          <span className="font-semibold text-ink">Kaynak sayımı:</span> aynı kuruluşun farklı siteleri, aynı içeriği çok
          alan adıyla yayımlayan ağlar ve birebir aynı ajans metnini basan yayınlar tek kaynak sayılır.
        </p>
        <p>
          <span className="font-semibold text-ink">Hikâyeler henüz yayında değil.</span> İlk aşamada kaynakların yeterli
          olup olmadığı 7 gün ölçülüyor: haftada en az 5 kez, aynı konuda en az 2 farklı tanınmış kaynaktan haber gelmesi
          gerekiyor. Bu şart sağlanmazsa hikâye özeti yayınlanmaz.
        </p>
        <p className="rounded-[10px] bg-fill px-3 py-2">
          Son 24 saatte işlenen GDELT haberi: <Sayi v={sayaclar?.islenenGdelt ?? null} /> · kullanılmayan yayıncılardan
          atılan: <Sayi v={sayaclar?.yasakli ?? null} /> · tanınmış yayından: <Sayi v={sayaclar?.taninmis ?? null} /> ·
          kuyruğa alınan: <Sayi v={sayaclar?.kuyrugaAlinan ?? null} /> · bayat düşen: <Sayi v={sayaclar?.bayat ?? null} />{' '}
          · kaçırılan dosya: <Sayi v={sayaclar?.kacirilanDosya ?? null} /> · son 7 günde aday konu:{' '}
          <Sayi v={sayaclar?.adayKume7g ?? null} />
        </p>
      </div>
    </details>
  );
}
