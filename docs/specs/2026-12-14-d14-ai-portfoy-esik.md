# D14: AI portföy kazanma eşiği, sabit R/R ve sicilsiz Kelly
> 2026-12-14 · Durum: TASLAK · İsteyen: borsa + yazılım müdürü (bist-only spec'i, `docs/specs/2026-12-14-bist-only-okuyucular.md`
> İ9 maddesi: "eşik bu işte düzeltilmez, ayrı spec") · Dal `claude/d14-ai-portfoy-esik` (taban: PR-A #20, cd7b68a)

## Amaç
AI portföy cron'larındaki birim hatası (D14'ün eksik uygulanması) düzeltilsin. Düzeltme, portföyün **hiç ölçülmemiş bir
R/R varsayımıyla** ilk kez pozisyon açmasına yol açmasın (İ1/İ9). AI Portföyleri bakımda (`lib/maintenance.ts:63`).
Kullanıcıya görünen bir değişiklik yok. Bu iş motorun gizli tarafını dürüst hâle getiriyor.

## Bugün nasıl çalışıyor (bu dal, dosya:satır)
- `return_7d` **kesir** olarak yazılıyor: `lib/evaluate-engine.ts:95-100` `calcReturn` = `(exit−entry)/entry`, `:182`.
- `app/api/cron/ai-portfolio/route.ts:82-96`: son 90 günün `signal_performance.return_7d` satırları (market filtresi yok,
  `:86-90`). n ≥ 30 ise `dynamicWinRate = (return_7d > 0.4) oranı` (`:93`), yani **%40** üstü 7 günlük getiri. Aksi hâlde 0,62.
- `app/api/cron/apex-portfolio/route.ts:96-110`: aynı hesap (`:107`, taban `max(0.50, …)` `:108`). Değişken **hiç okunmuyor**.
  APEX boyu `apexPositionSize(cash, totalValue, conf, relVol5, macro)` ile belirleniyor (`:406`). Bu M7 kapsamında ölü kod.
- Doğru örnek `app/api/cron/weekly-picks/route.ts:151`: `> 0.004`. D14 (`docs/DERSLER.md:39-40`) burada uygulanmış.
- `lib/ai-portfolio-engine.ts:110-133` `calcPositionSize`: Kelly `(b·w − (1−w))/b` (`:119`), yarım Kelly (`:120`),
  dip çarpanı 0,6/0,8/1,0 (`:123`), makro çarpanı 0,4–1,2 (`:126-129`), tavan `MAX_POSITION_PCT = 0.20` (`:69`, `:131`).
  Cron `b = 3.0`'ı sabit veriyor (`ai-portfolio:337`). Bu değer hiçbir kayıttan ölçülmemiş.
- **Sonuç (çıkarım, S4/S8 ile teyit edilecek):** w ≈ 0 iken Kelly ≈ −0,33 olur. `cappedSize < 1000` ise `continue`
  (`ai-portfolio:338-339`), yani yeni pozisyon açılmıyor. Kelly > 0 olması için w > 1/(1+b) = 0,25 gerekir.
  Hatanın başlangıcı git'ten çıkmıyor: tarih zinciri `2a256af` (2026-09-09) kökünde kesik.

## Seçenekler
**(A) Yalnız eşiği 0.004 yap.** w ≈ 0,46 olur (H11: 118 bin sinyal, %46,2). Kelly = (3·0,46−0,54)/3 = 0,28, yarım Kelly %14.
Çarpanlarla %8,4 (dip<45, makro 0–30) ile %16,8 (dip≥60, makro≥30) arası pozisyon açılır. Portföy **ilk kez** işlem açar.
- İ1/İ9: Kelly > 0 demek "beklenen değer > 0" iddiası demek. Bu iddia tamamen ölçülmemiş b = 3'e dayanıyor. b ≈ 1 olsaydı
  Kelly < 0 olurdu (eşik b > 1,17). w de yanlış nüfustan geliyor: tüm sinyal türleri ve iki market, sabit 7 gün ufuk.
  Strateji ise weekly_picks + %8 stop + trailing. **DENEY-DEFTERI:** satır yok, ön kaydı olmayan bir edge iddiası canlıda
  çalışmaya başlar. Önerilmez.

