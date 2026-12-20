# ABD sicil arşivi (H10 swing sicili + APEX ABD + Aegis ABD)

> 2026-12-14 · Kaynak: `docs/specs/2026-12-14-abd-portfoy-temizligi.md` (PR-B, İlke riskleri → "İ9, H10 arşivi")
> **Durum: ✅ TAMAMLANDI (2026-12-20).** 1–7 koşuldu, SONUÇ dolduruldu; kesim sorgusu (6) PR-B (#21) deploy'undan sonra koşuldu.

## Sıra (İ9 kanıtı)

1. **Karar commit'i:** `DENEY-DEFTERI.md` H10 satırı "durduruldu — 2026-12-13 kullanıcı kararı, sonuca bakılmadan;
   gerekçe: kapsam (ABD evreni kaldırılıyor)" olarak işaretlendi. Commit: `docs(deney): H10 swing sicili durduruldu — sonuca
   bakılmadan, kapsam kararı` (dal `claude/abd-temizligi`; bu arşiv dosyasından önceki commit, `git log` ile doğrulanır).
   Bu commit atıldığında ajanlar swing_sicil'e sorgu koşmamıştı (kanıt: spec bc04fdf 'swing_sicil güncel n: Ölçülmedi';
   commit sırası). /api/dev/swing-sicil özet ucu 2026-09-11'den beri CRON_SECRET ile erişilebilirdi; kullanıcının bakıp
   bakmadığı kayıtlı değil (isteğe bağlı kullanıcı beyanı: <tarih>). Durdurma, ABD evreninin tamamını kaldırma kararının
   parçasıdır, H10'a özgü değildir.
2. **Arşiv:** aşağıdaki sorgular (1–7) bir kez koşulur, çıktı olduğu gibi SONUÇ bölümüne yapıştırılır. Kesim sorgusu (6)
   merge öncesi ve deploy sonrası birer kez koşulur.
3. Deney yeniden başlarsa **yeni H satırı** açılır; buradaki kayıtlarla birleştirilmez.

## Kimlik

| Alan | Değer |
|---|---|
| Deney | H10 — H9 kuralı, ABD 1g, ileriye dönük (`DENEY-DEFTERI.md`) |
| `rule_version` | `durum-v1-1d-di` (`lib/swing-setup.ts:22` `SWING_RULE_VERSION`) |
| `lib/swing-setup.ts` son commit | `847c59e` (2026-09-11; `git log -1 --format=%h -- lib/swing-setup.ts`) |
| `lib/swing-sicil-runner.ts` son commit | `847c59e` (2026-09-11; aynı komutla ölçüldü) |
| Kıyas | `SPY` (`lib/swing-sicil-runner.ts:25`); kontrol: sinyal başına 5 rastgele sembol (`:26`) |
| Açık durumlar | `AKTIF = bekliyor / acik / cikiyor` (`lib/swing-sicil-runner.ts:30`) |
| En uzun tutma | 60 mum (`lib/swing-setup.ts:47` `maxHold`) |
| Tablo | `public.swing_sicil` (`supabase/migrations/20260911_swing_sicil.sql`); satırlar silinmez, DROP yok |

Kod PR-B ile silindi; son hali `git show 847c59e:lib/swing-setup.ts` ve `git show 847c59e:lib/swing-sicil-runner.ts`.

## Yorum kuralı

- **"Yorumlanmaz" etiketi zorunludur.** Kapanmış örneklem sağdan sansürlüdür. Kod en erken 2026-09-11'de yazıldı (`847c59e`; gerçek ilk sinyal tarihi: sorgu 1 `ilk` sütunu) ve karar anına (2026-12-13) kadar en çok ~65 işlem günü çalışmış olabilir; en uzun tutma 60 mum olduğundan süre dolumuna (`sure-doldu`) yalnız ilk birkaç günün sinyalleri ulaşabilirdi. Bu yüzden kapanmış örneklem yapısı gereği kısa sürede kapanan pozisyonlara kayar; hâlâ açık olanlar (sorgu 4) cron durduğu için hiç kapanmayacak. Bu sayılardan kural hakkında olumlu ya da olumsuz sonuç çıkarılmaz. Çıkış nedeni ve tutma süresi dağılımı: sorgu 5.
- **`swing_sicil.sql` `'gecerli'` dönse bile kural `SICIL_DEFTERI`'ne girmez** ve ürün yüzeyinde hüküm etiketi taşımaz (İ1).
- APEX ABD ve Aegis ABD serileri zaten sicil sayılmıyordu (kıyas/giriş eksikliği; `scripts/sicil-olcum/README.md`):
  çıktıları yalnız betimleyicidir.

## Çalıştırılacak SQL'ler (yalnız SELECT)

Aşağıdaki üç sorgu `scripts/sicil-olcum/` altındaki dosyaların bu commit'teki içeriğinin birebir kopyasıdır
(dosyalar tablolar durdukça repoda kalır; kopya, dosyalar ileride silinirse sorgu kaybolmasın diye).

### 1. `scripts/sicil-olcum/swing_sicil.sql`

```sql
-- (1) Durum
SELECT kind, status, rule_version, count(*) AS n, min(signal_date) AS ilk, max(signal_date) AS son
FROM public.swing_sicil WHERE market = 'US'
GROUP BY kind, status, rule_version ORDER BY kind, status;

-- (2) Kapanmışlar: SPY'a göre fazla getiri (komisyon 0,4 puan) + sinyal − kontrol farkı (Welch, komisyon sadeleşir)
WITH k AS (
  SELECT kind, signal_date, return_pct::numeric - 0.4 AS net,
         (return_pct::numeric - 0.4) - bench_return_pct::numeric AS fazla
  FROM public.swing_sicil
  WHERE market = 'US' AND status = 'kapali' AND rule_version = 'durum-v1-1d-di'
    AND return_pct IS NOT NULL AND bench_return_pct IS NOT NULL
),
o AS (
  SELECT kind, count(*) AS n, avg(fazla) AS ort, coalesce(stddev_samp(fazla), 0) AS s,
         avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END) AS kazanma, min(net) AS en_kotu, min(signal_date) AS baslangic
  FROM k GROUP BY kind
)
SELECT o.*, round(ort - 1.96 * s / sqrt(nullif(n, 0)), 3) AS alt, round(ort + 1.96 * s / sqrt(nullif(n, 0)), 3) AS ust,
       (SELECT round(si.ort - ko.ort, 3) FROM o si, o ko WHERE si.kind = 'sinyal' AND ko.kind = 'kontrol') AS sinyal_eksi_kontrol,
       (SELECT round(si.ort - ko.ort - 1.96 * sqrt(si.s^2 / si.n + ko.s^2 / ko.n), 3)
          FROM o si, o ko WHERE si.kind = 'sinyal' AND ko.kind = 'kontrol') AS fark_alt,
       (SELECT CASE WHEN si.n < 30 THEN 'yetersiz-orneklem'
                    WHEN si.ort - ko.ort - 1.96 * sqrt(si.s^2 / si.n + ko.s^2 / ko.n) <= 0 THEN 'anlamsiz'
                    ELSE 'gecerli' END
          FROM o si, o ko WHERE si.kind = 'sinyal' AND ko.kind = 'kontrol') AS sicil_durumu
