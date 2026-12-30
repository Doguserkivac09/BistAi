'use client';

/**
 * Portföyüm · Alarmlar — K2 dili (docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "Faz C"). Fiyat alarmı listesi,
 * oluşturma ve silme (`/api/price-alerts`). `price_alerts` şemasında yalnız fiyat alarmı var, aç/kapa ucu yok:
 * handoff'un 4 türlü, anahtarlı listesi bu yüzden yok (gerçek şema yansıtılır).
 * Koşul ve kontrol notu cron'un gerçek davranışını yazar (hafta içi işlem günü 13:00 TSİ, gecikmeli Yahoo fiyatı, `>=`/`<=`;
 * `ALARM_KONTROL_NOTU`); e-posta teslimi canlıda doğrulanmadığı için kesin dil yok (DÜZELT V4/D4).
 * "Bugün tetiklenen" Ana Sayfa zil rozetiyle aynı sayaç (`bugunTetiklenenSayisi`, Europe/Istanbul günü; kabul 4).
 * M4: liste okunamazsa hata metni (eskiden `.catch(() => {})` boş liste gösteriyordu); silme yanıtı `!r.ok` ise
 * satır kalır ve hata bildirilir (eskiden yanıta bakılmadan satır siliniyordu).
 */

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { bugunTetiklenenSayisi } from '@/lib/alarm-sayaci';
import { ALARM_KONTROL_NOTU, alarmKosulu, tsiZaman } from '@/lib/portfoy-sekme';
import { BolumBasligi } from '@/components/new/k2/BolumBasligi';
import { ListeLogosu } from '@/components/new/k2/ListeLogosu';
import { BosMetni, Iskelet } from '@/components/new/k2/durum';
import { kisiselOku } from '@/lib/kisisel-oku';
import { GirisGerekli, SekmeHatasi, SekmeIskeleti, SekmeNotu, kayit, type SekmeDurumu } from './sekmeOrtak';

export interface FiyatAlarmi {
  id: string;
  sembol: string;
  target_price: number;
  direction: 'above' | 'below';
  note: string | null;
  triggered: boolean;
  triggered_at: string | null;
  created_at: string;
}

const GIRDI = 'rounded-[10px] border border-k2-kenar bg-k2-balon px-3 py-2 text-[14px] text-k2-ink outline-none placeholder:text-k2-t3 focus:border-k2-vurgu-acik';

async function hataMesaji(r: Response, yedek: string): Promise<string> {
  try {
    const j = (await r.json()) as { error?: unknown };
    return typeof j?.error === 'string' ? j.error : yedek;
  } catch (e) {
    kayit('/api/price-alerts yanıtı')(e);
    return yedek;
  }
}

