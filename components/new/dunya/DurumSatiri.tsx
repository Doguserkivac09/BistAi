/**
 * Dünya Gündemi üst durum satırı: kaynak tazeliği, hikâye durumu, kuyruk, uyarılar. Saf bileşen (statik render ile
 * testli). Hiç başarılı güncelleme yoksa (D3) ya da son 24 saatte tamamlanmış koşu yoksa (D2) bunu söyler; ölçülemeyen
 * sayı (null) gösterilmez (V1).
 */
import type { DunyaOkumaYaniti } from '@/lib/dunya-gundemi/okuma';
import { DURUM_METNI, tarihSaat } from './bicim';
import { hikayeDurumu, SAYAC_YOK } from './metinler';

export function DurumSatiri({ veri, hata, yukleniyor }: { veri: DunyaOkumaYaniti | null; hata: boolean; yukleniyor: boolean }) {
  if (yukleniyor) return <span className="text-t3">Yükleniyor…</span>;
  if (hata || !veri) return <span>🔴 Veri şu an okunamadı (veri yok).</span>;
  const k = veri.tazelik.kaynaklar;
  const kuyruk = veri.sayaclar?.kuyruk ?? null;
  return (
    <span>
      {k.zaman ? (
        <>
          Kaynaklar: <span className="font-mono">{tarihSaat(k.zaman)}</span>
          {k.bayat ? ' (bayat)' : ''}
        </>
      ) : (
        <>Kaynaklar: henüz başarılı güncelleme yok (veri yok)</>
      )}
      {' · '}
      {hikayeDurumu(veri.olcum)}
      {veri.sayaclar === null ? (
        <> · {SAYAC_YOK}</>
      ) : (
        kuyruk !== null && (
          <> · kuyrukta <span className="font-mono">{kuyruk}</span> GDELT haberi (ekranda gösterilmez; hikâye aşaması için bekliyor)</>
        )
      )}
      {veri.uyarilar.length > 0 && (
        <span className="ml-1.5 text-warn">
          🟡 {veri.uyarilar.map((u) => `${u.kaynak}: ${DURUM_METNI[u.kod] ?? DURUM_METNI.bilinmeyen}`).join(' · ')}
        </span>
      )}
      {k.sonKosuBasarisiz && <span className="ml-1.5 text-warn">🟡 son güncelleme denemesi başarısız</span>}
    </span>
  );
}
