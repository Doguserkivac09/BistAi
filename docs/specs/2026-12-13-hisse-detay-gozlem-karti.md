# Hisse Detay — "AI Sinyal" kartı yerine gözlem kartı
> 2026-12-13 · Durum: TASLAK · İsteyen: kullanıcı (İ1 kararı, envanter öncesi deneme işi)

## Amaç
Hisse detay sayfasının **Genel** sekmesindeki "✦ AI Sinyal" kartı bugün sicilsiz bir karar
gösteriyor (rozet "Güçlü Pozitif/Pozitif/Nötr/Zayıf/Riskli", Güven %, Hedef fiyat, R/R'den
türetilmiş Risk). Kart, borsa bilmeyen kullanıcıya **hüküm yerine gözlem** sunan bir karta
dönüşecek: *ne görülüyor* (hacim, hareket, 52H konumu, ortalamaya göre konum) ve *neye dikkat*
(bilanço yakınlığı, oynaklık, en yakın seviyeler, son geri çekilme). Neden: İ1 — kararı üreten
kuralın (`lib/decision-engine.ts` `computeDecision`) sicili yok; deney defterinde bu alanda
16 hipotezin hiçbiri doğrulanmadı (H11: 118 bin kısa vade sinyali %46 kazanan, net −%0,44;
H12/DENEY-001: confluence KILL).

