'use client';

/**
 * Portföyüm "Özet" sekmesi — K2 referans tasarım (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md Faz B; referans
 * docs/tasarim/2026-12-k2/referans.png alt satır 1. telefon). Başlık ve sekme seçici hub'da (`portfoyum/HubBasligi`).
 * Bloklar: değer kartı (büyük değer + maliyete göre getiri + aynı ağırlıkta iki risk satırı + 1H/1A eğri; alış notu)
 * → sektör halkası → "Portföy özeti" satırı (kural tabanlı olgu metni; › "AI ile analiz et") → Varlıklarım (logo ya da
 * nötr harf dairesi, `k2/SembolLogosu`). Masaüstünde değer kartı, halka ve özet sağ rayda.
 *
 * Fiyatlar tek toplu istekle gelir (`/api/ohlcv/toplu`, 25'lik parçalar; spec 2026-12-22-portfoy-hizi). İstek sayısı
 * değişmedi: alış tarihleri zaten `/api/portfolyo` yanıtında. Değer eğrisi bugünkü pozisyonların lot × kapanış
 * toplamıdır (tarihe göre hizalı; geçmiş alım/satım yansımaz). Fiyatı alınamayan pozisyon toplam değere maliyetle
 * girmez; kapsam "n/N pozisyon" yazılır. Hesaplar: lib/portfoy-ozet.ts, lib/portfoy-aralik.ts · kartlar:
 * components/new/portfoyum/PortfoyKartlari.tsx. Yönetim KORUNDU: ekle/düzenle/sil (/api/portfolyo POST/PATCH/DELETE)
 * + CSV + kendi hedef fiyatın + modal + auth durumu. Yalnız `k2-*` token'ları (lib/k2.ts `K2_DOSYALAR`).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getSector } from '@/lib/sectors';
import { kanonikSembol, topluKapanisGetir, type TopluKapanisSonucu } from '@/lib/toplu-kapanis';
import {
  portfoyOzeti, portfoyOzetMetni, dagilimHesapla, karPctSirala, fiyatYasiSatiri, gunlukDegisimEtiketi,
  bayatEtiketi, bayatSayisi,
} from '@/lib/portfoy-ozet';
import { ilkAlimTarihi } from '@/lib/portfoy-aralik';
import { BolumBasligi } from '@/components/new/k2/BolumBasligi';
import { BosMetni, HataMetni, Iskelet } from '@/components/new/k2/durum';
import {
  DegerKarti, DagilimKarti, HoldingCard, type Grup, type Pozisyon,
} from '@/components/new/portfoyum/PortfoyKartlari';

const todayISO = () => new Date().toISOString().slice(0, 10);
const AI_ANALIZ = '/sohbet?q=Portf%C3%B6y%C3%BCm%C3%BC%20detayl%C4%B1%20analiz%20et';

export function PortfoyumScreen() {
  const [positions, setPositions] = useState<Pozisyon[]>([]);
  /** null → fiyatlar yükleniyor (fiyata bağlı hiçbir sayı gösterilmez). */
  const [fiyat, setFiyat] = useState<TopluKapanisSonucu | null>(null);
  const [loading, setLoading] = useState(true);
  const [authNeeded, setAuthNeeded] = useState(false);
  /** Pozisyon listesi alınamadı (ağ/JSON hatası) → iskelet yerine hata metni. */
  const [yukHata, setYukHata] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [modal, setModal] = useState<'add' | { edit: Pozisyon } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const istekNo = useRef(0);

  const loadPositions = useCallback(async () => {
    const no = ++istekNo.current;
    let liste: Pozisyon[];
    try {
      const r = await fetch('/api/portfolyo');
      if (no !== istekNo.current) return;
      if (r.status === 401) { setAuthNeeded(true); setLoading(false); return; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as unknown;
      if (no !== istekNo.current) return;
      liste = Array.isArray(data) ? (data as Pozisyon[]) : [];
    } catch (e) {
      console.warn('[portfoyum] pozisyonlar alınamadı', e instanceof Error ? e.message : e);
      if (no === istekNo.current) { setYukHata(true); setPositions([]); setFiyat(null); setLoading(false); }
      return;
    }
    setYukHata(false);
    setFiyat(null);
    setPositions(liste);
    setLoading(false);
    // Tüm semboller tek (25'lik parçalarla) istekte; tek setState.
    const sonuc = await topluKapanisGetir(liste.map((p) => p.sembol));
    if (no === istekNo.current) setFiyat(sonuc);
  }, []);

  useEffect(() => { void loadPositions(); }, [loadPositions]);

  const seriler = fiyat?.seriler;
  const groups = useMemo<Grup[]>(() => {
    const bySym = new Map<string, Pozisyon[]>();
    for (const p of positions) {
      const k = kanonikSembol(p.sembol);
      const a = bySym.get(k) ?? [];
      a.push(p); bySym.set(k, a);
    }
    return [...bySym.entries()].map(([sembol, pos]) => {
      const totalLot = pos.reduce((s, p) => s + p.miktar, 0);
      const maliyet = pos.reduce((s, p) => s + p.miktar * p.alis_fiyati, 0);
      const price = seriler?.[sembol]?.at(-1)?.kapanis ?? null;
      const deger = price != null ? totalLot * price : null;
      const kar = deger != null ? deger - maliyet : null;
      return {
        sembol, sektor: getSector(sembol).name, totalLot,
        avgCost: totalLot > 0 ? maliyet / totalLot : 0, maliyet, price, deger, kar,
        karPct: kar != null && maliyet > 0 ? (kar / maliyet) * 100 : null,
        positions: pos,
      };
    }).sort(karPctSirala);
  }, [positions, seriler]);

  const ozet = useMemo(
    () => (fiyat ? portfoyOzeti(groups.map((g) => ({ sembol: g.sembol, lot: g.totalLot, maliyet: g.maliyet })), fiyat.seriler) : null),
    [groups, fiyat],
  );
  const dagilim = useMemo(() => (fiyat ? dagilimHesapla(groups) : null), [groups, fiyat]);
  const referansTarih = ozet?.egri.at(-1)?.tarih ?? null;
  const fiyatYasi = fiyat ? fiyatYasiSatiri(fiyat.alindi, referansTarih) : null;
  const gunlukEtiket = fiyat && ozet?.gunluk ? gunlukDegisimEtiketi(fiyat.alindi, ozet.gunluk.tarih) : null;

  // Olgu metni (kural tabanlı): yalnız tüm fiyatlar alındığında (eksik kapsamla yüzde yazılmaz).
  const ozetMetni = useMemo(() => portfoyOzetMetni(ozet, dagilim), [ozet, dagilim]);
  const ilkAlim = useMemo(() => ilkAlimTarihi(positions), [positions]);
  const alimlar = useMemo(() => positions.map((p) => ({ sembol: p.sembol, alis_tarihi: p.alis_tarihi })), [positions]);
  const bayatSay = fiyat ? bayatSayisi(fiyat.sonTarih, groups.map((g) => g.sembol), fiyat.alindi) : 0;

  // ── yönetim ──
  async function submitAdd(form: HTMLFormElement) {
    setBusy(true); setErr(null);
    const f = new FormData(form);
    const body = {
      sembol: String(f.get('sembol') || '').toUpperCase().trim(),
      miktar: Number(f.get('miktar')),
      alis_fiyati: Number(f.get('alis_fiyati')),
      alis_tarihi: String(f.get('alis_tarihi') || todayISO()),
      hedef_fiyat: f.get('hedef_fiyat') ? Number(f.get('hedef_fiyat')) : null,
      notlar: String(f.get('notlar') || '') || null,
    };
    const r = await fetch('/api/portfolyo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    setBusy(false);
    if (!r.ok) { setErr((await r.json())?.error ?? 'Eklenemedi'); return; }
    setModal(null); await loadPositions();
  }
  async function submitEdit(form: HTMLFormElement, id: string) {
    setBusy(true); setErr(null);
    const f = new FormData(form);
    const body = { id, miktar: Number(f.get('miktar')), hedef_fiyat: f.get('hedef_fiyat') ? Number(f.get('hedef_fiyat')) : null, notlar: String(f.get('notlar') || '') || null };
    const r = await fetch('/api/portfolyo', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    setBusy(false);
    if (!r.ok) { setErr((await r.json())?.error ?? 'Güncellenemedi'); return; }
    setModal(null); await loadPositions();
  }
  async function remove(id: string) {
    if (!confirm('Bu pozisyon silinsin mi?')) return;
    const r = await fetch(`/api/portfolyo?id=${id}`, { method: 'DELETE' });
    if (r.ok) await loadPositions();
  }

  function downloadCSV() {
    const headers = ['Sembol', 'Lot', 'Ort. Maliyet', 'Güncel Fiyat', 'Değer', 'K/Z ₺', 'K/Z %'];
    const rows = groups.map((g) => [
      g.sembol, g.totalLot, g.avgCost.toFixed(2),
      g.price?.toFixed(2) ?? '', g.deger?.toFixed(2) ?? '',
      g.kar?.toFixed(2) ?? '', g.karPct?.toFixed(2) ?? '',
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bistai-portfolyo-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const kok = 'k2 relative min-h-full overflow-clip bg-k2-zemin text-[15px] leading-[1.55] text-k2-ink';

  if (authNeeded) {
    return (
      <div className={kok}>
        <div className="mx-auto w-full max-w-[1120px] px-5 pb-10 pt-4 lg:px-7">
          <div className="rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-8 text-center">
            <p className="text-[15px] font-semibold text-k2-ink">Portföyünü görmek için giriş yap.</p>
            <a href="/giris?redirect=/portfolyo" className="mt-3 inline-block rounded-full border border-k2-vurgu/80 bg-k2-aralik px-5 py-2 text-[14px] font-semibold text-k2-ink">Giriş yap</a>
          </div>
        </div>
      </div>
    );
  }

  const fiyatYukleniyor = fiyat == null;
  // Boş portföyde değer kartı yok ("fiyatlar alınamadı" yanıltıcı olur).
  const valueCard = groups.length > 0 && (
    <DegerKarti
      ozet={ozet} fiyatYasi={fiyatYasi} gunlukEtiket={gunlukEtiket} bayatSayisi={bayatSay}
      dagilim={dagilim} ilkAlim={ilkAlim} alimlar={alimlar}
    />
  );
  const allocCard = groups.length > 0 && <DagilimKarti dagilim={dagilim} />;

  // Referanstaki kupa + "Bu ayki getirin" kartının yerine (kullanıcı kararı 4): kural tabanlı olgu metni, › AI analizi.
  const ozetCard = ozetMetni && (
    <Link
      href={AI_ANALIZ}
      className="flex items-center gap-3 rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-3.5 transition-colors hover:border-k2-hap-kenar focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-k2-vurgu-acik"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] text-k2-t2">Portföy özeti</span>
        <span className="mt-0.5 block text-[14px] leading-[1.5] text-k2-ink">{ozetMetni}</span>
        <span className="mt-1.5 block text-[13px] font-semibold text-k2-vurgu-acik">AI ile analiz et</span>
      </span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-k2-t2" strokeWidth={1.8} />
    </Link>
  );

  const eylemler = (
    <span className="flex items-center gap-2">
      {groups.length > 0 && (
        <button type="button" onClick={downloadCSV} className="rounded-full border border-k2-kenar px-3 py-1.5 text-[13px] font-semibold text-k2-ink hover:border-k2-hap-kenar" title="CSV indir">
          CSV indir
        </button>
      )}
      <button type="button" onClick={() => { setErr(null); setModal('add'); }} className="rounded-full border border-k2-vurgu/80 bg-k2-aralik px-3.5 py-1.5 text-[13px] font-semibold text-k2-ink">
        + Ekle
      </button>
    </span>
  );

  return (
    <div className={kok}>
      <div className="relative mx-auto w-full max-w-[1120px] px-5 pb-10 pt-2 lg:px-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
          {/* Sol: özet (mobil) + varlıklar */}
          <div className="flex min-w-0 flex-col gap-4 lg:flex-[1.7]">
            {/* Mobil: değer kartı → halka → özet (masaüstünde sağ rayda) */}
            <div className="flex flex-col gap-4 lg:hidden">
              {loading ? <Iskelet yukseklik={260} /> : valueCard}
              {allocCard}
              {ozetCard}
            </div>

            {/* Masaüstünde ayrı getiri kutusu yok: getiri yalnız değer kartında, iki risk satırıyla aynı ağırlıkta (İ4). */}
            <section aria-labelledby="portfoy-varliklar" className="lg:-mt-6">
              <BolumBasligi id="portfoy-varliklar" not={eylemler}>Varlıklarım</BolumBasligi>
              {groups.length > 0 && (
                <div className="flex items-center justify-between pb-2 text-[12px] text-k2-t3">
                  <span>{groups.length} pozisyon · K/Z&apos;ye göre sıralı</span>
                  <span className="hidden items-center lg:flex">
                    <span className="w-[70px] text-right">Lot</span>
                    <span className="w-[90px] text-right">Maliyet</span>
                    <span className="w-[110px] text-right">Değer</span>
                    <span className="w-[92px] text-right">K/Z</span>
                    <span className="w-[34px]" />
                  </span>
                </div>
              )}

              {loading ? (
                <Iskelet yukseklik={220} />
              ) : yukHata ? (
                <HataMetni>
                  Pozisyonlar şu an alınamadı.{' '}
                  <button type="button" onClick={() => { setLoading(true); void loadPositions(); }} className="font-semibold text-k2-ink underline">Tekrar dene</button>
                </HataMetni>
              ) : groups.length === 0 ? (
                <BosMetni>Henüz pozisyon yok. &quot;+ Ekle&quot; ile ilk hisseni ekle.</BosMetni>
              ) : (
                <ul className="divide-y divide-k2-cizgi rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-1" aria-label="Varlıklarım">
                  {groups.map((g) => (
                    <HoldingCard
                      key={g.sembol}
                      g={g}
                      acik={expanded === g.sembol}
                      fiyatYukleniyor={fiyatYukleniyor}
                      bayat={fiyat ? bayatEtiketi(fiyat.sonTarih[g.sembol], fiyat.alindi) : null}
                      onToggle={() => setExpanded(expanded === g.sembol ? null : g.sembol)}
                      onEdit={(p) => { setErr(null); setModal({ edit: p }); }}
                      onRemove={(id) => { void remove(id); }}
                    />
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Sağ ray (masaüstü): değer kartı + halka + özet */}
          <div className="hidden w-[340px] shrink-0 flex-col gap-4 pt-1 lg:flex">
            {loading ? <Iskelet yukseklik={280} /> : valueCard}
            {allocCard}
            {ozetCard}
          </div>
        </div>
      </div>

      {/* ── Modal: ekle / düzenle ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-k2-zemin/70 p-4 sm:items-center" onClick={() => !busy && setModal(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="portfoy-modal-baslik"
            className="w-full max-w-[420px] rounded-[18px] border border-k2-kenar bg-k2-kart p-5 shadow-[0_20px_60px_-12px_rgb(var(--k2-zemin)/0.9)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="portfoy-modal-baslik" className="text-[17px] font-bold tracking-[-0.01em] text-k2-ink">
              {modal === 'add' ? 'Pozisyon ekle' : `${modal.edit.sembol} · düzenle`}
            </h2>
            <form
              className="mt-4 flex flex-col gap-3"
              onSubmit={(e) => { e.preventDefault(); modal === 'add' ? submitAdd(e.currentTarget) : submitEdit(e.currentTarget, modal.edit.id); }}
            >
              {modal === 'add' ? (
                <>
                  <Field name="sembol" label="Sembol" placeholder="THYAO" required defaultValue="" />
                  <div className="flex gap-3">
                    <Field name="miktar" label="Lot" type="number" placeholder="100" required defaultValue="" />
                    <Field name="alis_fiyati" label="Alış fiyatı ₺" type="number" step="0.01" placeholder="245.30" required defaultValue="" />
                  </div>
                  <Field name="alis_tarihi" label="Alış tarihi" type="date" required defaultValue={todayISO()} />
                  <Field name="hedef_fiyat" label="Kendi hedef fiyatın ₺ (ops.)" type="number" step="0.01" defaultValue="" />
                  <Field name="notlar" label="Not (ops.)" defaultValue="" />
                </>
              ) : (
                <>
                  <Field name="miktar" label="Lot" type="number" required defaultValue={String(modal.edit.miktar)} />
                  <Field name="hedef_fiyat" label="Kendi hedef fiyatın ₺ (ops.)" type="number" step="0.01" defaultValue={modal.edit.hedef_fiyat ? String(modal.edit.hedef_fiyat) : ''} />
                  <Field name="notlar" label="Not (ops.)" defaultValue={modal.edit.notlar ?? ''} />
                </>
              )}
              {err && <p className="text-[13px] text-k2-kirmizi">{err}</p>}
              <div className="mt-1 flex gap-2">
                <button type="button" disabled={busy} onClick={() => setModal(null)} className="flex-1 rounded-full border border-k2-kenar px-4 py-2.5 text-[14px] font-semibold text-k2-ink disabled:opacity-50">Vazgeç</button>
                <button type="submit" disabled={busy} className="flex-1 rounded-full border border-k2-vurgu/80 bg-k2-aralik px-4 py-2.5 text-[14px] font-semibold text-k2-ink disabled:opacity-50">{busy ? '...' : 'Kaydet'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ name, label, defaultValue, type = 'text', placeholder, required, step }: {
  name: string; label: string; defaultValue: string; type?: string; placeholder?: string; required?: boolean; step?: string;
}) {
  return (
    <label className="flex flex-1 flex-col gap-1">
      <span className="text-[12px] text-k2-t2">{label}</span>
      <input
        name={name} type={type} placeholder={placeholder} required={required} step={step} defaultValue={defaultValue}
        className="rounded-[11px] border border-k2-kenar bg-k2-balon px-3 py-2.5 text-[14px] tabular-nums text-k2-ink outline-none [color-scheme:dark] placeholder:text-k2-t3 focus:border-k2-hap-kenar"
      />
    </label>
  );
}
