# Evde yapılacaklar (2026-12-14 akşamı)

> Bu dosya repoya commit edilmez. Hepsi bitince silinebilir.
> Her adımın yanında hangi işi açtığı yazıyor. SQL'lerin hepsi **yalnız okuma** (SELECT): Supabase → SQL Editor'a yapıştırıp çalıştırın, sonucun ekran görüntüsünü bana gönderin.

---

## A. Yarın, Salı 15 Aralık, 13:15–14:00 TRT: G-1 deploy (siz başında olmalısınız)

Saat 13:00 TRT'de size hatırlatma gelecek, adımları ben yönetirim. Sizden beklenenler:

1. Merge'den hemen önce bu sorguyu çalıştırın (beklenen sonuç: `2026-12-15`):
   ```sql
   SELECT max(observation_date) FROM macro_data;
   ```
2. Merge'den sonra smoke test adımlarını size vereceğim:
   - Bearer başlığıyla istek 200 dönmeli.
   - Başlıksız istek 401 dönmeli.
   - `x-vercel-cron` başlığıyla istek 401 dönmeli.

   Biri tutmazsa Vercel'den Instant Rollback yapılır.
3. G-1 runbook'undaki ABD SELECT'leri (`docs/denetim/2026-12-g1-deploy-runbook.md`, "Yalnız SELECT" bölümü). Bunlardan şu sonuç PR-B'nin yama notuna da girecek:
   ```sql
   SELECT max(scanned_at) FROM scan_cache WHERE market = 'US';
   ```

---

## B. Sizin SQL Editor'da çalıştıracağınız sorgular

### B1. ABD temizliği (PR-B, #21): merge'den önce gerekli
- **ABD sicil arşivi:** sorgu 1–7. Dosya: `docs/denetim/2026-12-abd-sicil-arsivi.md`, dal `claude/abd-temizligi`; GitHub'da PR #21 → Files bölümünden de açılır.
  - Her sorgu **bir kez** çalıştırılır, sonuç olduğu gibi gönderilir.
  - Sorgu 6 (kesim) PR-B deploy edildikten sonra bir kez daha çalıştırılacak.
- **ABD hissesi tutan kullanıcı sayısı:** aynı dosyanın en sonundaki "Ek" bölümünde (538 sembollük sorgu).
  - Sonuç 0'dan büyükse ne yapılacağını size soracağım.

### B2. G-2 (sır yoksa açık kalan uçlar): spec onayı için gerekli
```sql
-- (a) eski Telegram sinyal ucunun izi
SELECT max(logged_at) AS son, count(*) FILTER (WHERE logged_at > now() - interval '90 days') AS son90 FROM signal_direction_log;
-- (b) yama notu yayın durumu
SELECT version, published_at FROM changelog_publish_log ORDER BY published_at;
-- (c) kullanıcı satırları
SELECT count(*), min(created_at), max(created_at), count(*) FILTER (WHERE evaluated) AS degerlendirilmis,
       count(DISTINCT user_id) AS kullanici,
       count(*) FILTER (WHERE created_at::date > entry_time::date + 1) AS geriye_tarihli
FROM signal_performance WHERE user_id IS NOT NULL;
-- (d) cron satırı olmayan kullanıcı satırları
SELECT count(*) FROM signal_performance u
WHERE u.user_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM signal_performance g WHERE g.user_id IS NULL
    AND g.sembol = u.sembol AND g.signal_type = u.signal_type AND g.entry_time = u.entry_time);
-- (e) canlı RLS politikaları ve benzersizlik kısıtları
SELECT policyname, cmd, qual, with_check FROM pg_policies WHERE tablename = 'signal_performance';
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE conrelid = 'public.signal_performance'::regclass AND contype = 'u';
```

