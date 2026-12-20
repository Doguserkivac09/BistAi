/**
 * Özellik bayrakları (feature flags).
 *
 * ENABLE_ECONOMIC_CALENDAR: Ekonomi Takvimi sayfası. Veri şu an hardcoded/bozuk
 * (gerçek API yok) → gizli. Gerçek veri kaynağı eklenince aç:
 * NEXT_PUBLIC_ENABLE_ECONOMIC_CALENDAR=true
 */
export const ENABLE_ECONOMIC_CALENDAR = process.env.NEXT_PUBLIC_ENABLE_ECONOMIC_CALENDAR === 'true'
