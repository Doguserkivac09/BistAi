/**
 * Bakım modu — TEK ANAHTAR (PREMIUM_PREVIEW deseni).
 *
 * Bir özelliği geçici olarak kapatmak için buradaki bayrağı `true` yap; geri açmak
 * için `false` + deploy. Kapatma kararı içeriğin kendisiyle ilgiliyse (ör. sicilsiz
 * AL/SAT, mevzuat/sunum riski) yalnız sayfayı gizlemek yetmez: okuma API'si de
 * susmalı, yoksa içerik hâlâ yayınlanıyor demektir.
 *
 * ⚠️ DAVRANIŞ ANAHTAR BAZINDA FARKLI — "bayrak her şeyi aynı biçimde kapatır" YOK.
 * Yeni anahtar eklerken aşağıya kendi satırını yaz (sayfa · API · cron · nav).
 *
 * ── viop ─────────────────────────────────────────────────────────────────────
 *   sayfa → BakimEkrani (200) · API `/api/viop` → 503 + MAINTENANCE_BODY
 *   cron  → `viop-scan` ERKEN ÇIKAR (bakımda tarama yapılmaz)
 *   nav   → link KALIR, "Bakımda" rozetiyle (AppShell)
 *
 * ── firsatlar ────────────────────────────────────────────────────────────────
 *   sayfa → BakimEkrani (200; /firsatlar, /gecmis-firsatlar)
 *   API   → `/api/firsatlar` 503 + MAINTENANCE_BODY; YALNIZ CRON_SECRET'lı istek okur
 *           (fırsat sicili snapshot'ı; yetki kontrolü lib/maintenance.ts veya lib/auth/guards.ts). `/api/gecmis-firsatlar` 503.
 *   cron  → ERKEN ÇIKMAZ; tarama ve fırsat sicili (firsat_picks) birikmeye devam eder
 *   nav   → link KALIR, "Bakımda" rozetiyle (AppShell)
 *
 * ── aiPortfoyler ─────────────────────────────────────────────────────────────
 *   sayfa → hub `/ai-portfoyler` BakimEkrani (200); `/apex-portfoyu`,
 *           `/yapay-zeka-portfoyu`, `/haftalik-secimler` layout'ta 307 → hub
 *   API   → `/api/{weekly-picks,ai-portfolio,apex-portfolio}` GET'in İLK deyimi
 *           503 + AI_PORTFOY_BAKIM_BODY (ayrı gövde; cron istisnası YOK — bu uçları
 *           iç kod çağırmıyor)
 *   cron  → ERKEN ÇIKMAZ (weekly-picks, weekly-picks-close, ai-portfolio,
 *           apex-portfolio, portfolio-alerts sürer). Biriken veri BETİMLEYİCİDİR,
 *           sicil değildir; kullanıcıya "kayıt tutuluyor" denmez.
 *   nav   → link TAMAMEN GİZLENİR (AppShell sidebar + Diğer, eski Navbar); Bugün
 *           şeridindeki portföy blokları ve 3 istek de kalkar
 *   Geri açma şartı (dördü birden): spec 2026-12-14-abd-portfoy-temizligi, Amaç 1 (a)-(d).
 *   Teknik ön koşul: weekly-picks fan-out'una paylaşılan RL (güvenlik envanteri #132).
 *
 * ── VIOP (2026-09-10, kullanıcı kararı) ──────────────────────────────────────
 * VIOP ekranı kaldıraçlı türev kontratları için `Giriş / Stop / Hedef /
 * Kaldıraç ~Nx / Teminat / Likidasyon` gösteriyordu. Bu sunum, perakende
 * kullanıcıya verilmiş bir **işlem talimatı** gibi okunabiliyor ve üründeki en
 * açık taraftı. Geri dönülecek; kod ve motor SİLİNMEDİ, yalnız kapatıldı.
 * Açmak için: `viop: false` + deploy.
 */

export const MAINTENANCE = {
  /** VIOP vadeli analiz — kaldıraçlı ürün sunumu gözden geçirilecek. */
  viop: true,
  /**
   * Kısa vade fırsatlar + geçmiş fırsatlar (2026-09-11, kullanıcı kararı).
   * Ölçüm: signal_performance'ta 118 bin BIST sinyali, kazanan %46, ort. net −%0,44
   * (komisyon kadar kayıp = yazı-tura). Avantajı kanıtlanmamış bir listeyi
   * "AL / giriş fiyatı" diye sunmak yanıltıcı ve mevzuat riski.
   * Fırsat sicili (firsat_picks) bakımda da birikmeye DEVAM eder — geri açma
   * kararı o veriyle verilir (bkz. isInternalCronRequest).
   */
  firsatlar: true,
  /**
   * AI Portföyleri — Haftanın Seçimleri, Aegis BIST, APEX BIST (2026-12-14, kullanıcı kararı).
   * Al/sat kararlarının başarısı komisyon dahil, endekse göre ölçülmüş bir sicille
   * kanıtlanmadı (İ1). Kod SİLİNMEDİ; cron'lar sürer. Geri açma: `aiPortfoyler: false`.
   */
  aiPortfoyler: true,
} as const;

export type MaintenanceKey = keyof typeof MAINTENANCE;

export function isUnderMaintenance(key: MaintenanceKey): boolean {
  return MAINTENANCE[key];
}

/**
 * İç ölçüm isteği mi? Bakımdaki bir API'yi YALNIZ CRON_SECRET taşıyan istek okuyabilir.
 *
 * ⚠️ NEDEN: fırsat sicili snapshot'ı listeyi kendi API'mizden alır ("gösterilen" ile
 * "ölçülen" ayrışmasın diye). API tamamen kapansaydı sicil durur ve "ne zaman geri
 * açalım?" sorusunun verisi hiç birikmezdi. Kamuya içerik yine SERVİS EDİLMEZ.
 */
export function isInternalCronRequest(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const token = req.headers.get('authorization')?.replace('Bearer ', '').trim();
  return !!secret && token === secret;
}

/** Bakımdaki özelliğin okuma API'lerinin döneceği gövde (503 ile birlikte). */
export const MAINTENANCE_BODY = {
  available: false,
  maintenance: true,
  message: 'Bu bölüm geçici olarak bakımda. Kısa süre içinde geri gelecek.',
} as const;

/**
 * AI Portföyleri bakım metni — hub sayfası ve 3 okuma API'sinin 503 gövdesi AYNI metni
 * kullanır. Kurallar (spec): tarih yok, "yakında"/"kısa süre içinde" yok, "güncellenmiyor"
 * yok (cron'lar sürüyor), arka plandaki kayıttan söz edilmez.
 */
export const AI_PORTFOY_BAKIM_BODY = {
  available: false,
  maintenance: true,
  title: 'AI Portföyleri şimdilik kapalı',
  message:
    'Bu portföylerin al/sat kararlarının başarısı, komisyon dahil ve endekse göre doğru ölçülmüş bir geçmişle henüz kanıtlanmadı. Kanıtlanmadan yeniden gösterilmeyecek. Bu portföylerin al/sat ve stop kararları artık gösterilmiyor ve bildirilmiyor; bu kararlara göre açılmış pozisyonlar için çıkış/stop bilgisi verilmeyecek.',
} as const;