FROM o;
```

### 2. `scripts/sicil-olcum/apex_us.sql`

```sql
-- Kıyas DB'de yok (SPY serisi saklanmıyor) → yalnız durum + mutlak getiri; sicil SAYILMAZ.
-- Not: cron/apex-us vercel.json'da yok; kayıtlar elle tetiklemeyle oluşmuş olabilir.
SELECT count(*)                                         AS toplam_pozisyon,
       count(*) FILTER (WHERE NOT is_open)              AS kapali,
       min(entry_date) AS ilk_giris, max(entry_date) AS son_giris,
       round(avg((close_price / entry_price - 1) * 100 - 0.4) FILTER (WHERE NOT is_open AND close_price > 0), 3) AS ort_net_mutlak,
       min((close_price / entry_price - 1) * 100 - 0.4) FILTER (WHERE NOT is_open AND close_price > 0) AS en_kotu,
       (SELECT count(DISTINCT snapshot_date) FROM public.apex_us_history) AS kosu_gunu
FROM public.apex_us_positions;
```

### 3. `scripts/sicil-olcum/aegis_us.sql`

```sql
-- (1) Haftalık alfa serisi (sp500_return = 0 satırları Yahoo hatası dolgusu olabilir → ayrı sayılır, dışlanır)
WITH k AS (
  SELECT year, week_number, weekly_return, sp500_return,
         weekly_return - sp500_return AS fark
  FROM public.aegis_us_history
  WHERE weekly_return IS NOT NULL AND sp500_return IS NOT NULL AND sp500_return <> 0
)
SELECT count(*) AS n_hafta,
       (SELECT count(*) FROM public.aegis_us_history WHERE sp500_return = 0) AS sifir_dolgulu_hafta,
       round(avg(fark)::numeric, 3) AS ort,
       round((avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(nullif(count(*), 0)))::numeric, 3) AS alt,
       round((avg(fark) + 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(nullif(count(*), 0)))::numeric, 3) AS ust,
       min(fark) AS en_kotu_hafta,
       CASE WHEN count(*) < 30 THEN 'yetersiz-orneklem'
            WHEN avg(fark) - 1.96 * coalesce(stddev_samp(fark), 0) / sqrt(count(*)) <= 0 THEN 'anlamsiz'
            ELSE 'gecerli' END AS sicil_durumu
