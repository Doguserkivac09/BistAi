import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import { kartaBagliGruplar, type KartKimligi } from '@/lib/dunya-gundemi/konu-kart';
import { fiyatDurumu, type FiyatNoktasi } from '@/lib/piyasa/fiyat-durumu';
import { ilkSonYuzde, sonGunler, type MakroAlan, type MakroKayit } from '@/lib/piyasa/buyuk-resim';
import type { MacroResp, Quote, SeritDurumu } from '@/lib/piyasa/tipler';
import { degisimMetni, degisimYonu, sayiMetni } from '@/lib/k1-bicim';
import { veriYasiMetni } from '@/lib/zaman-metni';
import { CDS_KUTUCUGU, GOSTERGE_ETIKETI, turkiyeGostergesi } from '@/lib/piyasa/turkiye-gosterge';
import { BolumBasligi } from '@/components/new/k1/BolumBasligi';
import { Degisim } from '@/components/new/k1/Degisim';
import { OzetIzgara, OzetKutucuk } from '@/components/new/k1/OzetKutucuk';
import { Sparkline } from '@/components/new/k1/Sparkline';
import { IlgiliResmiHaber, type IlgiliHaberDurumu } from './IlgiliResmiHaber';

/**
 * Piyasa › Emtia & Döviz sekmesi (spec 2026-12-22-piyasa-buyuk-resim Faz 1b B8; K1 görünümü
 * docs/specs/2026-12-27-tasarim-k1.md Faz 1c, görsel 11). Durumlar ayrı (B4, D2): canlı `/api/macro` ve günlük kayıt
 * (`?history`) ayrı yüklenir, biri hata verince diğeri görünür. "Son 20 gün" süzmesi sunucu kesimiyle aynı çapada
 * (`sonGunler`, D3). Kutusuz liste: her satırda ad, kendi kayıt serisine göre durum, son 20 günün çizgisi, canlı fiyat
 * ve günlük değişim (renk yalnız bu gerçekleşmiş fiyat değişiminde, işaretle; kullanıcı kararı 1). Çizginin rengi
 * çizginin kendi yönünden. Makro göstergelerde sabit yedek değer gösterilmez, CDS değeri hiç gösterilmez
 * (`lib/piyasa/turkiye-gosterge.ts`, dürüstlük envanteri #6).
 *
 * Dürüstlük notu: /api/macro'da EUR/TRY ve Bitcoin YOK (gerçek kaynak yok, uydurma veri yasak) — mevcut 6 gerçek
 * enstrüman (Altın/Gümüş/Brent/USD-TRY/BIST100/EM ETF) gösterilir.
 */
const fmtNum = (v: number | null | undefined, d = 2) => (v == null ? '—' : sayiMetni(v, d));

