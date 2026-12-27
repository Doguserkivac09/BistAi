/**
 * K1 ekranlarının sabit metinleri (docs/specs/2026-12-27-tasarim-k1.md "İ5 ve İ6").
 * Fonlar, Tarama ve Asistan özet cümleleri veriye bağlı değil; tek kaynak burası.
 * Dil: gözlem, geçmiş/şimdiki zaman; yön, "fırsat", kesinlik ve kaynak vaadi yok (İ5, İ7).
 * Testi: `lib/__tests__/ozet-cumlesi.test.ts` ("K1 sabit metinleri").
 */

export const K1_METINLERI = {
  fonlar: {
    ust: 'Fonlar',
    baslik: 'Fonlar',
    ozet: 'Her fonun getirisi ve aynı dönemdeki en sert düşüşü yan yana yazılır; dönem, fon motorunun ölçtüğü işlem günü sayısıdır.',
    /** Liste başlığı sıralamayı tarafsızca anlatır (İ4); "en çok değer kazananlar" kullanılmaz. */
    siralamaRiskAyarli: 'Getiri ve oynaklığa birlikte bakan risk-ayarlı sıra',
    siralamaGetiri: 'Getiriye göre sıra (risk-ayarlı ölçüm bu listede yok)',
  },
  tarama: {
    ust: 'Hisse tarama',
    baslik: 'Tarama',
    ozet: 'Teknik ölçütleri seç; eşleşen hisseler listelenir. Liste bir eleme sonucudur, öneri değildir.',
    /** Değişim sütunu günlük değişimdir (kapsam dışı: 20 gün). */
    degisimSutunu: 'bugün',
  },
  asistan: {
    ust: 'AI Asistan',
    /** Kaynak vaadi yok: `/api/chat` kaynak döndürmüyor. */
    baslik: 'Sor, verilerle anlatalım; yorum değil',
    /** Görsel 08'deki sorular; yönlendiren eski "hangi hisselere dikkat etmeliyim?" yerine. */
    oneriler: ['Piyasada bugün ne oldu?', 'Portföyümün sektör dağılımı', 'F/K nedir?', 'Fed kararı ne dedi?'],
  },
} as const
