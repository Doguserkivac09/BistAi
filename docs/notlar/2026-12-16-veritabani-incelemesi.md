# Veritabanı incelemesi — 2026-12-16

Canlı Supabase (BistAi, `atdhhojyrsrtptwyhhkl`) yalnız **SELECT** ile tarandı (2026-12-15 ~02:00 UTC).
İstatistik penceresi: `stats_reset = 2025-12-08` → indeks tarama sayıları bir yıllık.
Temizlik SQL'i: `supabase/migrations/20261216_veritabani_temizligi.sql` (koruma testi:
`lib/__tests__/veritabani-temizligi.test.ts`). **Canlıda kullanıcı çalıştırır.**

## Özet

| Kalem | Ne | Etki |
|---|---|---|
| A1 | `macro_data`: anon anahtarla **yazma ve değiştirme açık** | Bugün kodda okuyan yok (ekranlar `macro_snapshots` okuyor); ileride okunursa sahte veri. Tablo yalnız yazılıyor → kaldırılmaya aday |
| A2 | `reports`: tüm şikâyetler herkese okunur | Gizlilik (tablo şu an boş) |
| A3 | `increment_ai_budget` anon çağrılabilir | AI bütçesi doldurulup AI kapatılabilir; `ai_cache`'e sahte "budget_counter" yazılabilir |
| A4 | 3 fonksiyonda `search_path` sabit değil | Lint; davranış değişmez |
| A5 | `risk_snapshots`: kullanılmayan tablo + anon yazma açık | Tablo kaldırılır |
| B1–B3 | `watchlist` çift UNIQUE + çift politika, `profiles` çift indeks | Düzen |
| C | `signal_performance`'ta 6 gereksiz indeks | ~59 MB (295 → ~236 MB) |

A1 ve A3 yerel Postgres'te canlının birebir politika/yetki kopyasıyla **gösterildi**: migration öncesi
`SET ROLE anon` ile `macro_data`'ya satır eklendi/güncellendi ve `increment_ai_budget('ai:ozet:THYAO', …)`
`ai_cache`'e `explanation='budget_counter'` yazdı. Migration sonrası ikisi de reddedildi
(RLS ihlali / permission denied); service_role yazmaya ve RPC'ye devam etti; upsert hakemleri
(`ON CONFLICT (sembol,signal_type,entry_time[,market])`) çalıştı; ikinci çalıştırma hatasız (idempotent).

## Migration'a girmeyen bulgular (ayrı iş)

1. **`protect_stripe_fields` tetikleyicisi Stripe'ı kırar (gizli hata).** `profiles` üzerindeki
   `BEFORE UPDATE` tetikleyicisi koşulsuz: her güncellemede `tier`, `stripe_*`, `subscription_status`,
   `tier_expires_at` eski değere döner — service_role (Stripe webhook, `app/api/stripe/webhook/route.ts:82`)
   ve checkout (`app/api/stripe/checkout/route.ts:58-61`, **kullanıcının oturum istemcisiyle** yazıyor) dahil.
   Yerelde doğrulandı: süper kullanıcı `UPDATE profiles SET tier='pro'` → `free` kaldı. Stripe henüz canlı
   değil ve `PREMIUM_PREVIEW=true` olduğu için bugün görünmüyor. Tetikleyici repodaki migration'larda yok.
   **Tetikleyici kaldırılmamalı:** "Users can update own profile" politikası kolon kısıtlamıyor; kullanıcının
   kendi `tier`'ını yükseltmesini engelleyen tek şey bu tetikleyici. Öneri (G-3 / Stripe açılışı, güvenlik
   denetçisi): tetikleyici yalnız `auth.role() <> 'service_role'` iken korusun; checkout'taki
   `stripe_customer_id` yazması service-role'e taşınsın; webhook kullanıcıyı `stripe_customer_id` yanında
   `metadata.supabase_user_id` ile de bulsun ve update hatasını kontrol etsin (olay sırası garanti değil).
   Ek: tetikleyici yalnız UPDATE'te; INSERT politikası (`auth.uid() = id`) kolon kısıtlamadığı için profili
   olmayan kullanıcı kendi satırını istediği `tier` ile ekleyebilir (`app/api/profile/route.ts:43-50` yedek yolu)
   → G-3'te profiles INSERT/DELETE politikaları da gözden geçirilmeli.
