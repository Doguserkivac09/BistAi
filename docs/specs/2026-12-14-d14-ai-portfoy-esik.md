# D14: AI portföy kazanma eşiği, sabit R/R ve sicilsiz Kelly
> 2026-12-14 · Durum: ONAYLANDI rev 2.1 (iki müdür ONAY; kullanıcı onayı 2026-12-15) · İsteyen: borsa + yazılım müdürü (bist-only spec'i,
> `docs/specs/2026-12-14-bist-only-okuyucular.md` İ9 maddesi: "eşik bu işte düzeltilmez, ayrı spec") · Dal
> `claude/d14-ai-portfoy-esik` (taban: PR-A #20, cd7b68a)
>
> Rev 2: iki müdür DÜZELT. Değişenler: APEX yeni girişi bakımda da sürüyor, "kusurlu kayıt üretmez" Aegis'e daraltıldı,
> yeni Açık soru 4 eklendi. Kabul 5 yeniden yazıldı (yedek win-rate yolu, S8 birincil kanıt). Kayıt kapısı ile ürün kapısı
> ayrıldı. R1 çıkarıldı, R2 envanter sorgusu oldu (iki tablo). S4/S8 notları güncellendi, T1/T3/T4 sıkılaştırıldı.
> Sıralama bölümü yeniden yazıldı. Ölü import kararı ve güvenlik kısa turu eklendi.

## Amaç
AI portföy cron'larındaki birim hatası (D14'ün eksik uygulanması) düzeltilsin. Düzeltme, **Aegis BIST** portföyünün
**hiç ölçülmemiş bir R/R varsayımıyla** yeni pozisyon açmasına yol açmasın (İ1/İ9). AI Portföyleri bakımda
(`lib/maintenance.ts:63`). Kullanıcıya görünen bir değişiklik yok. Bu iş motorun gizli tarafını dürüst hâle getiriyor.
APEX BIST'in yeni girişi ayrı bir karar (Açık soru 4).

## Bugün nasıl çalışıyor (bu dal, dosya:satır)
- `return_7d` **kesir** olarak yazılıyor: `lib/evaluate-engine.ts:95-100` `calcReturn` = `(exit−entry)/entry`, `:182`.
- `app/api/cron/ai-portfolio/route.ts:82-96` (Aegis): son 90 günün `signal_performance.return_7d` satırları. Market filtresi
  yok, `.range`/`.limit` yok (`:86-90`). n ≥ 30 ise `dynamicWinRate = (return_7d > 0.4) oranı` (`:93`), yani **%40** üstü
  7 günlük getiri. Aksi hâlde 0,62 (`:83`).
- **Yedek yol (fallback):** supabase-js hata fırlatmaz. Sorgu hata verirse `data` null olur, `evaluated` boş kalır, n < 30
  olur ve w = 0,62 kullanılır. 90 günde değerlendirilmiş satır 30'dan azsa da aynı yol çalışır. w = 0,62, b = 3 ile Kelly
  0,49, yarım Kelly 0,247 olur. Çarpanlarla %10,4 ile %20 tavan arası çıkar (`ai-portfolio-engine.ts:119-132`), yani
  **pozisyon açılır**.
- `app/api/cron/apex-portfolio/route.ts:96-110`: aynı hesap (`:107`, taban `max(0.50, …)` `:108`). Değişken **hiç okunmuyor**
  (M7 ölü kod).
- **APEX bakımda da yeni pozisyon açıyor.** Cron hafta içi her gün çalışıyor (`vercel.json:124-125`), `MAINTENANCE` okumuyor.
  Yeni giriş bloğu `apex-portfolio:380`, boy `apexPositionSize(...)` `:406`, insert `:424`, BUY kararı `:438`, kararlar
  `:453`. `lib/apex-engine.ts:96-123` `apexPositionSize`: sabit `winRate = 0.65`, `rr = 2.5` (`:104-105`). Kelly 0,51,
  ×1,5 ile 0,765 olur ve `APEX_MAX_POSITION_PCT = 0.25` (`:20`) tavanına takılır. Bu da sicilsiz bir Kelly. Fiilen açılıp
  açılmadığını kod göstermez, aday listesine bağlı (`:145-160`). S8-APEX gösterir.
