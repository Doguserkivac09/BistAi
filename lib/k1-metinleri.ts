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
    ozet: 'Getiri ve en sert düşüş, her fonun yanında yazan son N işlem günü için hesaplanır.',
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
  bugun: {
    /** Başlığın altında: bu sayfadaki her satır ölçülen olgu (İ1, İ7). */
    gozlemCercevesi: 'Aşağıdakiler gözlemdir: ne olduğunu ve neyle kıyaslandığını yazar, yön tahmini yapmaz.',
    /** K3 Faz A: Ana Sayfa'da vitrin kartının altındaki kısa not (uzun çerçeve metni `title`'da). */
    gozlemNotu: 'Gözlem akışı · al/sat önerisi değil',
    /** Kıyas tabanı açık: bugünkü/son fiyat ↔ önceki işlem günü kapanışı; maliyet bazlı K/Z başka yerde. */
    portfoyNotu: 'Değişim, son fiyatın önceki işlem günü kapanışına göre farkı; maliyetine göre kâr/zarar Portföy sekmesinde.',
    hacimNotu: 'Yüksek hacim yalnız ilginin arttığını gösterir; fiyatın yönü hakkında bilgi vermez.',
    /** D38: seans içi taramada son günün hacmi kısmi; tam gün ortalamasıyla kat gün sonunda değişir. */
    kismiGunNotu: 'seans içi tarama, kısmi gün hacmi; kat gün sonunda değişir',
    /** D38: hacim katı hesaplanamadığında "yok" yerine nedeni (`hacimOlcumu`). */
    hacimOlculemedi: {
      yarim_gun: 'Yarım işlem gününde hacim katı hesaplanmaz.',
      olculemedi: 'Bu taramada hacim katı ölçülemedi.',
    },
    /** Bilanço listesi kaydı yok ya da süresi dolmuş (okuma hatası değil). */
    bilancoHazirlanmadi: 'Bilanço tarihleri listesi henüz hazırlanmadı.',
    /** İ3: bilanço tarihleri Yahoo tahmini (`lib/bugun-ozet.ts` buildEarnings). */
    bilancoNotu: 'Tarihler Yahoo Finance tahminidir; kesin tarih şirketin KAP duyurusudur.',
    gundemEtkisi: 'fiyat etkisi ölçülmedi',
  },
  asistan: {
    ust: 'AI Asistan',
    /**
     * Kaynak vaadi yok (`/api/chat` kaynak döndürmüyor). "yorum değil" de denmez: sistem talimatı
     * bugün "aksiyon odaklı" yanıt istiyor (app/api/chat/route.ts); talimat hizası Faz 7'de.
     */
    baslik: 'Sor, elimizdeki verilerle anlatmaya çalışalım',
    altSatir: 'Yanıtlar hata içerebilir; yatırım tavsiyesi değildir.',
    /**
     * Yalnız /api/chat bağlamının karşıladığı sorular (route.ts buildMacroContext: USD/TRY, TCMB
     * faizi, TÜFE, VIX, Brent, altın; buildPortfolioSummary: sembol, lot, alış fiyatı) ve genel
     * kavram soruları. Görsel 08'deki "bugün ne oldu", "Fed kararı", "sektör dağılımı" verisiz.
     */
    oneriler: [
      'F/K nedir?',
      'Portföyümdeki hisselerin maliyete göre ağırlıkları',
      'Dolar kuru ve TCMB faizi kaç?',
      'Volatilite ne demek?',
    ],
  },
} as const
