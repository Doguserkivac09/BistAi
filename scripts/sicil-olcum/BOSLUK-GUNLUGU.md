# Sicil boşluk günlüğü (B6)

> Ne için: ileriye dönük kayıt biriktiren bir cron (veri arşivi, swing/fırsat/baby sicili, değerlendirme
> cronları, fon taraması) bir veya daha fazla gün koşmadıysa ya da yanlış veriyle koştuysa buraya yazılır.
> Kaydın neyi kapsadığı açık olsun (İ2), sicil ölçümü boşluğu bilerek dışlasın (İ1/İ9).
> İlk kullanım: G-1 cron kapısı deploy'u (`docs/denetim/2026-12-g1-deploy-runbook.md` §6, §9).
> Kural: satır silinmez; düzeltme yeni satırla yapılır.
> **Dışlama kuralı (İ9/D25):** Dışlama kararı boşluk tespit edildiği anda, sonuç sütunlarına (`ret_*`, `outcome`,
> `return_pct`) bakılmadan, runbook §6 telafi sınıfına göre mekanik olarak yazılır; sonradan değiştirilmez, yalnız yeni
> satırla düzeltilir. (Sonuca bakıp dışlamak, ölçümü istenen yöne çekmenin bir yoludur.)

## Nasıl doldurulur

- **Seri:** tablo + cron (ör. `firsat_picks` / `firsat-picks-snapshot`).
- **UTC aralık:** ilk kaçırılan planlı koşu → ilk başarılı koşu (ISO 8601, UTC). Planlı saatler `vercel.json`.
- **Neden:** ör. "G-1 deploy sonrası 503 (CRON_SECRET yok)", "Yahoo boş yanıt", "timeout".
- **Telafi edildi mi:** `evet` (nasıl: elle tetikleme saati, artımlı doldurma) · `kısmi` · `hayır` (telafi edilemez).
- **Sicil ölçümünde dışlanacak mı:** `evet` / `hayır` + hangi kayıtlar (ör. `week_start = 2026-12-21`,
  `entry_time` aralığı, ufuk sütunları `ret_1w`…). Runbook §6'da "telafi edilemez" olan seriler için varsayılan **evet**.
- **Kanıt:** SELECT sorgusu ve sonucu (yalnız SELECT) ya da Vercel log satırı (değer/sır içermez).

## Seri bazında telafi sınıfı (kodda doğrulandı, 2026-12-13)

| Seri | Telafi | Not |
|---|---|---|
| `veri_arsivi` | aynı gün: tam · sonraki gün: damga kayar | revizyonun `ilk_gorulme`'si geç koşu anıdır |
| `swing_sicil` | ≤ 2 işlem günü kendiliğinden · ≥ 3 gün kalıcı | son 3 mum taranır. **Durduruldu, boşluk değil** (H10, 2026-12-13 kullanıcı kararı): cron PR-B deploy'u ile durdu (<tarih>). Durdurma sonrası kayıt yokluğu günlüğe yazılmaz |
| `fund_prices` / `fund_scan_days` | tam | artımlı |
| `firsat_picks` / `baby_picks` snapshot | **telafi edilemez** | yalnız o hafta hiç kayıt yoksa elle tetiklenir |
| `firsat_picks` / `baby_picks` değerlendirme | **telafi edilemez** | ufuk fiyatı koşu anının `scan_cache.last_close`'u |
| `weekly_picks` kapanış | **telafi edilemez** | son mum kapanışı |
| `signal_performance` değerlendirme (`evaluate`) | tam | geçmiş mumdan (120 günlük pencere) |
| `signal_performance` girişi (`scan` 07:00, `scan-cache` 04:30/09:00/14:50 UTC) | aynı gün: **kısmi** · ertesi gün: **kalıcı kayıp** | açılış seansından (06:40 UTC = 09:40 TRT) sonra tetiklenirse sinyal yarım mumdan, giriş anlık fiyattan → o günün girişleri işaretlenir; aynı gün elle tetikleme kayıt açısından güvenli (`scan/route.ts` upsert `ignoreDuplicates`; `scan-cache/route.ts` aynı gün kayıt kontrolü); ertesi gün kaçan günün girişleri ölçümde **eksik** sayılır, günlüğe yazılır |
| `scanner_signals` değerlendirme (`scanner-evaluate`) | 1g: tam · 1s: sinyal barı ≤ ~55 gün önceyse tam · 15/30 dk: sinyal barı ≤ 3 işlem günü önceyse tam | eşiği aşan boşlukta o aralıktaki 15/30 dk (1s için > 55 gün) sinyallerin değerlendirmesi **geçersiz**, ölçümde dışlanır (varsayılan **evet**). Neden: `lib/yahoo.ts:79-82` 15m/30m `range: '5d'`, 1h `'60d'`; `lib/scanner-evaluate.ts:96-97` `filter(c > barMs)` pencere bardan sonra başlıyorsa yanlış mumları alıp `evaluated=true` yazar (kod düzeltmesi: yol haritası V-1). Kuyruk `MAX_BATCH = 300`, `bar_time ASC` (`:160-164`) olduğundan kısa duruşta da birikme olabilir → mekanik ölçüt: `evaluated_at − bar_time` TF eşiğini aşan satırlar dışlanır. 3 işlem gününden uzun duruşta 15/30 dk için satır **zorunlu** |
| `ai_portfolio` karar serisi | **telafi edilemez** | karar koşu anının verisi; kaçan gün günlüğe; seri betimleyici (`README.md`), dışlama varsayılan **evet** |
| `apex_portfolio` karar serisi (**sicil serisi**) | **telafi edilemez** | karar koşu anının verisi; komisyonlu+kıyaslı sicil (`apex_portfolio.sql`); kaçan gün dışlama **evet (mekanik)** |
| `macro_snapshots.bist100` (**sicil kıyası**) | yalnız aynı gün 06:40 UTC'den (09:40 TRT, açılış seansı) önce · sonrası/ertesi gün: **kıyas kayar** | `regularMarketPrice` anlık fiyat, upsert üzerine yazar; sicil SQL'leri "D+1 snapshot = D kapanışı" okur → kaçan/geç tetiklenen gün için o günün giriş/çıkışlarında kıyas kayık, dışlama varsayılan **evet** |

## Günlük

| # | Seri | UTC başlangıç | UTC bitiş | Neden | Telafi edildi mi | Sicil ölçümünde dışlanacak mı | Kanıt | Kaydeden / tarih |
|---|---|---|---|---|---|---|---|---|
| — | *(henüz kayıt yok)* | | | | | | | |
