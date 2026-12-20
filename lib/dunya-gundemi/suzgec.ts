/**
 * `topla` GKG süzgeci (spec "1. topla" → Süzgeç, sırayla):
 * (1) URL http/https değilse at · (2) Ek B yasaklı → at (yalnız "yasaklı" sayılır) · (3) ≥2 ilgili tema VE başlıkta
 * ülke dışı varlık sözlüğü terimi yoksa at · (4) Ek A'da değilse yalnız sayılır · (5) kalan satır saklanır: başlık
 * temizlenir (HTML varlıkları, etiketler), ≤300.
 * BM-1 (kullanıcı kararı 2026-12-20): başlık metni yalnız şartı okunup uygun bulunan (`okundu_uygun`) yayında saklanır;
 * diğerlerinde url, kimlik, zaman, başlık hash'i ve topla anında türetilen varlık grupları tutulur, metin NULL.
 */
import { ILGILI_TEMA, type GkgSatir } from './gkg'
import { baslikHash, hostAl, htmlTemizle, urlNormalize } from './metin'
import { taninmisKimlik } from './taninmis-yayinlar'
import type { HaberKaydi } from './tipler'
import { tetikleyiciVar, ulkeDisiGruplar } from './varlik-sozlugu'
import { yasakliMi } from './yasakli-yayincilar'

export type SuzgecSonucu =
  | { sonuc: 'gecersiz_url' | 'yasakli' | 'ilgisiz' | 'taninmamis' }
  | { sonuc: 'sakla'; kayit: HaberKaydi }

export function satirSuz(s: GkgSatir, damga: string): SuzgecSonucu {
  const url = urlNormalize(s.url)
  const host = url ? hostAl(url) : null
  if (!url || !host) return { sonuc: 'gecersiz_url' }
  if (yasakliMi(host)) return { sonuc: 'yasakli' }
  const ilgili = s.temalar.filter((t) => ILGILI_TEMA.test(t))
  const baslik = s.baslik ? htmlTemizle(s.baslik) : ''
  if (ilgili.length < 2 || !baslik || !tetikleyiciVar(baslik)) return { sonuc: 'ilgisiz' }
  const yayin = taninmisKimlik(host)
  if (!yayin) return { sonuc: 'taninmamis' }
  return {
    sonuc: 'sakla',
    kayit: {
      kaynak_turu: 'gdelt',
      url,
      alan_adi: host,
      yayinci_kimligi: yayin.kimlik,
      dil: yayin.dil,
      temalar: ilgili,
      ulke_kodlari: s.ulkeKodlari,
      haber_zamani: s.tarih,
      gkg_damga: damga,
      baslik_hash: baslikHash(baslik),
      baslik_ai_girdisi: yayin.sart === 'okundu_uygun' ? baslik : null,
      varlik_gruplari: ulkeDisiGruplar(baslik),
      baslik_gosterilir: null,
    },
  }
}
