# ABD sicil arşivi (H10 swing sicili + APEX ABD + Aegis ABD)

> 2026-12-14 · Kaynak: `docs/specs/2026-12-14-abd-portfoy-temizligi.md` (PR-B, İlke riskleri → "İ9, H10 arşivi")
> **Durum: ⏳ iskelet.** SQL'ler henüz koşulmadı. Kullanıcı Supabase SQL Editor'da çalıştıracak; SONUÇ bölümü
> PR-B merge'ünden önce doldurulur. (Bu oturumdaki Supabase bağlantısı BistAi projesini görmediği için ajan sorgu koşmadı.)

## Sıra (İ9 kanıtı)

1. **Karar commit'i:** `DENEY-DEFTERI.md` H10 satırı "durduruldu — 2026-12-13 kullanıcı kararı, sonuca bakılmadan;
   gerekçe: kapsam (ABD evreni kaldırılıyor)" olarak işaretlendi. Commit: `docs(deney): H10 swing sicili durduruldu — sonuca
   bakılmadan, kapsam kararı` (dal `claude/abd-temizligi`; bu arşiv dosyasından önceki commit, `git log` ile doğrulanır).
   Bu commit atıldığında `swing_sicil` tablosuna hiçbir sorgu koşulmamıştı.
2. **Arşiv:** aşağıdaki üç SQL bir kez koşulur, çıktı olduğu gibi SONUÇ bölümüne yapıştırılır.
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

- **"Yorumlanmaz" etiketi zorunludur.** Deney erken durduruldu; kapanmış örneklem seçilidir (yalnız erken çıkış sinyali
  alan pozisyonlar kapandı, 60 mumu dolduranlar ve hâlâ açık olanlar dışarıda). Bu sayılardan kural hakkında olumlu ya
  da olumsuz sonuç çıkarılmaz.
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

## SONUÇ

> ⏳ **Kullanıcı SQL Editor'da çalıştıracak — merge öncesi doldurulur.**
> Her sorgunun çıktısı olduğu gibi (tablo biçiminde) aşağıya yapıştırılır; koşum tarihi ve saati (UTC) yazılır.
> Koşulamazsa "koşulamadı" yazılır ve kullanıcı onayı not edilir (spec Kabul 11).
> **Etiket: yorumlanmaz.**

### 1. swing_sicil.sql — (1) durum

_(boş)_

### 1. swing_sicil.sql — (2) kapanmışlar

_(boş)_

### 2. apex_us.sql

_(boş)_

### 3. aegis_us.sql — (1) haftalık seri

_(boş)_

### 3. aegis_us.sql — (2) kapanmış işlem

_(boş)_

### 4. Açık pozisyonlar (durum bazında)

_(boş)_
