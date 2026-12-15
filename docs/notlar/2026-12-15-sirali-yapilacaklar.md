# Eve gelince: sırayla yapılacaklar (15 Aralık 2026)

Saat geç. **Bugün tek kesin randevu: 13:15–14:00 TRT G-1 yayını** (13:00'te hatırlatma gelir, ben yönetirim).
Aşağıdakilerin hiçbiri bu gece zorunlu değil; sırası, hangi işin kilidini açtığına göre.
> **GÜNCELLEME 03:30:** Aşağıdaki SQL'ler yerine `docs/notlar/2026-12-15-sql-tek-seferde.md` kullanın (3 blok, her biri tek çalıştırma).
> Supabase yalnız son sorgunun sonucunu gösterdiği için buradaki çok sorgulu bloklar sonuç kaybettiriyordu.
> 2. bölüm (PR-A) ✅ ve 3. bölümün önizleme + Vercel kısmı ✅ tamamlandı (`NEXT_PUBLIC_ENABLE_US` yok).
> Kararlar: G-2 evet; diğerleri önerilere göre.

---

## 1. Bugün 13:15: G-1 yayını (siz başında)
Merge'den hemen önce (beklenen `2026-12-15`):
```sql
SELECT max(observation_date) FROM macro_data;
```
Sonra smoke test adımlarını ben veririm.

## 2. PR-A (AI Portföyleri gizleme): önizleme kontrolü (5 dk)
- https://bistai-git-claude-ai-portfoy-gizleme-doguserkivac09s-projects.vercel.app/bugun
  - AI Portföyleri şeridi görünmemeli; sayfa açık ve koyu temada düzgün açılmalı.

## 3. PR-B (ABD kaldırma): önizleme + SQL + Vercel
Önizleme (oturum açık):
1. https://bistai-git-claude-abd-temizligi-doguserkivac09s-projects.vercel.app/hisse/AAPL: "Borsa İstanbul verisi bulunamadı" mesajı; Fiyat alarmı / Portföye Ekle yok; Haberler sekmesinin üstünde de mesaj.
2. https://bistai-git-claude-abd-temizligi-doguserkivac09s-projects.vercel.app/hisse/THYAO: eskisi gibi (düğmeler var, mesaj yok).
3. https://bistai-git-claude-abd-temizligi-doguserkivac09s-projects.vercel.app/temalar: 404.
4. https://bistai-git-claude-abd-temizligi-doguserkivac09s-projects.vercel.app/haberler: ABD sekmesi yok; Yatırım Radarı'nda ABD düğmesi yok.
5. https://bistai-git-claude-abd-temizligi-doguserkivac09s-projects.vercel.app/api/screener?market=US: AAPL/MSFT gibi semboller yok.

Vercel → Settings → Environment Variables: `NEXT_PUBLIC_ENABLE_US` var mı, değeri `true` mu? (Değeri bana yazmanız gerekmez; yalnız var/yok ve true/false.)

ABD sicil arşivi SQL'leri (sonuçlar arşiv dosyasına girecek):
```sql
-- 1. swing sicili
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

-- 2. APEX ABD
-- Kıyas DB'de yok (SPY serisi saklanmıyor) → yalnız durum + mutlak getiri; sicil SAYILMAZ.
-- Not: cron/apex-us vercel.json'da yok; kayıtlar elle tetiklemeyle oluşmuş olabilir.
SELECT count(*)                                         AS toplam_pozisyon,
       count(*) FILTER (WHERE NOT is_open)              AS kapali,
       min(entry_date) AS ilk_giris, max(entry_date) AS son_giris,
       round(avg((close_price / entry_price - 1) * 100 - 0.4) FILTER (WHERE NOT is_open AND close_price > 0), 3) AS ort_net_mutlak,
       min((close_price / entry_price - 1) * 100 - 0.4) FILTER (WHERE NOT is_open AND close_price > 0) AS en_kotu,
       (SELECT count(DISTINCT snapshot_date) FROM public.apex_us_history) AS kosu_gunu
FROM public.apex_us_positions;

-- 3. Aegis ABD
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

-- 4. Durum bazında açık pozisyon (H10)
SELECT rule_version, kind, status, count(*) AS n,
       min(signal_date) AS ilk_sinyal, max(signal_date) AS son_sinyal
FROM public.swing_sicil
WHERE market = 'US' AND status IN ('bekliyor', 'acik', 'cikiyor')
GROUP BY rule_version, kind, status
ORDER BY rule_version, kind, status;

-- 5. Kapanmışların çıkış nedeni (H10)
SELECT kind, exit_reason, count(*), min(bars_held), max(bars_held)
FROM public.swing_sicil
WHERE market='US' AND rule_version='durum-v1-1d-di' AND status='kapali'
GROUP BY kind, exit_reason ORDER BY kind, exit_reason;

-- 6. Kesim sorgusu (merge öncesi)
SELECT max(updated_at), max(signal_date),
       count(*) FILTER (WHERE signal_date > '2026-12-13') AS karar_sonrasi_sinyal,
       count(*) FILTER (WHERE signal_date > '2026-12-13' AND status = 'kapali') AS karar_sonrasi_kapali,
       count(*) FILTER (WHERE status = 'kapali' AND exit_date > '2026-12-13') AS karar_sonrasi_kapanan,
       count(*) FILTER (WHERE status = 'kapali') AS kapali_toplam
FROM public.swing_sicil WHERE market = 'US';

-- 7. ABD tarama verisinin son tarihi
SELECT max(scanned_at) FROM scan_cache WHERE market='US';
```
ABD hissesi tutan kullanıcı sayısı (Ek sorgu):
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

## 4. G-2 (sır yoksa açık kalan uçlar): SQL + Vercel + Make.com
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
- Vercel env: `SOCIAL_API_KEY` ve `INTERNAL_EVAL_TOKEN` tanımlı mı? (yalnız var/yok)
- Make.com senaryosu hangi adresi çağırıyor (`/api/signals/latest` mi `/api/changelog/latest` mi)? Anahtar `?apiKey=` ile mi, `x-api-key` başlığında mı?
- `/api/evaluate-signals` ucunu elle çağırdığınız bir akış var mı? (Yoksa silinecek.)

## 5. "Yalnız BIST okusun" işi: S1–S10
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
S3b'yi çalıştırdığınız günü not edin. Panelde bakabilirseniz PostgREST `max_rows` değeri.

## 6. D14 (AI portföy eşiği): ek SQL
S4 ve S8 yukarıda (5. bölüm) var; buna ek olarak:
```sql
-- S8-APEX (Açık soru 4 için): APEX bakımda da giriş açıyor mu? Aylık.
SELECT date_trunc('month', entry_date) ay, count(*) FROM apex_portfolio_positions GROUP BY 1 ORDER BY 1 DESC LIMIT 12;
SELECT date_trunc('month', decision_date) ay, count(*) FILTER (WHERE action='BUY') buy
FROM apex_portfolio_decisions GROUP BY 1 ORDER BY 1 DESC LIMIT 12;

-- R2 pozisyon envanteri: is_open bazında sayı ve tarih aralığı (is_open NULL olabilir, ayrı grup çıkar)
SELECT is_open, count(*), min(entry_time), max(entry_time), min(closed_at), max(closed_at)
FROM ai_portfolio_positions GROUP BY 1 ORDER BY 1;
SELECT is_open, count(*), min(entry_time), max(entry_time), min(closed_at), max(closed_at)
FROM apex_portfolio_positions GROUP BY 1 ORDER BY 1;
```

---

## 7. Karar bekleyen sorular (önerilerim parantezde)
**G-2**
- `scanner-stats` ucunun kapısı: cron kapısı mı, Make.com anahtarı mı? (cron kapısı)
- İki PR'a bölünsün mü (G-2a ölü uçlar, G-2b Telegram/Make.com)? (evet)

**Yalnız BIST okusun**
- Kısa güvenlik denetimi mi, atlama mı? (kısa denetim)
- S7 > 0 ise: (a) kodda dışlama, (b) veritabanında etiket düzeltmesi, (c) yalnız kayıt? (b)
- S10 > 0 ise: (a) "fiyat yok" + özetten çıkar, (b) bugünkü %0'ı kabul? (a)
- Spec onayı: `docs/specs/2026-12-14-bist-only-okuyucular.md` (rev 3.1)

**D14**
1. A, B ya da C? (C: bakımda kal, eşik ve Kelly kalkar, yeni giriş anahtarla kapanır)
2. Bakım dönemindeki seri, geri açılınca üç portföyde performans olarak gösterilmesin mi? (gösterilmesin; silme yok)
3. Sabit pozisyon oranı şimdi 0,10 mu? (evet)
4. APEX'in yeni girişi de ayrı anahtarla kapatılsın mı? (evet)

**Push**
- Küçük hatalar dalı (Sinyal Geçmişi, Backtesting, Topluluk araması): push + taslak PR?
- D14 ve "Yalnız BIST okusun" spec dalları: push?

## Merge sırası (yalnız sizin onayınızla)
1. Bugün 13:15: G-1 (#19) → 24 saat izleme
2. Çarşamba ≥14:00 TRT: PR-A (#20) (2. bölüm kontrolünden sonra)
3. PR-B (#21) (3. bölüm bitince)
4. Küçük hatalar PR'ı (bağımsız, herhangi bir zaman)
5. D14 → "Yalnız BIST okusun" (spec onaylarından sonra geliştirme)
6. G-2 (spec onayından sonra)