export function EmtiaSekmesi({ makro, makroDurumu, gecmis, gecmisDurumu, dunya, dunyaDurumu, simdi = new Date() }: {
  makro: MacroResp | null;
  makroDurumu: SeritDurumu;
  /** `/api/macro?history=true&days=40` kayıtları; burada son 20 güne süzülür. */
  gecmis: readonly MakroKayit[];
  gecmisDurumu: SeritDurumu;
  dunya: DunyaOkumaYaniti | null;
  dunyaDurumu: IlgiliHaberDurumu;
  simdi?: Date;
}) {
  const son20 = sonGunler(gecmis, 20, simdi);
  const ind = makro?.indicators ?? {};
  // Hesap anı (sunucu önbelleğinden gelse de) — "Veri X önce"; tarayıcı saatinden üretilmez.
  const makroYasi = veriYasiMetni(makro?.fetchedAt, simdi.getTime());
  const tr = makro?.turkey;
  const seriesOf = (key: MakroAlan) => son20.map((r) => r[key]).filter((v): v is number => v != null);
  // Fiyat durumu için tarihli noktalar: boş kayıt atlansa da pencere gerçek tarihleriyle yazılır.
  const pointsOf = (key: MakroAlan): FiyatNoktasi[] =>
    son20.flatMap((r) => (r[key] != null ? [{ tarih: r.snapshot_date, deger: r[key] as number }] : []));

  const EMTIA_CARDS: { key: MakroAlan; kart: KartKimligi | null; label: string; q: Quote | null | undefined }[] = [
    { key: 'gold', kart: 'gold', label: 'Altın (ons $)', q: ind.gold },
    { key: 'brent', kart: 'brent', label: 'Brent ($)', q: ind.brent },
    { key: 'usdtry', kart: 'usdtry', label: 'USD/TRY', q: ind.usdtry },
    { key: 'bist100', kart: 'bist100', label: 'BIST 100', q: ind.bist100 },
    { key: 'silver', kart: 'silver', label: 'Gümüş (ons $)', q: ind.silver },
    { key: 'eem', kart: null, label: 'Gelişen Piyasalar (EEM)', q: ind.eem },
  ];
  const ikisiYukleniyor = makroDurumu === 'yukleniyor' && gecmisDurumu === 'yukleniyor';

  return (
    <div>
      <BolumBasligi>Emtia ve döviz</BolumBasligi>
      {makroYasi && (
        <p className="text-[13px] text-k1-t2">
          Fiyatlar · hesaplandı <span className="tabular-nums">{makroYasi}</span> · gecikmeli olabilir
        </p>
      )}
      <p className="text-[13px] text-k1-t2">Çizgi: son 20 günün günlük kaydı, rengi bu dönemdeki yön. Sağdaki değişim: günlük.</p>
      {ikisiYukleniyor ? (
        <div className="mt-3 flex flex-col gap-3">{[...Array(6)].map((_, i) => <div key={i} className="h-[64px] animate-pulse rounded-[10px] bg-k1-fill" />)}</div>
      ) : (
        <ul className="mt-1 divide-y divide-k1-cizgi border-b border-k1-cizgi">
          {EMTIA_CARDS.map(({ key, kart, label, q }) => {
            const fd = gecmisDurumu === 'hazir' ? fiyatDurumu(pointsOf(key)) : null;
            const seri = gecmisDurumu === 'hazir' ? seriesOf(key) : [];
            return (
              <li key={key} className="py-3.5">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-semibold text-k1-ink">{label}</p>
                    {fd && <p className="text-[14px] text-k1-t2">{fd.etiket}</p>}
                  </div>
                  {seri.length > 1 && <Sparkline degerler={seri} genislik={80} yukseklik={28} yon={degisimYonu(ilkSonYuzde(seri))} className="shrink-0" />}
                  <div className="shrink-0 text-right">
                    {makroDurumu === 'hata' ? (
                      <p className="max-w-[140px] text-[13px] text-k1-t2">Canlı fiyat şu an alınamadı.</p>
                    ) : makroDurumu === 'yukleniyor' ? (
                      <div className="h-[22px] w-20 animate-pulse rounded bg-k1-fill" />
                    ) : (
                      <p className="font-k1-rakam text-[16px] font-semibold tabular-nums text-k1-ink">{fmtNum(q?.price)}</p>
                    )}
                    {q && <Degisim deger={q.changePercent} renkli className="text-[14px]" />}
                  </div>
                </div>
                {fd && <p className="mt-1 text-[12px] leading-[1.45] tabular-nums text-k1-t2">{fd.not}</p>}
                {kart && kartaBagliGruplar(kart).length > 0 && (
                  <IlgiliResmiHaber
                    haberler={dunya?.kartHaberleri?.kartlar[kart] ?? []}
                    durum={dunyaDurumu === 'hazir' && !dunya?.kartHaberleri ? 'hata' : dunyaDurumu}
                    bayat={dunya?.tazelik.kaynaklar.bayat ?? false}
                    enEski={dunya?.kartHaberleri?.enEski ?? null}
                    sinir={dunya?.kartHaberleri?.sinir ?? null}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-[14px] leading-[1.55] text-k1-govde">
        {gecmisDurumu === 'hata' ? (
          'Son 20 günün kaydı şu an alınamadı.'
        ) : gecmisDurumu === 'yukleniyor' ? (
          <span className="block h-[18px] w-3/4 animate-pulse rounded bg-k1-fill" />
        ) : (
          <>
            USD/TRY <span className="tabular-nums">{degisimMetni(ilkSonYuzde(seriesOf('usdtry')))}</span> ·
            {' '}Altın <span className="tabular-nums">{degisimMetni(ilkSonYuzde(seriesOf('gold')))}</span> (son 20 gün).
          </>
        )}
      </p>

      <BolumBasligi>Makro göstergeler</BolumBasligi>
      {makroDurumu === 'hata' ? (
        <p className="text-[15px] text-k1-t2">Makro göstergeler şu an alınamadı.</p>
      ) : makroDurumu === 'yukleniyor' ? (
        <OzetIzgara className="mt-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[76px] animate-pulse rounded-[14px] bg-k1-fill" />)}</OzetIzgara>
      ) : (
        <OzetIzgara className="mt-2">
          {(['faiz', 'enflasyon'] as const).map((tur) => {
            const g = turkiyeGostergesi(tur === 'faiz' ? tr?.policyRate : tr?.inflation, tur);
            return <OzetKutucuk key={tur} etiket={GOSTERGE_ETIKETI[tur]} deger={g.deger} alt={g.alt ?? undefined} />;
          })}
          {/* CDS: ücretsiz kaynak yok; API'deki USD/TRY oynaklığı türetmesi burada okunmaz (borsa müdürü kararı). */}
          <OzetKutucuk etiket={CDS_KUTUCUGU.etiket} deger={null} alt={CDS_KUTUCUGU.alt} />
          <OzetKutucuk etiket="DXY" deger={ind.dxy?.price != null ? fmtNum(ind.dxy.price, 1) : null} alt={makroYasi ? `Yahoo Finance · ${makroYasi}` : 'Yahoo Finance'} />
        </OzetIzgara>
      )}
    </div>
  );
}
