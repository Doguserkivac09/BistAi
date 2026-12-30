# Dürüstlük envanteri — 2026-12 (pilot)

> Kaynak: `bistai-durustluk-denetcisi` pilot koşusu (2026-12-13) + Görev 8 spec denetimlerinin yan bulguları,
> ana oturum doğrulamasıyla. Salt okuma; düzeltme yok. Ölçüt: `docs/ILKELER.md` İ1–İ8 (+D29).
> Tek yetki kaynağı `lib/sicil.ts` → `SICIL_DEFTERI`: **hiç `tur:'karar'` kaydı yok** (tek kayıt
> `fon-sert-dusus`, risk uyarısı). Bu yüzden alım/satım yönlü her hüküm, hüküm gibi sunulan skor,
> "hedef" ve "giriş" gösterimi İ1 ENGELLEYİCİ'dir.
>
> **Ana oturum kontrolleri:** `components/LandingPage.tsx:42` `MOCK_SIGNALS` sabit dizisi `:869`'da
> "Şu an aktif olan sinyaller" (`:851`) başlığıyla gösteriliyor · `lib/claude.ts` `SYSTEM_PROMPT_V2`
> "son cümle özet kararı" istiyor · `PiyasaScreen.tsx:467` "CDS 5Y" etiketi · `lib/investment-score.ts:477-483`
> `'Güçlü Al'…'Güçlü Sat'` → Temel sekmesinde `toUpperCase()` (ilke testi bunu yakalamıyordu; Görev 8'de
> tarama genişletildi, taban 75 → 142 ihlal / 17 dosya; son incelemede karışık harf, bileşik etiket ve İngilizce BUY/SELL de eklendi → 268 / 42; ilk 142 tek tek, yeni eşleşmeler örneklemle doğrulandı — `lib/yahoo-fundamentals.ts` 2 yanlış pozitif tabanda).

## En önemli 10 bulgu

