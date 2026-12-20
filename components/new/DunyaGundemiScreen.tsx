'use client';

/**
 * Dünya Gündemi (spec docs/specs/2026-12-20-dunya-gundemi.md, Faz 1a) — Piyasa hub'ının "Dünya" sekmesi.
 * Faz 1a: yalnız resmi akış listesi + parça bazlı tazelik + iki sabit not + "Nasıl çalışır" sayaçları. AI yok,
 * hikâye yok. Veri: /api/dunya-gundemi (çerezsiz anon okuma; yayıncı başlıkları API'de de yok).
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import YasalFeragat from './YasalFeragat';
import { ResmiAciklamalar } from './dunya/ResmiAciklamalar';
import { NasilCalisir } from './dunya/NasilCalisir';
import { DURUM_METNI, tarihSaat } from './dunya/bicim';
import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';

const SEKMELER = [
  { href: '/makro?tab=sektorler', label: 'Sektörler' },
  { href: '/makro?tab=emtia', label: 'Emtia' },
  { href: '/makro?tab=gundem', label: 'Gündem' },
];

function Not({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-2 flex gap-2 rounded-[12px] border border-hairline bg-fill px-3 py-2 text-[12.5px] leading-[1.5] text-t2">
      <span aria-hidden>ⓘ</span>
      <span>{children}</span>
    </p>
  );
}

export function DunyaGundemiScreen() {
  const [veri, setVeri] = useState<DunyaOkumaYaniti | null>(null);
  const [hata, setHata] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    let iptal = false;
    fetch('/api/dunya-gundemi')
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return (await r.json()) as DunyaOkumaYaniti;
      })
      .then((d) => { if (!iptal) setVeri(d); })
      .catch((e: unknown) => {
        console.error('[dunya-gundemi] okuma başarısız', e instanceof Error ? e.message : 'bilinmeyen');
        if (!iptal) setHata(true);
      })
      .finally(() => { if (!iptal) setYukleniyor(false); });
    return () => { iptal = true; };
  }, []);

  const kaynak = veri?.tazelik.kaynaklar;

  return (
    <div className="relative min-h-full px-6 py-5 lg:px-7 lg:py-[22px]">
      <h1 className="text-[25px] font-extrabold tracking-[-0.03em] text-ink lg:text-[27px]">Piyasa</h1>
      <div className="mt-3.5 flex gap-1 overflow-x-auto border-b border-hairline">
        {SEKMELER.map((s) => (
          <Link key={s.href} href={s.href} className="shrink-0 border-b-2 border-transparent px-4 py-3 text-[14px] font-bold text-t3 transition-colors hover:text-ink">
            {s.label}
          </Link>
        ))}
        <span aria-current="page" className="shrink-0 border-b-2 border-up px-4 py-3 text-[14px] font-bold text-ink">Dünya</span>
      </div>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[19px] font-extrabold text-ink">Dünya Gündemi</h2>
        <span className="text-[12px] font-medium text-t3">günde 3 kez güncellenir</span>
      </div>

      <div className="mt-1.5 text-[12.5px] text-t2">
        {yukleniyor ? (
          <span className="text-t3">Yükleniyor…</span>
        ) : hata || !kaynak ? (
          <span>🔴 Veri şu an okunamadı (veri yok).</span>
        ) : (
          <span>
            Kaynaklar:{' '}
            <span className="font-mono">{kaynak.zaman ? tarihSaat(kaynak.zaman) : '—'}</span>
            {kaynak.bayat ? ' (bayat)' : ''} · Hikâyeler: henüz yayında değil
            {veri.sayaclar.kuyruk !== null && (
              <> · kuyrukta <span className="font-mono">{veri.sayaclar.kuyruk}</span> haber</>
            )}
            {veri.uyarilar.length > 0 && (
              <span className="ml-1.5 text-warn">
                🟡 {veri.uyarilar.map((u) => `${u.kaynak}: ${DURUM_METNI[u.kod] ?? DURUM_METNI.bilinmeyen}`).join(' · ')}
              </span>
            )}
            {kaynak.sonKosuBasarisiz && <span className="ml-1.5 text-warn">🟡 son güncelleme denemesi başarısız</span>}
          </span>
        )}
      </div>

      <Not>
        Bu sayfa yalnız dünya gündemini izler; BIST&apos;in başlıca sürücüleri olan TCMB kararları, iç siyaset ve ülke
        risk primi burada yok. <Link href="/makro?tab=gundem" className="font-semibold text-ink underline-offset-2 hover:underline">→ Gündem sekmesi</Link>
      </Not>
      <Not>
        Kaynaklar çoğunlukla yabancı ve İngilizce. Türk basını lisans nedeniyle dahil değil; Türkiye&apos;ye özgü
        gelişmeler eksik kalabilir. <Link href="/makro?tab=gundem" className="font-semibold text-ink underline-offset-2 hover:underline">→ Gündem sekmesi</Link>
      </Not>

      {!yukleniyor && !hata && veri && <ResmiAciklamalar liste={veri.resmi} />}

      <NasilCalisir sayaclar={veri?.sayaclar ?? null} />

      <YasalFeragat className="mt-5" />

      <p className="mt-4 text-[11.5px] text-t3">
        Veri:{' '}
        <a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer nofollow" className="underline-offset-2 hover:underline">
          GDELT Project (gdeltproject.org ↗)
        </a>{' '}
        · Fed · ECB · Avrupa Komisyonu · ABD EIA
      </p>
    </div>
  );
}
