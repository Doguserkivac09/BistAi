import Link from 'next/link';
import { yuzdeMetni } from '@/lib/piyasa/buyuk-resim';
import { sektorIvmesi, temsilciSayisi } from '@/lib/piyasa/sektor-ivme';
import type { SembolOzetleri, SeritDurumu } from '@/lib/piyasa/tipler';
import { taramaZamaniMetni } from '@/lib/zaman-metni';

/**
 * Büyük resim › Sektör şeridi (spec docs/specs/2026-12-22-piyasa-buyuk-resim.md Faz 1b, B2(c)). Kaynak `/api/sectors`.
 * Yalnız fiyat hareketi: ivme hesabı `lib/piyasa/sektor-ivme.ts` (Sektörler sekmesiyle aynı); kompozit puan kullanılmaz;
 * sektöre giren/çıkan para ölçülmedi. Rakamlar nötr renkte.
 */
export interface SeritSektoru {
  sectorId: string;
  shortName: string;
  perf20d: number;
  perf60d: number;
}

const ILK = 3;

function Liste({ baslik, tanim, satirlar, bos, semboller }: {
  baslik: string;
  tanim?: string;
  satirlar: SeritSektoru[];
  bos: string;
  semboller: SembolOzetleri;
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-[12.5px] font-bold text-ink">{baslik}</h3>
      {tanim && <p className="text-[11px] font-medium text-t3">{tanim}</p>}
      {satirlar.length === 0 ? (
        <p className="mt-1 text-[12.5px] text-t2">{bos}</p>
      ) : (
        <ul className="mt-1 flex flex-col gap-0.5">
          {satirlar.map((s) => {
            const n = temsilciSayisi(s.sectorId, semboller);
            return (
              <li key={s.sectorId}>
                <Link href={`/sektorler/${s.sectorId}`} className="flex items-center justify-between gap-2 rounded-[8px] px-1.5 py-1 hover:bg-fill">
                  <span className="truncate text-[13px] font-semibold text-ink">
                    {s.shortName}
                    {n > 0 && <span className="font-medium text-t3"> · <span className="font-mono">{n}</span> hisse</span>}
                  </span>
                  <span className="shrink-0 font-mono text-[12px] font-semibold text-t2">{yuzdeMetni(s.perf20d)}</span>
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
  return (
    <section className="ie-glass rounded-[16px] px-4 py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[14px] font-extrabold text-ink">Sektörlerde ne oluyor</h2>
        <Link href="/makro?tab=sektorler" className="text-[12px] font-bold text-ink underline-offset-2 hover:underline">Sektörler →</Link>
      </div>
      <p className="mt-0.5 text-[11.5px] font-medium text-t3">
        Her sektör temsilci n hisse, eşit ağırlıklı ortalama · rakam 20 işlem günü getirisi · Yahoo Finance günlük mumlar
        {hesap && <> · hesap anı <span className="font-mono">{hesap}</span></>}
      </p>
      {durum === 'yukleniyor' ? (
        <div className="mt-3 flex flex-col gap-1.5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[26px] animate-pulse rounded-[8px] bg-fill" />)}</div>
      ) : durum === 'hata' ? (
        <p className="mt-3 text-[13px] text-t2">Sektör verisi şu an alınamadı.</p>
      ) : !ivme ? (
        <p className="mt-3 text-[13px] text-t2">Sektör verisi yok (veri yok).</p>
      ) : (
        <>
          {eksik.length > 0 && <p className="mt-1 text-[11px] font-medium text-t3"><span className="font-mono">{eksik.length}</span> hissenin verisi alınamadı.</p>}
          {ivme.altmisVeriYok > 0 && (
            <p className="mt-1 text-[11px] font-medium text-t3">
              <span className="font-mono">{ivme.altmisVeriYok}</span> sektörde 60 günlük ortalaması yok ya da 0,00; bunlar hızlanan listesine alınmadı.
            </p>
          )}
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Liste
              baslik="Fiyatı hızlanan sektörler (para akışı ölçülmedi)"
              tanim="20 günlük getirisi pozitif ve 60 günlük ortalama hızının üstünde"
              satirlar={ivme.hizlanan.slice(0, ILK).map((x) => x.s)}
              bos="Bu tanıma uyan sektör yok."
              semboller={semboller}
            />
            <Liste
              baslik="20 işlem gününde en çok düşen"
              satirlar={ivme.dusen.slice(0, ILK).map((x) => x.s)}
              bos="20 işlem gününde düşen sektör yok."
              semboller={semboller}
            />
          </div>
        </>
      )}
    </section>
  );
}