- Doğru örnek `app/api/cron/weekly-picks/route.ts:151`: `> 0.004`. D14 (`docs/DERSLER.md:39-40`) burada uygulanmış.
- `lib/ai-portfolio-engine.ts:110-133` `calcPositionSize`: Kelly `(b·w − (1−w))/b` (`:119`), yarım Kelly (`:120`),
  dip çarpanı 0,6/0,8/1,0 (`:123`), makro çarpanı 0,4–1,2 (`:126-129`), tavan `MAX_POSITION_PCT = 0.20` (`:69`, `:131`).
  Cron `b = 3.0`'ı sabit veriyor (`ai-portfolio:337`). Bu değer hiçbir kayıttan ölçülmemiş.
- **Sonuç (çıkarım, S8 birincil, S4 ikincil kanıt):** n ≥ 30 iken w ≈ 0 olur, Kelly ≈ −0,33 çıkar. `cappedSize < 1000`
  olduğu için `continue` çalışır (`ai-portfolio:338-339`) ve yeni pozisyon açılmaz. Kelly > 0 için w > 1/(1+b) = 0,25
  gerekir ama bu yetmez. Fiili açılma eşiği `cappedSize ≥ 1000` ile 100 bin TL taban (`INITIAL_CAPITAL`, `:68`) ve
  çarpanlardan gelir. Alım yalnız makro > −30 iken yapıldığı için makro çarpanı ≥ 0,70'tir (`:303`). Bu durumda eşik
  w ≈ 0,26–0,29 olur. Toplam değer düştükçe üst uç yükselir (borsa müdürü tahmini ≤ 0,31). Yedek yol çalıştıysa
  (yukarıda) pozisyon açılmıştır. Hatanın başlangıcı git'ten çıkmıyor: tarih zinciri `2a256af` (2026-09-09) kökünde kesik.

## Seçenekler
**(A) Yalnız eşiği 0.004 yap.** w ≈ 0,46 olur (H11: 118 bin sinyal, %46,2). Kelly = (3·0,46−0,54)/3 = 0,28, yarım Kelly %14.
Çarpanlarla %8,4 (dip<45, makro 0–30) ile %16,8 (dip≥60, makro≥30) arası pozisyon açılır. Aegis **her hafta** işlem açmaya başlar.
- İ1/İ9: Kelly > 0 demek "beklenen değer > 0" iddiası demek. Bu iddia tamamen ölçülmemiş b = 3'e dayanıyor. b ≈ 1 olsaydı
  Kelly < 0 olurdu (eşik b > 1,17). w de yanlış nüfustan geliyor: tüm sinyal türleri ve iki market, sabit 7 gün ufuk.
  Strateji ise weekly_picks + %8 stop + trailing. **DENEY-DEFTERI:** satır yok. Ön kaydı olmayan bir edge iddiası canlıda
  çalışmaya başlar. Önerilmez.

**(B) Eşik + R/R'yi kayıttan ölç + Kelly yerine sabit küçük pay.** Kelly ve çarpanlar kalkar, boy `SABIT_POZISYON_PCT` olur.
Pozisyonlar açılmaya başlar.
- Kayıttan ölçülen R/R stratejinin R/R'si değildir. `return_7d` ayrımı başka nüfusu ve ufku ölçer. `mfe/mae` 14 günlük uç
  değerlerdir, gerçekleşmez ve oranı şişirir (`evaluate-engine.ts:102-131`). Doğru nüfus kapanmış `ai_portfolio_positions`
  olurdu. Ancak bu nüfus muhtemelen küçük ve hata döneminden kirli; R2 envanteri büyüklüğünü gösterir.
- İ1/İ9: Boyutlamada edge iddiası kalmaz. Ama açılan pozisyonlar bilinen kusurlarla birikir: abd-portföy spec'i Amaç 1(a)
  giriş fiyatı, kıyas ve komisyon eksikleri. `rule_version` yok, DENEY-DEFTERI satırı yok. Bu veri sicil sayılamaz.
  Geri açmada kural değişince sayaç zaten sıfırlanır (İ1 (5)). Kullanılamayacak "gerçek görünen" işlemler üretir.

