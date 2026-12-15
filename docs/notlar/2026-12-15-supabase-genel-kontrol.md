# Supabase genel kontrol (15 Aralık 2026, ~00:50 UTC)

Ajan, Supabase MCP ile koştu (BistAi Project `atdhhojyrsrtptwyhhkl`). **Yalnız okuma** yapıldı: SELECT ve advisor sorguları.
Hiçbir şey değiştirilmedi.

## 1. ACİL: veritabanı ücretsiz plan sınırının üstünde
- **Toplam 566 MB; ücretsiz plan sınırı 500 MB.** Paneldeki "EXCEEDING USAGE LIMITS" uyarısının nedeni bu.
  Supabase sınır aşımı sürerse projeyi **salt okunur** yapabilir. O durumda cron'lar ve kullanıcı yazımları durur.
- Şu an salt okunur değil (`default_transaction_read_only = off`); cron yazımları sürüyor (son yazım 2026-12-15 00:17 UTC).
- Büyük tablolar:
  - `signal_performance` 392 MB. Bunun yalnız **93 MB'ı veri**, kalanı ~300 MB **21 indeks**.
  - `fund_prices` 126 MB.
  - `veri_arsivi` 15 MB; geri kalanların hepsi küçük.
- İstatistikler 2026-02-24'ten (sunucu açılışı) beri biriken sayımlar. Bu sürede **hiç kullanılmamış** indeksler:

| İndeks | Boyut | Kullanım |
|---|---|---|
| `idx_signal_perf_rr` (risk_reward_ratio) | 24 MB | 0 |
| `idx_signal_perf_return30d` | 24 MB | 0 |
| `idx_signal_perf_adv` (avg_daily_volume_tl) | 15 MB | 0 |
| `idx_signal_perf_weekly` (weekly_aligned) | 8 MB | 0 |

- **Kopya** indeksler:
  - `idx_signal_perf_sembol_type_entry` (26 MB): `signal_performance_unique_signal` ile birebir aynı kolonlar.
  - `idx_fund_prices_code_date` (32 MB, 3 kullanım): birincil anahtar `(universe, code, date)` ile aynı sıra.
- Bu altısı kaldırılırsa ~129 MB kazanılır ve toplam ~437 MB'a iner.
- **Öneri:** bugün ayrı küçük bir iş olarak ele alınsın. Kod taraması ve veri + güvenlik denetçisinden sonra migration
  dosyası hazırlanır; `DROP INDEX` komutunu kullanıcı SQL Editor'da çalıştırır.
  Benzersiz indekslere (`unique_signal`, `daily_unique`, `unique_global`) **dokunulmaz**, çünkü upsert'ler onlara dayanıyor olabilir.
- Ölü satır 67 bin. Otomatik vacuum bunları temizler ama dosya küçülmez; bu yüzden asıl kazanç indekslerden gelir.

## 2. Canlı dürüstlük sorunu: "Günün Seçimi" ABD hissesi seçiyor
- 142 günün seçimi kaydının **68'i ABD sembolü** (2026-05-25 → **2026-12-10**). GLW 58 gün seçilmiş.
- Kaynak: `scan_cache`'te Haziran'da donmuş 518 ABD satırı. Bunların 141'inin skoru ≥ 65, yani hâlâ aday havuzunda.
- **En hızlı çare:** `DELETE FROM public.scan_cache WHERE market='US';` (kullanıcı çalıştırır, 518 satır).
  - Arşiv tamam; `scan_cache` ABD satırlarına bağlı kullanıcı verisi yok (S10 = 0, sembol sorgusu 0).
  - PR-B spec'i bu silmeyi zaten "önerilir" diye listeliyor.
  - Kalıcı çözüm: "Yalnız BIST okusun" işi.

## 3. Güvenlik uyarıları (advisor)
- **`increment_ai_budget(p_key, p_limit, p_expires_at)`** SECURITY DEFINER ve **oturumsuz kullanıcı** dahil herkes RPC ile
  çağırabiliyor. Biri AI bütçe sayaçlarını doldurup AI özelliklerini kilitleyebilir. → G-3 (RLS/fonksiyon yetkileri).
- `signal_performance` RLS'inde `Users can manage own performance` (ALL) var: oturum açan her kullanıcı genel istatistik
  tablosuna doğrudan satır ekleyebiliyor. → G-3.
- Diğer SECURITY DEFINER fonksiyonlar (`handle_new_user`, `protect_stripe_fields`, `increment/decrement_like_count`,
  `increment_comment_count`) tetikleyici fonksiyonu görünüyor. RPC ile çağrı büyük ihtimalle hata verir; düşük risk, G-3'te
  `REVOKE EXECUTE` ile kapatılır.
- 3 fonksiyonda `search_path` sabit değil (düşük risk; G-3).
- "Anonymous Access Policies" uyarıları politikaların `public` rolüne yazılmasından geliyor. Anonim girişler açık değilse
  pratik etkisi yok; G-3'te `TO authenticated` / `TO service_role` diye sıkılaştırılır.
- Sızdırılmış parola koruması kapalı (Auth ayarı; planınızda varsa açılabilir).

## 4. Migration kaydı
- `supabase_migrations` tablosu boş: migration'lar SQL Editor'dan elle çalıştırılmış, CLI kaydı yok.
- Canlı şema repodan farklı yerlerde var. Örnek: `signal_performance` RLS politikaları ve fazladan benzersiz indeksler canlıda farklı.
- `20260910_fund_real_category.sql` durumu ayrıca kontrol edilebilir.

## 5. Diğer
- Sağlık uyarısı yok.
- `auth.users` 27 kullanıcı.
- `macro_data` son gözlem 2026-12-14 (G-1 öncesi 13:15 kontrolünde yeniden bakılır).
- Telegram yama notu tüketicisi **çalışıyor**: `/api/changelog/latest` her sabah ~07:29 UTC'de çağrılıyor; 0.3.1/0.3.2
  2026-12-14'te yayımlanmış.
