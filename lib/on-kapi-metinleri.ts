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
