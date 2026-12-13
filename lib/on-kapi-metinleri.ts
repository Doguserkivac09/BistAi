/**
 * Ön kapı (Giriş / Kayıt) sol paneldeki vaat maddeleri — tek kaynak (D-1).
 * Yalnız kanıtlanabilir metin: sinyaller kural tabanlı, AI yalnız açıklar (İ6);
 * veri gecikmeli ve kaynağı yazılı (İ2); var olmayan özellik vaadi yok.
 * `isaret`: 'ai' → ✦ işareti, 'nokta' → küçük yuvarlak işaret.
 * Test: lib/__tests__/on-kapi.test.ts
 */

export const ON_KAPI_VAATLERI: ReadonlyArray<{ metin: string; isaret: 'ai' | 'nokta' }> = [
  { metin: 'Kural tabanlı tarama, yapay zekâ ile sade açıklama', isaret: 'ai' },
  { metin: 'Gecikmeli BIST verisi (Yahoo); tarama hafta içi günde 3 kez', isaret: 'nokta' },
  { metin: 'Fon analizi (TEFAS/BES) ve portföy takibi', isaret: 'nokta' },
]

/**
 * Karşılama'da kaydedilen `risk_profile` değerinin Profil'deki etiketi (D-1, İ3).
 * Değer yalnız gösterilir; hiçbir ekranı ya da öneriyi değiştirmez (Karşılama metni bunu söyler).
 * Tanınmayan ya da boş değer → "Seçilmedi" (sabit "Dengeli" gösterilmez).
 */
const RISK_ETIKETLERI: Record<string, string> = { temkinli: 'Temkinli', dengeli: 'Dengeli', atilgan: 'Atılgan' }

export function riskProfilEtiketi(deger: unknown): string {
  return typeof deger === 'string' && Object.prototype.hasOwnProperty.call(RISK_ETIKETLERI, deger)
    ? RISK_ETIKETLERI[deger]
    : 'Seçilmedi'
}
