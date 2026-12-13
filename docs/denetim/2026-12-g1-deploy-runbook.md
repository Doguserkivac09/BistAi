# G-1 cron kapısı — canlıya alma runbook'u

> Spec: `docs/specs/2026-12-13-g1-cron-kapisi.md` (müdür düzeltmeleri Y1–Y12, B1–B7) · Dal: `claude/g1-cron-kapisi`
> Yazan: `bistai-gelistirici`, 2026-12-13. **Bu belgedeki adımları kullanıcı uygular.** Ajanlar canlı siteye
> istek atmaz, canlı DB'de yalnız SELECT çalıştırır.
> Durum: 🔵 kod hazır, **merge/deploy bekliyor** (M-1/M-2 kullanıcı doğrulaması).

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
- [ ] CI `kontrol` yeşil (tsc → test → build → bağımlılık kapısı → gitleaks).
- [ ] **Y6** Merge stratejisi: PR **merge commit** ile birleşir (squash değil) ki `images.unoptimized` commit'i tek
      başına geri alınabilsin. Alternatif: o commit ayrı küçük PR'a alınır (öneri bu).

## 2. Deploy günü ve saati (B1)

- **Gün:** Salı veya Çarşamba (işlem günü, ertesi gün de işlem günü). **Yasak:** Pazartesi, Cuma, tatil arifesi,
  **29 Ara 2026 – 1 Oca 2027** (31 Ara – 1 Oca yasak penceresi + arifesi). Uygun ilk günler: **15–16 Ara 2026**,
  sonra 22–23 Ara 2026. *Ayrıca:* `lib/time-align.ts` tatil listesi yalnız 2026 — yılbaşına yaklaşan deploy yapılmaz
  (ayrı iş, spec "kapsam dışı").
- **Saat:** **07:00–08:30 UTC** (10:00–11:30 TRT). Gerekçe: aynı gün yeni kodla çok sayıda planlı cron koşar ve
  akşam sicil cronlarından (16:00 veri-arsivi, 22:30 swing-sicil) önce sorun görünür.
- O gün yeni kodla koşacak planlı cronlar (UTC, `vercel.json`): 07:00 `scan` · 07:30 `alerts` · 07:35/09:05/14:58
  `portfolio-alerts` · 09:00 ve 14:50 `scan-cache?part=1|2` · 09:05/14:55 `viop-scan` (bakım: kapıdan sonra
  `skipped`) · 09:15 `gunun-secimi` · 09:30 `news-catalyst` · 10:00 `price-alerts` · 14:55 `apex-portfolio` ·
  15:10 `smart-signal` · 15:40 `scanner-evaluate` · 16:00 `veri-arsivi` · 17:00 `evaluate` · 18:30/18:50
  `fund-scan` (TEFAS/BES) · 22:30 `swing-sicil`.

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

