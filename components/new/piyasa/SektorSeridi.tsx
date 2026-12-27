import Link from 'next/link';
import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { CubukSatir } from '@/components/new/k1/CubukSatir';
import { sektorIvmesi, temsilciSayisi } from '@/lib/piyasa/sektor-ivme';
import type { SembolOzetleri, SeritDurumu } from '@/lib/piyasa/tipler';
import { taramaZamaniMetni } from '@/lib/zaman-metni';

/**
 * Büyük resim › Sektör şeridi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2(c); K1 görünümü
 * docs/specs/2026-12-27-tasarim-k1.md Faz 1c). Kaynak `/api/sectors`. Yalnız fiyat hareketi: ivme hesabı
 * `lib/piyasa/sektor-ivme.ts` (Sektörler sekmesiyle aynı); kompozit puan kullanılmaz; sektöre giren/çıkan para
 * ölçülmedi. Çubuklar nötr mavi (`CubukSatir tur="notr"`, kullanıcı kararı 1); değer işaretle yazılır.
 */
export interface SeritSektoru {
  sectorId: string;
  shortName: string;
  perf20d: number;
  perf60d: number;
}

const ILK = 3;

function Liste({ baslik, tanim, satirlar, bos, semboller, olcek }: {
  baslik: string;
  tanim?: string;
  satirlar: SeritSektoru[];
  bos: string;
  semboller: SembolOzetleri;
  olcek: number;
}) {
  return (
    <div className="min-w-0 pt-4">
      <h3 className="text-[15px] font-semibold text-k1-ink">{baslik}</h3>
      {tanim && <p className="text-[13px] text-k1-t2">{tanim}</p>}
      {satirlar.length === 0 ? (
        <p className="mt-1 text-[14px] text-k1-t2">{bos}</p>
      ) : (
        <ul className="mt-1">
          {satirlar.map((s) => {
            const n = temsilciSayisi(s.sectorId, semboller);
            return (
              <li key={s.sectorId}>
                <Link href={`/sektorler/${s.sectorId}`} className="block rounded-[8px] hover:bg-k1-fill">
                  <CubukSatir ad={s.shortName} alt={n > 0 ? `${n} hisse` : undefined} deger={s.perf20d} olcek={olcek} tur="notr" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function SektorSeridi({ durum, sektorler, asOf, eksik, semboller }: {
  durum: SeritDurumu;
  sektorler: readonly SeritSektoru[];
  asOf: string | null;
  eksik: readonly string[];
  semboller: SembolOzetleri;
}) {
  const ivme = durum === 'hazir' && sektorler.length > 0 ? sektorIvmesi(sektorler) : null;
  const hesap = taramaZamaniMetni(asOf);
  const hizlanan = ivme ? ivme.hizlanan.slice(0, ILK).map((x) => x.s) : [];
  const dusen = ivme ? ivme.dusen.slice(0, ILK).map((x) => x.s) : [];
  const olcek = Math.max(0, ...[...hizlanan, ...dusen].map((s) => Math.abs(s.perf20d)));
  return (
    <section aria-labelledby="sektor-seridi-baslik">
      <div className="flex items-baseline justify-between gap-3">
        <BolumBasligi id="sektor-seridi-baslik">Sektörlerde ne oluyor</BolumBasligi>
        <Link href="/makro?tab=sektorler" className="shrink-0 text-[14px] font-medium text-k1-t2 hover:text-k1-ink">Sektörler →</Link>
      </div>
      <p className="text-[13px] leading-[1.5] text-k1-t2">
        Her sektör temsilci n hisse, eşit ağırlıklı ortalama · rakam 20 işlem günü getirisi · Yahoo Finance günlük mumlar
        {hesap && <> · hesap anı <span className="tabular-nums">{hesap}</span></>}
      </p>
      {durum === 'yukleniyor' ? (
        <div className="mt-3 flex flex-col gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[28px] animate-pulse rounded-[8px] bg-k1-fill" />)}</div>
      ) : durum === 'hata' ? (
        <p className="mt-3 text-[15px] text-k1-t2">Sektör verisi şu an alınamadı.</p>
      ) : !ivme ? (
        <p className="mt-3 text-[15px] text-k1-t2">Sektör verisi yok (veri yok).</p>
      ) : (
        <>
          {eksik.length > 0 && <p className="mt-1 text-[13px] text-k1-t2"><span className="tabular-nums">{eksik.length}</span> hissenin verisi alınamadı.</p>}
          {ivme.altmisVeriYok > 0 && (
            <p className="mt-1 text-[13px] text-k1-t2">
              <span className="tabular-nums">{ivme.altmisVeriYok}</span> sektörde 60 günlük ortalaması yok ya da 0,00; bunlar hızlanan listesine alınmadı.
            </p>
          )}
          <Liste
            baslik="Fiyatı hızlanan sektörler (para akışı ölçülmedi)"
            tanim="20 günlük getirisi pozitif ve 60 günlük ortalama hızının üstünde"
            satirlar={hizlanan}
            bos="Bu tanıma uyan sektör yok."
            semboller={semboller}
            olcek={olcek}
          />
          <Liste
            baslik="20 işlem gününde en çok düşen"
            satirlar={dusen}
            bos="20 işlem gününde düşen sektör yok."
            semboller={semboller}
            olcek={olcek}
          />
        </>
      )}
    </section>
  );
}