### B3. "Yalnız BIST okusun" işi (spec onayı ve geliştirme için gerekli)
**Önemli sıra:** S5, S6b, S7, S7b, `scan_cache`'teki ABD satırları silinmeden ÖNCE çalışmalı. S3b'nin hangi gün çalıştığını da not edin (sonuç güne göre değişiyor). Panelde bakabilirseniz PostgREST `max_rows` değerini de yazın.
```sql
-- S1 market dağılımı
SELECT 'sp' t, market, count(*), count(*) FILTER (WHERE evaluated) ev, min(entry_time), max(entry_time) FROM signal_performance GROUP BY market
UNION ALL SELECT 'sc', market, count(*), NULL, min(scanned_at), max(scanned_at) FROM scan_cache GROUP BY market
UNION ALL SELECT 'fs', market, count(*), NULL, min(scored_at), max(scored_at) FROM future_scores GROUP BY market;
-- S2 nullability (kayıt amaçlı)
SELECT table_name, is_nullable, column_default FROM information_schema.columns
WHERE table_schema='public' AND column_name='market' AND table_name IN ('signal_performance','scan_cache','future_scores');
-- S3 signal-stats etkisi (pencere yok, evaluated): tip başına ABD payı → Hisse detay changelog koşulu
SELECT signal_type, count(*) FILTER (WHERE market='US') us, count(*) toplam FROM signal_performance
WHERE evaluated GROUP BY 1 HAVING count(*) FILTER (WHERE market='US') > 0 ORDER BY 2 DESC;
-- S3b backtesting etkisi: arayüzdeki beş pencerenin hepsi (page.tsx:513-518) → Backtesting changelog koşulu.
--     ÇALIŞTIRMA TARİHİ PR'a yazılır: pencereler kayar. ABD taraması ~2026-05-21 (87bc1bd, scan_cache) / ~2026-06-02
--     (fddbf62, signal_performance yazımı) – 2026-06-26 (e5bcfb2, scan-us vercel.json'dan çıktı) arasında çalıştı
--     (bu commit'ler eski tarih zincirinde; HEAD'in kökü 2a256af 2026-09-09, onun vercel.json'unda scan-us yok)
--     → d180 ~2026-12-23'ten sonra 0 olur.
SELECT now()::date calisma_tarihi,
       count(*) FILTER (WHERE entry_time >= now() - interval '30 days')  d30,
       count(*) FILTER (WHERE entry_time >= now() - interval '90 days')  d90,
       count(*) FILTER (WHERE entry_time >= now() - interval '180 days') d180,
       count(*) FILTER (WHERE entry_time >= now() - interval '365 days') d365,
       count(*) FILTER (WHERE entry_time >= now() - interval '730 days') d730,
       min(entry_time), max(entry_time)
FROM signal_performance WHERE market='US' AND evaluated;
-- S4 dynamicWinRate penceresi (90 gün): ABD satırı var mı + iki eşikle oran
SELECT market, count(*) FILTER (WHERE return_7d IS NOT NULL) n,
       count(*) FILTER (WHERE return_7d > 0.4) kazanc_04, count(*) FILTER (WHERE return_7d > 0.004) kazanc_0004
FROM signal_performance WHERE evaluated AND entry_time >= now() - interval '90 days' GROUP BY market;
-- S5 scan_cache sembol çakışması (.in('sembol') okuyucularında yanlış fiyat riski, signal-tracker)
SELECT sembol, array_agg(market) FROM scan_cache GROUP BY sembol HAVING count(*) > 1;
-- S6a Günün seçimi aday havuzu (gunun-secimi:55 eşiği; zaman filtresi yok → donmuş ABD satırları havuzda kalır)
SELECT market, count(*) FROM scan_cache WHERE confluence_score >= 65 GROUP BY market;
-- S6b geçmişte ABD sembolü seçilmiş mi (MATERIALIZED: ::jsonb dönüşümü LIKE süzmesinden önce başka satırlarda değerlenmesin)
WITH g AS MATERIALIZED (SELECT cache_key, explanation FROM ai_cache WHERE cache_key LIKE 'gunun-secimi:%')
SELECT cache_key, explanation::jsonb->>'sembol' s FROM g
WHERE explanation::jsonb->>'sembol' IN (SELECT sembol FROM scan_cache WHERE market='US' EXCEPT SELECT sembol FROM scan_cache WHERE market='BIST');
-- S7 BIST etiketli ABD sembolleri
SELECT count(*), count(*) FILTER (WHERE evaluated) FROM signal_performance WHERE market='BIST'
  AND sembol IN (SELECT sembol FROM scan_cache WHERE market='US' EXCEPT SELECT sembol FROM scan_cache WHERE market='BIST');
-- S7b bugünkü BIST taramasında olmayan BIST etiketli semboller
-- (NOT: borsadan çıkmış/adı değişmiş gerçek BIST sembollerini de sayar; S7 ile birlikte okunur)
SELECT count(*) FROM signal_performance WHERE market='BIST' AND sembol NOT IN (SELECT sembol FROM scan_cache WHERE market='BIST');
-- S8 AI portföy giriş geçmişi (birim hatası çıkarımı için; S8 TEK BAŞINA birim hatasını kanıtlamaz:
--    pozisyon MIN_ENTRY_SCORE (ai-portfolio:331), nakit/health tavanı (:334-335) ve fiyat kapısıyla da atlanır; S4 ile okunur)
SELECT entry_year, entry_week, count(*) FROM ai_portfolio_positions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
SELECT year, week_number, count(*) FILTER (WHERE action='BUY') buy FROM ai_portfolio_decisions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
SELECT year, week_number, opened_this_week, position_count FROM ai_portfolio_history ORDER BY year DESC, week_number DESC LIMIT 12;
SELECT year, week_number, count(*) picks FROM weekly_picks GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
-- S9 kullanıcı POST'uyla yazılmış satırlar (signal-performance POST çalışıyor mu / global istatistiğe karışıyor mu)
SELECT count(*), max(created_at) FROM signal_performance WHERE user_id IS NOT NULL;
-- S10 signal-tracker: BIST fiyatı olmayan aktif takip kalemleri (filtre sonrası entry_price yedeğine → %0 düşecekler;
--     tahtadan çıkmış BIST sembollerini de sayar). scan_cache ABD satırlarının silinmesinden bağımsız.
SELECT count(*), count(DISTINCT user_id) FROM signal_tracker
WHERE is_active AND sembol NOT IN (SELECT sembol FROM scan_cache WHERE market='BIST');
```