## Bugün nasıl çalışıyor (dosya:satır)
- `components/new/HisseDetayScreen.tsx:274-283` — ekran açılınca `/api/hisse-analiz?symbol=…&timeframe=1d` çağrılır.
- `HisseDetayScreen.tsx:489-496` — `decisionTr` ('Güçlü Al'…'Güçlü Sat') `NEUTRAL_AI` ile "Güçlü Pozitif/Pozitif/Nötr/Zayıf/Riskli"ye yeniden adlandırılır. **Yeniden adlandırma hükmü kaldırmaz** (İ1: "hüküm gibi sunulan skor" da kapsamda).
- `HisseDetayScreen.tsx:571-635` (`aiCard`) — rozet + Güven (`analiz.confidence`) + Hedef (`priceTargets.target1.price`, yeşil) + Risk (`riskLabel`, `:414-420`, yalnız R/R'den türetilir) + masaüstünde `analiz.explanation` (LLM metni) + "Skor v2 · katmanlar" (rejim kapısı postürü, temel veto, sektör duyarlılığı puanı).
- `app/api/hisse-analiz/route.ts:363-401` — `computeDecision` + `computePriceTargets` + `generateCompositeExplanation` (Claude Haiku). LLM talimatı `lib/claude.ts:69-75` "son cümle özet kararı açıklar… güven seviyesini belirt" diyor (İ6 ihlali; ayrıca girdiye `Kompozit karar: ${decision}` veriliyor, `lib/claude.ts:163`).
- Aynı ekranda `analiz` ayrıca başlıkta (`:368-369` fiyat/değişim, `:995` şirket adı) ve istatistik kartında (`:484-485` "90G Yüksek/Düşük") kullanılıyor. **Etiket hatası:** route bu değerleri `fetchOHLCV(symbol, 252)` (= Yahoo `range=1y`, `lib/yahoo.ts:105-111`) mumlarından hesaplıyor (`route.ts:258-259` (`high90d`/`low90d`)) → gösterilen değer 90 gün değil ~1 yıllık yüksek/düşük (İ2).

## Kapsam / Kapsam dışı
**Kapsam**
1. `aiCard` kaldırılır, yerine **gözlem kartı** gelir (aynı yerde: masaüstü sağ ray en üstte, mobil grafiğin altında).
2. Gözlemleri üreten **saf fonksiyon** `lib/hisse-gozlem.ts` + birim testi (bugun-ozet deseni; çıktıda hüküm alanı yok, teste kilitli).
3. Kartta kaldırılanlar: karar rozeti, `NEUTRAL_AI` haritası, Güven, Hedef, R/R tabanlı Risk, `explanation` (LLM metni), "Skor v2 · katmanlar" bloğu, "✦ AI" etiketi ve `ie-glass-ai` stili (kart kural tabanlı → İ6 gereği AI diye sunulmaz).
4. **Önerim:** bu ekran `/api/hisse-analiz` çağrısını tamamen bırakır. Kartın verisi zaten ekranda olan kaynaklardan gelir; başlık ve istatistikler şöyle beslenir:
   - fiyat/değişim → `/api/ohlcv` yanıtındaki `currentPrice`/`changePercent` (bugün `fetchRangeCandles` bunları atıyor, `:86-97`; dönüş tipi genişletilir),
   - şirket adı → `/api/fundamentals/[sembol]` `shortName`,
   - "90G Yüksek/Düşük" → **"52H Yüksek/Düşük"** = `fund.week52High/week52Low` (İ2 etiket hatası düzelir).
   Kazanç: görünmeyen bir karar için her sayfa açılışında LLM + sektör fan-out çalışmaz.
   (Gelişmiş modda `GelismisAiAnaliz` → `/api/hisse-ai-analiz` route'u `/api/hisse-analiz`'i sunucu tarafında kendisi çağırıyor, `app/api/hisse-ai-analiz/route.ts:81` — etkilenmez.)

**Kapsam dışı** (her biri ayrı envanter maddesi / spec)
- `/api/hisse-analiz` route'u ve `HisseAnalizResponse` şeması **değişmez** — başka tüketicileri var: `app/hisse/[sembol]/HisseDetailClient.tsx:469`, `components/HisseAIYorum.tsx`, `components/TradeTargetsCard.tsx`, `app/api/hisse-ai-analiz/route.ts`.
- `lib/claude.ts` `SYSTEM_PROMPT_V2` (İ6) düzeltmesi — eski hisse detay da kullanıyor.
- Teknik sekmesindeki MTF tablosu AL/SAT eşlemesi (`HisseDetayScreen.tsx:842-846`, ilke testindeki 6 ihlal) ve `computeStockScore` teknik verdict'i.
- "✦ Gelişmiş" anahtarındaki "kompozit karar" alt yazısı (`:1082-1083`) ve `GelismisAiAnaliz` / `lib/hisse-ai-analiz.ts` içeriği.
- "En güvenilir sinyal" kartı (`:637-653`) — bkz. Açık soru 2.
- Haber/KAP olay riski gözlemi: route içinde `catalystCtx.eventRisk` var ama yanıtta yalnız faktör puanı dönüyor (metin yok); ayrıca `news-catalyst` yalnız top-70 fırsat sembolünü kapsıyor (kısmi kapsam). Haberler sekmesi zaten var.

## Veri kaynakları
| Alan | Kaynak (route/fonksiyon/tablo) | Var mı? | Kanıt |
|---|---|---|---|
| 120 günlük günlük mum (OHLCV) | `/api/ohlcv?days=120` → `signalCandles` | Var | `HisseDetayScreen.tsx:256-261`, `:93-96`; `app/api/ohlcv/route.ts:68-71` |
| Son mum tarihi (İ2) | `OHLCVCandle.date` | Var | `types/index.ts:7` |
| Güncel fiyat / günlük değişim % | `/api/ohlcv` yanıtı `currentPrice`, `changePercent` | Var (ekran şu an atıyor) | `app/api/ohlcv/route.ts:71`; `HisseDetayScreen.tsx:90-96` |
| Hacim katı (son ÷ önceki 5 gün ort.) | `signalCandles`'tan hesap (route'taki `relVol5` formülünün aynısı) | Var (türetilir) | `app/api/hisse-analiz/route.ts:354-360` |
| Gözlem eşikleri (hacim katı 2,5 · sert hareket %7 · tavana yakın %9,5 · hacimli düşüş −%4 & 1,5×) | `ESIK` sabiti — **yeniden tanımlanmaz, import edilir** (M1) | Var | `lib/bugun-ozet.ts:53-60` |
| Veri hatası sınırı (\|değişim\| > %25 → gözleme girmez) | `gecerliDegisim` / `MAX_GUNLUK_DEGISIM` | Var | `lib/bugun-ozet.ts:46-50` (DERSLER D7) |
| 52H yüksek / düşük | `/api/fundamentals/[sembol]` → `week52High`, `week52Low` | Var | `lib/yahoo-fundamentals.ts:169-170` |
| Şirket adı | `/api/fundamentals/[sembol]` → `shortName` | Var | `lib/yahoo-fundamentals.ts:59,159` |
| Sonraki bilanço tarihi | `/api/fundamentals/[sembol]` → `nextEarningsTimestamp` (saniye) | Var — **BIST'te çoğunlukla tahmini** | `lib/yahoo-fundamentals.ts:107,147-154`; tahmin notu `lib/bugun-ozet.ts:247-250` |
| En yakın destek / direnç | `calculateSRLevels(signalCandles)` (90 mum pivot) — ekranda `srT` olarak zaten hesaplı | Var | `lib/support-resistance.ts:74-78`; `HisseDetayScreen.tsx:463` |
| 20 günlük üssel ortalama | `calculateEMA` | Var | `lib/indicators.ts:9` (ekrandaki yerel `computeEMA` `:100` kopyası yerine bu kullanılır) |
| Oynaklık (20g ve 120g günlük getiri std) | `signalCandles` kapanışlarından hesap | Var (türetilir) | — |
| Son 20 günde zirveden en büyük geri çekilme | `signalCandles`'tan hesap | Var (türetilir) | — |
| KAP / haber olay riski metni | `/api/hisse-analiz` yanıtı | **YOK** (yalnız `factors.kapEvent` puanı) | `route.ts:68-96` şemada alan yok → kapsam dışı |
| Karar / güven / hedef | `computeDecision`, `computePriceTargets` | Var ama **sicili YOK** | `lib/sicil.ts` `SICIL_DEFTERI` yalnız `fon-sert-dusus` içeriyor → gösterilmez |

