/**
 * İ5 — Manipülatif dil listesi (docs/ILKELER.md'nin tek kaynağı).
 *
 * Kalıplar Türkçe yerel ayarla KÜÇÜLTÜLMÜŞ satıra uygulanır (`toLocaleLowerCase('tr')`),
 * bu yüzden hepsi küçük harfle yazılır. Liste değişirse docs/ILKELER.md İ5'i de güncelle.
 */

export const YASAK_KALIPLAR: { kalip: RegExp; neden: string }[] = [
  { kalip: /son fırsat/g, neden: 'aciliyet' },
  { kalip: /kaçırma/g, neden: 'aciliyet' },
  { kalip: /hemen al/g, neden: 'aciliyet' },
  { kalip: /kesin (kazanç|getiri)/g, neden: 'kesinlik' },
  { kalip: /garanti/g, neden: 'kesinlik' },
  { kalip: /%100 kazanç/g, neden: 'kesinlik' },
  { kalip: /kaçınılmaz/g, neden: 'kesinlik' },
  { kalip: /herkes alıyor/g, neden: 'sürü baskısı' },
  { kalip: /roket/g, neden: 'abartılı hedef' },
  { kalip: /\bx10\b/g, neden: 'abartılı hedef' },
  { kalip: /uçuşa geç/g, neden: 'abartılı hedef' },
]

/**
 * Bir yasak eşleşme, küçültülmüş satırda bu kalıplardan birinin eşleştiği aralıkla
 * çakışıyorsa ihlal sayılmaz (banka adı, feragat metnindeki olumsuz kalıplar).
 */
export const ISTISNA_KALIPLAR: RegExp[] = [
  /garanti\s*(bbva|bankası)/g,
  /\bgaran\b/g,
  /['"`]garanti['"`]/g, // banka adı string literal'i (haber eşleme tablosu vb.)
  /garanti\s+(edilmez|değildir|vermez|etmez)/g,
  /kesin\s+(değildir|değil)/g,
]

/**
 * "Kesinlik" nedenli bir eşleşme, aynı satırda veya bir SONRAKİ satırda olumsuzlama
 * varsa ihlal sayılmaz — yasal feragat metinleri ("…garantisi değildir", "kesin getiri
 * veya kayıp garantisi verilmez") çok satıra bölünür.
 */
export const OLUMSUZLAMA = /(değil|verilmez|edilmez|vermez|etmez|yoktur|taşımaz|sunmaz|memekte|mamakta)/

/**
 * Olumsuzlama gibi görünen ama vaadi geri almayan kalıplar — olumsuzlama aranmadan önce
 * çıkarılır: ayrı cümledeki genel feragat ("Yatırım tavsiyesi değildir.") başlıktaki vaadi gizlememeli,
 * "riski yoktur" ise kendisi bir vaattir.
 */
export const NOTR_OLUMSUZLAMA: RegExp[] = [
  // Yalnız cümle/öğe başında: "…garantisi ya da yatırım tavsiyesi değildir" ortak olumsuzlamadır
  /(?<=^|[.,;:!?>(]\s*)(yatırım\s+)?tavsiye(si)?\s+(niteliği\s+)?(değil(dir)?|taşımaz)/g,
  /risk(i)?\s+(yok(tur)?|taşımaz)/g,
]