---

## C. Vercel / Make.com kontrolleri (yalnız bakın, bir şey değiştirmeyin)

1. **Vercel → Settings → Environment Variables:** aşağıdakiler **tanımlı mı?** (Değerleri bana yazmayın, yalnız var mı yok mu.)
   - `NEXT_PUBLIC_ENABLE_US`: varsa değeri `true` mu? (PR-B yama notuna bir madde eklenip eklenmeyeceğini belirler.)
   - `SOCIAL_API_KEY` (G-2)
   - `INTERNAL_EVAL_TOKEN` (G-2)
2. **Make.com senaryosu (G-2):**
   - Hangi adresi çağırıyor? (`/api/signals/latest` mi, `/api/changelog/latest` mi?)
   - Anahtar adreste `?apiKey=...` olarak mı gidiyor, yoksa `x-api-key` başlığında mı?
3. **Soru (G-2):** `/api/evaluate-signals` ucunu elle çağırdığınız bir akış var mı? Yoksa silinecek.

---

## D. Önizleme (preview) kontrolü: oturum açmış olarak, telefon ya da bilgisayar

### D1. PR-A (#20, AI Portföyleri gizleme)
- Önizleme adresinde `/bugun` sayfasına bakın: AI Portföyleri şeridi görünmemeli, sayfa düzgün açılmalı (açık ve koyu tema).
- Adres: https://bistai-git-claude-ai-portfoy-gizleme-doguserkivac09s-projects.vercel.app/bugun

### D2. PR-B (#21, ABD kaldırma)
Önizleme adresi PR #21 sayfasındaki Vercel yorumunda.
1. `/hisse/AAPL`:
   - "Bu sembol için Borsa İstanbul verisi bulunamadı" mesajı görünmeli.
   - Fiyat alarmı ve Portföye Ekle düğmeleri olmamalı.
   - Haberler sekmesinin üstünde de aynı mesaj olmalı.
2. `/hisse/THYAO` eskisi gibi çalışmalı (düğmeler yerinde, mesaj yok).
3. `/temalar` sayfası 404 vermeli.
4. `/haberler` sayfasında ABD sekmesi, Yatırım Radarı'nda ABD düğmesi olmamalı.
5. `/api/screener?market=US` adresinde yalnız BIST hisseleri görünmeli (AAPL, MSFT gibi semboller olmamalı).

Her birinin ekran görüntüsü ya da "tamam / şu bozuk" notu yeterli.

---

## E. Karar bekleyen sorular (cevaplarınız olmadan önerdiğim varsayılanla ilerlerim)
- **G-2, `scanner-stats` ucunun kapısı:** Make.com anahtarı mı, cron kapısı mı? (Borsa müdürü cron kapısı istiyor; itiraz etmezseniz öyle yaparım.)
- **G-2, iki PR mı:** G-2a (ölü uçları silme) ve G-2b (Telegram/Make.com) olarak ikiye bölünsün mü? (Önerim: evet.)

- **Yalnız BIST okusun, güvenlik denetimi:** kısa biçimde yapılsın mı, yoksa atlanmasına izin veriyor musunuz? (Önerim: kısa denetim.)
- **Yalnız BIST okusun, S7 > 0 çıkarsa** (BIST etiketli ABD kayıtları): (a) kodda ek dışlama, (b) veritabanında etiket düzeltmesi (SQL'i siz çalıştırırsınız), (c) yalnız kayda geçmek? (Önerim: b, ayrı küçük iş.)
- **Yalnız BIST okusun, S10 > 0 çıkarsa** (`/sinyal-takip` ve panelde %0 görünecek kalemler): (a) bu işte "fiyat yok" gösterilsin ve özetten çıkarılsın, (b) bugünkü davranışı kabul edip ayrı işe bırakmak? (Önerim: a.)
- **Yalnız BIST okusun, spec onayı:** `docs/specs/2026-12-14-bist-only-okuyucular.md` (rev 3.1). Onayınız olmadan geliştirme başlamaz; zaten PR-A ve PR-B merge'ünden sonra başlayabilir.
- **Bilgi:** AI portföy cron'larında eski bir birim hatası (eşik `> 0.4`, olması gereken `> 0.004`) bulundu; AI portföy büyük olasılıkla hiç yeni pozisyon açmadı. Kullanıcıya görünmüyor (bakımda). Ayrı spec önerildi; S4 ve S8 sonuçları bunu doğrulayacak.

---

## Sıra (merge'ler yalnız sizin onayınızla)
1. Salı 15 Ara: G-1 (#19) merge + deploy, ardından 24 saat izleme.
2. Çarşamba 16 Ara, 14:00 TRT'den sonra: PR-A (#20) merge (sizin `/bugun` kontrolünüzden sonra).
3. Ardından PR-B (#21) merge (B1 sorguları + D2 kontrolü bittikten sonra).
4. G-2: spec onayınızdan sonra geliştirme başlar.
5. "Yalnız BIST okusun": PR-B merge + spec onayı + B3 sonuçlarından sonra geliştirme başlar.
