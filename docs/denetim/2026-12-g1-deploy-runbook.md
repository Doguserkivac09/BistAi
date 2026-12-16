# G-1 cron kapısı — canlıya alma runbook'u

> Spec: `docs/specs/2026-12-13-g1-cron-kapisi.md` (müdür düzeltmeleri Y1–Y12, B1–B7) · Dal: `claude/g1-cron-kapisi`
> Yazan: `bistai-gelistirici`, 2026-12-13. **Bu belgedeki adımları kullanıcı uygular.** Ajanlar canlı siteye
> istek atmaz, canlı DB'de yalnız SELECT çalıştırır.
> Durum: 🔵 kod hazır, **merge/deploy bekliyor** (M-1/M-2 + zamanlanmamış US yolları kontrolü, §1).
> Revizyon 2026-12-13: iki müdürün DÜZELT listesi işlendi (deploy penceresi, US yolları, telafi tablosu, makro/`ai_cache`
> sorguları, `images.unoptimized` ayrı PR).

## 0. Neden dikkat gerekiyor

Deploy sonrası her cron/dev ucu yalnız birebir `Authorization: Bearer <CRON_SECRET>` kabul eder. Production'da
`CRON_SECRET` yoksa (ya da baş/son boşluk içeriyorsa) **40 cronun tamamı 503 döner ve durur**. Bazı seriler
(haftalık snapshot'lar, değerlendirme fiyatları, veri arşivinin günlük damgası) kaçırılan günü geri getiremez
(§6). Bu runbook o riski küçültmek için var.

## 1. Merge ön koşulları (PR açıklamasında işaretlenir)

- [ ] **M-1** Vercel → Settings → Environment Variables: `CRON_SECRET` **Production** için tanımlı. Değer paylaşılmaz;
      yalnız tanımlı olduğu ve uzunluğu (öneri ≥ 32 rastgele karakter) teyit edilir. Baş/son boşluk ya da satır
      sonu olmamalı (yeni kapı 503 verir, Y9).
- [ ] **M-2** Vercel → Logs / Cron Jobs: `/api/cron/macro-refresh` son koşuları **200**. *Not (Y3):* macro-refresh de
      öneki zorunlu tutmuyordu, yani 200 yalnız sırrın tanımlı ve boşluksuz olduğunu kanıtlar; `Bearer` önekinin
      kanıtı Vercel belgesi + §3 smoke'tur.
- [ ] **B7** M-2'deki 200'ler son `CRON_SECRET` değişikliğinden **ve** son production deploy'undan sonra. M-2 ile merge
      arasında sır değiştirilmez.
- [ ] **Zamanlanmamış 4 US yolu — dış çağıran var mı?** `app/api/cron/{apex-us,aegis-us,scan-us,future-scores}`
      `vercel.json`'da yok. Dosya yorumlarındaki takvim: `apex-us` `45 20 * * 1-5` (`apex-us/route.ts:4`), `aegis-us`
      `30 21 * * 1` (`aegis-us/route.ts:4`), `scan-us` iş günü 20:30 UTC (`scan-us/route.ts:4`); `future-scores`
      yorumunda takvim yok. Bugün bu yolları `x-vercel-cron` başlığıyla çağıran bir dış zamanlayıcı (cron-job.org,
      GitHub Actions, Make.com …) varsa deploy'dan sonra 401 alır ve **sessizce durur**. Kullanıcı kontrolü:
  - Vercel → Logs, **son 30 gün**: (a) bu 4 yola gelen istekler; (b) `/api/cron/*` isteklerinden user-agent'ı
    `vercel-cron/*` **olmayanlar** (yol + saat + user-agent; başlık değerleri/sır yazılmaz).
  - Yalnız SELECT (tablo/sütun adları migration'lardan doğrulandı):

    ```sql
    -- 20260522_apex_us.sql:60,78 — satır yalnız o koşuda karar varsa eklenir (apex-us/route.ts:355-356)
    SELECT max(created_at) FROM apex_us_decisions;
    -- 20260522_aegis_us.sql:60,73 — aynı şekilde yalnız karar varsa (aegis-us/route.ts:291-292)
    SELECT max(created_at) FROM aegis_us_decisions;
    -- 20260405_scan_cache.sql:10 + 20260522_scan_cache_market.sql — market='US' satırlarını yalnız scan-us yazar
    SELECT max(scanned_at) FROM scan_cache WHERE market = 'US';
    -- 20260523_future_scores.sql:16 — market='US' satırlarını yalnız future-scores yazar (future-score-runner.ts:91)
    SELECT max(scored_at) FROM future_scores WHERE market = 'US';
    -- Ek (karar olmayan koşuları da gösterir): her koşuda upsert edilen geçmiş tabloları
    SELECT max(snapshot_date) FROM apex_us_history;              -- apex-us/route.ts:375
    SELECT max(year * 100 + week_number) FROM aegis_us_history;  -- aegis-us/route.ts:311
    ```

  - **Karar kuralı:** sonuçlardan biri son 7 gün içindeyse (**aegis-us haftalık + `usMarketGuard` → eşik 14 gün = son 2 ISO haftası; `max(year*100+week_number)` değerini haftaya çevirerek karşılaştır**) ya da logda (a)/(b) isteği varsa **dış çağıran var** → önce
    çağıran Bearer'a geçirilir ya da kullanıcı o yolun durmasını açıkça kabul eder. **Kullanıcının cevabı gelmeden merge
    yok.** SELECT sonuçları ve log özeti (sırsız) PR açıklamasına yazılır. *Not:* Vercel runtime log saklama süresi plana
    bağlıdır ve 30 günden kısa olabilir (DOĞRULANAMADI — kullanıcının planı); kısaysa karar DB SELECT'lerine dayanır.
- [ ] CI `kontrol` yeşil (tsc → test → build → bağımlılık kapısı → gitleaks).
- [ ] **Y6** `images.unoptimized` bu PR'da **yok**: ayrı küçük PR olarak açılır (dal `claude/g1-images`, taban `5c45a39`),
      kendi CI'ı ve kendi preview doğrulamasıyla (spec ölçüt 10). İki PR birbirini beklemez; G-1 tek konu olduğu için
      merge stratejisi geri almayı etkilemez.

## 2. Deploy günü ve saati (B1)

- **Gün:** Salı veya Çarşamba (işlem günü, ertesi gün de işlem günü). **Yasak:** Pazartesi, Cuma, tatil arifesi,
  **29 Ara 2026 – 1 Oca 2027** (31 Ara – 1 Oca yasak penceresi + arifesi). Uygun ilk günler: **15–16 Ara 2026**,
  sonra 22–23 Ara 2026. *Ayrıca:* `lib/time-align.ts` tatil listesi yalnız 2026 — yılbaşına yaklaşan deploy yapılmaz
  (ayrı iş, spec "kapsam dışı").
- **Saat:** **07:40–08:30 UTC** (10:40–11:30 TRT). Gerekçe: Salı/Çarşamba günü 07:35 `portfolio-alerts` ile 09:00
  `scan-cache` arasında planlı cron **yok** (`vercel.json`; 07:40/07:50 `long-term`, 08:00 `firsat-picks-snapshot` ve
  `future-scores-bist`, 08:10, 08:30/08:35 koşuları yalnız Pazartesi `* * 1`). Deploy hiçbir koşunun ortasına denk gelmez,
  smoke (§3) 09:00'dan önce biter ve akşam sicil cronlarından (16:00 veri-arsivi, 22:30 swing-sicil) önce sorun görünür.
  07:00 `scan`, 07:30 `alerts`, 07:35 `portfolio-alerts` o gün **eski kodla** koşar.
- **Yeni kodla ilk planlı koşu: 09:00 `scan-cache?part=1|2`. İlk izleme: 09:15** (Cron Jobs paneli + §4).
- **Seçilen pencere (repo sahibi, 2026-12-14): Salı 15 Ara 2026, 10:15–11:00 UTC (13:15–14:00 TRT).** 07:40–08:30
  repo sahibine uymadı. Bu pencerede tek cron 10:00 UTC `price-alerts`; **Vercel Hobby** planında cron'lar ilgili saatin
  herhangi bir dakikasında tetiklenebildiğinden `price-alerts` deploy'dan sonra, **yeni kodla** koşabilir — smoke (§3) bu
  yolu da kanıtlar; smoke tutmazsa anında rollback, en kötü durumda o günün fiyat alarmları bir kez gecikir. Sonraki cron
  14:50 UTC `scan-cache` → rollback için ~3,5 saat boşluk. Supabase planlı bakımı 15 Ara 17:15–18:15 (TRT) çakışmaz.
  **B7 kontrolü:** merge'den hemen önce `SELECT max(observation_date) FROM macro_data;` → `2026-12-15`.
- O gün yeni kodla koşacak planlı cronlar (UTC, `vercel.json`): 09:00 ve 14:50 `scan-cache?part=1|2` · 09:05/14:58
  `portfolio-alerts` · 09:05/14:55 `viop-scan` (bakım: kapıdan sonra `skipped`) · 09:15 `gunun-secimi` · 09:30
  `news-catalyst` · 10:00 `price-alerts` · 14:55 `apex-portfolio` · 15:10 `smart-signal` · 15:40 `scanner-evaluate` ·
  16:00 `veri-arsivi` · 17:00 `evaluate` · 18:30/18:50 `fund-scan` (TEFAS/BES) · 22:30 `swing-sicil`.

## 3. Deploy sonrası 15 dk içinde zorunlu smoke (B2 — kullanıcı)

Sırrı komut geçmişine yazmamak için önce gizli okuyun (değer ekrana basılmaz):

```bash
read -rs CRON_SECRET && export CRON_SECRET   # değeri yapıştır, Enter
U=https://bistai.vercel.app/api/cron/macro-refresh
curl -s -o /dev/null -w "Bearer: %{http_code}\n" -H "Authorization: Bearer $CRON_SECRET" "$U"   # beklenen 200
curl -s -o /dev/null -w "başlıksız: %{http_code}\n" "$U"                                       # beklenen 401
curl -s -o /dev/null -w "x-vercel-cron: %{http_code}\n" -H "x-vercel-cron: 1" "$U"              # beklenen 401
unset CRON_SECRET
```

- Bearer çağrısı o günün `macro_data` satırlarını yeniden yazar (`upsert` `indicator_key,observation_date`) — zararsız.
- **Biri tutmazsa → hemen Instant Rollback** (§8a), sonra neden araştırılır. 503 = sır yok/boşluklu (Vercel logunda
  `[cron-guard] CRON_SECRET ...` satırı); 401 = önek/değer uyuşmazlığı.

## 4. İlk 24 saat izleme (Y4, ölçüt 9)

- **Yalnız Vercel cron istekleri sayılır:** Vercel → Cron Jobs paneli ya da Logs'ta `user-agent: vercel-cron/*`.
  Hedef: planlı yollarda **401/503 = 0**. Tarayıcı/bot kaynaklı 401'ler beklenen davranıştır, ayrı raporlanır.
- **Zamanlanmamış 4 US yolu** (`apex-us`, `aegis-us`, `scan-us`, `future-scores`): bu yollardaki **401 sayısı** ayrıca
  raporlanır. 401 varsa §1 kontrolünün kaçırdığı bir dış çağıran vardır → kullanıcıya bildirilir (planlı yol olmadıkları
  için tek başına geri alma sebebi değil; karar kullanıcıda).
- En az birer kez 200: `scan-cache`, `news-catalyst`, `evaluate`, `veri-arsivi`, `swing-sicil`.
- **"200 ≠ kayıt yazıldı" (B3):** `{"skipped": true}` (bistGuard/usMarketGuard/bakım/"zaten üretildi") başarı
  sayılmaz. Logda `[bist-guard] Atlandı` satırı varsa o cron o gün iş yapmamıştır. Tazelik §5 SELECT'leriyle doğrulanır.
- Okunamayan madde "doğrulanamadı" yazılır, "geçti" denmez.

## 5. Tazelik kontrolü — yalnız SELECT (B3)

Supabase SQL Editor'da (ya da salt okunur MCP ile). `D` = deploy günü; beklenen değerler UTC.

```sql
-- veri-arsivi (16:00): son görülme D 16:00 sonrası olmalı
SELECT max(son_gorulme) AS veri_arsivi_son FROM veri_arsivi;

-- swing-sicil (22:30, ABD): açık satır varsa updated_at D 22:30 sonrası; yeni sinyal günü
SELECT max(updated_at) AS swing_son_yazim, max(signal_date) AS swing_son_sinyal
FROM swing_sicil WHERE market = 'US';

-- fund-scan (18:30 TEFAS, 18:50 BES): tamamlanmış son gün ve son çekim
SELECT universe, max(date) FILTER (WHERE complete) AS son_tam_gun, max(fetched_at) AS son_cekim
FROM fund_scan_days GROUP BY universe;

-- scan-cache (04:30 / 09:00 / 14:50): BIST satırları D 09:00 sonrası taranmış olmalı
SELECT market, max(scanned_at) AS son_tarama, count(*) AS satir FROM scan_cache GROUP BY market;

-- macro (06:00): macro_snapshots, gün başına tek satır (upsert snapshot_date = bugün;
-- app/api/cron/macro/route.ts:43,46,49,72). D sonrası gün = D olmalı.
SELECT max(snapshot_date) AS macro_son_gun FROM macro_snapshots;

-- macro-refresh (06:30): macro_data, observation_date = koşu günü (`today`; macro-refresh/route.ts:45,61,76;
-- upsert indicator_key,observation_date). Not: observation_date kodda gerçek gözlem tarihi değil koşu günüdür; tazelik
-- için doğru gösterge budur. fetched_at KULLANILMAZ: upsert gövdesinde yok → çakışmada güncellenmez, satırın ilk
-- yazıldığı anda kalır (supabase/schema.sql:135 `default now()`).
-- macro_data yalnız supabase/schema.sql:129-137'de tanımlı; supabase/migrations/ içinde CREATE TABLE yok (canlı şema
-- migration geçmişinden doğrulanamaz).
SELECT max(observation_date) AS macro_refresh_son_gun FROM macro_data;

-- scanner-evaluate (05:00 / 15:40): son değerlendirme zamanı
SELECT max(evaluated_at) AS scanner_son_degerlendirme FROM scanner_signals;

-- evaluate (03:30 / 17:00): signal_performance'ta değerlendirme zaman damgası YOK (`evaluated` boolean;
-- `last_refreshed_at` evaluate-engine'de yazılmıyor). Vekil: ufku dolmuş bekleyen kayıt sayısı deploy öncesi
-- ve sonrası karşılaştırılır (artıyorsa evaluate koşmuyordur).
SELECT count(*) AS bekleyen FROM signal_performance
WHERE evaluated = false AND entry_time < now() - interval '35 days';
```

Haftalık seriler (ilk Pazartesi 10:00 UTC sonrası, §7):

```sql
SELECT max(week_start) AS firsat_son_hafta, max(entry_time) AS firsat_son_kayit FROM firsat_picks;
SELECT max(week_start) AS baby_son_hafta, max(entry_time) AS baby_son_kayit FROM baby_picks;
SELECT max(year * 100 + week_number) AS weekly_son_hafta, max(created_at) AS weekly_son_kayit FROM weekly_picks;
SELECT max(last_evaluated_at) AS firsat_son_degerlendirme FROM firsat_picks;
SELECT max(last_evaluated_at) AS baby_son_degerlendirme FROM baby_picks;

-- future-scores-bist (Pzt 08:00) ai_cache'e DEĞİL future_scores'a yazar (future-score-runner.ts:91, scored_at :110,124)
SELECT max(scored_at) AS future_bist_son FROM future_scores WHERE market = 'BIST';

-- ai_cache'e yazan haftalıklar — anahtarlar koddan: combo-stats.ts:26, earnings-quality-runner.ts:16,
-- growth-momentum-runner.ts:47, sector-medians.ts:25, bank-health-runner.ts:41, long-term-runner.ts:183,
-- baby-runner.ts:78, haftanin-secimi-uzun/route.ts:33 (haftalık anahtar `haftanin-secimi-uzun:YYYY-Www`).
-- Bu anahtarları yalnız cronlar yazar (istisna: `earnings-quality:${sembol}` kullanıcı isteğiyle yazılır, 3 gün TTL —
-- app/api/earnings-quality/route.ts:35,73 — bu yüzden earnings-quality için önek değil tam anahtar kullanılır). created_at upsert'te DEĞİŞMEZ; expires_at = yazım anı + TTL (her runner'ın
-- TTL_MS'i) → tahmini_yazim = expires_at − TTL, Pazartesi koşusundan sonra olmalı. Çok parçalı cronlarda
-- (earnings-quality, long-term, baby-candidates, growth-momentum `?part=1|2` merge ile) tek anahtar her parçada yeniden yazılır → son parçanın anı.
-- haftanin-secimi-uzun: bu haftanın anahtarı var mı (expires_at = sonraki Pzt 05:00 UTC, route.ts:151-154).
SELECT cache_key, created_at, expires_at,
       expires_at - CASE
         WHEN cache_key IN ('combo-stats:BIST', 'earnings-quality:MAP:BIST') THEN interval '10 days'
         WHEN cache_key = 'growth-momentum:BIST' THEN interval '21 days'
         WHEN cache_key = 'sector-medians:BIST' THEN interval '14 days'
         WHEN cache_key IN ('bank-health:BIST', 'long-term:BIST', 'baby-candidates:BIST') THEN interval '8 days'
       END AS tahmini_yazim
FROM ai_cache
WHERE cache_key LIKE ANY (ARRAY[
  'combo-stats:%', 'earnings-quality:MAP:BIST', 'growth-momentum:%', 'sector-medians:%',
  'bank-health:%', 'long-term:%', 'baby-candidates:%', 'haftanin-secimi-uzun:%'
])
ORDER BY cache_key;
```

## 6. Telafi tablosu (B5) — kodda doğrulandı (2026-12-13)

| Seri / cron | Kaçırılan gün geri gelir mi? | Elle yeniden tetikleme | Kod kanıtı |
|---|---|---|---|
| `veri-arsivi` (16:00) | Aynı gün koşarsa boşluk yok; sonraki gün koşarsa o günün **damgası kayar** (revizyonun `ilk_gorulme`'si koşu anıdır) — kalıcı, günlüğe yazılır | **Evet, güvenli** (hash aynıysa yalnız `son_gorulme` güncellenir, yeni satır yok) | `lib/veri-arsivi.ts:127` insert yalnız değişen hash, `:136` update `son_gorulme` |
| `swing-sicil` (22:30) | 1–2 işlem günü kendiliğinden (son **3** mum taranır); ≥ 3 gün **kalıcı** kayıp | **Evet, güvenli** (`upsert` `market,symbol,kind,signal_date`; bilinen sinyal tekrar açılmaz, kontrol eklenmez) | `lib/swing-sicil-runner.ts:27` `YENI_SINYAL_GERIYE = 3`, `:239` `pozisyonVar`, `:272/:276` upsert |
| `fund-scan` TEFAS/BES | **Tam telafi** (artımlı: eksik günler tekrar istenir) | **Evet, güvenli** (`remaining > 0` oldukça tekrar) | `app/api/cron/fund-scan/route.ts:4-11`, `lib/fund-store.ts:196` upsert `universe,code,date` |
| `macro-refresh` (`macro_data`) | Günlük satır o günün değeriyle yazılır; geçmiş gün sonradan yazılamaz (kod `today` kullanır) | **Evet, güvenli** (upsert `indicator_key,observation_date`; VIX/TNX/FRED değerleri ABD seansı kapalıyken aynı kalır) | `app/api/cron/macro-refresh/route.ts:41-79` |
| `macro` (`macro_snapshots`, 06:00) — **sicil kıyası** | `bist100` = `regularMarketPrice` (`lib/macro-data.ts:126-131`), seans içinde anlık fiyat; upsert `snapshot_date = today` satırın **üzerine yazar** (`app/api/cron/macro/route.ts:43-72`). Sicil SQL'leri (`scripts/sicil-olcum/signal_performance.sql:16-18`, `apex_portfolio.sql`, `ai_portfolio.sql`) bu sütunu "D+1 snapshot'ı = D kapanışı" diye okur. Kaçan gün → sorgu `snapshot_date >= d` ile sonraki günü alır, **kıyas sessizce bir gün kayar** | **Yalnız aynı gün 06:40 UTC'den (09:40 TRT, BIST açılış seansı başlangıcı) önce.** Sonrasında **tetiklenmez** — 06:00 koşusu başarılı olsa bile önceki kapanışın üzerine anlık fiyat yazar. Kaçan gün günlüğe: "sicil kıyası (`bist100`) etkilenir; o günün girişleri/çıkışları için kıyas kayık, dışlama varsayılan **evet**" | `lib/macro-data.ts:126-131`; `app/api/cron/macro/route.ts:43-72` |
| `signal_performance` girişi / `scan` (07:00) + `scan-cache` (04:30 / 09:00 / 14:50) | **Aynı gün: kısmi** — kayıt geri gelir ama açılış seansından (06:40 UTC = 09:40 TRT) sonra tetiklenirse sinyal seans içi yarım mumdan, giriş fiyatı anlık fiyattan hesaplanır (`scan-cache/route.ts:227,245` `candles.at(-1).close`; `scan/route.ts:96,111-112` `lastCandle`); kaçan 04:30 koşusu önceki kapanışla yazardı → o günün girişleri **işaretlenir**. **Ertesi gün kalıcı kayıp** (giriş o günün mumuyla/gün damgasıyla yazılır) — günlüğe yazılır, o günün girişleri ölçümde **eksik** sayılır | **Aynı gün güvenli:** `scan` upsert `ignoreDuplicates` (aynı `sembol,signal_type,entry_time,market` atlanır); `scan-cache` aynı gün (`entry_time` = UTC gün başı) kaydı varsa INSERT yerine yalnız dinamik alanları UPDATE eder, değerlendirilmişe dokunmaz (dikkat: değerlendirilmemiş kayıtta `direction` da güncellenir, `:364` — yol haritası Faz 3 NOT). Ertesi gün tetiklemek o günü geri getirmez | `app/api/cron/scan/route.ts:112,126-130`; `app/api/cron/scan-cache/route.ts:143-146,295-331` |
| `firsat-picks-snapshot` (Pzt 08:00) | **Telafi edilemez** — liste ve giriş fiyatı o anın; geç koşu farklı anın listesidir | **Yalnız o haftanın HİÇ kaydı yoksa** (önce `SELECT count(*) FROM firsat_picks WHERE week_start = '<Pzt>'` = 0). Kayıt varken tekrar koşu **yeni sembolleri sonradan ekler** (`ignoreDuplicates` yalnız aynı `week_start,sembol`'ü atlar) → "haftanın ilk yayını" ilkesini bozar | `route.ts:82-108` `entry_time: now`, upsert `week_start,sembol` |
| `baby-picks-snapshot` (Pzt 09:00) | Aynı (telafi edilemez) | Aynı koşul: o hafta kaydı yoksa | `route.ts:62-84` |
| `weekly-picks` (Pzt 05:30) | Haftalık seçim — geç koşu farklı fiyatla açar | Doğrulanmadan tetiklenmez (bu işte incelenmedi) | — |
| `evaluate` (signal_performance) | **Telafi edilir** — geçmiş mumdan hesaplar (girişten N gün sonraki ilk kapanış), 120 günlük pencere içinde | Evet (değerlendirilmemişleri işler) | `lib/evaluate-engine.ts:83-91` `closeAfterDays`, `:43` `OHLCV_WINDOW_DAYS = 120` |
| `scanner-evaluate` (`scanner_signals` değerlendirme) | **1g tam; 1s, sinyal barı ≤ ~55 gün önceyse tam; 15/30 dk, sinyal barı ≤ 3 işlem günü önceyse tam.** Eşiği aşan boşlukta o aralıktaki 15/30 dk (1s için > 55 gün) sinyallerin değerlendirmesi **geçersiz**, ölçümde dışlanır (varsayılan **evet**). Neden: Yahoo penceresi 15m/30m `range: '5d'`, 1h `'60d'`; `filter(c > barMs)` pencere bardan sonra başlıyorsa yanlış (sonraki) mumları alıp `evaluated=true` yazar (kod düzeltmesi: yol haritası **V-1**). Kuyruk `MAX_BATCH = 300`, `bar_time ASC` (`lib/scanner-evaluate.ts:160-164`) → kısa duruşta bile değerlendirme anı eşiği aşabilir; mekanik ölçüt (İ9): `evaluated_at − bar_time` TF eşiğini aşan satırlar dışlanır | Evet, eşik içinde; eşik aşıldıysa tetikleme hatalı kayıt üretir → V-1 kapanana kadar o aralık için günlüğe yazılır | `lib/yahoo.ts:79-82`; `lib/scanner-evaluate.ts:27-31` (TF/ufuk), `:96-97` `forward`, `:212` `evaluated: true` |
| `firsat-picks-evaluate` (Pzt 08:30) | **Telafi edilemez** — ufuk dolunca **koşu anındaki** fiyatı (`scan_cache.last_close`) `price_1w/2w/4w`'ye yazar; geç koşu ufuk etiketine daha geç fiyat yazar. Ayrıca `scan-cache` durmuşsa **bayat** `last_close` kullanır (D8) | Pazartesi kaçarsa **yalnız aynı gün** ve yalnız `SELECT max(scanned_at) FROM scan_cache WHERE market = 'BIST'` **bugünün 04:30 UTC'sinden sonraysa** tetiklenir (bayat fiyat, D8). **Ertesi gün tetiklenmez**, günlüğe yazılır | `route.ts:66-75` `scan_cache.last_close` (`market = 'BIST'`), `:93-107` |
| `baby-picks-evaluate` (Pzt 09:30) | Aynı (anlık fiyat, `scan_cache.last_close`) | Aynı kural: yalnız aynı gün + `scan_cache` BIST bugün 04:30 UTC sonrası; ertesi gün tetiklenmez | `route.ts:55-100` |
| `weekly-picks-close` (Cum 18:30) | **Telafi edilemez** — son mum kapanışı (`fetchOHLCV(sembol, 3)` son eleman) | **Aynı Cuma 18:10 TRT kapanışından sonra ya da Pazar** tetiklenebilir; son mum tarihi **Cuma** olmalı. Cumartesi `bistGuard` atlar (`skipped`). **Pazartesi 09:40 TRT sonrası tetiklenmez** (Pazartesi fiyatı yazar) | `route.ts:28-29` `bistGuard`, `:48-70`; `lib/time-align.ts:226-230` |
| `alerts` (e-posta/push) | — | **Tetiklenmez** (gün içi `alert_history` tekilleştirmesi var ama e-posta yan etkisi) | `route.ts:122,187,293` |
| `price-alerts` (e-posta) | — | **Tetiklenmez** (geç koşu, koşu anındaki fiyatla tetikler) | `route.ts:96,149` `triggered` |
| `earnings-notify` (push) | — | **Tetiklenmez** (`ai_cache` durum anahtarı) | `route.ts:25,42` |
| `bulten` (Claude + e-posta) | — | **Tetiklenmez** (tekilleştirme yok, bütçesiz Claude) | `route.ts:223-241,309` |
| `gunun-secimi` / `haftanin-secimi-uzun` (Claude) | — | **Tetiklenmez** (gün/hafta anahtarı varsa `skipped`, yoksa Claude çağrısı) | `gunun-secimi/route.ts:39-48`, `haftanin-secimi-uzun/route.ts:48-57` |
| `ai-portfolio` karar serisi | **Telafi edilemez** — karar koşu anının verisidir; kaçan gün günlüğe yazılır. Seri **betimleyicidir** (`scripts/sicil-olcum/README.md` "sicil sayılmayan seriler") → dışlama varsayılan **evet** | **Tetiklenmez** ("zaten verildi" kontrolü var ama karar koşu anının verisiyle) | `ai-portfolio/route.ts:101-112` |
| `apex-portfolio` karar serisi — **sicil serisi** | **Telafi edilemez** — karar koşu anının verisidir; kaçan gün günlüğe yazılır. Komisyonlu + kıyaslı sicil hesabı var (`scripts/sicil-olcum/apex_portfolio.sql`; dürüstlük envanteri "ölçülebilir") → dışlama **evet (mekanik)** | **Tetiklenmez** | `apex-portfolio/route.ts:45-52` |
| `portfolio-alerts` | — | **Tetiklenebilir, gerekli değil; karar kullanıcıda.** Kod yalnız okur + loglar; e-posta/DB yazımı yok | `route.ts:155-170` |

**Sonuç (B5 doğrulaması):** spec'teki "elle tetiklenebilir" listesi doğru, **şartlarla**: `firsat/baby-picks-snapshot`
yalnız o haftanın kaydı hiç yoksa; `scan`/`scan-cache` yalnız aynı gün; `firsat/baby-picks-evaluate` yalnız aynı gün ve
taze `scan_cache` ile; `weekly-picks-close` yalnız Cuma kapanışı ile Pazartesi 09:40 TRT arasında (Cumartesi hariç).
`evaluate` geçmiş fiyattan hesaplar (telafi edilir). `scanner-evaluate` yalnız Yahoo penceresi içinde telafi eder
(15/30 dk: 3 işlem günü, 1s: ~55 gün); dışında hatalı kayıt yazar (V-1). `firsat-picks-evaluate`, `baby-picks-evaluate`
ve `weekly-picks-close` **anlık fiyattan** hesaplar (telafi edilemez, gecikme sicil ölçümünde dışlanmalı/işaretlenmeli).

## 7. İlk Cuma ve ilk Pazartesi kontrolü (B4)

- **İlk Cuma:** 14:50 `ai-portfolio` (Cuma koşusu) · 18:30 `weekly-picks-close` → Cron Jobs panelinde 200 ve
  `weekly_picks.closed_at` güncel.
- **İlk Pazartesi, 10:00 UTC'den sonra** tüm haftalıklar sayılır (UTC): 05:00 `combo-stats` · 05:30/05:40
  `earnings-quality?part=1|2` · 05:30 `weekly-picks` · 06:00/06:20 `growth-momentum-bist?part=1|2` · 06:30
  `ai-portfolio`, `bulten` · 07:00 `sector-medians` · 07:20 `bank-health` · 07:30/07:40/07:50 `long-term?part=1|2|3` ·
  08:00 `firsat-picks-snapshot`, `future-scores-bist` · 08:10 `haftanin-secimi-uzun` · 08:30/08:35
  `baby-candidates?part=1|2` · 08:30 `firsat-picks-evaluate` · 09:00 `baby-picks-snapshot` · 09:30 `baby-picks-evaluate`.
  Hepsi 200 + `skipped` değil + §5 haftalık SELECT'leri bu haftayı gösteriyor.
- **Deploy'dan sonraki 2 Pazartesi** (ilk ve ikinci) §5'in haftalık SELECT'leri **tekrar** koşulur; ikisinde de bu haftanın
  tarihi görülmeli (tek hafta tesadüfen tutabilir).
- **Öneri (kalıcı):** haftalık tazelik SELECT'i her Pazartesi 10:00 UTC sonrası koşulur — §5 haftalık blok tek sorguda
  (`max(week_start)`, `max(scored_at)`, `ai_cache` `tahmini_yazim`) ve sonuç bu haftanın Pazartesi'sinden eskiyse
  `BOSLUK-GUNLUGU.md`'ye satır açılır. Otomatik izleme (ör. bir izleme cronu) ayrı iş, bu PR'ın kapsamında değil.

## 8. Geri alma

- **(a) En hızlı:** Vercel → Deployments → önceki production dağıtımı → **Instant Rollback**. Açık geri gelir; geçici.
- **(b) Kalıcı:** `git revert <merge-commit>` → PR → CI → merge.
- DB/migration/veri değişikliği yok; geri alma durum bırakmaz. `images.unoptimized` bu PR'da değil (ayrı PR, `claude/g1-images`);
  G-1'i geri almak onu etkilemez.

## 9. Boşluk olursa

Her boşluk `scripts/sicil-olcum/BOSLUK-GUNLUGU.md`'ye yazılır: seri, UTC aralık, telafi edildi mi, sicil
ölçümünde dışlanacak mı (B6). §6'daki "telafi edilemez" seriler için dışlama varsayılandır. Dışlama kararı boşluk
tespit edildiği anda, sonuç sütunlarına bakılmadan, §6 sınıfına göre mekanik yazılır (günlükteki kural, İ9/D25).

- **`scanner-evaluate` 3 işlem gününden uzun durursa** 15/30 dk sinyaller için günlüğe satır **zorunlu** (o aralığın
  15/30 dk değerlendirmeleri geçersiz, V-1). 55 günü aşarsa 1s sinyaller için de.

## Kapanış notu — ABD kaldırma (PR-B, 2026-12-14)

`docs/specs/2026-12-14-abd-portfoy-temizligi.md` PR-B, bu runbook'un izlediği şu yolları siler: `cron/swing-sicil`,
`cron/{apex-us,aegis-us,scan-us,future-scores}`, `dev/swing-sicil`. PR-B, G-1'in 24 saatlik izlemesi bitmeden merge
edilmez (en erken 16 Ara 2026 ~11:00 UTC); izlemede bu yollara Vercel dışından 401 gelirse merge durur ve kullanıcıya
sorulur. PR-B merge'ünden sonra §4'teki `swing-sicil` 22:30 satırı, §5'teki "en az birer kez 200" listesindeki
`swing-sicil` ve `swing_sicil` tazelik SELECT'i ile §6'daki `swing-sicil` telafi satırı geçersizdir (H10 durduruldu;
kayıt yokluğu boşluk sayılmaz, `scripts/sicil-olcum/BOSLUK-GUNLUGU.md`). `vercel.json` cron sayısı 54 → 53.