**(B) Eşik + R/R'yi kayıttan ölç + Kelly yerine sabit küçük pay.** Kelly ve çarpanlar kalkar, boy `SABIT_POZISYON_PCT` olur.
R/R yalnız betimleyici ölçülür (R1/R2), boyutlamaya girmez. Pozisyonlar açılmaya başlar.
- Kayıttan ölçülen R/R stratejinin R/R'si değildir. `return_7d` ayrımı başka nüfus ve ufuk. `mfe/mae` 14 günlük uç
  değerlerdir, gerçekleşmez ve oranı şişirir (`evaluate-engine.ts:102-131`). Doğru nüfus, kapanmış `ai_portfolio_positions`
  (R2) olur. Ancak n muhtemelen küçük ve hata döneminden kirli; S8 gösterir.
- İ1/İ9: Boyutlamada edge iddiası kalmaz. Ama açılan pozisyonlar bilinen kusurlarla birikir: abd-portföy spec'i Amaç 1(a)
  giriş fiyatı, kıyas ve komisyon eksikleri. `rule_version` yok, DENEY-DEFTERI satırı yok. Bu veri sicil sayılamaz.
  Geri açmada kural değişince sayaç zaten sıfırlanır (İ1 (5)). Kullanılamayacak "gerçek görünen" işlemler üretir.

