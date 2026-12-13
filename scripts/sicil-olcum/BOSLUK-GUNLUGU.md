# Sicil boşluk günlüğü (B6)

> Ne için: ileriye dönük kayıt biriktiren bir cron (veri arşivi, swing/fırsat/baby sicili, değerlendirme
> cronları, fon taraması) bir veya daha fazla gün koşmadıysa ya da yanlış veriyle koştuysa buraya yazılır.
> Kaydın neyi kapsadığı açık olsun (İ2), sicil ölçümü boşluğu bilerek dışlasın (İ1/İ9).
> İlk kullanım: G-1 cron kapısı deploy'u (`docs/denetim/2026-12-g1-deploy-runbook.md` §6, §9).
> Kural: satır silinmez; düzeltme yeni satırla yapılır.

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
| `swing_sicil` | ≤ 2 işlem günü kendiliğinden · ≥ 3 gün kalıcı | son 3 mum taranır |
| `fund_prices` / `fund_scan_days` | tam | artımlı |
| `firsat_picks` / `baby_picks` snapshot | **telafi edilemez** | yalnız o hafta hiç kayıt yoksa elle tetiklenir |
| `firsat_picks` / `baby_picks` değerlendirme | **telafi edilemez** | ufuk fiyatı koşu anının `scan_cache.last_close`'u |
| `weekly_picks` kapanış | **telafi edilemez** | son mum kapanışı |
| `signal_performance` / `scanner_signals` değerlendirme | tam | geçmiş mumdan |

## Günlük

| # | Seri | UTC başlangıç | UTC bitiş | Neden | Telafi edildi mi | Sicil ölçümünde dışlanacak mı | Kanıt | Kaydeden / tarih |
|---|---|---|---|---|---|---|---|---|
| — | *(henüz kayıt yok)* | | | | | | | |