Yeni kaynak, tablo, migration, cron **gerekmez**.

## İlke riskleri
- **İ1 (sicil):** `SICIL_DEFTERI`'nde kısa vade hisse kararı için kayıt yok → karar rozeti, güven, hedef, R/R tabanlı risk etiketi kaldırılır. Rozeti yeni adla ("Pozitif", "Olumlu görünüm", renk kodlu nokta vb.) geri getirmek de yasak. Gözlemler İ1'in kendi ✅ örneğiyle aynı türden ("Hacim 5 günlük ortalamanın 2,1 katı · bilanço 4 gün sonra").
- **İ1 (gizli hüküm):** "Neye dikkat" başlığı tahmin iddiası taşımamalı. Bu kartta yalnız **olgu** satırları olur (tarih, oran, uzaklık). H15'teki (DENEY-003 B) "hacim sürprizi sonrası zayıflık" bulgusu `SICIL_DEFTERI`'nde `risk-uyarisi` olarak kayıtlı değil → "yüksek hacim, düşüş riski" gibi yorum **eklenmez**.
- **İ2 (kaynak/tarih):** kart altında tek satır: "Kaynak: Yahoo Finance günlük mum · son mum <gün ay>". Son mum, bugünden 4 takvim gününden eskiyse satır "bayat" etiketi alır.
- **İ3 (tahmini veri):** bilanço satırı her zaman "tahmini tarih" ibaresini taşır (Yahoo BIST tarihleri tahmini). Bir girdi yoksa o satır **gösterilmez**; 0 ya da "—" ile doldurulmaz. 20'den az mum varsa kart yalnız "Gözlem için yeterli fiyat verisi yok" der.
- **İ4 (risk görünürlüğü):** "Ne görülüyor" ve "Neye dikkat" bölümleri aynı yazı boyutu ve ağırlıkta; birine büyük renkli rakam verilmez. Kart getiri/potansiyel göstermez (hedef kalktığı için).
- **İ5 (dil):** metinler `YASAK_KALIPLAR`'a takılmaz; "fırsat", "hedef", "potansiyel", "alım bölgesi", "güçlü" kullanılmaz.
- **İ6 (AI etiketi):** kart kural tabanlı → "✦ AI" yok, LLM metni yok.
- **İ7:** kartın en altında sabit not: "Bu kart hüküm vermez; gözlemler tek başına yön göstermez."
- **İ8:** `YasalFeragat` ekranda zaten var (`:1099`), korunur — kartın dürüstlüğünü tek başına sağlamaz.
- **İ9:** performans/edge iddiası yok → istatistik denetçisi gerekmez (Açık soru 2'deki kart hariç).

## Gözlem kuralları (saf fonksiyonun tanımı)
`buildHisseGozlem(input, now = new Date()): HisseGozlemOzet`

Girdi: `candles: OHLCVCandle[]` (günlük, eskiden yeniye), `changePercent: number | null`,
`week52High/week52Low: number | null`, `nextEarningsTs: number | null` (saniye).
Çıktı: `{ yeterliVeri: boolean; gorulen: HisseGozlem[]; dikkat: HisseGozlem[]; sonMumTarihi: string | null; bayat: boolean }`,
`HisseGozlem = { tur: string; metin: string; tahmini?: boolean }`.
**Çıktıda `verdict`, `score`, `action`, `signal`, `rating`, `confidence`, `target` alanı yoktur** (teste kilitli).

Sayılar Türkçe biçimde (virgül ondalık, 1 basamak); yüzdeler `%x,y`.

**Ne görülüyor** (en fazla 4 satır, sırayla; eşiği geçmeyen satır üretilmez):
1. Hacim — katı ≥ `ESIK.hacimKati`: "Son 5 günün ortalamasının {k} katı hacim".
2. Hareket — `gecerliDegisim(chg)` ve chg ≥ `ESIK.tavanYakin`: "Günlük fiyat sınırına (tavan) yakın"; chg ≥ `ESIK.sertYukselis`: "Gün içinde %{chg} yükseldi"; chg ≤ −`ESIK.sertYukselis`: "Gün içinde %{|chg|} düştü".
3. 52H — kapanış 52H yükseğin %2'si içinde: "52 haftanın en yüksek seviyesine %{d} uzaklıkta"; 52H düşüğün %2'si içinde: "52 haftanın en düşük seviyesine %{d} uzaklıkta".
4. Ortalama — **her zaman** (taban satır): "Fiyat 20 günlük ortalamanın %{d} üstünde/altında".

**Neye dikkat** (en fazla 4 satır):
1. Bilanço — tarih bugünden 0-30 gün içinde: "Bilanço {N} gün sonra ({gün ay}) · tahmini tarih" (`tahmini: true`).
2. Hacimli düşüş — chg ≤ `ESIK.hacimliDusus` ve hacim katı ≥ `ESIK.hacimliDususKat`: "Ortalamanın üzerinde hacimle geri çekiliyor".
3. Oynaklık — **her zaman**: "Son 20 günde günlük ortalama ±%{s20} oynadı"; s20 / s120 ≥ 1,5 ise sonuna " (son 120 günün {r} katı)" eklenir.
4. Seviyeler — en yakın destek/direnç varsa: "En yakın direnç {fiyat} (%{d} yukarıda) · destek {fiyat} (%{d} aşağıda)" — yalnız biri varsa yalnız o. Metin "hedef" demez.
5. Geri çekilme — son 20 günün en yüksek kapanışından bugüne düşüş ≥ %5 ise: "Son 20 günün zirvesinden %{d} geride" (yer varsa; 4 satır sınırı 1→5 sırasıyla doldurulur).

Hiçbir eşik geçilmediğinde de kart boş kalmaz: taban satırlar (ortalama, oynaklık, seviyeler) görünür ve "Ne görülüyor" üstünde "Bugün olağan dışı bir hareket görünmüyor" yazar.

Eşikler `ESIK`'ten gelenler dışında (52H %2, bilanço 30 gün, oynaklık 1,5×, geri çekilme %5) **gözlem eşiğidir, ölçülmüş bir sinyal değildir**; dosya başında bu söylenir ve yorumda değiştirilebilir sabitler olarak durur.

## Güvenlik yüzeyi (route → yetki sınıfı)
Yeni veya değişen route **yok**. Kullanılan route'lar mevcut sınıflarında kalır:
`/api/ohlcv` → herkese açık okuma (rate limit 400/dk) · `/api/fundamentals/[sembol]` → herkese açık okuma (24 sa CDN cache, sembol `[^A-Z0-9]` temizliği var).
Önerim 4 uygulanırsa bu ekran `/api/hisse-analiz`'i (herkese açık, LLM maliyetli) artık çağırmaz → maliyetli yüzeyin trafiği azalır; route'un kendisi değişmez.

## Kabul ölçütleri
1. **Birim test** `lib/__tests__/hisse-gozlem.test.ts` (node:test, `npm test`):
   a. 25 mum, son hacim önceki 5'in ortalamasının 3 katı → `gorulen`'de metni "3,0 katı hacim" içeren satır var.
   b. Aynı veri, hacim 2 katı → hacim satırı yok.
   c. `changePercent = 9,8` → "tavan" satırı; `changePercent = 400` (veri hatası) → hareket satırı yok.
   d. `nextEarningsTs` = şimdi + 4 gün → `dikkat`'te "Bilanço 4 gün sonra" ve `tahmini: true`; şimdi + 40 gün veya `null` → bilanço satırı yok.
   e. `changePercent = −5`, hacim 2× → "hacimle geri çekiliyor" satırı.
   f. 15 mum → `yeterliVeri: false`, `gorulen` ve `dikkat` boş.
   g. Son mum tarihi `now`'dan 6 gün önce → `bayat: true`; 1 gün önce → `false`.
   h. Hiçbir çıktı nesnesinde `verdict|score|action|signal|rating|confidence|target` anahtarı yok; hiçbir `metin` `YASAK_KALIPLAR`'a, ayrıca /\b(AL|SAT|TUT|hedef|fırsat|potansiyel)\b/i'ye uymaz.
   i. `gorulen.length ≤ 4`, `dikkat.length ≤ 4`; 20 sabit kapanışlı (değişimsiz) seride "Ortalama" ve "Oynaklık" taban satırları yine üretilir.
2. **Kart görünümü** (dev sunucu, ör. `/hisse/THYAO`, açık ve koyu tema, mobil 390px + masaüstü):
   a. Kartta "Güven", "Hedef", "Risk" başlıkları, karar rozeti, "✦ AI" ve "Skor v2" bloğu **yok**.
   b. Başlık "Ne görülüyor" + alt başlık "hüküm değil, gözlem"; iki bölüm ("Ne görülüyor", "Neye dikkat") aynı yazı boyutunda.
   c. Altta "Kaynak: Yahoo Finance günlük mum · son mum …" ve "Bu kart hüküm vermez; gözlemler tek başına yön göstermez." satırları görünür.
   d. Network sekmesinde sayfa açılışında `/api/hisse-analiz` isteği **yok** (Önerim 4 kabul edilirse); başlıktaki fiyat, değişim % ve şirket adı yine dolu.
   e. İstatistik kartında "90G Yüksek/Düşük" yerine "52H Yüksek/Düşük" görünür ve değerleri `/api/fundamentals` `week52High/Low` ile aynıdır.
   f. Konsol hatasız; Gelişmiş moda geçince `GelismisAiAnaliz` önceki gibi yüklenir.
3. **Kod araması:** `grep -nE "NEUTRAL_AI|riskLabel|aiRating|aiColor|target1|explanation|ie-glass-ai" components/new/HisseDetayScreen.tsx` boş döner.
4. **İlke testi:** `npm test` yeşil; `lib/__tests__/fixtures/bilinen-ihlaller.json`'da `components/new/HisseDetayScreen.tsx` 7 → **6**'ya indirilir (yalnız `:490` `'TUT'` kalkar; kalan 6 MTF tablosu, kapsam dışı). Taban yalnız küçülür.
5. `npx tsc --noEmit` ve `npm run build` temiz.

## Etkilenen dosyalar
- `lib/hisse-gozlem.ts` — **yeni** (saf; `ESIK`, `gecerliDegisim` `lib/bugun-ozet.ts`'ten, `calculateEMA` `lib/indicators.ts`'ten, `calculateSRLevels` `lib/support-resistance.ts`'ten import). ~150 satır hedef (M3).
- `lib/__tests__/hisse-gozlem.test.ts` — **yeni**.
- `components/new/HisseDetayScreen.tsx` — `aiCard`, `NEUTRAL_AI`, `riskLabel` silinir; gözlem kartı eklenir; (Önerim 4) `/api/hisse-analiz` fetch'i ve `HisseAnalizResponse` importu kalkar, `fetchRangeCandles` `currentPrice/changePercent` döndürür, başlık `fund.shortName`, istatistik kartı 52H. Dosya 1.112 satır (M3 "bölünmeli"): gözlem kartı **ayrı bileşen** olarak `components/new/hisse/GozlemKarti.tsx`'e konur, ekran dosyası büyümez.
- `lib/__tests__/fixtures/bilinen-ihlaller.json` — HisseDetayScreen 7 → 6.
- `CLAUDE.md` — Hisse Detay satırına durum notu (görev tamamlama kuralı).

## Açık sorular (yalnız kullanıcının cevaplayabileceği)
1. **Teknik desen adları kartta görünsün mü?** Ekran `detectAllSignals` ile desenleri zaten buluyor (`:423-426`). Desen adlarının çoğu yön çağrışımı taşıyor (ör. "Altın Kesişim") ve bu sinyallerin sicili yok (H11). **Önerim:** bu kartta gösterilmesin; Teknik sekmesinde zaten var.
2. **"En güvenilir sinyal" kartı (`:637-653`) bu işe dahil edilsin mi?** Kart 7 günlük kazanma oranını **n ≥ 10** ile, kontrol grubu ve komisyon kıyası olmadan gösteriyor (İ1 n ≥ 30 eşiğinin altında, D27, D29; handoff örneği "%93, 27 sinyal"). **Önerim:** evet, aynı işte kaldırılsın. Kalırsa `bistai-istatistik-denetcisi` ölçümü gerekir.
3. **Önerim 4 (bu ekranın `/api/hisse-analiz`'i hiç çağırmaması) uygun mu?** Hayır denirse kart yine gözlem gösterir ama route her açılışta karar + LLM metni üretmeye devam eder (görünmez maliyet).

---

## Müdür görüşleri ve denetçi sonuçları (spec aşaması, 2026-12-13)

> Ajan sisteminin ilk deneme koşusu. Henüz kod yok; spec **DÜZELT** durumunda — aşağıdaki
> maddeler spec metnine işlenip kullanıcı onayı alınmadan geliştirmeye geçilmez.

| Ajan | Sonuç |
|---|---|
| bistai-borsa-muduru | **KARAR: DÜZELT** — yön doğru; 5 önemli BIST/veri tuzağı |
| bistai-yazilim-muduru | **KARAR: DÜZELT** — uygulanabilir (~500-600 satır, tek PR); 3 önemli düzeltme |
| bistai-durustluk-denetcisi | ENGELLEYİCİ — spec'in kaçırdığı, aynı ekranda kalan sicilsiz "GÜÇLÜ AL" (Temel sekmesi) |
| bistai-veri-denetcisi | ENGELLEYİCİ — US kapsamı + 52H kaynağı (D2/D8) |
| bistai-mimari-denetcisi | DÜZELTME GEREKLİ — kural/metin kopyası, relVol5'in 7. kopyası |
| bistai-istatistik-denetcisi | DÜZELTME GEREKLİ — kart kaldırma doğru; kaynak route'ta iki ENGELLEYİCİ hata |
| bistai-guvenlik-denetcisi | Atlandı — spec yeni route/auth/env/DB getirmiyor; `/api/ohlcv`'ye alan eklenirse geliştirme sonrası kısa bakış |

### Spec'e işlenecek düzeltmeler (iki müdürün ortak listesi)

1. **US kapsamı.** Girdiye `market: 'BIST' | 'US'`. Tavan satırı ve `MAX_GUNLUK_DEGISIM` yalnız BIST'te;
   US'te ≥%7 "yükseldi" satırına düşer. US için test. (borsa + yazılım + veri + mimari + dürüstlük)
2. **Şirket adı / Önerim 4.** `/api/fundamentals` her sembole `.IS` ekliyor → US'te `fund` null.
   `/api/ohlcv` yanıtına `shortName` eklensin (fetchOHLCV/US zaten döndürüyor); başlık
   `ohlcv.shortName ?? fund?.shortName ?? sembol`. Fiyat, değişim ve ad aynı ('signal') çağrıdan;
   meta yoksa son iki kapanıştan türetme korunur.
3. **52H.** Kapanış 52H yükseğinin üstündeyse negatif uzaklık yazılmaz: "52 haftanın en yüksek
   seviyesinde" (Bugün ile aynı metin, `ESIK.zirveYakin` ile aynı eşik ya da farkın gerekçesi).
   Değer: `max(fund.week52High, mumların en yükseği)` (düşük için simetriği). US'te veri yoksa satır gizli.
   *Kullanıcı kararı:* veri denetçisi bunun yerine 52H'nin 252 mumdan hesaplanmasını (tek kaynak, ek bir
   Yahoo çağrısı) öneriyor; müdürler kıstırmayı (ek istek yok) yeterli buluyor.
4. **Likidite tabanı.** `MIN_TL_HACIM` de import edilsin; 20 günlük ortalama TL hacim tabanın altındaysa
   "Neye dikkat"in ilk satırı "Düşük işlem hacmi: günlük ortalama ~X TL"; hacim/hareket satırları bastırılır.
5. **Seri kapısı (D7).** 120 mumda |günlük değişim| > `MAX_GUNLUK_DEGISIM` varsa türetilmiş satırlar
   üretilmez: "Fiyat serisinde düzeltilmemiş bölünme/bedelsiz şüphesi — türetilmiş gözlemler gösterilmiyor".
6. **"En güvenilir sinyal" kartı aynı işte kalkar** (açık soru 2 → zorunlu). İstatistik denetçisi:
   kaynak `/api/signal-stats` market filtresiz, 1000 satır tavanında kesiliyor, `cutoff` ölü,
   n<20'de `win_rate ?? 0` ile "%0" gösteriyor, düşüş sinyallerinde getiri iki kez çevriliyor (D1, `lib/edge-engine.ts:33-48`),
   en yüksek oranı seçmek seçim yanlılığı. `winRateMap` ve signal-stats fetch'i kalkar; `detectedSignals` (teknikScore) kalır.
7. **Oynaklık.** Metin ile hesap uyuşmuyor: ya ortalama mutlak günlük değişim hesaplansın ya da metin
   "günlük oynaklık (standart sapma)". Getiriler ondalık, ×100 yalnız biçimlendiricide. s120 için en az
   ~121 kapanış; std=0'da NaN yok (oran eklenmez). Etiket "son 6 ay" (days=120 → Yahoo 6mo ≈ 125 mum).
8. **Kopya mantık (M1).** Kurallar ve cümleler `lib/bugun-ozet.ts`'ten tek bir gözlem çekirdeği olarak
   dışa açılsın (`satirGozlemleri`), `relVol5` tek saf fonksiyon; `bugun-ozet.test.ts` yeşil kalır.
   Ekrandaki `computeEMA` → `calculateEMA`.
9. **Kabul 1h regex'i.** `toLocaleLowerCase('tr')`; `(?<!\p{L})(al|sat|tut)(?!\p{L})` ve
   `/(hedef|fırsat|potansiyel|güçlü|alım bölgesi)/u` ayrı; `YASAK_KALIPLAR` `/g` bayraklı → `match` kullanılsın.
10. **Durumlar ve metin.** Yükleniyor / hata / az veri ayrı (yeni boş `catch` yok). Bilanço 0 gün → "bugün",
    gün farkı Europe/Istanbul. Seans sürüyorsa "gün içi · gecikmeli". "Bayat" eşiği bayramda yanlış alarm
    verir (takvim `TR_HOLIDAYS_2026` hatalı) → son mum tarihi her zaman yazılır, eşik bilinçli kaba karar.
    "Destek/direnç" yerine "son 90 günde fiyatın döndüğü seviyeler"; direnç mesafesi yeşil değil;
    destek yoksa "belirgin destek yok". Tavan metni "(çoğu payda %10)".
11. **Bilinen sınır.** Temettü hak kullanım günü sahte düşüş gösterebilir (Yahoo chart temettü düzeltmesi
    yok); bu işte çözülmez.
12. **Gerekçe düzeltmesi.** "Her sayfa açılışında LLM" abartılı (route 1 sa önbellek + rate limit var);
    gerçek kazanç soğuk istekte Yahoo + Supabase + LLM. Haberler sekmesi açılınca `HisseDetailClient`
    `/api/hisse-analiz`'i yine çağırıyor → `effectiveTab !== 'haberler'` koruması (tek satır) bu işe alınabilir.

### Envantere giden yan bulgular

- Temel sekmesi `invScore.ratingLabel.toUpperCase()` → "GÜÇLÜ AL" (İ1, sicilsiz) + AI etiketsiz `summary` (İ6).
  İlke testi bunu yakalamıyordu; tarama genişletildi (taban 75 → 142).
- "İşlem baskısı %X alıcı" çubuğu mum renginden yaklaşık; veri yokken %50/%50 (İ3).
- `lib/edge-engine.ts` D1 çift çevirme + `/api/signal-stats` D2 (eski hisse detay da tüketiyor).
- Teknik sekmesi "ÇOK GÜÇLÜ" skor, MTF Pozitif/Zayıf, "kompozit karar", "sektöre göre ucuz" rozeti.
- `HisseDetailClient` teknik/analiz/temel dalları (~620 satır) + `HisseAIYorum` + `TradeTargetsCard` fiilen ölü.
- `relVol5` 6 kopya, EMA 4 uygulama; `/api/fundamentals` US'te `.IS` hatası; `/api/ohlcv` hata da 200 döner.

### Yeni ders adayları (DERSLER.md'ye kullanıcı onayıyla)

- **Fetch parametresi pencere sözü değildir:** `fetchOHLCV(s, days)` `days`'i Yahoo `range`'ine yuvarlar,
  kesmez (252→~250, 120→~125); etiket gelen mumların gerçek aralığından türetilmeli.
- **Sabit kodlu takvim yıl dönünce bayatlar:** `TR_HOLIDAYS_2026` hatalı/eksik, 2027 yok.

### Sonraki işlerle bağ (2026-12-14)

- `docs/specs/2026-12-14-bist-only-okuyucular.md` `lib/__tests__/market-filter-kapsam.test.ts`'i ekliyor; test
  `signal-stats` dahil zorunlu dosya listesi ve taranan eşleşme alt sınırı (≥40) taşıyor. Bu iş `/api/signal-stats` fetch'ini
  ya da route'u kaldırırsa veya `signal_performance` okuyucu sayısını değiştirirse **`market-filter-kapsam` testindeki dosya
  listesini (ve gerekiyorsa alt sınırı) güncelle**; yeni bir `signal_performance`/`scan_cache` okuması eklenirse `bistOnly()` ile sarılır.