**(C) Bakımda kal: ölü kodu temizle, eşik tüketicisini kaldır, Kelly'yi sabit payla değiştir, yeni girişi kapat.**
`dynamicWinRate` iki cron'dan da silinir. Kelly kalkınca eşiğin tüketicisi kalmaz; eşik düzeltmesi silme + statik
koruma testiyle yapılır. `calcPositionSize` (B'deki gibi) sabit pay olur. Yeni giriş, ayrı bir sabit `YENI_GIRIS_ACIK = false`
ile kapanır. Çıkış, trailing ve snapshot sürer (1a: cron'lar sürer). Bugünkü fiili durum (yeni giriş yok) koda açıkça yazılır.
- İ1/İ9: İddia yok, hipotez sınanmıyor, şimdi DENEY-DEFTERI satırı gerekmez. Satır, geri açma şartı (c) ile kapı açılmadan
  önce açılır. Bedeli: kapı açılana kadar AI portföyün kendi ileriye dönük kaydı birikmez. weekly_picks birikmeye devam eder.

## Önerim: (C)
B'nin boyutlamasını alır ama kusurlu kayıt üretmez. Kapı, abd spec Amaç 1 (a)-(c) tamamlandığı gün tek sabitle açılır.
O gün DENEY-DEFTERI satırı, `rule_version` ve `SABIT_POZISYON_PCT` birlikte dondurulur ve ileriye dönük kayıt başlar.
Kapı **`MAINTENANCE` değil**: `lib/__tests__/ai-portfoy-gizleme.test.ts:291` cron'ların bayrağı okumadığını sınıyor (1a).

## Kapsam (C) / Kapsam dışı
**Kapsam:** (1) `ai-portfolio:82-96` ve `apex-portfolio:96-110` silinir. (2) `calcPositionSize(availableCash, totalPortfolioValue)`
= `min(availableCash·0,95, totalPortfolioValue·SABIT_POZISYON_PCT)` olur. `winRate`, `avgRR`, `dipScore`, `macroScore` parametreleri
ve çarpanlar kalkar. Önerim `SABIT_POZISYON_PCT = 0.10`. (3) `YENI_GIRIS_ACIK = false` (`lib/ai-portfolio-engine.ts`) ve
`ai-portfolio:303` koşuluna `YENI_GIRIS_ACIK &&` eklenir. (4) Başlık yorumu `ai-portfolio-engine.ts:1-18` Kelly/konsantrasyon
anlatımından arındırılır. (5) `lib/maintenance.ts:35-36` altına teknik ön koşul eklenir: "yeni giriş kapısı
`YENI_GIRIS_ACIK`; açılırken pay + kural DENEY-DEFTERI'nde dondurulur; hata dönemi serisi: Açık soru 2".
**Kapsam dışı:** abd spec (a) giriş fiyatı/kıyas/komisyon düzeltmeleri · APEX'in kendi boy çarpanları (`apex-engine.ts:96`) ·
kodda dağınık 5 ayrı `0.004` komisyon sabitinin birleştirilmesi (`backtesting.ts:22`, `combo-stats.ts:23`, `decision-engine.ts:35`,
`edge-engine.ts:8`, `scoring-ab.ts:26`) · market filtresi (bist-only spec'i) · G-1 cron başlığı · DB silme/DELETE · changelog.

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| `signal_performance.return_7d` (kesir) | tablo | Var | `20260224_signal_performance.sql:12`; yazan `evaluate-engine.ts:182` |
| `signal_performance.mfe/mae` | tablo | Var | `20260224_signal_performance.sql:14-15`; `evaluate-engine.ts:102-131` |
| `signal_performance.market` | tablo | Var | `20260602_signal_performance_market.sql:7` |
| `ai_portfolio_positions.is_open/closed_at/close_reason/realized_pnl_pct` (**yüzde**) | tablo | Var | `20260507_ai_portfolio.sql:22-27`; yazan `ai-portfolio:205-212` |
| `ai_portfolio_decisions`, `ai_portfolio_history.opened_this_week`, `weekly_picks` | tablo | Var | bist-only spec Veri kaynakları `:136-137` |
| Stratejinin ölçülmüş R/R'si | — | **YOK** | kapanmış pozisyon sicili yok; R2 yalnız betimler |

## İlke riskleri
- **İ1:** Yeni etiket, hedef veya skor yok. `SICIL_DEFTERI` (`lib/sicil.ts:77-86`) yalnız `fon-sert-dusus` içeriyor.
- **İ9 / D27-D28:** C ölçüm iddiası üretmez. R1/R2 PR açıklamasına "betimleyici, sicil değil" notuyla girer.
- **İ3:** 0,62/0,65 yedek win-rate'leri (`ai-portfolio:83`, `apex-portfolio:97`) silinir. Bu, gizli bir yedeğin kalkması demek.
- **İ4/İ5:** Yüzey yok (bakım). Cron log metni "Kelly", "agresif", "tam gaz" gibi kelimeler içermez (`ai-portfolio-engine.ts:125`
  yorumu gider). `bilinen-ihlaller.json:31` sayacı (7) artmaz, düşerse güncellenir.
- **Hata dönemi serisi** (borsa müdürü önerisi, kullanıcı kararı değil): Bkz. Açık soru 2.

## Güvenlik yüzeyi
Yeni route yok. `GET /api/cron/ai-portfolio` ve `/api/cron/apex-portfolio` cron sınıfında (G1); auth satırları değişmiyor.
Bir route dosyası değiştiği için güvenlik denetçisi kısa tur yapar. Bağımlılık, env veya DB değişikliği yok.

## Test planı (TDD: önce kırmızı)
Yeni dosya `lib/__tests__/ai-portfoy-boyut.test.ts`:
- T1 `calcPositionSize(50_000, 100_000) === 10_000` · `(5_000, 100_000) === 4_750` · `(0, 100_000) === 0` · sonuç asla negatif değil.
  `calcPositionSize.length === 2`.
- T2 Kilit: `YENI_GIRIS_ACIK === false`. Hata mesajı geri açma şartını gösterir; kapı yalnız ayrı onaylı bir spec'le açılır.
- T3 Bağlantı (AST, `ai-portfoy-gizleme.test.ts` deseni): `ai-portfolio` içindeki `.from('weekly_picks')` ve
  `.from('ai_portfolio_positions').insert(` ifadeleri, koşulu `YENI_GIRIS_ACIK` içeren bir `if` bloğunun içinde.
- T4 D14 koruması: `app/**` ve `lib/**` altında `return_(3|7|14|30)d` ile ≥ 0.05 sayısal sabit karşılaştırması yok.
  Öz-test: `r.return_7d > 0.4` metni yakalanır, `> 0.004` geçer.
- T5 Ölü kod: `dynamicWinRate` tanımlayıcısı `app/` ve `lib/` altında yok.
- T6 Mevcut testler yeşil: `ai-portfoy-gizleme` (`:291`), ilke testi. Ardından `npx tsc --noEmit`, `npm test`, `npm run build`.

## Kabul ölçütleri
1. T1–T6 yeşil. CI `kontrol` yeşil.
2. `grep -rn "dynamicWinRate\|avgRR" app lib` 0 satır döner. `calcPositionSize` içinde Kelly formülü yok.
3. `YENI_GIRIS_ACIK = false` iken cron, weekly_picks'i okumaz ve BUY kararı yazmaz. Çıkış, PARTIAL_SELL, HOLD ve snapshot
   (`ai-portfolio:175-279`, `:391-420`) diff dışında kalır. `evaluatePosition` ve `calcLevels` değişmez.
4. `MAINTENANCE.aiPortfoyler === true` kalır. Cron'lar `MAINTENANCE` okumaz.
5. Merge öncesi kullanıcı S4/S8'i çalıştırır, sonuçlar PR açıklamasına yazılır. S4'te market satırlarının toplamında (cron filtresiz okuyor)
   `kazanc_04 / n ≥ 0,25` çıkarsa "yeni giriş açılmıyordu" önermesi çöker. O durumda spec müdürlere döner.
6. `docs/DERSLER.md` D14 satırına "(AI portföy cron'ları: 2026-12-14 spec, eşiğin tüketicisi kaldırıldı)" eki düşülür.

## Sıralama / çakışma
bist-only spec'i `cron/ai-portfolio:83` ve `cron/apex-portfolio:97` okumalarına `bistOnly(...)` ekliyor (A sınıfı, 22 yer).
C bu iki okumayı siliyor. Hangisi sonra merge edilirse o düzeltir: D14 sonra gelirse bist-only statik testindeki
`signal_performance` sayımı ve dosya listesi 2 azalır (iki dosya `scan_cache` okumalarıyla listede kalır). bist-only sonra
gelirse A sınıfı 22'den 20'ye iner.

## Etkilenen dosyalar
`lib/ai-portfolio-engine.ts` · `app/api/cron/ai-portfolio/route.ts` · `app/api/cron/apex-portfolio/route.ts` · `lib/maintenance.ts`
(yalnız yorum) · `docs/DERSLER.md` (D14 eki) · yeni `lib/__tests__/ai-portfoy-boyut.test.ts` · gerekirse `bilinen-ihlaller.json` (yalnız azalır).

## Kullanıcının çalıştıracağı SELECT'ler (Supabase SQL Editor, yalnız okuma)
S4/S8, bist-only spec'inden olduğu gibi kopyalandı. Oradaki satır numaraları o dalın numaraları; bu dalda: MIN_ENTRY_SCORE
`:335`, tavan `:338-339`.
```sql
-- S4 dynamicWinRate penceresi (90 gün): ABD satırı var mı + iki eşikle oran
SELECT market, count(*) FILTER (WHERE return_7d IS NOT NULL) n,
       count(*) FILTER (WHERE return_7d > 0.4) kazanc_04, count(*) FILTER (WHERE return_7d > 0.004) kazanc_0004
FROM signal_performance WHERE evaluated AND entry_time >= now() - interval '90 days' GROUP BY market;
-- S8 AI portföy giriş geçmişi (birim hatası çıkarımı için; S8 TEK BAŞINA birim hatasını kanıtlamaz:
--    pozisyon MIN_ENTRY_SCORE (ai-portfolio:331), nakit/health tavanı (:334-335) ve fiyat kapısıyla da atlanır; S4 ile okunur)
SELECT entry_year, entry_week, count(*) FROM ai_portfolio_positions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
SELECT year, week_number, count(*) FILTER (WHERE action='BUY') buy FROM ai_portfolio_decisions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
SELECT year, week_number, opened_this_week, position_count FROM ai_portfolio_history ORDER BY year DESC, week_number DESC LIMIT 12;
SELECT year, week_number, count(*) picks FROM weekly_picks GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
```
Ek (yeni, betimleyici; boyutlamaya girmez, sicil değildir):
```sql
-- R1 tüm BIST sinyalleri, 90 gün, 7g: kazanç/kayıp ortalaması (kesir). Strateji nüfusu DEĞİL.
SELECT count(*) n, avg(return_7d) FILTER (WHERE return_7d > 0.004) ort_kazanc,
       avg(-return_7d) FILTER (WHERE return_7d <= 0.004) ort_kayip
FROM signal_performance WHERE evaluated AND market='BIST' AND return_7d IS NOT NULL
  AND entry_time >= now() - interval '90 days';
-- R2 stratejinin kendi kapanmış pozisyonları (realized_pnl_pct YÜZDE birimindedir)
SELECT close_reason, count(*), avg(realized_pnl_pct), min(closed_at), max(closed_at)
FROM ai_portfolio_positions WHERE NOT is_open GROUP BY 1 ORDER BY 2 DESC;
```

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **A, B ya da C?** Önerim C. C, 1a kararını ("cron'lar sürer") korur ama cron'un yeni pozisyon açmasını açıkça kapatır.
   Bu, bugünkü fiili durumu koda yazmak demek; yine de cron davranışı tanımında senin kararın.
2. **Hata dönemi serisi** (borsa müdürü önerisi): AI Portföyleri geri açıldığında, kapı açılış gününden önceki
   `ai_portfolio_history`/`_decisions` satırları performans olarak **gösterilmesin** mi? Önerim: gösterilmesin, sicil kapı
   açılış gününden başlasın. Satırlar DB'de kalır, DELETE yok.
3. **`SABIT_POZISYON_PCT`:** Önerim 0,10 (5 pozisyon × %10 = en fazla %50 yatırım). Değer kapı açılana kadar etkisiz.
   Açılışta DENEY-DEFTERI satırıyla dondurulur. Şimdi mi belirleyelim, açılış spec'ine mi bırakalım?