**(C) Bakımda kal: ölü kodu temizle, eşik tüketicisini kaldır, Kelly'yi sabit payla değiştir, Aegis'te yeni girişi kapat.**
`dynamicWinRate` iki cron'dan da silinir. Kelly kalkınca eşiğin tüketicisi kalmaz; eşik düzeltmesi silme + statik
koruma testiyle yapılır. `calcPositionSize` (B'deki gibi) sabit pay olur. Aegis'te yeni giriş ayrı bir sabitle kapanır:
`YENI_GIRIS_ACIK = false`. Çıkış, trailing ve snapshot sürer (1a: cron'lar sürer). Aegis'te beklenen fiili durum, yani
yeni giriş olmaması, koda açıkça yazılır. S8 bunu teyit etmezse durum Açık soru 1'deki nota göre okunur.
- İ1/İ9: İddia yok, hipotez sınanmıyor, şimdi DENEY-DEFTERI satırı gerekmez. Satır, kayıt kapısı açılmadan önce açılır
  (aşağıda). Bedeli: kapı açılana kadar Aegis'in kendi ileriye dönük kaydı birikmez. weekly_picks birikmeye devam eder.

## Önerim: (C)
B'nin boyutlamasını alır ama **Aegis'te** kusurlu kayıt üretmez. APEX bu kapının dışında. APEX yeni girişi bakımda sürüyor
ve aynı kusurlarla kayıt üretmeye devam ediyor. Ne yapılacağı Açık soru 4'te.

**İki ayrı kapı.** Kayıt kapısı (`YENI_GIRIS_ACIK`) abd spec Amaç 1 (a)-(c) ile açılır: (a) giriş fiyatı, kıyas ve komisyon,
(b) `rule_version`, (c) DENEY-DEFTERI satırı. Ürün kapısı (`MAINTENANCE.aiPortfoyler: false`) (d) ile açılır: `lib/sicil.ts`
eşiği. (d), (a)-(c)'nin ürettiği kayıt olmadan sağlanamaz. Bu yüzden ürün kapısı `lib/maintenance.ts:35`'teki "dördü birden"
şartıyla aynı şeydir. Kayıt kapısı açıldığı gün DENEY-DEFTERI satırı, `rule_version` ve `SABIT_POZISYON_PCT` birlikte
dondurulur ve ileriye dönük kayıt başlar. Kayıt kapısı **`MAINTENANCE` değildir**:
`lib/__tests__/ai-portfoy-gizleme.test.ts:291` cron'ların bayrağı okumadığını sınıyor (1a).

## Kapsam (C) / Kapsam dışı
**Kapsam:**
1. `ai-portfolio:82-96` ve `apex-portfolio:96-110` silinir.
2. `calcPositionSize(availableCash, totalPortfolioValue)` =
   `Math.max(0, Math.min(availableCash·0,95, totalPortfolioValue·SABIT_POZISYON_PCT))` olur. `winRate`, `avgRR`, `dipScore`
   ve `macroScore` parametreleri ile çarpanlar kalkar. Sabit `SABIT_POZISYON_PCT = 0.10` (Açık soru 3) ve yorumu:
   "geçici; açılış spec'inde DENEY-DEFTERI satırıyla dondurulur".
3. `export const YENI_GIRIS_ACIK: boolean = false` (`lib/ai-portfolio-engine.ts`) ve `ai-portfolio:303` koşuluna
   `YENI_GIRIS_ACIK &&` eklenir. Tip açıkça `boolean` yazılır: TS'in sabiti `false` literal tipine daraltıp bloğu
   erişilemez saymaması için.
4. Başlık yorumu `ai-portfolio-engine.ts:1-18` Kelly/konsantrasyon anlatımından arındırılır; `:71` `MIN_CASH_PCT` yorumundaki "agresif dağıtım" ifadesi de (tutarlılık).
5. `lib/maintenance.ts:36` ("Teknik ön koşul") altına yorum satırları eklenir: "Kayıt kapısı `YENI_GIRIS_ACIK`
   (ai-portfolio-engine): (a)-(c) tamamlanınca açılır; açılırken pay + kural DENEY-DEFTERI'nde dondurulur. Ürün kapısı
   (`aiPortfoyler: false`) (d) ile açılır, yani yukarıdaki dördü birden. Hata dönemi serisi: D14 spec Açık soru 2." Açık soru
   4'te (i) seçilirse aynı yere APEX sabiti de yazılır. PR-A'nın satırlarına (`:24-36`) dokunulmaz.
6. **Fırsatçı temizlik (karar):** `ai-portfolio:30` `MAX_POSITION_PCT` import'u ölü (route'ta başka kullanımı yok). Dosya
   zaten diff'te, tek satır, tsc doğrular, bu yüzden bu PR'da silinir. Sabit engine'de kalır, çünkü `portfolioHealthCheck`
   kullanıyor (`ai-portfolio-engine.ts:259`).
7. Yalnız Açık soru 4 = (i) ise: `export const APEX_YENI_GIRIS_ACIK: boolean = false` (`lib/apex-engine.ts`) ve
   `apex-portfolio:380` koşuluna `APEX_YENI_GIRIS_ACIK &&` eklenir. `apexPositionSize` dokunulmaz (kapı kapalıyken etkisiz).

**Kapsam dışı:** abd spec (a) giriş fiyatı/kıyas/komisyon düzeltmeleri · APEX'in boy fonksiyonu ve Kelly'si
(`apex-engine.ts:96-123`) · Açık soru 4 = (ii) ise APEX yeni girişi (envantere yazılır) · kodda dağınık 5 ayrı `0.004` komisyon sabitinin
birleştirilmesi (`backtesting.ts:22`, `combo-stats.ts:23`, `decision-engine.ts:35`, `edge-engine.ts:8`, `scoring-ab.ts:26`)
· market filtresi (bist-only spec'i) · G-1 cron başlığı · DB silme/DELETE · changelog.

## Veri kaynakları
| Alan | Kaynak | Var mı? | Kanıt |
|---|---|---|---|
| `signal_performance.return_7d` (kesir) | tablo | Var | `20260224_signal_performance.sql:12`; yazan `evaluate-engine.ts:182` |
| `signal_performance.return_3d/14d`, `return_30d` | tablo | Var | `20260224_signal_performance.sql:11,13`; `20260416_return_30d.sql` (T4 deseni) |
| `signal_performance.mfe/mae` | tablo | Var | `20260224_signal_performance.sql:14-15`; `evaluate-engine.ts:102-131` |
| `signal_performance.market` | tablo | Var | `20260602_signal_performance_market.sql:7` |
| `ai_portfolio_positions.is_open/entry_time/closed_at/entry_week/entry_year` | tablo | Var | `20260507_ai_portfolio.sql:14-16,22-23` |
| `ai_portfolio_decisions.action/year/week_number`, `ai_portfolio_history.opened_this_week/position_count` | tablo | Var | `20260507_ai_portfolio.sql:59-61,68-71` |
| `apex_portfolio_positions.is_open/entry_time/entry_date/closed_at` | tablo | Var | `20260518_apex_portfolio.sql:11-12,23-24` |
| `apex_portfolio_decisions.decision_date/action`, `apex_portfolio_history.trades_today` | tablo | Var | `20260518_apex_portfolio.sql:49,57-59` |
| `weekly_picks.week_number/year/is_closed/return_pct` | tablo | Var | `20260506_weekly_picks.sql:10-11,24-25` |
| Stratejinin ölçülmüş R/R'si | — | **YOK** | kapanmış pozisyon sicili yok; R2 yalnız envanter sayar |

## İlke riskleri
- **İ1:** Yeni etiket, hedef veya skor yok. `SICIL_DEFTERI` (`lib/sicil.ts:77-86`) yalnız `fon-sert-dusus` içeriyor.
  APEX'in sicilsiz Kelly'si (×1,5) bakımda pozisyon açıyor → Açık soru 4.
- **İ9 / D27-D28:** C ölçüm iddiası üretmez. R2 yalnız sayım ve tarih aralığıdır. Getiri ortalaması bilerek yok. PR
  açıklamasına "betimleyici, sicil değil" notuyla girer.
- **İ3:** 0,62/0,65 yedek win-rate'leri (`ai-portfolio:83`, `apex-portfolio:97`) silinir. Bu, gizli bir yedeğin kalkması
  demek. 0,62 yedeği bugün pozisyon açtırabilen tek yol (yukarıda).
- **İ4/İ5:** Yüzey yok (bakım). Cron log metni "Kelly", "agresif", "tam gaz" gibi kelimeler içermez
  (`ai-portfolio-engine.ts:125` yorumu gider). `bilinen-ihlaller.json:31` sayacı (7) artmaz, düşerse güncellenir.
- **Hata dönemi serisi** (borsa müdürü önerisi, kullanıcı kararı değil): Bkz. Açık soru 2.

## Güvenlik yüzeyi
Yeni route yok. `GET /api/cron/ai-portfolio` ve `/api/cron/apex-portfolio` cron sınıfında (G1); auth satırları
değişmiyor (`ai-portfolio:57`, `apex-portfolio:38`). Route dosyası değiştiği için güvenlik denetçisi **kısa tur**
yapar ve iki şeyi doğrular: (1) diff'te `CRON_SECRET`/`authorization`/`x-vercel-cron` satırları değişmemiş;
(2) yeni dış çağrı (`fetch`, yeni `import`, yeni tablo yazımı) yok. Bağımlılık, env veya DB değişikliği yok.

## Test planı (TDD: önce kırmızı)
Yeni dosya `lib/__tests__/ai-portfoy-boyut.test.ts`:
- **T1** formül `Math.max(0, Math.min(availableCash·0,95, total·SABIT_POZISYON_PCT))`:
  `calcPositionSize(50_000, 100_000) === 10_000` · `(5_000, 100_000) === 4_750` · `(0, 100_000) === 0` ·
  `(-1_000, 100_000) === 0` (asla negatif değil) · `calcPositionSize.length === 2`.
- **T2** Kilit: `YENI_GIRIS_ACIK === false`. Hata mesajı geri açma şartını gösterir; kapı yalnız ayrı onaylı bir spec'le açılır.
- **T3** Bağlantı (AST, `ai-portfoy-gizleme.test.ts` deseni). `ai-portfolio` içinde üç düğüm, koşulu `YENI_GIRIS_ACIK`
  içeren bir `if` bloğunun içinde olmalı: `.from('weekly_picks')` (`:305`), `.from('ai_portfolio_positions').insert(`
  (`:351`) ve `action: 'BUY'` özelliği (`:379`). `.from('ai_portfolio_decisions').insert(` (`:394`) kapının dışında
  kalır, çünkü SELL/HOLD/PARTIAL_SELL kararlarını da yazar. Test bunu zorlamaz. Açık soru 4 = (i) ise APEX karşılığı:
  `.from('apex_portfolio_positions').insert(` (`:424`) ve `action: 'BUY'` (`:438`), koşulu `APEX_YENI_GIRIS_ACIK`
  içeren bir `if` içinde. `apex_portfolio_decisions` insert'i (`:453`) dışarıda kalır.
- **T4** D14 tuzak teli: `app/**` ve `lib/**` altındaki `.ts/.tsx` dosyaları taranır, `__tests__` dizinleri hariç (öz-test
  dizgeleri kendini yakalamasın). `components/**` isteğe bağlı (bugün 0 eşleşme). Bulgu şu: `return_(3|7|14|30)d`
  ile mutlak değeri ≥ 0.05 olan sayısal sabit arasında `>`, `<`, `>=` ya da `<=` karşılaştırması. İki yön ve arada
  ≤ 20 karakter (`?? 0)` gibi) kapsanır. Örnek desen:
  `/return_(?:3|7|14|30)d\b[^;\n<>=]{0,20}?(?:>=|<=|>|<)\s*(-?\d*\.?\d+)/` ve ters yön
  `/(-?\d*\.?\d+)\s*(?:>=|<=|>|<)[^;\n<>=]{0,20}?return_(?:3|7|14|30)d\b/`.
  Öz-test (satır içi dizgeler). Yakalanır: `r.return_7d > 0.4`, `(r.return_7d ?? 0) > 0.4`, `0.4 < r.return_7d`,
  `r.return_14d >= 0.05`, `r.return_3d <= -0.4`, `r.return_30d < -0.1`. Geçer: `(r.return_7d ?? 0) > 0.004`,
  `r.return_7d > 0`, `r.return_7d < 0` (`sinyal-gecmisi:88-89,107` bugünkü meşru kullanım).
  **Sınır:** T4 bir tuzak telidir. Kesir/yüzde karışıklığının olmadığını kanıtlamaz. Takma adla karşılaştırmayı
  yakalamaz (ör. `const ret = r.return_7d; ret > 0.4`). Yüzdeye çevrilmiş meşru bir karşılaştırma
  (`r.return_7d * 100 > 5`) yanlış alarm verir; böyle bir ihtiyaç doğarsa karşılaştırma kesir biriminde yazılır.
- **T5** Ölü kod: `dynamicWinRate` tanımlayıcısı `app/` ve `lib/` altında yok.
- **T6** Mevcut testler yeşil: `ai-portfoy-gizleme` (`:291`), ilke testi. Ardından `npx tsc --noEmit`, `npm test`, `npm run build`.

## Kabul ölçütleri
1. T1–T6 yeşil. CI `kontrol` yeşil.
2. `grep -rn "dynamicWinRate\|avgRR" app lib` 0 satır döner. `calcPositionSize` içinde Kelly formülü yok.
   `grep -n "MAX_POSITION_PCT" app/api/cron/ai-portfolio/route.ts` 0 satır döner.
3. `YENI_GIRIS_ACIK = false` iken Aegis cron'u weekly_picks'i okumaz ve BUY kararı yazmaz. Çıkış, PARTIAL_SELL, HOLD ve
   snapshot (`ai-portfolio:173-279`, `:392-424`; satır numaraları taban commit'e göre — denetçi `git diff 3c324b3`'ün taban tarafında okur) diff dışında kalır. `evaluatePosition` ve `calcLevels` değişmez.
   Açık soru 4 = (i) ise APEX için aynısı: `APEX_YENI_GIRIS_ACIK = false` iken APEX insert yok. APEX çıkış/rotasyon/snapshot
   (`apex-portfolio:238-351`, `:456-491`) diff dışında kalır.
4. `MAINTENANCE.aiPortfoyler === true` kalır. Cron'lar `MAINTENANCE` okumaz.
5. Merge öncesi kullanıcı **S8'i (birincil)** ve S4'ü çalıştırır, çıktılar PR açıklamasına yazılır. Okuma:
   - (a) S8'de Aegis girişi yoksa (pozisyon, BUY ve `opened_this_week` hepsi 0) ve S4'te market satırları toplamında
     `kazanc_04 / n < 0,25` ise eşik kanalı **kesin kapalıdır**, önerme doğrulanır.
   - (b) S4 oranı ≥ 0,25 çıkarsa kanal **doğrulanamaz**. Fiili açılma eşiği w ≈ 0,26–0,29 (`cappedSize < 1000` + 100 bin
     taban + çarpanlar). Bu durumda spec müdürlere döner. "Önerme çöker" denmez.
   - (c) S8'de giriş varsa **ve S4 oranı < 0,25 ise** önerme "yeni giriş yalnız yedek yol (w = 0,62) haftalarında açıldı"
     olur (S4 ≥ 0,25 iken girişler eşik kanalından da gelmiş olabilir → (b), müdürlere döner). Giriş haftaları PR'a
     yazılır. (C)'nin fiilen bir strateji değişikliği olduğu Açık soru 1'in cevabına eklenir.
   - Beklenen S4: `kazanc_04 / n < 0,01`. BIST'te ±%10 günlük tavan var; 7 günde > %40 ≈ 4 ardışık tavan.
6. `docs/DERSLER.md` D14 satırına "(AI portföy cron'ları: 2026-12-14 D14 spec, eşiğin tüketicisi kaldırıldı)" eki düşülür.
   bist-only önce merge edildiyse onun eklediği "Eksik yerler … hâlâ `> 0.4`" satırı bu ekle değiştirilir (Sıralama).

## Sıralama / çakışma (bist-only ile)
bist-only spec'i (`/home/user/BistAi/.claude/worktrees/bist-only/docs/specs/2026-12-14-bist-only-okuyucular.md`) ile üç
metin çakışması var:
- (a) **`lib/maintenance.ts`:** bist-only Kabul 8 (`:314-316`) `:36` altına "Ek ön koşul (D14): …" satırı ekliyor. D14 önce
  merge edilirse bu satır bayatlar; D14 Kapsam 5 onun yerini tutar ve bist-only Kabul 8 kalkar.
- (b) **`docs/DERSLER.md` D14:** bist-only dalı (82f5a8f, bu dalda yok) "Eksik yerler (2026-12-14 bulundu; ayrı spec):
  … hâlâ `> 0.4`" satırını ekliyor. D14 önce merge edilirse bu satır "düzeltildi (D14 spec)" olur.
- (c) **Envanter satırları** (yalnız bist-only dalında var; bu dalda `dynamicWinRate` geçen envanter satırı yok): mimari
  "dynamicWinRate kazanma eşiği" ve "M7 apex dynamicWinRate" satırları ile dürüstlük #5'in D14 notu. Bunlar ✅ olur.
  Hangi PR sonra merge edilirse işaretlemeyi o yapar.

**Önerim: PR-A (#20) → D14 → bist-only (rebase).** bist-only rebase'inde şunlar değişir:
- A sınıfı 22'den 20'ye iner (`signal_performance` 14'ten 12'ye; `cron/ai-portfolio:83` ve `cron/apex-portfolio:97` silinmiş
  olur). Toplam 65'ten 63'e iner. Boş geçme alt sınırı (≥ 40) korunur.
- `cron/ai-portfolio` ve `cron/apex-portfolio` (a) kümesinde `scan_cache` okumalarıyla kalır.
- Kabul 8 kalkar. (b) ve (c) uygulanır.
- bist-only spec metnindeki D14 atıfları "D14 merge edildi" diye güncellenir: `:40-42`, `:92-93`, `:223-228` ve `:379`
  bilgi notu.

Ters sıra (bist-only önce) olursa D14 rebase'i şunları yapar: silinen bloklarla birlikte `bistOnly(...)` sarmalarını da
siler, (b) satırını değiştirir, (c) satırlarını ✅ yapar.

## Etkilenen dosyalar
`lib/ai-portfolio-engine.ts` · `app/api/cron/ai-portfolio/route.ts` · `app/api/cron/apex-portfolio/route.ts` · `lib/maintenance.ts`
(yalnız yorum) · `docs/DERSLER.md` (D14 eki) · yeni `lib/__tests__/ai-portfoy-boyut.test.ts` · gerekirse
`bilinen-ihlaller.json` (yalnız azalır) · Açık soru 4 = (i) ise ek olarak `lib/apex-engine.ts` (yalnız yeni sabit).

## Kullanıcının çalıştıracağı SELECT'ler (Supabase SQL Editor, yalnız okuma)
S4/S8 bist-only spec'inden alındı; satır numaraları bu dala göre düzeltildi.
```sql
-- S4 dynamicWinRate penceresi (90 gün): ABD satırı var mı + iki eşikle oran.
--    Not: cron .select('return_7d') sorgusunu range'siz çalıştırıyor; PostgREST max_rows (1000) ile sırasız ilk ≤1000 satırı
--    görüyor. S4 tüm pencereyi sayar. Oran kıyası için fark önemsiz. Cron filtresiz okuduğu için market satırları toplanır.
--    Beklenen: kazanc_04 / n < 0,01.
SELECT market, count(*) FILTER (WHERE return_7d IS NOT NULL) n,
       count(*) FILTER (WHERE return_7d > 0.4) kazanc_04, count(*) FILTER (WHERE return_7d > 0.004) kazanc_0004
FROM signal_performance WHERE evaluated AND entry_time >= now() - interval '90 days' GROUP BY market;
-- S8 Aegis giriş geçmişi (BİRİNCİL kanıt). Giriş yalnız eşik yüzünden atlanmaz: makro > -30 / devre kesici / health.canBuy
--    (ai-portfolio:303), nakit < 3000 (:317), MIN_ENTRY_SCORE (:335), health tavanı + cappedSize < 1000 (:338-339)
--    ve fiyat kapısı (:342) de atlatır. S4 ile birlikte okunur.
SELECT entry_year, entry_week, count(*) FROM ai_portfolio_positions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
SELECT year, week_number, count(*) FILTER (WHERE action='BUY') buy FROM ai_portfolio_decisions GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
SELECT year, week_number, opened_this_week, position_count FROM ai_portfolio_history ORDER BY year DESC, week_number DESC LIMIT 12;
SELECT year, week_number, count(*) picks FROM weekly_picks GROUP BY 1,2 ORDER BY 1 DESC, 2 DESC LIMIT 12;
-- S8-APEX (Açık soru 4 için): APEX bakımda da giriş açıyor mu? Aylık.
SELECT date_trunc('month', entry_date) ay, count(*) FROM apex_portfolio_positions GROUP BY 1 ORDER BY 1 DESC LIMIT 12;
SELECT date_trunc('month', decision_date) ay, count(*) FILTER (WHERE action='BUY') buy
FROM apex_portfolio_decisions GROUP BY 1 ORDER BY 1 DESC LIMIT 12;
```
Ek envanter sorgusu. Betimleyicidir, sicil değildir. Getiri ortalaması bilerek yok:
```sql
-- R2 pozisyon envanteri: is_open bazında sayı ve tarih aralığı (is_open NULL olabilir, ayrı grup çıkar)
SELECT is_open, count(*), min(entry_time), max(entry_time), min(closed_at), max(closed_at)
FROM ai_portfolio_positions GROUP BY 1 ORDER BY 1;
SELECT is_open, count(*), min(entry_time), max(entry_time), min(closed_at), max(closed_at)
FROM apex_portfolio_positions GROUP BY 1 ORDER BY 1;
```

## Kullanıcı kararları (2026-12-15)
Kullanıcı: "senin önerine göre devam edelim". Açık soruların cevapları:
1. **(C)**: bakımda kal, eşik ve Kelly kalkar, yeni giriş `YENI_GIRIS_ACIK = false` ile kapanır.
2. **Hata dönemi serisi gösterilmez**: kapı açılış gününden önceki satırlar ve kapı kapalıyken oluşan düz %0 serisi üç portföyde de performansa girmez. DELETE yok.
3. **`SABIT_POZISYON_PCT = 0.10`.**
4. **(i)**: APEX yeni girişi ayrı sabitle kapanır (`APEX_YENI_GIRIS_ACIK = false`).

**Canlı ölçüm (2026-12-15 ~00:50 UTC, ajan, Supabase MCP, yalnız SELECT):**
- **S4** (90 gün, `evaluated`): yalnız BIST satırı var, n = 63 834.
  - `> 0.4` eşiğiyle kazanan 1 069 (oran **0,0167**); `> 0.004` eşiğiyle 31 043 (oran **0,4863**).
  - ABD satırı yok: ABD satırları 2026-06-26'da bitiyor.
  - Hatalı eşik oranı < 0,25, yani **Kabul 5(c) koşulu sağlanıyor**.
- **S8** (Aegis BIST yeni giriş açıyor mu?):
  - `ai_portfolio_positions` 36. haftadan 50. haftaya kadar her hafta 2–6 giriş; son giriş 2026-12-11.
  - `ai_portfolio_decisions` BUY: 47–50. haftalarda haftada 2, 51. haftada 0.
  - `ai_portfolio_history.opened_this_week`: 0–3.
  - **Bakımda giriş açılıyor. (C) fiilen bir strateji değişikliğidir** (Açık soru 1 notu) ve PR açıklamasına yazılır.
- **S8-APEX:** girişler aylık 3–8 (2026-05 → 2026-12: 8, 4, 7, 6, 8, 5, 4, 3); BUY kararları aynı sayılar.
  **(i) bir strateji değişikliğidir** ve PR açıklamasına yazılır.
- **S8d `weekly_picks`:** her hafta 7 seçim.
- **R2:**
  - Aegis: 31 kapalı (giriş 2026-05-18 → 2026-12-11, son kapanış 2026-12-14), 5 açık (girişler 2026-10-16 → 2026-12-11).
  - APEX: 42 kapalı (son kapanış 2026-12-08), 3 açık (girişler 2026-05-22 → 2026-05-29).
  - `is_open` NULL grubu yok.

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **A, B ya da C?** Önerim: C. C, 1a kararını ("cron'lar sürer") korur ama Aegis'in yeni pozisyon açmasını açıkça kapatır.
   S8'de Aegis girişi yoksa bu, bugünkü fiili durumu koda yazmak demektir. S8'de giriş varsa, ki bu yalnız yedek yol
   (w = 0,62) haftalarında olabilir, C fiilen bir **strateji değişikliğidir**: o haftalarda açılan girişler artık açılmaz.
   Her iki durumda da cron davranışını tanımlamak senin kararın.
2. **Hata dönemi serisi** (borsa müdürü önerisi): AI Portföyleri geri açıldığında, kapı açılış gününden önceki satırlar
   performans grafiğine ya da özetine girmesin mi? Üç portföy:
   - Aegis: `ai_portfolio_history`/`_decisions`
   - APEX: `apex_portfolio_history`/`_decisions`
   - Haftanın Seçimleri: `weekly_picks`. Ayrı history tablosu yok; kapı günü o portföyün (a)-(c)'yi tamamladığı gündür.

   Önerim: girmesin. Kapı kapalıyken oluşan düz %0 serisi de girmesin. Sicil, kapı açılış gününden başlar. Satırlar
   DB'de kalır, DELETE yok.
3. **`SABIT_POZISYON_PCT`:** Önerim: şimdi 0,10 yazılsın (5 pozisyon × %10 = en fazla %50 yatırım). Koddaki yorum:
   "geçici; açılış spec'inde DENEY-DEFTERI satırıyla dondurulur". Değer kapı açılana kadar etkisiz.
4. **APEX yeni girişi** (iki müdür de kararı sana bırakıyor). APEX bakımda, sicilsiz bir Kelly ×1,5 ile (%25 tavan) hafta
   içi her gün yeni pozisyon açabiliyor:
   - (i) Ayrı sabit `APEX_YENI_GIRIS_ACIK = false` ile kapat. Kapsam 7, T3'ün APEX karşılığı ve Kabul 3'ün APEX kısmı
     devreye girer.
   - (ii) Kapsam dışı bırak. Spec bunu açıkça yazar ve madde envantere girer ("APEX bakımda sicilsiz Kelly ile kayıt
     üretiyor").

   Önerim: (i), ayrı sabitle. Gerekçe: Aegis'te kapattığımız kusurlu kayıt APEX'te de aynı biçimde birikiyor (sicilsiz
   boyut, `rule_version` yok, DENEY-DEFTERI satırı yok). Ayrı sabit, iki stratejinin kayıt kapısını ayrı günlerde
   açabilmeyi sağlar. S8-APEX sıfır çıkarsa (i) yine fiili durumu yazar. Sıfırdan büyükse (i) bir strateji değişikliğidir
   ve bu PR açıklamasına yazılır.