-- macro-refresh (06:30) / macro (06:00): bugünün gözlemi
SELECT max(observation_date) AS son_gozlem, max(fetched_at) AS son_cekim FROM macro_data;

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
-- ai_cache'e yazan haftalıklar (combo-stats, earnings-quality, growth-momentum, sector-medians, bank-health,
-- long-term, future-scores-bist, baby-candidates, haftanin-secimi-uzun): created_at upsert'te DEĞİŞMEZ;
-- expires_at yazım anına TTL eklenerek set ediliyorsa tazelik göstergesidir (anahtar bazında doğrulanmadı).
SELECT cache_key, created_at, expires_at FROM ai_cache ORDER BY expires_at DESC LIMIT 40;
```

## 6. Telafi tablosu (B5) — kodda doğrulandı (2026-12-13)

| Seri / cron | Kaçırılan gün geri gelir mi? | Elle yeniden tetikleme | Kod kanıtı |
|---|---|---|---|
| `veri-arsivi` (16:00) | Aynı gün koşarsa boşluk yok; sonraki gün koşarsa o günün **damgası kayar** (revizyonun `ilk_gorulme`'si koşu anıdır) — kalıcı, günlüğe yazılır | **Evet, güvenli** (hash aynıysa yalnız `son_gorulme` güncellenir, yeni satır yok) | `lib/veri-arsivi.ts:127` insert yalnız değişen hash, `:136` update `son_gorulme` |
| `swing-sicil` (22:30) | 1–2 işlem günü kendiliğinden (son **3** mum taranır); ≥ 3 gün **kalıcı** kayıp | **Evet, güvenli** (`upsert` `market,symbol,kind,signal_date`; bilinen sinyal tekrar açılmaz, kontrol eklenmez) | `lib/swing-sicil-runner.ts:27` `YENI_SINYAL_GERIYE = 3`, `:239` `pozisyonVar`, `:272/:276` upsert |
| `fund-scan` TEFAS/BES | **Tam telafi** (artımlı: eksik günler tekrar istenir) | **Evet, güvenli** (`remaining > 0` oldukça tekrar) | `app/api/cron/fund-scan/route.ts:4-11`, `lib/fund-store.ts:196` upsert `universe,code,date` |
| `macro-refresh` / `macro` | Günlük satır o günün değeriyle yazılır; geçmiş gün sonradan yazılamaz (kod `today` kullanır) | **Evet, güvenli** (upsert `indicator_key,observation_date`) | `app/api/cron/macro-refresh/route.ts` upsert |
| `firsat-picks-snapshot` (Pzt 08:00) | **Telafi edilemez** — liste ve giriş fiyatı o anın; geç koşu farklı anın listesidir | **Yalnız o haftanın HİÇ kaydı yoksa** (önce `SELECT count(*) FROM firsat_picks WHERE week_start = '<Pzt>'` = 0). Kayıt varken tekrar koşu **yeni sembolleri sonradan ekler** (`ignoreDuplicates` yalnız aynı `week_start,sembol`'ü atlar) → "haftanın ilk yayını" ilkesini bozar | `route.ts:82-108` `entry_time: now`, upsert `week_start,sembol` |
| `baby-picks-snapshot` (Pzt 09:00) | Aynı (telafi edilemez) | Aynı koşul: o hafta kaydı yoksa | `route.ts:62-84` |
| `weekly-picks` (Pzt 05:30) | Haftalık seçim — geç koşu farklı fiyatla açar | Doğrulanmadan tetiklenmez (bu işte incelenmedi) | — |
| `evaluate` (signal_performance) | **Telafi edilir** — geçmiş mumdan hesaplar (girişten N gün sonraki ilk kapanış), 120 günlük pencere içinde | Evet (değerlendirilmemişleri işler) | `lib/evaluate-engine.ts:83-91` `closeAfterDays`, `:43` `OHLCV_WINDOW_DAYS = 120` |
| `scanner-evaluate` | **Telafi edilir** — sinyal barından sonraki mumlar | Evet | `lib/scanner-evaluate.ts:95-97` `forward` |
| `firsat-picks-evaluate` (Pzt 08:30) | **Telafi edilemez** — ufuk dolunca **koşu anındaki** fiyatı (`scan_cache.last_close`) `price_1w/2w/4w`'ye yazar; geç koşu ufuk etiketine daha geç fiyat yazar. Ayrıca `scan-cache` durmuşsa **bayat** `last_close` kullanır | Doğrulanmadan tetiklenmez; gecikme günlüğe yazılır | `route.ts:66-75` `scan_cache.last_close`, `:93-107` |
| `baby-picks-evaluate` (Pzt 09:30) | Aynı (anlık fiyat, `scan_cache.last_close`) | Aynı | `route.ts:55-100` |
| `weekly-picks-close` (Cum 18:30) | **Telafi edilemez** — son mum kapanışı (`fetchOHLCV(sembol, 3)` son eleman) | Doğrulanmadan tetiklenmez | `route.ts:48-70` |
| `alerts` (e-posta/push) | — | **Tetiklenmez** (gün içi `alert_history` tekilleştirmesi var ama e-posta yan etkisi) | `route.ts:122,187,293` |
| `price-alerts` (e-posta) | — | **Tetiklenmez** (geç koşu, koşu anındaki fiyatla tetikler) | `route.ts:96,149` `triggered` |
| `earnings-notify` (push) | — | **Tetiklenmez** (`ai_cache` durum anahtarı) | `route.ts:25,42` |
| `bulten` (Claude + e-posta) | — | **Tetiklenmez** (tekilleştirme yok, bütçesiz Claude) | `route.ts:223-241,309` |
| `gunun-secimi` / `haftanin-secimi-uzun` (Claude) | — | **Tetiklenmez** (gün/hafta anahtarı varsa `skipped`, yoksa Claude çağrısı) | `gunun-secimi/route.ts:39-48`, `haftanin-secimi-uzun/route.ts:48-57` |
| `ai-portfolio` / `apex-portfolio` | — | **Tetiklenmez** (portföy kararı; "zaten verildi" kontrolleri var ama karar koşu anının verisiyle) | `ai-portfolio/route.ts:101-112`, `apex-portfolio/route.ts:45-52` |
| `portfolio-alerts` | — | **Koddaki durum:** yalnız okur + loglar; e-posta/DB yazımı yok (`route.ts:155-170`). Spec B5 listesinde "tetiklenmez" idi; kod zararsız gösteriyor, karar kullanıcının | `route.ts:155-170` |

**Sonuç (B5 doğrulaması):** spec'teki "elle tetiklenebilir" listesi doğru, **bir şartla**: `firsat/baby-picks-snapshot`
yalnız o haftanın kaydı hiç yoksa tetiklenir. Değerlendirme cronlarından `evaluate` ve `scanner-evaluate` geçmiş
fiyattan (telafi edilir); `firsat-picks-evaluate`, `baby-picks-evaluate` ve `weekly-picks-close` **anlık fiyattan**
hesaplar (telafi edilemez, gecikme sicil ölçümünde dışlanmalı/işaretlenmeli).

## 7. İlk Cuma ve ilk Pazartesi kontrolü (B4)

- **İlk Cuma:** 14:50 `ai-portfolio` (Cuma koşusu) · 18:30 `weekly-picks-close` → Cron Jobs panelinde 200 ve
  `weekly_picks.closed_at` güncel.
- **İlk Pazartesi, 10:00 UTC'den sonra** tüm haftalıklar sayılır (UTC): 05:00 `combo-stats` · 05:30/05:40
  `earnings-quality?part=1|2` · 05:30 `weekly-picks` · 06:00/06:20 `growth-momentum-bist?part=1|2` · 06:30
  `ai-portfolio`, `bulten` · 07:00 `sector-medians` · 07:20 `bank-health` · 07:30/07:40/07:50 `long-term?part=1|2|3` ·
  08:00 `firsat-picks-snapshot`, `future-scores-bist` · 08:10 `haftanin-secimi-uzun` · 08:30/08:35
  `baby-candidates?part=1|2` · 08:30 `firsat-picks-evaluate` · 09:00 `baby-picks-snapshot` · 09:30 `baby-picks-evaluate`.
  Hepsi 200 + `skipped` değil + §5 haftalık SELECT'leri bu haftayı gösteriyor.

## 8. Geri alma

- **(a) En hızlı:** Vercel → Deployments → önceki production dağıtımı → **Instant Rollback**. Açık geri gelir; geçici.
- **(b) Kalıcı:** `git revert <merge-commit>` → PR → CI → merge.
- DB/migration/veri değişikliği yok; geri alma durum bırakmaz. `images.unoptimized` ayrı commit (tek başına revert edilebilir).

## 9. Boşluk olursa

Her boşluk `scripts/sicil-olcum/BOSLUK-GUNLUGU.md`'ye yazılır: seri, UTC aralık, telafi edildi mi, sicil
ölçümünde dışlanacak mı (B6). §6'daki "telafi edilemez" seriler için dışlama varsayılandır.
