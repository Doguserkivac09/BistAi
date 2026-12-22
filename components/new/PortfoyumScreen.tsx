'use client';

/**
 * "Portföyüm v2" ekranı (design_handoff_portfoyum, liquid glass) — hi-fi.
 * Bloklar: değer kartı (toplam değer + son işlem günü değişimi + değer eğrisi + K/Z/Getiri/Maliyet
 * şeridi) + sektör dağılımı + portföy özeti (kural tabanlı olgu metni, AI değil) + Varlıklarım
 * (mobil kart / masaüstü tablo). Pozisyonlar kanonik sembolle (`kanonikSembol`) gruplanır.
 *
 * Fiyatlar tek toplu istekle gelir (`/api/ohlcv/toplu`, 25'lik parçalar; spec 2026-12-22-portfoy-hizi).
 * Değer eğrisi, bugünkü pozisyonların lot × kapanış toplamıdır (tarihe göre hizalı; geçmiş alım/satım
 * yansımaz). Fiyatı alınamayan pozisyon toplam değere maliyetle girmez; kapsam "n/N pozisyon" yazılır.
 * Hesaplar: lib/portfoy-ozet.ts · kartlar: components/new/portfoyum/PortfoyKartlari.tsx.
 * Yönetim KORUNDU: ekle/düzenle/sil (/api/portfolyo POST/PATCH/DELETE) + CSV
 * + hedef fiyat + modal + auth durumu. Açık/karanlık tema (token sınıfları).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { getSector } from '@/lib/sectors';
import { kanonikSembol, topluKapanisGetir, type TopluKapanisSonucu } from '@/lib/toplu-kapanis';
import {
  portfoyOzeti, portfoyOzetMetni, dagilimHesapla, karPctSirala, fiyatYasiSatiri, gunlukDegisimEtiketi,
  bayatEtiketi, bayatSayisi,
} from '@/lib/portfoy-ozet';
import {
  DegerKarti, DagilimKarti, OzetKutulari, HoldingCard, type Grup, type Pozisyon,
} from '@/components/new/portfoyum/PortfoyKartlari';

const todayISO = () => new Date().toISOString().slice(0, 10);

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

  const totalMaliyet = groups.reduce((s, g) => s + g.maliyet, 0);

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

  if (authNeeded) {
    return (
      <div className="ie-ambient min-h-full px-6 py-16 text-center">
        <p className="text-[15px] font-semibold text-ink">Portföyünü görmek için giriş yap.</p>
        <a href="/giris?redirect=/portfolyo" className="mt-3 inline-block rounded-[12px] bg-ink px-5 py-2.5 text-[14px] font-bold text-onink">Giriş yap</a>
      </div>
    );
  }

  const fiyatYukleniyor = fiyat == null;
  // Boş portföyde değer kartı yok ("fiyatlar alınamadı" yanıltıcı olur).
  const valueCard = groups.length > 0 && (
    <DegerKarti ozet={ozet} fiyatYasi={fiyatYasi} gunlukEtiket={gunlukEtiket} bayatSayisi={bayatSay} />
  );
  const allocCard = groups.length > 0 && <DagilimKarti dagilim={dagilim} />;

  const ozetCard = ozetMetni && (
    <div className="ie-glass flex flex-col rounded-[18px] px-[18px] py-4">
      <span className="text-[13px] font-bold text-ink">Portföy özeti</span>
      <p className="mt-2.5 text-[13px] font-medium leading-[1.6] text-t2">{ozetMetni}</p>
      <Link href="/sohbet?q=Portf%C3%B6y%C3%Bcm%C3%BC%20detayl%C4%B1%20analiz%20et" className="mt-3 flex h-10 items-center justify-center rounded-[12px] border border-[#e0e4ec] text-[13px] font-bold text-ink transition-colors hover:bg-white/60">
        AI ile analiz et
      </Link>
    </div>
  );

  return (
    <div className="ie-ambient relative min-h-full overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-[50px] -top-[50px] h-[250px] w-[280px] blur-[24px]" style={{ background: 'radial-gradient(circle,rgba(22,163,91,0.18),rgba(22,163,91,0) 68%)' }} />
        <div className="absolute -right-[60px] -top-[30px] h-[230px] w-[280px] blur-[26px]" style={{ background: 'radial-gradient(circle,rgba(107,111,245,0.18),rgba(107,111,245,0) 66%)' }} />
        <div className="absolute left-[30%] top-[40%] h-[280px] w-[280px] blur-[32px]" style={{ background: 'radial-gradient(circle,rgba(255,183,120,0.12),rgba(255,183,120,0) 70%)' }} />
      </div>

      <div className="relative px-6 py-5 lg:px-7 lg:py-[22px]">
        {/* Başlık + aksiyonlar */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink lg:text-[22px]">Portföyüm</h1>
            {groups.length > 0 && <p className="text-[12px] font-medium text-t3 lg:hidden">{groups.length} pozisyon</p>}
          </div>
          <div className="flex items-center gap-2">
            {groups.length > 0 && (
              <button onClick={downloadCSV} className="ie-glass-flat rounded-[12px] px-3 py-2.5 text-[13px] font-bold text-ink hover:opacity-90" title="CSV indir">↓ CSV</button>
            )}
            <button onClick={() => { setErr(null); setModal('add'); }} className="rounded-[12px] bg-up px-4 py-2.5 text-[13px] font-bold text-white hover:opacity-95">+ Ekle</button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3.5 lg:mt-5 lg:flex-row lg:gap-6">
          {/* Sol: özet + varlıklar */}
          <div className="flex min-w-0 flex-col gap-3.5 lg:flex-[1.7] lg:gap-4">
            {/* Mobil: değer kartı → donut → özet (masaüstünde sağ rayda) */}
            <div className="lg:hidden">
              {loading ? <div className="ie-glass h-[200px] animate-pulse rounded-[22px]" /> : valueCard}
            </div>
            <div className="lg:hidden">{allocCard}</div>
            <div className="lg:hidden">{ozetCard}</div>

            {/* Masaüstü: 3 özet kutu */}
            {groups.length > 0 && <OzetKutulari ozet={ozet} toplamMaliyet={totalMaliyet} />}

            {/* Varlıklar başlığı */}
            <div className="flex items-center justify-between">
              <span className="text-[16px] font-extrabold tracking-[-0.02em] text-ink lg:text-[17px]">Varlıklarım</span>
              <span className="text-[11px] font-semibold text-t3">K/Z&apos;ye göre</span>
            </div>

            {/* Masaüstü tablo başlığı */}
            {groups.length > 0 && (
              <div className="hidden items-center px-4 pb-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-t3 lg:flex">
                <span className="flex-1 pl-[52px]">Sembol</span>
                <span className="w-[70px] text-right">Lot</span>
                <span className="w-[90px] text-right">Maliyet</span>
                <span className="w-[110px] text-right">Değer</span>
                <span className="w-[92px] text-right">K/Z</span>
                <span className="w-8" />
              </div>
            )}

            <div className="flex flex-col gap-2.5 lg:gap-1.5">
              {loading ? (
                [...Array(4)].map((_, i) => <div key={i} className="ie-glass h-[64px] animate-pulse rounded-[16px]" />)
              ) : yukHata ? (
                <div className="ie-glass rounded-[16px] px-4 py-10 text-center text-[13px] font-medium text-t2">
                  Pozisyonlar şu an alınamadı.{' '}
                  <button onClick={() => { setLoading(true); void loadPositions(); }} className="font-bold text-ink underline">Tekrar dene</button>
                </div>
              ) : groups.length === 0 ? (
                <div className="ie-glass rounded-[16px] px-4 py-10 text-center text-[13px] font-medium text-t2">
                  Henüz pozisyon yok. &quot;+ Ekle&quot; ile ilk hisseni ekle.
                </div>
              ) : (
                groups.map((g) => (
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
                ))
              )}
            </div>
          </div>

          {/* Sağ ray (masaüstü): değer kartı + donut + özet */}
          <div className="hidden w-[320px] shrink-0 flex-col gap-3.5 lg:flex">
            {loading ? <div className="ie-glass h-[220px] animate-pulse rounded-[20px]" /> : valueCard}
            {allocCard}
            {ozetCard}
          </div>
        </div>
      </div>

      {/* ── Modal: ekle / düzenle ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => !busy && setModal(null)}>
          <div className="w-full max-w-[420px] rounded-[20px] bg-panel p-5 shadow-[0_20px_60px_-12px_rgba(15,20,30,0.4)]" onClick={(e) => e.stopPropagation()}>
            <div className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">
              {modal === 'add' ? 'Pozisyon ekle' : `${modal.edit.sembol} · düzenle`}
            </div>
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
                  <Field name="hedef_fiyat" label="Hedef fiyat ₺ (ops.)" type="number" step="0.01" defaultValue="" />
                  <Field name="notlar" label="Not (ops.)" defaultValue="" />
                </>
              ) : (
                <>
                  <Field name="miktar" label="Lot" type="number" required defaultValue={String(modal.edit.miktar)} />
                  <Field name="hedef_fiyat" label="Hedef fiyat ₺ (ops.)" type="number" step="0.01" defaultValue={modal.edit.hedef_fiyat ? String(modal.edit.hedef_fiyat) : ''} />
                  <Field name="notlar" label="Not (ops.)" defaultValue={modal.edit.notlar ?? ''} />
                </>
              )}
              {err && <p className="text-[12px] font-medium text-down">{err}</p>}
              <div className="mt-1 flex gap-2">
                <button type="button" disabled={busy} onClick={() => setModal(null)} className="flex-1 rounded-[12px] bg-fill px-4 py-2.5 text-[14px] font-bold text-ink disabled:opacity-50">Vazgeç</button>
                <button type="submit" disabled={busy} className="flex-1 rounded-[12px] bg-ink px-4 py-2.5 text-[14px] font-bold text-onink disabled:opacity-50">{busy ? '...' : 'Kaydet'}</button>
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
      <span className="text-[11px] font-semibold text-t3">{label}</span>
      <input
        name={name} type={type} placeholder={placeholder} required={required} step={step} defaultValue={defaultValue}
        className="rounded-[11px] border border-hairline bg-fill px-3 py-2.5 font-mono text-[14px] text-ink outline-none focus:border-ink"
      />
    </label>
  );
}
