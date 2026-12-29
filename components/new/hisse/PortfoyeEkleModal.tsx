'use client';

/**
 * Hisse Detay "Portföye Ekle" hızlı pozisyon penceresi (HisseDetayScreen'den ayrıldı; K2 kart dili).
 * Aynı uç ve gövde: `POST /api/portfolyo` { sembol, miktar, alis_fiyati, alis_tarihi }.
 */

import { useState } from 'react';
import { toast } from 'sonner';

const GIRDI =
  'rounded-[11px] border border-k2-kenar bg-k2-zemin px-3 py-2.5 text-[14px] tabular-nums text-k2-ink outline-none focus:border-k2-vurgu';

export function PortfoyeEkleModal({ sembol, varsayilanFiyat, onKapat, onKaydedildi }: {
  sembol: string;
  varsayilanFiyat: number | null;
  onKapat: () => void;
  onKaydedildi: () => void;
}) {
  const [miktar, setMiktar] = useState('');
  const [fiyat, setFiyat] = useState(varsayilanFiyat ? String(varsayilanFiyat) : '');
  const [tarih, setTarih] = useState(new Date().toISOString().slice(0, 10));
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  async function gonder(e: React.FormEvent) {
    e.preventDefault();
    if (!miktar || !fiyat) return;
    setMesgul(true);
    setHata(null);
    try {
      const r = await fetch('/api/portfolyo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sembol, miktar: Number(miktar), alis_fiyati: Number(fiyat), alis_tarihi: tarih }),
      });
      if (!r.ok) {
        const g = (await r.json().catch(() => null)) as { error?: string } | null;
        setHata(g?.error ?? 'Eklenemedi');
        setMesgul(false);
        return;
      }
      toast.success(`${sembol} portföyüne eklendi`);
      onKaydedildi();
    } catch (err) {
      console.warn('[HisseDetay] portföye ekleme başarısız:', err instanceof Error ? err.message : err);
      setHata('Eklenemedi');
      setMesgul(false);
    }
  }

  return (
    <div className="k2 fixed inset-0 z-50 flex items-center justify-center bg-k2-zemin/70 p-4 font-sans" onClick={() => !mesgul && onKapat()}>
      <form
        onSubmit={gonder}
        className="w-full max-w-[360px] rounded-[18px] border border-k2-kenar bg-k2-kart p-5 shadow-[0_20px_60px_-12px_rgb(0_0_0/0.7)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-[16px] font-bold text-k2-ink">{sembol} · pozisyon ekle</div>
        <div className="mt-3.5 flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-k2-t2">Lot</span>
            <input type="number" min="1" step="1" value={miktar} onChange={(e) => setMiktar(e.target.value)} required placeholder="100" className={GIRDI} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-k2-t2">Alış fiyatı ₺</span>
            <input type="number" min="0.01" step="0.01" value={fiyat} onChange={(e) => setFiyat(e.target.value)} required className={GIRDI} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-k2-t2">Alış tarihi</span>
            <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} required className={GIRDI} />
          </label>
          {hata && <p className="text-[12px] font-medium text-k2-kirmizi">{hata}</p>}
          <div className="mt-1 flex gap-2">
            <button type="button" disabled={mesgul} onClick={onKapat} className="flex-1 rounded-[12px] border border-k2-kenar px-4 py-2.5 text-[14px] font-semibold text-k2-ink disabled:opacity-50">
              Vazgeç
            </button>
            <button type="submit" disabled={mesgul} className="flex-1 rounded-[12px] bg-k2-vurgu px-4 py-2.5 text-[14px] font-semibold text-k2-ink disabled:opacity-50">
              {mesgul ? '…' : 'Kaydet'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