1. **Landing sayfası uydurma sinyalleri "canlı" diye gösteriyor** _(✅ TAMAMLANDI 2026-12-13, D-1 (c): dosya silindi; iki müdür ONAY)_ _(düzeltme 2026-12-13: yüzey 2026-09-09'dan, `2a256af`, beri erişilemez — `middleware.ts:39-41` `/`→`/giris`; zarar potansiyel, uydurma veri pakette duruyor)_ — `LandingPage.tsx:42-48` sabit `MOCK_SIGNALS` (AL/SAT, "Bt %71 · 14 sinyal", güven %78) `:844-852`'de "Canlı Önizleme · gerçek zamanlı · Şu an aktif olan sinyaller" başlığıyla. İ3 + İ1 + D29 + İ5. Ayrıca `:53-57` "295 hisse" (evren 619), "7/24 Canlı Analiz" (günde 3 tarama).
2. **Hisse Detay "✦ AI Sinyal" kartı** — `HisseDetayScreen.tsx:489-494` AL/SAT'ı "Pozitif/Zayıf/Riskli" diye yeniden adlandırıyor; `:575-591` "✦ AI" + Güven % + büyük yeşil Hedef, risk küçük (İ4). Kaynak AI değil, `lib/decision-engine.ts` (`hisse-analiz/route.ts:363,405`); kayıt yok. (Gözlem kartı spec'i: `docs/specs/2026-12-13-hisse-detay-gozlem-karti.md`.)
3. **Temel sekmesi "GÜÇLÜ AL"** — `HisseDetayScreen.tsx:876` `invScore.ratingLabel.toUpperCase()`; AI ile yazılan `summary` (:881) etiketsiz (İ6). (Görev 8 dürüstlük denetimi.)
4. **"En güvenilir sinyal %X" rozeti hatalı veriden** — `HisseDetayScreen.tsx:422-439,636-652` ← `api/signal-stats/route.ts:30-36` ← `lib/edge-engine.ts:33-47`: düşüş sinyalleri ters sayılıyor (D1 çift çevirme hâlâ burada), `cutoff` ölü, market yok, 1000 satır tavanı, n<20'de "%0", kontrol/GA yok, en yüksek oranı seçmek seçim yanlılığı.
5. **Kural tabanlı çıktılar "AI" diye (İ6), geniş** — "AI Portföyleri ✦ / haftalık AI kararları" (`AiPortfoyleriScreen.tsx:138,187,213,291`, `AppShell.tsx:40`, `BugunScreen.tsx:574`; motorlarda LLM yok); Tarama "AI skoru" (`TaramaScreen.tsx:154,239,267`); "✦ Sektör yorumu" (`PiyasaScreen.tsx:364`, `SektorDetayScreen.tsx:164`); "✦ AI Portföy notu" (`PortfoyumScreen.tsx:170-175,317`), "✦ Sinyal özeti" (`PortfolyoHubScreen.tsx:417`) şablon metin; Giriş/Kayıt "Kişiselleştirilmiş AI sinyalleri". Tersine: LLM ile yazılan smart-signal özeti (`PortfolyoHubScreen.tsx:404`) etiketsiz.
6. **CDS proxy'si "CDS 5Y" diye etiketsiz** — `PiyasaScreen.tsx:465-467` ← `lib/turkey-macro.ts:350-414` (USD/TRY oynaklığı ×1500, alt sınır 280, hata → sabit 290). İ3'ün ❌ örneğinin birebir aynısı. TCMB faizi/enflasyon sabit yedeğe düşebiliyor (`:240`, `:272`, `:344`), kaynak rozeti yok. 🔵 KISMİ (2026-12-27, K1 Faz 1c, dal `claude/tasarim-k1c`): Piyasa › Emtia'da CDS kutucuğu sabit "veri yok · ücretsiz kaynak yok" (proxy değeri okunmaz); sabit yedek değerler (faiz/enflasyon/CDS) "veri yok" olarak gösterilir; faiz ve enflasyonda kaynak + alınma anı (`lib/piyasa/turkiye-gosterge.ts`). CDS proxy'si Piyasa ekranında gizlendi (2026-12-27, borsa müdürü kararı); makro skor (`lib/macro-score.ts` %20 ağırlık) hâlâ proxy'yi okuyor — öncelik yükseltildi. Kalan: diğer tüketiciler (makro skor, AI bağlamı) yedek/proxy değeri hâlâ okuyor; proxy'nin 280 tabanı ve ×1500 çarpanı keyfî (kalibrasyon yok).
7. **Eski ama erişilebilir hüküm ekranları** — `/emtia-endeks` AL/TUT/SAT; `/dashboard` "Günün Seçimi AL" + hedef; `SecimiKart` Potansiyel/Hedef/Stop, "en güçlü fırsatı"; `YukselisAdaylari` "yükselme potansiyeli yüksek… Patlama".
8. **Telegram eski sinyal üreticisi canlı** — `api/signals/latest` bakım bayrağına bağlı değil: "Güçlü AL sinyali — pozisyon açılabilir" (:187), "Fırsatçılar not alsın" (:140), "🚀 KRİTİK YÜKSELİŞ" (:284), "Güven Skoru" (:357). Make.com güncellenmediyse gruba gidiyor olabilir.
9. **İ6 listesi eksik, talimatlar karar istiyor** — listede olmayan 9 LLM yolu (`cron/bulten`, `ekonomi-takvimi`, `explain`, `investment-score`, `kap/summarize`, `sectors/ai-summary`, `simulasyon`, `tarama/ai-summary`, `ters-portfolyo`); `lib/claude.ts:66-73` karar cümlesi + güven istiyor; `ters-portfolyo:176-195` "Kaçırılan Fırsatlar · Spesifik hisse adı öner"; `simulasyon:231-232` "🎯 Aksiyon Noktaları"; `cron/gunun-secimi:112-126` modele AL + Giriş/Stop/Hedef; `bulten:238`, `chat:75` "aksiyon odaklı".
10. **Küçük örneklemli, bağlamsız oranlar (D29/İ2) ve sicil kurulamayan kaynaklar** — Haftanın Seçimleri 1 haftayla "%X BIST'i geçti" (son 8 hafta, dönem yazmıyor); Yükseliş Adayları n=1'de %100; AI portföyleri n'siz "Win rate", başlangıç/kıyas yok, sabit "Düşük risk". `gunun-secimi` ve `haftanin-secimi-uzun` `ai_cache`'te tek satırın üzerine yazıyor → hiçbir zaman sicil olamaz.

## Yüzey tablosu

Öncelik: **yüksek** = İ1 ENGELLEYİCİ veya uydurma veri · **orta** = İ2/İ3/İ6 yanıltma · **düşük** = dil/tutarlılık.

### A. Yeni tasarım (AppShell)