FROM k;

-- (2) Kapanmış işlem sayısı (işlem bazlı kıyas yok)
SELECT count(*) FILTER (WHERE NOT is_open) AS kapali, min(entry_date) AS ilk, max(entry_date) AS son
FROM public.aegis_us_positions;
```

### 4. Durum bazında açık pozisyon sayımı (H10)

Sonuç hem bu dosyaya hem `DENEY-DEFTERI.md` H10 satırına yazılır.

```sql
SELECT rule_version, kind, status, count(*) AS n,
       min(signal_date) AS ilk_sinyal, max(signal_date) AS son_sinyal
FROM public.swing_sicil
WHERE market = 'US' AND status IN ('bekliyor', 'acik', 'cikiyor')
GROUP BY rule_version, kind, status
ORDER BY rule_version, kind, status;
```

### 5. Kapanmışların çıkış nedeni sayımı (H10)

```sql
SELECT kind, exit_reason, count(*), min(bars_held), max(bars_held)
FROM public.swing_sicil
WHERE market='US' AND rule_version='durum-v1-1d-di' AND status='kapali'
GROUP BY kind, exit_reason ORDER BY kind, exit_reason;
```

### 6. Kesim sorgusu (H10) — merge öncesi ve deploy sonrası birer kez

```sql
SELECT max(updated_at), max(signal_date),
       count(*) FILTER (WHERE signal_date > '2026-12-13') AS karar_sonrasi_sinyal,
       count(*) FILTER (WHERE signal_date > '2026-12-13' AND status = 'kapali') AS karar_sonrasi_kapali,
       count(*) FILTER (WHERE status = 'kapali' AND exit_date > '2026-12-13') AS karar_sonrasi_kapanan,
       count(*) FILTER (WHERE status = 'kapali') AS kapali_toplam
