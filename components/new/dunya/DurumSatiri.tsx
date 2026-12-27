/**
 * Dünya Gündemi üst durum satırı: kaynak tazeliği, hikâye durumu, kuyruk, uyarılar. Saf bileşen (statik render ile
 * testli). Hiç başarılı güncelleme yoksa (D3) ya da son 24 saatte tamamlanmış koşu yoksa (D2) bunu söyler; kuyruk sayısı
 * burada yok, yalnız "Nasıl çalışır" sayaçlarında (BM-2).
 */
import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import { DURUM_METNI, tarihSaat } from './bicim';
import { hikayeDurumu, SAYAC_YOK } from './metinler';

export function DurumSatiri({ veri, hata, yukleniyor }: { veri: DunyaOkumaYaniti | null; hata: boolean; yukleniyor: boolean }) {
  if (yukleniyor) return <span className="text-k1-t2">Yükleniyor…</span>;
  if (hata || !veri) return <span>🔴 Veri şu an okunamadı (veri yok).</span>;
  const k = veri.tazelik.kaynaklar;
  return (
    <span>
      {k.zaman ? (
        <>
          Kaynaklar: <span className="tabular-nums">{tarihSaat(k.zaman)}</span>
          {k.bayat ? ' (bayat)' : ''}
        </>
      ) : (
        <>Kaynaklar: henüz başarılı güncelleme yok (veri yok)</>
      )}
      {' · '}
      {hikayeDurumu(veri.olcum)}
      {veri.sayaclar === null && <> · {SAYAC_YOK}</>}
      {veri.uyarilar.length > 0 && (
        <span className="ml-1.5 font-semibold text-k1-ink">
          🟡 {veri.uyarilar.map((u) => `${u.kaynak}: ${DURUM_METNI[u.kod] ?? DURUM_METNI.bilinmeyen}`).join(' · ')}
        </span>
      )}
      {k.sonKosuBasarisiz && <span className="ml-1.5 font-semibold text-k1-ink">🟡 son güncelleme denemesi başarısız</span>}
    </span>
  );
}