export function AlarmListesi({ durum, alarmlar, silinen, onSil, onYenile }: {
  durum: SekmeDurumu;
  alarmlar: readonly FiyatAlarmi[];
  /** Silme isteği süren alarmın kimliği (düğme pasif). */
  silinen: string | null;
  onSil: (id: string) => void;
  onYenile: () => void;
}) {
  if (durum === 'yukleniyor') return <Iskelet yukseklik={220} />;
  if (durum === 'giris') return <GirisGerekli sekme="alarmlar">Alarmlarını görmek için giriş yap.</GirisGerekli>;
  if (durum === 'hata') return <SekmeHatasi onYenile={onYenile}>Alarmların şu an alınamadı.</SekmeHatasi>;
  if (alarmlar.length === 0) return <BosMetni>Henüz alarm kurmadın.</BosMetni>;
  return (
    <ul className="divide-y divide-k2-cizgi rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-0.5" aria-label="Fiyat alarmları">
      {alarmlar.map((a) => {
        const zaman = a.triggered ? tsiZaman(a.triggered_at) : null;
        return (
          <li key={a.id} className="flex items-center gap-3 py-3">
            <ListeLogosu sembol={a.sembol} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-bold text-k2-ink">{a.sembol}</p>
              <p className="line-clamp-2 text-[12.5px] leading-[1.4] text-k2-t2">
                <span className="tabular-nums">{alarmKosulu(a)}</span>{a.note ? ` · ${a.note}` : ''}
              </p>
            </div>
            <span className="shrink-0 text-right">
              <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${a.triggered ? 'border-k2-kenar bg-k2-balon text-k2-ink' : 'border-k2-vurgu/70 text-k2-vurgu-acik'}`}>
                {a.triggered ? 'Tetiklendi' : 'Aktif'}
              </span>
              {zaman && <span className="mt-0.5 block text-[11.5px] tabular-nums text-k2-t3">kontrol saati {zaman}</span>}
            </span>
            <button
              type="button"
              onClick={() => onSil(a.id)}
              disabled={silinen === a.id}
              aria-label={`${a.sembol} alarmını sil`}
              className="shrink-0 rounded-[8px] px-2 py-1 text-[13px] font-semibold text-k2-t2 hover:text-k2-kirmizi disabled:opacity-50"
            >
              Sil
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function YeniAlarmFormu({ onKuruldu }: { onKuruldu: () => void }) {
  const [sembol, setSembol] = useState('');
  const [fiyat, setFiyat] = useState('');
  const [yon, setYon] = useState<'above' | 'below'>('above');
  const [not, setNot] = useState('');
  const [mesgul, setMesgul] = useState(false);

  async function kur(e: React.FormEvent) {
    e.preventDefault();
    if (!sembol || !fiyat) return;
    setMesgul(true);
    try {
      const r = await fetch('/api/price-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sembol: sembol.toUpperCase(), target_price: Number(fiyat), direction: yon, note: not || undefined }),
      });
      if (!r.ok) { toast.error(await hataMesaji(r, 'Alarm oluşturulamadı')); return; }
      toast.success(`${sembol.toUpperCase()} için alarm kuruldu`);
      setSembol(''); setFiyat(''); setNot('');
      onKuruldu();
    } catch (err) {
      kayit('/api/price-alerts POST')(err);
      toast.error('Alarm oluşturulamadı');
    } finally {
      setMesgul(false);
    }
  }

  return (
    <form onSubmit={kur} className="flex flex-col gap-2.5 rounded-[14px] border border-k2-kenar bg-k2-kart px-4 py-3.5">
      <h2 className="text-[15px] font-semibold text-k2-ink">Yeni alarm</h2>
      <input value={sembol} onChange={(e) => setSembol(e.target.value.toUpperCase())} placeholder="Sembol (örn. THYAO)" required aria-label="Sembol" className={`${GIRDI} font-semibold`} />
      <input type="number" step="0.01" min="0.01" value={fiyat} onChange={(e) => setFiyat(e.target.value)} placeholder="Alarm fiyatı ₺" required aria-label="Alarm fiyatı" className={`${GIRDI} tabular-nums`} />
      <div className="flex gap-2" role="group" aria-label="Koşul">
        {(['above', 'below'] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={yon === d}
            onClick={() => setYon(d)}
            className={`flex-1 rounded-full border px-2 py-1.5 text-[13px] font-semibold transition-colors ${yon === d ? 'border-k2-hap-kenar/80 bg-k2-hap text-k2-ink' : 'border-k2-kenar text-k2-t2 hover:text-k2-ink'}`}
          >
            {d === 'above' ? '↑ ve üzeri' : '↓ ve altı'}
          </button>
        ))}
      </div>
      <input value={not} onChange={(e) => setNot(e.target.value)} maxLength={100} placeholder="Not (isteğe bağlı)" aria-label="Not" className={GIRDI} />
      <button type="submit" disabled={mesgul} className="rounded-full border border-k2-vurgu/80 bg-k2-aralik px-3 py-2 text-[14px] font-semibold text-k2-ink disabled:opacity-50">
        {mesgul ? 'Kuruluyor…' : 'Alarm kur'}
      </button>
      <p className="text-[11.5px] leading-[1.45] text-k2-t3">
        {ALARM_KONTROL_NOTU} Şu an yalnız fiyat alarmı var; alarm tetiklenince e-posta göndermeye çalışırız.
      </p>
    </form>
  );
}

export function AlarmlarSekmesi() {
  const [durum, setDurum] = useState<SekmeDurumu>('yukleniyor');
  const [alarmlar, setAlarmlar] = useState<FiyatAlarmi[]>([]);
  const [silinen, setSilinen] = useState<string | null>(null);

  const yukle = useCallback(async (iptal: { v: boolean }) => {
    try {
      const j = await kisiselOku<{ alerts?: unknown }>('/api/price-alerts');
      if (iptal.v) return;
      if (j === null) { setDurum('giris'); return; }
      if (!Array.isArray(j.alerts)) throw new Error('beklenmeyen yanıt');
      setAlarmlar(j.alerts as FiyatAlarmi[]);
      setDurum('hazir');
    } catch (e) {
      kayit('/api/price-alerts')(e);
      if (!iptal.v) setDurum('hata');
    }
  }, []);

  useEffect(() => {
    const iptal = { v: false };
    void yukle(iptal);
    return () => { iptal.v = true; };
  }, [yukle]);

  async function sil(id: string) {
    setSilinen(id);
    try {
      const r = await fetch(`/api/price-alerts?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!r.ok) { toast.error(await hataMesaji(r, 'Alarm silinemedi')); return; }
      setAlarmlar((onceki) => onceki.filter((a) => a.id !== id));
    } catch (e) {
      kayit('/api/price-alerts DELETE')(e);
      toast.error('Alarm silinemedi');
    } finally {
      setSilinen(null);
    }
  }

  const hazir = durum === 'hazir';
  const aktif = alarmlar.filter((a) => !a.triggered).length;
  const bugun = bugunTetiklenenSayisi(alarmlar, new Date());
  const kutu = (etiket: string, n: number) => (
    <div className="rounded-[14px] border border-k2-kenar bg-k2-kart px-3 py-3 text-center">
      <div className="text-[19px] font-bold tabular-nums text-k2-ink">{n}</div>
      <div className="text-[12px] text-k2-t2">{etiket}</div>
    </div>
  );

  return (
    <SekmeIskeleti
      ana={
        <section aria-labelledby="alarm-baslik">
          <BolumBasligi id="alarm-baslik">Fiyat alarmların</BolumBasligi>
          {hazir && (
            <div className="mb-3 grid grid-cols-3 gap-2.5">
              {kutu('Aktif', aktif)}
              {kutu('Bugün tetiklenen', bugun)}
              {kutu('Toplam', alarmlar.length)}
            </div>
          )}
          <AlarmListesi durum={durum} alarmlar={alarmlar} silinen={silinen} onSil={(id) => { void sil(id); }} onYenile={() => { setDurum('yukleniyor'); void yukle({ v: false }); }} />
          {hazir && alarmlar.some((a) => a.triggered) && <SekmeNotu>Kontrol saati, fiyatın kontrol edilip alarmın tetiklendiği an (Türkiye saati); fiyatın eşiğe ilk ulaştığı an değildir. &quot;Bugün&quot; İstanbul gününe göre sayılır.</SekmeNotu>}
        </section>
      }
      ray={durum === 'giris' ? undefined : <YeniAlarmFormu onKuruldu={() => { void yukle({ v: false }); }} />}
    />
  );
}