FROM public.swing_sicil WHERE market = 'US';
```

Deploy sonrası `max(updated_at)` deploy anından sonra olmamalı. Karar sonrası (2026-12-13'ten sonraki) sinyaller sorgu 1 (2)'de ayrılmaz, çünkü o sorgu `scripts/sicil-olcum/swing_sicil.sql`'in birebir kopyasıdır ve değiştirilmez; `karar_sonrasi_kapali` 0 değilse SONUÇ'a not düşülür. Merge öncesi ile deploy sonrası arasındaki `kapali_toplam` farkı da yazılır. Karardan önce açılıp karardan sonra kapanan pozisyonlar `karar_sonrasi_kapanan` ile ayrıca yazılır.

### 7. ABD tarama verisinin son tarihi (changelog `duzeltme` maddesi için)

```sql
SELECT max(scanned_at) FROM scan_cache WHERE market='US';
```

Sonuç gelirse changelog 0.3.4 `duzeltme` maddesi "Temalar sayfalarındaki ABD verileri <AY YIL> tarihinden beri
güncellenmiyordu ama güncelmiş gibi gösteriliyordu; Temalar sayfaları kaldırıldı." olur (spec, Changelog notu).

## SONUÇ

**Koşum:** 2026-12-15 ~00:45 UTC. Ajan, Supabase MCP ile koştu (yalnız SELECT; kullanıcı bağlantıyı aynı gece BistAi projesine bağladı).
**Sapma (D25 kaydı):**
- Kullanıcının ~00:20 UTC SQL Editor denemesi (1)(2)'de `round(double precision, integer) does not exist` hatasıyla durdu; sonuç alınamadı.
- Hatanın kaynağı `scripts/sicil-olcum/swing_sicil.sql:19-21` ve `apex_us.sql:6`. Bu satırlar canlı Postgres 17'de çalışmıyor (`sqrt(bigint)` → `double`).
- Arşivdeki sayılar aynı formüllerle ama `sqrt(n::numeric)` / `(...)::numeric` dönüşümüyle alındı. Hesap değişmedi, yalnız tip değişti.
- Sorgular tek birleşik SELECT olarak koştu (`docs/notlar/2026-12-15-sql-tek-seferde.md`, Blok 1; dal `claude/evde-notlar-1797265634`).
- Script düzeltmesi PR-B'de değil, ayrı iş (scriptler PR-B ile siliniyor olabilir; envantere yazıldı).

> ✅ Koşuldu (yukarıdaki Koşum notu). **Etiket: yorumlanmaz.**
> Her sorgunun çıktısı olduğu gibi (tablo biçiminde) aşağıya yapıştırılır; koşum tarihi ve saati (UTC) yazılır.
> Koşulamazsa "koşulamadı" yazılır ve kullanıcı onayı not edilir (spec Kabul 11).
> **Etiket: yorumlanmaz.**

**Yazım kuralları:**
- Her sorgu bir kez koşulur; tekrar edilirse iki çıktı da kalır (D25).
- Olumlu ve olumsuz sonuç aynı biçimde yazılır.
- `DENEY-DEFTERI.md` H10 satırına yalnız sayılar girer: kapanmış sinyal n, kapanmış kontrol n, durum bazında açık n,
  kesim tarihi. Ortalama, aralık ve `sicil_durumu` yazılmaz.
- n < 30 → "kayıt yetersiz, oran yorumlanmaz" (D29).
- `sicil_durumu` sütununun altına "bu arşivde anlamsız" yazılır.
- **Kalıcı not:** kural ~150 örtük testten sonra seçildi (H9 "önceden kayıtlı: Hayır"); kontrol grubu sinyal başına aynı
  gün 5 giriş → bağımsız değil, Welch aralığı dar; 0,4 puan komisyon bir varsayımdır.

### 1. swing_sicil.sql — (1) durum

```
[{"n": 18, "ilk": "2026-09-21", "son": "2026-11-27", "kind": "kontrol", "status": "acik", "rule_version": "durum-v1-1d-di"}, {"n": 7, "ilk": "2026-10-05", "son": "2026-12-14", "kind": "kontrol", "status": "bekliyor", "rule_version": "durum-v1-1d-di"}, {"n": 1, "ilk": "2026-10-05", "son": "2026-10-05", "kind": "kontrol", "status": "cikiyor", "rule_version": "durum-v1-1d-di"}, {"n": 74, "ilk": "2026-09-21", "son": "2026-11-27", "kind": "kontrol", "status": "kapali", "rule_version": "durum-v1-1d-di"}, {"n": 9, "ilk": "2026-10-06", "son": "2026-11-27", "kind": "sinyal", "status": "acik", "rule_version": "durum-v1-1d-di"}, {"n": 1, "ilk": "2026-12-14", "son": "2026-12-14", "kind": "sinyal", "status": "bekliyor", "rule_version": "durum-v1-1d-di"}, {"n": 1, "ilk": "2026-10-07", "son": "2026-10-07", "kind": "sinyal", "status": "cikiyor", "rule_version": "durum-v1-1d-di"}, {"n": 9, "ilk": "2026-09-21", "son": "2026-10-29", "kind": "sinyal", "status": "kapali", "rule_version": "durum-v1-1d-di"}]
```

### 1. swing_sicil.sql — (2) kapanmışlar

```
kind başına: [{"n": 74, "alt": 0.322, "ust": 4.890, "kind": "kontrol", "sapma": 10.023, "kazanma": 0.419, "baslangic": "2026-09-21", "ort_fazla": 2.606, "en_kotu_net": -14.133}, {"n": 9, "alt": -0.584, "ust": 6.086, "kind": "sinyal", "sapma": 5.105, "kazanma": 0.667, "baslangic": "2026-09-21", "ort_fazla": 2.751, "en_kotu_net": -4.526}]
sinyal − kontrol: {"fark": 0.145, "fark_alt": -3.897, "n_sinyal": 9, "n_kontrol": 74, "sicil_durumu": "yetersiz-orneklem"}
```

n = 9 < 30: kayıt yetersiz, oran yorumlanmaz (D29). `sicil_durumu`: bu arşivde anlamsız.

### 2. apex_us.sql

```
{"kapali": 3, "en_kotu": -3.541, "ilk_giris": "2026-06-01", "kosu_gunu": 27, "son_giris": "2026-06-25", "ort_net_mutlak": -1.522, "toplam_pozisyon": 5}
```

Yalnız betimleyici (kıyas yok, sicil sayılmaz).

### 3. aegis_us.sql — (1) haftalık seri

```
{"alt": -43.430, "ort": -20.071, "ust": 3.288, "n_hafta": 5, "sicil_durumu": "yetersiz-orneklem", "en_kotu_hafta": -51.059, "sifir_dolgulu_hafta": 0}
```

n = 5: yorumlanmaz. Haftalık −51 puanlık fark bir birim/veri hatasına işaret ediyor olabilir; doğrulanmadı.

> Not: Komisyon düşülmedi; S&P kıyası (spy.at(-5)) ile portföy getirisi (önceki görüntü) dönem olarak uyumsuz; prevVal=0
> haftaları weekly_return=0 ile dolduruluyor; sicil_durumu sütunu geçersiz.

### 3. aegis_us.sql — (2) kapanmış işlem

```
{"ilk": null, "son": null, "kapali": 0, "toplam": 0}
```

### 4. Açık pozisyonlar (durum bazında)

```
[{"n": 18, "kind": "kontrol", "status": "acik", "ilk_sinyal": "2026-09-21", "son_sinyal": "2026-11-27"}, {"n": 7, "kind": "kontrol", "status": "bekliyor", "ilk_sinyal": "2026-10-05", "son_sinyal": "2026-12-14"}, {"n": 1, "kind": "kontrol", "status": "cikiyor", "ilk_sinyal": "2026-10-05", "son_sinyal": "2026-10-05"}, {"n": 9, "kind": "sinyal", "status": "acik", "ilk_sinyal": "2026-10-06", "son_sinyal": "2026-11-27"}, {"n": 1, "kind": "sinyal", "status": "bekliyor", "ilk_sinyal": "2026-12-14", "son_sinyal": "2026-12-14"}, {"n": 1, "kind": "sinyal", "status": "cikiyor", "ilk_sinyal": "2026-10-07", "son_sinyal": "2026-10-07"}]  (hepsi rule_version durum-v1-1d-di)
```

### 5. Çıkış nedeni sayımı

```
[{"n": 74, "kind": "kontrol", "en_az_bar": 1, "en_cok_bar": 47, "exit_reason": "di-kesisim"}, {"n": 9, "kind": "sinyal", "en_az_bar": 1, "en_cok_bar": 20, "exit_reason": "di-kesisim"}]
```

### 6. Kesim sorgusu — merge öncesi

```
{"son_sinyal": "2026-12-14", "kapali_toplam": 83, "son_guncelleme": "2026-12-14T23:26:37.726+00:00", "karar_sonrasi_kapali": 0, "karar_sonrasi_sinyal": 6, "karar_sonrasi_kapanan": 3}
```

Not: karar sonrası 6 sinyal açıldı ve karardan önce açılan 3 pozisyon karardan sonra kapandı; cron PR-B merge edilene kadar yazmaya devam ediyor.

### 6. Kesim sorgusu — deploy sonrası

PR-B (#21) squash merge `6ce7f18`, Vercel production deploy 2026-12-20 ~00:30 UTC; sorgu 2026-12-20 00:31 UTC.

```
{"son_guncelleme": "2026-12-18T23:26:31.911+00:00", "son_sinyal": "2026-12-14", "kapali_toplam": 83, "karar_sonrasi_kapali": 0, "karar_sonrasi_sinyal": 6, "karar_sonrasi_kapanan": 3}
```

- `max(updated_at)` (2026-12-18 23:26 UTC) deploy anından önce ✓. Cron route'u (`/api/cron/swing-sicil`) ve `vercel.json` girdisi silindi; bundan sonra yazım yolu yok.
- Merge öncesi ile fark: `kapali_toplam` 83 → 83 (0); yeni sinyal yok (`son_sinyal` 2026-12-14). 2026-12-14 ile 12-18 arasındaki `updated_at` artışı açık 6 pozisyonun günlük güncellemesidir, kapanış eklenmedi.
- `karar_sonrasi_kapali` = 0 → SONUÇ'a ek not gerekmez. Açık kalan 6 pozisyon kapanmadan donduruldu (sicile girmez).

### 7. scan_cache ABD son tarama

```
{"satir": 518, "son_tarama": "2026-06-26T21:31:08.962+00:00"}
```

Changelog 0.3.4 maddesindeki <AY YIL> → **Haziran 2026**.

## Ek: PR-B öncesi kullanıcı sembol SELECT'i (spec "PR-B öncesi SELECT", Açık soru 7)

> ✅ **Kullanıcı SQL Editor'da çalıştırdı (2026-12-15 ~00:20 UTC):** beş tablonun hepsinde 0 satır (`portfolyo_pozisyonlar`,
> `watchlist`, `price_alerts`, `signal_tracker`, `saved_signals`). Açık soru 7 düşer; PR açıklamasına yazılır (Kabul 18).

Dizi, `lib/us-symbols.ts` `US_SYMBOL_LIST`'ten üretildi (538 sembol, tekrarsız; dosya PR-B ile silindi, son hali
`git show 57b68ee:lib/us-symbols.ts`). Yalnız SELECT.

```sql
WITH us(s) AS (SELECT unnest(ARRAY[
  'AAPL','MSFT','NVDA','GOOGL','META','AVGO','CRM','ORCL','ADBE','ACN','IBM','TXN','QCOM','INTC','ADI','KLAC',
  'LRCX','AMAT','MU','CDNS','SNPS','CSCO','HPE','HPQ','NTAP','CTSH','GRMN','KEYS','ANSS','AKAM','FFIV','CDW',
  'VRSN','ZBRA','EPAM','JNPR','SAP','ASML','ANET','ADSK','WDC','GDDY','MPWR','MCHP','SWKS','GLW','TEL','APH',
  'LLY','UNH','JNJ','MRK','ABBV','ABT','TMO','DHR','BMY','AMGN','GILD','ISRG','PFE','MDT','BSX','SYK','ZTS',
  'CVS','HUM','CNC','CI','VRTX','REGN','BIIB','DXCM','BAX','BDX','EW','HOLX','IDXX','IQV','A','ALGN','MCK',
  'CAH','ABC','RMD','MOH','ZBH','GEHC','PODD','EXAS','INCY','HSIC','LH','DGX','HCA','CRL','WAT','MTD','PKI',
  'JPM','BAC','WFC','C','GS','MS','BLK','SCHW','AXP','COF','DFS','SYF','USB','TFC','PNC','BK','STT','ICE','CME',
  'CBOE','SPGI','MCO','MSCI','V','MA','PYPL','FIS','FISV','GPN','NDAQ','KKR','BX','APO','PGR','ALL','TRV','CB',
  'HIG','AFL','MET','PRU','MMC','AON','WTW','TROW','RF','HBAN','CFG','KEY','MTB','ZION','AJG','BRO','CINF','GL',
  'RE','SEIC','XOM','CVX','COP','EOG','SLB','VLO','PSX','MPC','OXY','DVN','HAL','BKR','APA','OKE','KMI','WMB',
  'ET','EQT','MRO','CTRA','RTX','BA','LMT','GE','HON','CAT','UPS','DE','NOC','GD','ITW','EMR','ETN','PH','ROK',
  'CMI','FAST','ODFL','TDG','CARR','OTIS','IR','CTAS','SWK','GWW','LHX','RSG','WM','AME','FTV','LDOS','SAIC',
  'XYL','PNR','CPRT','VRSK','AGCO','PWR','XPO','FDX','DAL','UAL','AAL','LUV','PCAR','HII','HEI','HWM','CHRW',
  'JBHT','SAIA','GXO','GNRC','MAS','RRX','AMZN','TSLA','HD','MCD','NKE','LOW','SBUX','TGT','BKNG','YUM','CMG',
  'HLT','MAR','GM','F','ORLY','AZO','ULTA','ROST','TJX','BBWI','EL','LULU','LVS','MGM','WYNN','RCL','CCL',
  'NCLH','EXPE','ABNB','EBAY','DPZ','HAS','MAT','APTV','BWA','LKQ','DG','DLTR','BBY','RL','TPR','CPRI','WMT',
  'COST','PG','KO','PEP','MO','PM','MDLZ','KMB','CL','GIS','HSY','TSN','ADM','BG','HRL','K','CAG','MKC','CHD',
  'CLX','MNST','STZ','WBA','KR','SYY','DIS','NFLX','CMCSA','T','VZ','CHTR','TMUS','FOXA','LYV','OMC','IPG',
  'PARA','WBD','LIN','APD','ECL','NEM','FCX','NUE','SHW','ALB','PPG','DD','CF','VMC','MLM','BLL','IP','PKG',
  'AVY','CE','FMC','EMN','OLN','RPM','CTVA','WRK','SEE','SON','MOS','GPC','MHK','IT','BR','TRU','FNF','WU',
  'CSGP','POOL','GEN','NVT','J','FICO','PAYC','TECH','IDCC','NWSA','MKL','CBSH','UMBF','EWBC','LECO','LFUS',
  'EXPO','RGA','PRGO','CTLT','JAZZ','AMD','ARM','SMCI','MRVL','ON','NXPI','WOLF','PANW','CRWD','FTNT','ZS',
  'OKTA','NET','S','CYBR','TENB','VRNS','QLYS','RBRK','CHKP','ESTC','DT','NOW','DDOG','SNOW','PLTR','WDAY',
  'VEEV','HUBS','BILL','MDB','GTLB','NTNX','TWLO','ZM','DOCU','TTD','MNDY','DUOL','APP','U','TEAM','SNAP',
  'PINS','RBLX','ROKU','SPOT','MELI','SHOP','SE','PDD','BIDU','JD','HOOD','SOFI','AFRM','UPST','NU','MSTR',
  'COIN','SQ','MRNA','BNTX','ILMN','NVAX','PCVX','NBIX','ALNY','BMRN','EXEL','SRPT','ARWR','HIMS','RIVN','NIO',
  'XPEV','LI','VRT','TEM','NBIS','CRDO','ALAB','AMBA','SMTC','PATH','NICE','CFLT','GRAB','GLBE','BRZE','SMAR',
  'RXRX','LAZR','IOT','NEE','DUK','SO','D','AEP','XEL','WEC','CMS','ETR','EXC','CEG','SRE','ED','AWK','DTE',
  'PCG','AES','VST','PLD','AMT','EQIX','SPG','O','PSA','WY','VICI','WELL','AVB','EQR','NNN','EXR','INVH','CCI',
  'SBAC','RGTI','IONQ','QBTS','ARQQ','QUBT','RKLB','ASTS','LUNR','IRDM','PL','BKSY','SATS','VSAT','KTOS','AVAV',
  'RDW','SPIR','GSAT','AI','BBAI','SOUN','IREN','JOBY','ACHR','MARA','RIOT','CLSK','BITF','CIFR','PLUG','FCEL',
  'BE','PTON','BYND','LCID','FVRR','UPWK','ETSY','DLO','STNE','PAGS'
]::text[]))
SELECT 'portfolyo_pozisyonlar' t, count(*), count(DISTINCT user_id) FROM public.portfolyo_pozisyonlar WHERE upper(trim(sembol)) IN (SELECT s FROM us)
UNION ALL SELECT 'watchlist',      count(*), count(DISTINCT user_id) FROM public.watchlist      WHERE upper(trim(sembol)) IN (SELECT s FROM us)
UNION ALL SELECT 'price_alerts',   count(*), count(DISTINCT user_id) FROM public.price_alerts   WHERE upper(trim(sembol)) IN (SELECT s FROM us)
UNION ALL SELECT 'signal_tracker', count(*), count(DISTINCT user_id) FROM public.signal_tracker WHERE upper(trim(sembol)) IN (SELECT s FROM us)
UNION ALL SELECT 'saved_signals',  count(*), count(DISTINCT user_id) FROM public.saved_signals  WHERE upper(trim(sembol)) IN (SELECT s FROM us);
```

**Sonuç:** _(boş — kullanıcı çalıştıracak)_