2. **`profiles` herkese açık okunuyor** (`"Profiles are viewable by everyone"`, USING true): anon anahtarla
   tüm kullanıcıların `stripe_customer_id`, `stripe_subscription_id`, `subscription_status`, `tier`,
   `newsletter_enabled` alanları okunabilir. Topluluk ekranı yalnız `display_name/avatar_url` istiyor.
   Öneri (G-3): kolon düzeyi yetki ya da herkese açık görünüm — topluluk ekranları `tier`'ı da okuyor
   (`app/api/community/posts/route.ts:38,153`), görünüm/yetki `tier`'ı içermeli.
3. **`app/api/cron/earnings-notify/route.ts:94`** ve **`app/api/cron/price-alerts/route.ts:122-125`** `profiles`'tan `email` seçiyor; `profiles`'ta `email`
   kolonu yok → sorgu hata verir; hata yok sayıldığı için `emailMap` sessizce boş kalır ve bilanço
   ve fiyat alarmı e-postaları gitmiyor olmalı (push yolu etkilenmez; canlı e-posta logu ile doğrulanmadı). (Kod hatası; küçük iş.)
4. **`signal_performance` "Users can manage own performance" (ALL)** → oturum açmış kullanıcı kendi
   `user_id`'siyle satır ekleyebilir (G-3'te zaten var).
5. **Şema kayması:** `signal_performance_unique_signal`, `protect_stripe_fields`, `increment_ai_budget`
   gibi nesneler repodaki migration'larda yok; `supabase_migrations` tablosu boş (her şey SQL Editor'dan).
   Öneri: canlı şemanın `pg_dump --schema-only` görüntüsü repoya alınsın (envanter).
6. **`signal_performance_unique_signal` market içermiyor** (canlı: UNIQUE (sembol, signal_type, entry_time),
   WHERE yok). `scan-us` `onConflict: sembol,signal_type,entry_time,market` + `ignoreDuplicates` kullandığı
   için aynı adlı bir ABD ve BIST sembolü aynı gün aynı sinyali üretirse ABD satırı **hata vermeden düşer**;
   `scan-cache`'in düz INSERT'i ise hata verir. Bu migration bunu değiştirmiyor (veri denetçisi; ders adayı:
   onConflict kolonları canlıdaki TÜM benzersiz indekslerle karşılaştırılmalı). PR-B ile ABD yazımı bittiğinde
   pratik etkisi kalmaz; şema envanterine not.
7. **Sızıntı-parola koruması kapalı** (Auth ayarı, panelden açılır).

## Kontrol edilip temiz bulunanlar

- `ai_cache`: repodaki `20260315_ai_cache.sql` ve `supabase/schema.sql` INSERT/UPDATE/DELETE politikalarını
  `true` / rol kısıtsız tanımlıyor; **canlıda** bunlar `auth.role() = 'service_role'` koşuluyla değiştirilmiş
  (pg_policies, 2026-12-15) → canlıda açık yok. Ama `supabase/schema.sql` bu dosyadan kurulacak bir
  veritabanına açıkları (ve `risk_snapshots`'ı) geri getirir → şema kayması işine (madde 5) not.
- Diğer tüm tabloların yazma politikaları `service_role` ya da `auth.uid() = user_id/author_id` kontrollü.

## Bilerek dokunulmayanlar

ABD tabloları (`aegis_us_*`, `apex_us_*`) ve `swing_sicil` → PR-B birleşip CSV yedeği alındıktan sonra ·
`signal_direction_log` → G-2 · `scanner_signals` → TradingView köprüsü yazıyor · `push_subscriptions`
(0 satır) ve `signal_tracker` (1 satır) → kodda yaşayan özellik · topluluk tablolarındaki küçük kopya
indeksler (`comments`, `likes`; birkaç satırlık tablolar, kazanç yok) · tetikleyici fonksiyonlarının anon
EXECUTE yetkisi (tetikleyici fonksiyonu doğrudan çağrılamaz).

## Tablo envanteri (canlı, 2026-12-15)

Büyük: `signal_performance` 295 MB (388k) · `fund_prices` 93 MB (726k) · `veri_arsivi` 15 MB ·
`scan_cache` 6.6 MB · `ai_cache` 6.2 MB. Boş/ölü: `risk_snapshots` (0, kaldırılıyor), `reports` (0),
`push_subscriptions` (0), `aegis_us_positions` (0), `signal_direction_log` (Temmuz'dan beri yazılmıyor),
`scanner_signals` (son 2026-09-04), `signal_tracker` (1, son 2026-05-17).