| Yüzey | İhlal (dosya:satır) | Hüküm kaynağı | Önerilen gözlem alternatifi | Öncelik |
|---|---|---|---|---|
| Hisse Detay Genel — aiCard | İ1 `HisseDetayScreen.tsx:489-494,580-589` · İ4 `:586-593` · İ6 `:575` | decision-engine + `computePriceTargets` + `lib/claude` | Gözlem kartı spec'i (DÜZELT aşamasında) | yüksek · ✅ K2 (2026-12-29): kart kaldırıldı; yerine kural tabanlı "BISTAI Hisse Özeti" (`lib/hisse/ozet.ts`, yasak kelime testi) |
| Hisse Detay — bestSignalCard | İ1/D29 `:422-439,641-650` + hesap hatası (bulgu 4) | `signal_performance` → edge-engine | Kaldır (spec); ileride fark + GA, n<30 "kayıt birikiyor" | yüksek · ✅ K2 (2026-12-29): rozet ve `signal-stats` çağrısı ekrandan kalktı (uç ve edge-engine hatası duruyor — ayrı iş) |
| Hisse Detay Teknik | İ1 `:733-741` "ÇOK GÜÇLÜ ★" | `lib/stock-score.ts:271-286` (kayıt yok) | Ham gösterge: "EMA20 üstünde · RSI 64" | yüksek · ✅ K2 (2026-12-29): ham EMA20/RSI14/MACD değerleri, hüküm yok (`lib/hisse/teknik.ts`) |
| Hisse Detay Zaman dilimleri | İ1 `:842-846` Pozitif/Zayıf | `api/mtf-analiz:70-72` | "Günlük: 3 yükseliş, 1 düşüş sinyali" | yüksek · ✅ K2 (2026-12-29): "N yükseliş · M düşüş" sayısı + "başarısı ölçülmedi" notu |
| Hisse Detay Temel | İ1 `:876` "GÜÇLÜ AL" · İ6 `:881` etiketsiz AI özeti · İ2/İ7 `:879-905` yeşil "ucuz", tarih yok | `investment-score`, `peer-valuation` | Etiket kaldır; "F/K 6,1 · sektör medyanı 9,4 · n=17"; "✦ AI" etiketi | yüksek · 🔵 KISMİ K2 (2026-12-29): "GÜÇLÜ AL", AI özeti ve yeşil "ucuz" kalktı; `investment-score` çağrısı ekrandan kalktı; F/K · PD/DD ortancası nötr renkte, yalnız ≥ 5 emsalde ve "· N şirket" ile (az emsalde yazılmaz). Kalan: ortancanın hesap tarihi uçta yok (`/api/peer-valuation` yalnız "haftalık" der) |
| Hisse Detay Genel — işlem baskısı | İ3 `:404-411,541-553` mum renginden "%X alıcı", veri yokken %50/%50 | client | "yaklaşık · mum rengine göre" ya da kaldır | orta · ✅ K2 (2026-12-29): "%X alıcı" kaldırıldı |
| Hisse Detay — Gelişmiş AI | İ6 `lib/hisse-ai-analiz.ts:66-70,84,99` karar/hedef/giriş/stop LLM'e besleniyor; "kompozit karar" (:1083) | decision-engine → LLM | Talimattan karar/hedef girdisi çıkar | orta |
| Hisse Detay Haberler — "Haber fiyatlandı mı?" (`components/HaberEtkisi.tsx`) | İ2/İ5 `:25` "Henüz fiyatlanmadı — tepki bekleniyor" (yeşil, gelecek iması) · İ6 `:210` LLM duygu etiketi "Olumlu/Olumsuz" niteleyicisiz ve renkli | `lib/news-impact` + Claude | ✅ K2 DÜZELT (2026-12-29): "Taze haber; henüz anlamlı fiyat hareketi ölçülmedi" (nötr), özet satırı nötr; duygu "AI tahmini · olumlu/olumsuz ton" renksiz. Kalan: "fiyatlandı/tepkisiz" sınıflaması olasılıksal (dipnot var), sicil yok | orta |
| `/bugun` | İ6 `BugunScreen.tsx:574` · D29/İ2 `:565-569`. Gövde v3 temiz | `weekly_picks`, portföy tabloları | "✦" kaldır; n · başlangıç · endekse fark [GA] | orta |
| `/portfolyo` Özet | İ6 `PortfoyumScreen.tsx:170-175,317` · İ7 `:174` "çeşitlendirme iyi" | şablon | "Özet"; "N sektör, en büyük pay %X" | orta |
| `/portfolyo` Takip Listem | İ1 `PortfolyoHubScreen.tsx:33-37,139,149,180` "Güçlü İzle…Uzak Dur" · İ3 `:149,386` bilinmeyen → "Uzak Dur" · "Akıllı para" proxy etiketsiz | `lib/smart-signal/engine.ts:30-43` | Verdict sütunu kalkar; "Akıllı para (tahmini, OHLCV)" | yüksek · ✅ K3 Faz C (2026-12-30, dal `claude/k3-takip`, PR açılınca numarası yazılır): hüküm sütunu ve hüküm sayımı kalktı; Takip Listem tarama verisine bağlı değil (fiyat/değişim yalnız Yahoo kapanış serisinden, Bugün Radarım ile aynı `takipSatirlari`, tarih notta) — bilinmeyen sembolün "Uzak Dur" görünmesi de bitti. "Akıllı para" Takip'te yok; Sinyal Takip'te "Akıllı para (tahmini, OHLCV)" + "gerçek takas ya da kurum verisi değil" notu (`components/new/portfoyum/TakipSekmesi.tsx`, `lib/portfoy-sekme.ts`) |
| `/portfolyo` Sinyal Takip | İ6 `:417` şablona "✦", `:404` LLM özetine etiket yok · `:427` bakımdaki sayfaya yönlendirme | smart-signal | Etiketleri düzelt; ölü bağlantı | orta · ✅ K3 Faz C (2026-12-30, dal `claude/k3-takip`, PR açılınca numarası yazılır): şablon sayım kartından "✦" kalktı ("Kural tabanlı sayım"); motorun `summary` alanı (şablon ya da Haiku, hangisi olduğu yanıtta yazmıyor; tonu `status`'a göre süzülüyor) gösterilmiyor, yerine kuralın tanımı; "Verdict" türü, satırdaki hüküm etiketi ve `total_score` sırası kalktı (türü olan önce, sonra alfabetik); bakımdaki Fırsatlar'a yönlendirme kalktı; "geçmiş başarısı ölçülmedi" notu + `YasalFeragat` (`components/new/portfoyum/SinyalTakipSekmesi.tsx`). DÜZELT turu (2026-12-30): "Teknik puan 6/7" kalktı → "Teknik kalıp" (puan yalnız yükseliş koşullarını sayıyor, sicili yok; bileşenler yanıtta olmadığı için yalnız kalıbın yönü yazılır, rakam/tavan yok); metinler "bugün" yerine taramanın gününü yazar (eskiyse "(eski)"); hacim kalıbı metni motorun koşuluyla aynı; tarama anındaki seans içi değişim sütunu kalktı. Kalan: motorun kendisi (`status`/`action`, Haiku talimatı) değişmedi — başka yüzeyler okuyorsa onların satırı ayrı |
| `/makro` Sektörler | İ1 `PiyasaScreen.tsx:53-57` "Güçlü Pozitif" · İ6 `:364` · İ3 `:190-199` "Para girişi" fiyat ivmesi proxy'si | `lib/sector-engine.ts:320-321` | Skor bileşenleri; "Fiyat ivmesi hızlanan sektörler (para akışı ölçülmedi)" | yüksek |
| `/makro` Emtia/Makro | İ3 `:465-467` CDS proxy · İ2/İ3 sabit yedekler | `lib/turkey-macro.ts` | "CDS (tahmini) ⓘ" + 🟢/🟡/🔴 + tarih | yüksek |
| `/sektorler/[id]` | İ1 `SektorDetayScreen.tsx:37-41` · İ6 `:164,174` | sector-engine | Piyasa ile aynı | yüksek |
| `/tarama` | İ6 `TaramaScreen.tsx:154,239,267` "AI skoru" · İ8 bileşen yok | `scan_cache.confluence_score` | "Teknik eşleşme puanı (kural tabanlı)" + bileşenler | orta · ✅ K2 DÜZELT (2026-12-29): "AI skoru" → "Teknik eşleşme puanı (kural tabanlı)" (filtre, tablo başlığı, dipnot; "yapay zekâ değildir, geçmiş başarısı ölçülmedi") + YasalFeragat. Kalan: puan bileşenleri gösterilmiyor (İ8) |
| `/ai-portfoyler` | İ6 `AiPortfoyleriScreen.tsx:138,187,213,291-295` · İ2/D29 `:142-180` · İ3 `:123` sabit "Düşük risk" · İ7 `:216` · İ8 yok | portföy tabloları | "Kural tabanlı sanal portföy"; başlangıç · n · BIST100 farkı [GA] · en kötü düşüş | yüksek |
| `/fonlar*` | Büyük ölçüde temiz (tarih, feragat, sicilli risk uyarısı). NOT: risk-ayarlı sıra geçmiş ölçüm | `fund_prices` | "geçmiş dönem ölçümü — ileriye dönük gücü ölçülmedi" | düşük |
| `/bilanco-tarama` | Betimleme ✓ ("kural tabanlı"). NOT İ2: liste ekranında dönem yok | earnings-quality | "son bilanço dönemi" | düşük |
| `/sohbet` | İ6 `api/chat/route.ts:72-80` yalnız "al/sat verme"; `:75` "aksiyon odaklı" | LLM | İ1–İ5 bloğu; "neye bakmalı" | orta · 🔵 KISMİ (2026-12-30, `docs/specs/2026-12-30-ai-asistan-talimati.md` PR-1a): ortak blok `ilkeliSistem`, "Neye bakılabilir:", makro satırlarında kaynak + dönem/çekim saati (sabit yedek rakamı modele gitmez), portföy maliyet ağırlığı + uyarı, kullanıcı adı gitmez, istemci bağlamı yok sayılır, "canlı veri" iddiası ve satış cümlesi kalktı, YasalFeragat; DÜZELT turunda dolaylı hüküm kapıları (ucuz/cazip, "mantıklı olur", destek/direnç=hedef) ve Yardım ekranındaki asistan girişleri. Kalan: PR-1b çıktı filtresi |
| `/giris`, `/kayit`, `/karsilama` (oturumsuz ziyaretçinin tek ön kapısı) — ✅ TAMAMLANDI (2026-12-13, D-1; dürüstlük 3 tur + iki müdür): vaatler tek kaynakta (`lib/on-kapi-metinleri.ts`) "Kural tabanlı tarama, yapay zekâ ile sade açıklama" · "Gecikmeli BIST verisi (Yahoo); tarama hafta içi günde 3 kez" · "Fon analizi (TEFAS/BES) ve portföy takibi"; karşılama getiri rakamları ve okunmayan seçim için "AI kişiselleştirme/yönlendirme" vaatleri kalktı ("Seçimin profilinde saklanır; şimdilik ekranlar buna göre değişmez"); Profil'deki sabit "Risk profili: Dengeli" (İ3) gerçek kayıttan gösteriliyor; kök/giriş/karşılama metadata + `manifest.json` İ6'ya uyduruldu. Kalan NOT'lar: Karşılama kayıt hatası sessiz: `catch {}` (`KarsilamaScreen.tsx:68`) ve `updateUser` `{ error }` alanı hiç kontrol edilmiyor (toast önerisi); risk adımında "Dengeli" (`:48`) ve sektörler (`:49`) önceden seçili — seçim yapmadan geçen kullanıcının Profil'inde varsayılan görünür (boş başlat, seçimsiz Devam pasif); `GirisScreen.tsx:151` başlığı açan vaat listesi mobilde gizli; `app/layout.tsx:37` keywords 'sinyal'; Yardım `YardimScreen.tsx` "19 sinyal türü" / "AI sinyalleri neye göre üretiliyor?" (İ6, D-4/D-5 ile) | İ6 `GirisScreen.tsx:159`, `KayitScreen.tsx:137` · İ2/İ5 "Gerçek zamanlı BIST verisi" · var olmayan "Risk profiline göre model portföyler" | — | Doğru vaatler | orta |

### B. Eski tema (erişilebilir)

| Yüzey | İhlal | Kaynak | Öneri | Öncelik |
|---|---|---|---|---|
| `/` LandingPage (2026-09'dan beri erişilemez; risk potansiyel) — ✅ TAMAMLANDI (2026-12-13, D-1 seçenek (c); iki müdür ONAY): `LandingPage.tsx` ve `/api/ticker` silindi, `app/page.tsx` yalnız `redirect('/giris')`; İ1 tabanı 268→261 | İ3/İ1/D29 `:42-48,517-575,844-852,869` · İ5/İ2 `:53-57` · İ6 `:948` "AI Kararı" · İ8 yok | uydurma | Tablo kalkar ya da gerçek gözlem + "örnek"; sayılar güncellenir | yüksek |
| `/dashboard` | İ1 `DashboardClient.tsx:315-350` "Günün Seçimi AL" + hedef · ölü `/firsatlar` bağlantıları | `cron/gunun-secimi:80-93` | Kaldır / gözlem; `/bugun`'a yönlendir | yüksek |
| `/yatirim-radari` uzun vade | İ1 `UzunVadeFirsatlar.tsx:162-172,332,448`, `SecimiKart.tsx:38-61,88-97,215` · İ6 `SecimiKart.tsx:162` · İ4 | `long-term-runner`, `cron/haftanin-secimi-uzun` | Temel gösterge tablosu; analist hedefi kaynağı + sayısı + tarih | yüksek |
| `/yatirim-radari` gelecek | İ1/İ5 `GelecekSirketler.tsx:110,113,197,225` "Geleceği Parlak" | `lib/future-score.ts` | "Tematik büyüme göstergeleri" | yüksek |
| `/yatirim-radari` büyüyen | NOT İ2 dönem | `growth-momentum` | Dönem etiketi | düşük |
| `/yukselis-adaylari` | İ1/İ5 `YukselisAdaylari.tsx:296` · D29 `:97-109` | `baby-score`, `baby_picks` | "Birikim gözlemleri"; n<30 "kayıt birikiyor" | yüksek |
| Fiyatı alınamayan sembol (kapsam dışı ABD kaydı / tahtadan çıkmış hisse) — önceden var, PR-B denetiminde bulundu (2026-12-14) | İ3 hub alarmı süresiz "Aktif" + "₺" hedef (`components/new/PortfolyoHubScreen.tsx:268-272`; alarm cron'u `lib/yahoo.ts:48-58` `.IS` eki yüzünden ABD alarmını hiç tetikleyemez) · portföy toplamı maliyetle, K/Z 0 (`components/new/PortfoyumScreen.tsx:127` `g.deger ?? g.maliyet`) | fiyat verisi yok | "Veri yok" durumu; fiyatsız pozisyon toplamdan ayrı gösterilir, alarm "izlenemiyor" | orta |
| `/watchlist` sinyal sütunu (G5 denetiminde bulundu, 2026-12-22) | İ1 renkli ▲/▼ yön oku + şiddet rozeti (yeni konum: `components/watchlist/SinyalHucresi.tsx` `case 'var'` — G5'te `app/watchlist/page.tsx`'ten ayrıldı; sicilsiz kural için yön algısı) · mobilde `direction:'nötr'` kırmızı ↓ çiziliyor (`app/watchlist/page.tsx` mobil satır, `sig.direction === 'yukari' ? … : '↓'`) | `lib/signals` (sicil yok) | Yön oku/renk kalkar ya da nötr gri; "gözlem" dili; nötr → `→` (küçük iş) | orta |
| `/haftalik-secimler` | İ1 `:126,184` · D29/İ2 `:210-235` · İ8 yok | `cron/weekly-picks` | "Haftalık kural taraması"; tüm geçmiş + n + GA | yüksek |
| 4 sanal portföy sayfası | İ6 "Yapay Zeka" · İ1 `yapay-zeka-portfoyu/page.tsx:251-255` KISMI SAT · İ2 | portföy motorları | "Kural tabanlı sanal portföy — işlem günlüğü" + sicil özeti | yüksek |
| `/emtia-endeks` | İ1 `page.tsx:27-29,372-374,412-414` ← `api/emtia-analiz:146-201` | route içi kural | "Yükseliş göstergeleri N, düşüş M" | yüksek |
| `/sektorler` | İ7/İ1 `SektorlerClient.tsx:690` "Fırsat olabilir" · İ6 `sectors/ai-summary:85-86` | sector-engine | "Aşırı düşen — neden düştüğüne bak" | orta |
| `/ters-portfolyo` | İ5/İ7/İ1 talimat `api/ters-portfolyo:176-195` · liste bakımdaki API'ye bağlı | LLM | "çeşitlendirme boşlukları + neye bakmalı"; hisse önerisi yok | yüksek |
| `/simulasyon` | İ7 `api/simulasyon:231-232` | LLM | "İzlenecek göstergeler" | orta |
| `/haberler` | İ6 talimatlar listede yok | — | İ1–İ5 bloğu | düşük |
| `/karsilastir` | İ7 `KarsilastirClient.tsx:701-727` kazanan banner'ı | — | Kazanan ilanı kalkar | düşük |
| `/temalar` | İ5 `temalar/page.tsx:91` "fırsatları" | — | "Tematik hisse grupları" | düşük |
| `/yardim/formasyonlar`, `/yardim/sinyaller` | İ1/İ2 `formasyonlar/[id]/page.tsx:137-141` ABD Bulkowski "başarı oranı" · İ7 `lib/signal-content.ts:217,604` "aşamalı alım başla" | statik | "Bulkowski, ABD — BIST'te ölçülmedi"; gözlem dili | orta |
| `/backtesting` | Olumlu: rastgele kontrol var. NOT: geriye dönük, sicil değil | `lib/backtesting.ts` | "Geriye dönük — canlı sicil değildir" | düşük |
| Ölü bileşenler (`HisseAIYorum`, `MtfSinyalTablosu`, `InvestableScoreCard`, `StockCard`) | Fixture sayımlarının bir kısmı | — | Kaldırılması fixture'ı küçültür | düşük |

### C. Bakımdaki yüzeyler

`/firsatlar` (`FirsatDetay.tsx:164-171,199-206`, `FirsatlarScreen.tsx:439`), `/gecmis-firsatlar` (`:148` "kaçırılan fırsatlar"),
`/viop` (`ViopScreen.tsx:311-357` LONG/SHORT/Giriş/Stop/Hedef/Kaldıraç, `:271` "✦ Makro rejim") — geri açılmadan önce bu
envanter uygulanmalı. Bakım üç katmanda (sayfa + API + cron) doğru uygulanmış.

### D. Mesaj, e-posta, API

| Yüzey | İhlal | Öneri | Öncelik |
|---|---|---|---|
| Telegram `api/signals/latest` | İ1 `:186-187,207-209,286-287,305-311,357` · İ5 `:140,284` · İ7 `:167-170,209,219` · bakım bayrağı yok | Bakım bayrağına bağla veya 410; Make.com geçişi doğrulansın | yüksek |
| Telegram `api/changelog/latest` | Temiz | — | — |
| `api/tradingview-alert` | Kişisel kanal, kullanıcının kendi tarayıcı metni | — | düşük |
| E-posta bülteni `cron/bulten` | İ6 `:236-243` · `:143` "⚡ Güçlü Sinyaller" | İ1–İ5 bloğu; "tetiklenen sinyaller (kural tabanlı)" | orta |
| E-posta uyarıları `lib/email-service.ts` | İ5 `:410` "🚨 KIRILIM" · ölü bağlantı `:274` · İ6 `:121,286` | Sakin konu satırı | düşük |
| `api/ml/predict` | İ1 BUY/HOLD/SELL (`:30,72`), UI'sız açık uç | Kapat | düşük |

### E. İ6 — LLM sistem talimatları

| Dosya | Durum | Öneri |
|---|---|---|
| `lib/claude.ts:66-73` | **Karar cümlesi + güven istiyor** | Kaldır; ortak İ1–İ5 bloğu |
| `lib/hisse-ai-analiz.ts:62-75,84,99` | "Karar etiketini nötr dille aktar"; hedef/giriş/stop girdisi | Karar ve hedef girdisi kalkar |
| `lib/smart-signal/ai-summary.ts:17`, `lib/news-impact-ai.ts:74-80`, `lib/community-ai.ts:25-30` | kısmi | Ortak blok |
| `api/chat/route.ts:72-80` | "aksiyon odaklı" | "neye bakmalı" |
| `cron/gunun-secimi:112-126`, `cron/haftanin-secimi-uzun:121-126` | AL + hedef/stop, "en güçlü fırsat" | Özellik kalkar ya da gözlem girdisiyle |
| Listede olmayan 9 yol (`bulten:236-243`, `ekonomi-takvimi:100-126`, `explain`, `investment-score` → `lib/investment-score-prompt.ts:69-126,82`, `kap/summarize:111`, `sectors/ai-summary:85-86`, `simulasyon:204-242`, `tarama/ai-summary:60-82`, `ters-portfolyo:165-199`) | İ1–İ5 eksik | `docs/ILKELER.md` İ6 listesi güncellenir; tek ortak talimat modülü (`lib/ilkeler/llm-kurallari.ts`) |

### İ8 — `YasalFeragat` bileşeni olmayan analiz ekranları

Var: Bugün, Fırsatlar, Geçmiş Fırsatlar, Hisse Detay, Fonlar ×3, Bilanço Tarama.
Yok: AI Portföyleri, Tarama, Piyasa, Sektör Detay, Portföyüm hub, Yatırım Radarı, Yükseliş Adayları, Haftanın Seçimleri,
sanal portföy sayfaları, Emtia-Endeks, Landing, Dashboard, Sektörler, Simülasyon, Ters Portföy.
Feragat hiçbir ihlali meşrulaştırmaz (ör. `emtia-endeks/page.tsx:465` feragatin hemen üstünde AL/SAT).

## Sicil ölçülmesi gereken kurallar

Ölçüm sonuçları ve SQL'ler: `scripts/sicil-olcum/` (istatistik denetçisi). **Canlı ölçüm yapılamadı** — bu oturumun
Supabase bağlantısı BistAi projesini görmüyor. Koda göre yapısal durum:

| # | Kural (gösterilen hüküm) | Tablo | İleriye dönük kayıt | İ1'e göre durum (koddan) |
|---|---|---|---|---|
| 1 | Hisse detay rating + güven + hedef | — | **Yok** | sicil kurulamaz |
| 2 | Kısa vade fırsatlar (bakımda) | `firsat_picks` | Kısmen | ana seri giriş uyumsuz (hisse ≤5 gün önceki sinyal fiyatı, endeks snapshot anı) → sicil sayılmaz; yalnız "temiz ayaklar" (1h→2h, 2h→4h) ölçülebilir |
| 3 | Teknik sinyal tipleri | `signal_performance` | Satır bazında ayrılabilir | ölçülebilir; okuma tarafı (edge-engine) D1 hatalı; gün içi `direction` güncellemesi hafif ileri bakma |
| 4 | Haftanın Seçimleri | `weekly_picks` | Kısmen | giriş uyumsuz (≤72 sa sinyal fiyatı vs karar anı XU100) → sicil sayılmaz |
| 5 | Aegis BIST sanal portföy | `ai_portfolio_*` | Kısmen | bayat giriş + `bist_return` hiç yazılmıyor + komisyon yok → sicil sayılmaz |
| 6 | APEX BIST | `apex_portfolio_*` | Evet | ölçülebilir (işlem bazlı); kısmi satışta `cost_basis` güncellenmiyor → `realized_pnl_pct` aşağı taraflı |
| 7 | APEX US | `apex_us_*` | cron `vercel.json`'da yok → **kodu silindi (2026-12-14, PR-B)**; tablo kalır | kıyas serisi (SPY) DB'de yok → sicil sayılmaz; betimleyici arşiv `docs/denetim/2026-12-abd-sicil-arsivi.md` |
| 8 | Aegis US | `aegis_us_*` | cron yok → **kodu silindi (2026-12-14, PR-B)**; tablo kalır | `sp500_return` hata → 0 (sahte alfa) → sicil sayılmaz; betimleyici arşiv `docs/denetim/2026-12-abd-sicil-arsivi.md` |
| 9 | Yükseliş Adayları | `baby_picks` | Büyük ölçüde | ölçülebilir; 26h ufku en erken ~2026-12-22 |
| 10 | Smart-signal verdict | `ai_cache` | **Yok** | kayıt tablosu gerekir |
| 11 | Tarama confluence skoru | `scan_cache` | dolaylı | skor bandı bazında kayıt yok |
| 12 | Günün Seçimi | `ai_cache` (üzerine yazılıyor) | **Yok** | kurulamaz |
| 13 | Haftanın Uzun Vade Seçimi | `ai_cache` (üzerine yazılıyor) | **Yok** | kurulamaz |
| 14 | Uzun vade kompozit / "Değer Fırsatı" | `ai_cache` | **Yok** | kurulamaz |
| 15 | Geleceği Parlak | `future_scores` | skor tarihi var, getiri takibi yok | kurulamaz |
| 16–19 | Teknik skor ★, MTF, Emtia AL/TUT/SAT, sektör sinyali | — | **Yok** | kurulamaz |
| 20 | VIOP (bakımda) | `ai_cache` | **Yok** | kurulamaz |
| 21 | Bilanço "kâğıt üstü" uyarısı | `ai_cache` | — | risk uyarısı istisnası için DENEY-DEFTERI ölçümü |
| 22 | Fon risk-ayarlı sıralama | `fund_prices` | fiyat geçmişi var | `fon-sert-dusus` defterde (tek kayıt) |
| 23 | TradingView tarayıcı (özel) | `scanner_signals` | Var | kişisel |
| 24 | Swing sicili (gizli) | `swing_sicil` | Evet, önceden kayıtlı (H10), kontrol grubu + `rule_version` → **durduruldu** (2026-12-13 kullanıcı kararı, sonuca bakılmadan; kod 2026-12-14 PR-B ile silindi, tablo kalır) | erken durduruldu, kapanmış örneklem seçili → **yorumlanmaz**; `'gecerli'` dönse bile `SICIL_DEFTERI`'ne girmez. Arşiv `docs/denetim/2026-12-abd-sicil-arsivi.md` |

**Sonuç: bugün eşiği geçen kural yok; `SICIL_DEFTERI`'ne karar kaydı eklenemez.** Ortak yapısal sorunlar:
hiçbir sicil tablosunda (swing hariç) `rule_version` yok; ~38 kural×ufuk ölçülüyor ve hiçbiri DENEY-DEFTERI'nde önceden
kayıtlı değil (Bonferroni z ≈ 3,21); haftalık/günlük gözlemler aynı endeks getirisini paylaştığı için GA kümelenmiş
hesaplanmalı; `lib/firsat-picks.ts:22` `MIN_SAMPLE = 5` İ1'in 30 eşiğinin altında.

## Olumlu

Bugün v3 gövdesi (kural tabanlı özet "AI" demiyor, eski veri uyarısı) · Fonlar (çifte sıra, "kazanan yok", tarih, sicilli
risk uyarısı) · `SicilSeridi` (n kapısı) · KarKalitesi/BankaPaneli ("kural tabanlı", ölçülmeyen veri açıkça) · backtesting
(rastgele kontrol) · bakım modu üç katmanlı.

## Kapsam sınırları

Grep ile taranan (satır satır okunmayan): `HisseDetailClient.tsx`, `topluluk/*`, `araclar`, `fiyat-alertler`, yasal sayfalar.
`signals/latest`'in Make.com'dan hâlâ çağrılıp çağrılmadığı repo dışında; doğrulanamadı.
