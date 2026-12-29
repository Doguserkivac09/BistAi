# Öğrenilen Dersler — Kontrol Listesi

> `bistai-veri-denetcisi` her değişikliği bu listedeki maddelere karşı sırayla sorar.
> Kaynak: `docs/arsiv/CLAUDE-tarihce-2026.md` (bölüm adı parantezde). Yeni bir hata kök
> nedeni bulunduğunda buraya `D<n>` olarak eklenir; madde silinmez.

## Veri ve hesap

- **D1 — `return_*` çift çevirme.** `signal_performance.return_*` evaluate-engine'de zaten
  yön-düzeltmeli yazılır. Okurken **asla yön çevirme**. (`firsat_picks.ret_*` ise HAM fiyat
  getirisidir; orada `netReturn` çevirmesi doğru.) 8 okuma noktası short isabetini ters
  gösteriyordu. (BAKIM MODU — çift çevirme) Eksik kalan yer düzeltildi (2026-12-14):
  `/api/sinyal-gecmisi` liste + istatistik `asagi` için `return_7d < 0`'ı başarı sayıyordu →
  ortak yardımcı `lib/sinyal-basari.ts` (başarı = `return_7d > 0`, yönden bağımsız). **Hâlâ açık:** `lib/edge-engine.ts` (`isWin` + `netOfCommission`, `/api/signal-stats` → "En güvenilir sinyal") aynı çift çevirmeyi taşıyor — mimari envanter adım 5.
- **D2 — Market filtresi / US sızıntısı.** BIST sorgusunda `market` filtresi yoksa Supabase
  1000 satır tavanında US satırları BIST'i iter. Her BIST sorgusu `market.eq.BIST,market.is.null`
  + açık `.limit()`. İstatistiklerde de (win-rate) aynı filtre. (FAZ 0, BUG-1, BUG-B)
  **Ek (2026-12-14, ABD kaldırma PR-B):** Bir piyasanın kodu silinirken o tablonun bütün sorguları (okuma, sayım,
  ölü işaretleme) aynı market kararını uygular ya da satırlar kapatılır. (`evaluate-engine` kalan backlog sayımı)
- **D3 — Akımı fon büyüklüğünden hesaplama.** Büyüklük fiyatla değişir → yükselen piyasada sahte
  "para girişi". Tek doğru kaynak `tedPaySayisi` (pay adedi). (FON MOTORU, ders 1)
- **D4 — Risk ölçülemiyorsa "risk-ayarlı skor" üretme.** 11 gözlemle Sharpe null → 631 fonun
  tamamı 70. Evrenin tamamında aynı değeri veren gösterge bilgi taşımaz. (FON MOTORU, ders 2)
- **D5 — Kötü koşu iyi store'u ezmesin.** Kısmi çekimde alan boş gelince eşik tüm evreni eledi,
  store 631 → 0. Veri yokluğu "eşiğin altında" demek değildir; boş/kısmi sonuç yazılmaz. (FON MOTORU, ders 3)
- **D6 — Sessiz boş yanıt.** TEFAS tarih penceresi >31 gün → hata değil boş; BES `sfonTurKod`
  yok sayılır; `fonKod` yanlış alan adı → 200 + boş liste. "Boş" çoğu zaman "yanlış sordun"dur;
  boş yanıtı başarı sayma. (FON MOTORU, ders 4)
- **D7 — Uç değer / veri hatası.** GMSTR +%1.090 sektör ortalamasını şişirdi → günlük değişim
  üst sınırı (`MAX_GUNLUK_DEGISIM=25`) + ortalama yerine medyan. (Bugün v3)
- **D8 — Bayat kaynak fiyatı.** Yahoo XU100 için 11 Eyl fiyatı dönüp 15 Eyl taramasıyla çelişti →
  `asOfDate` tarih kapısı; farklı kaynakları birleştirirken tarihleri karşılaştır. (Bugün v3)
- **D9 — Birim ve çarpan.** VIOP endeks çarpanı 10 yerine 0,1 → notional 100 kat; ons-USD'yi
  gram-TL yerine kullanmak ~40 kat. Kaldıraçlı/parasal her sayıda birimi resmi kaynakla doğrula. (VIOP)
- **D10 — Nominal vs reel.** BIST büyüme/getiri enflasyonla reelleştirilir (TÜFE + Fisher);
  nominal büyüme reel küçülme olabilir (FROTO). (Büyüyen Şirketler, Future Score)
- **D11 — Fiyat türevi alan arşivlenmez.** Piyasa değeri, F/K, PD/DD, 52H her gün değişir → hash
  bozulur, sahte revizyon. (VERİ ARŞİVİ, kural 1)
- **D12 — Bayatlık sırası.** Liste hep baştan gezilirse bütçe kesildiğinde sondakiler hiç
  işlenmez (sessiz kalıcı eksik). En uzun süredir işlenmeyen önce. (VERİ ARŞİVİ, kural 2)
- **D13 — Peer karşılaştırmada küçük örneklem.** Sektörde <5 emsal → medyan sapar, skor 100'e
  clamp'lenir; güvenilmez peer bileşiğe katılmaz. (FAZ 1)
- **D14 — Yanlış komisyon birimi.** Decimal getiriden yüzde komisyon düşmek (0.05 − 0.4) winRate'i
  %3'e çökertti. Getiri ve komisyon aynı birimde (decimal 0.004). (FAZ 2)
- **D15 — Look-ahead / geriye dönük temel veri.** Bugünkü bilanço tablosu düzeltilmiş rakamı
  taşır, o gün piyasanın bildiğini değil → geriye dönük temel-veri backtest'i yapısal olarak
  sahtedir; açıklanma tarihi olmadan kullanılmaz. (VERİ ARŞİVİ)
- **D16 — Kesitte sabit faktör sıralamayı değiştirmez.** Skaler makro skoru 619 hissede aynı →
  hisse seçmeye katkısı ~0; kapı olarak kullanılır. (SKOR-MIMARISI-PLAN)

## Kaynak ve altyapı

- **D17 — tr-locale küçük harf.** `'TEKNİK'.toLowerCase()` birleşik noktalı `i̇` üretir; Türkçe
  metinde `toLocaleLowerCase('tr')`. (Haber katalisti)
- **D18 — WAF engeli 429 değildir.** Retry engeli pekiştirir; devre kesici + jitterlı gecikme;
  hacimli iş kullanıcının ev IP'sinden yapılmaz. (FON MOTORU, ders 6)
- **D19 — Bot korumalı kaynak aşılmaz.** KAP aktif bot tespiti kullanıyor → aşılmaya
  çalışılmaz; meşru kanal aranır. (Kaynak fizibilitesi)
- **D20 — Cron timeout.** Evren büyüyünce koşu limitin altında görünür ama yoğun saatte aşar →
  sonunda yazan iş tamamen kaybolur. `?part=` bölme, `maxDuration` açık, `remaining` sayacı. (scan-cache 17:50, evaluate)
- **D21 — Vercel cron GET gönderir.** POST export eden cron route hiç çalışmaz. (future-scores)
- **D22 — yahoo-finance2 doğrulama.** Çağrı başına `validateResult` reddedilir → tüm fetch'ler
  fırlar, skorlar sabit 50 kalır; instance seviyesinde `validation.logErrors=false`. (Future Score)
- **D23 — Site URL yedeği.** `NEXT_PUBLIC_SITE_URL` yoksa iç istek localhost'a gider;
  `VERCEL_PROJECT_PRODUCTION_URL` yedeği. (`firsat_picks` hiç dolmamıştı)
- **D24 — Tablo adı ≠ migration adı.** Tablo varlığını dosya adından çıkarma; dosyanın içine ve
  canlı şemaya bak (`portfolios` diye bir tablo yok, gerçek ad `portfolyo_pozisyonlar`). (Migration denetimi)
- **D30 — Yıl sonu dolan sabit takvim.** `TR_HOLIDAYS_2026` yalnız bir yılı kapsıyordu ve bayram
  tarihleri "tahmini" yazılmıştı (Ramazan 25-27 Mart; gerçek 20-22 Mart) → 1 Ocak 2027'den
  itibaren `bistGuard`/piyasa durumu tatil tanımayacaktı, ABD listesinde Juneteenth eksikti.
  Önlem: yıl anahtarlı tablo (`TR_TATILLERI`, `ABD_TATILLERI`, `lib/time-align.ts`) + her yıl
  için kaynak yorumu (tahmin yazılmaz) + takvimde olmayan yılda `console.error` + Kasım/Aralık'ta
  gelecek yıl tanımlı değilse kırmızı olan bitiş bekçisi testi (`tatil-takvimi.test.ts`). (G-0)
- **D31 — Vercel cron başlığı kimlik değildir.** `x-vercel-cron: 1` herkesin gönderebileceği keyfi bir
  başlık; 39 cron onu tek başına yetki sayıyordu (e-posta, AI portföy kararı, bütçesiz Claude, 300 sn tarama
  dışarıdan tetiklenebilirdi). Ayrıca `NODE_ENV` atlaması yerelde kapıyı açıyor, `.replace('Bearer ', '')`
  öneki zorunlu tutmuyor, `===` sabit zamanlı değil. Tek kapı `lib/auth/guards.ts` `requireCron`: yalnız
  birebir `Authorization: Bearer <CRON_SECRET>`, sabit zamanlı, sır yoksa kapalı (503), her handler'ın ilk
  deyimi. Yapısal test + ilke tavanı (başlık kodda yorum dahil 0) geri dönüşü engeller. (G-1, 2026-12-13)
- **D32 — Kapanış metinlerinde olgu iddiası kanıta bağlanır.** Kapanış ve kaldırma metinlerindeki her olgu iddiası
  (veri tarihi, örneklem seçilim nedeni, 'sorgu koşulmadı', kaldırılan yüzeyler listesi) bir kod satırına ya da kayıtlı
  bir SELECT çıktısına bağlanır. Changelog'un kaldırılan yüzeyler listesi spec'teki yüzey envanterinden üretilir.
  (ABD kaldırma PR-B, 2026-12-14: "Haziran 2026'dan kalmaydı" SELECT'siz yazılmıştı)
- **D33 — Bayatlık sınırı kaydın üretildiği anı da sorar.** "Seans kapalı, fiyat değişmez" kuralı yalnız fiyat
  oturduktan sonra hesaplanmış veriye uygulanır; seans içinde hesaplanan kayıt kapanıştan sonra uzun süre
  sunulmamalı (`onbellekBayatMi`, CDN başlığı `asOf`'a göre). (Sunucu önbelleği Faz 4, 2026-12-22 veri denetimi)
- **D34 — Saat payına dayanan "bayat" uyarısı önbellek süresiyle birlikte tasarlanır.** Ekran "beklenen kayıt
  gelmedi" derken veri CDN'den geliyorsa pay ≥ cron kayması + `s-maxage` + `stale-while-revalidate` olmalı; yoksa
  DB'de duran kayıt için yanlış uyarı çıkar. (Piyasa Faz 1b `kayitYasi`, 2026-12-22 veri denetimi)
- **D35 — "Seans kapalı" ile "kapanış oturdu" aynı şey değildir.** 18:10'da seans kapanır ama kapanış fiyatı
  ~18:45'e kadar kesinleşmez. "Kapattı" gibi kapanış iddiası yazan metin `borsaDurumu().acik` yerine
  `kapanisDurumu(an) === 'kapali'` ve "son mum = son işlem günü" ile kapılanır; arada "kapanış henüz kesinleşmedi"
  yazılır. Tarih girdisi biçimce doğrulanır, geçersizse metin fırlatmaz. (K1 Faz 1a özet cümlesi, 2026-12-27 veri denetimi)
- **D36 — Bir aralığın değişimi, aynı ekrandaki referans değişimle aynı tabanı kullanır.** Ya aynı taban ya da
  tabanı etikette söyler; uçlar kapanışlardan alınıyorsa "kapanış" denir. Günlük değişim, önceki mumun gerçekten
  önceki işlem günü olduğu (tatil takvimiyle) doğrulanarak hesaplanır; aynı tarihli mumlar tekilleştirilir.
  (K1 Faz 1c Piyasa: 1G ölçek yüzdesi ilk 15 dk mumundan, başlık önceki kapanıştan; 2026-12-27 veri denetimi)
- **D37 — Tarama günü ≠ verinin günü.** Pazartesi 07:30'da koşan tarama Cuma'nın mumlarını taşır; hafta sonu ve
  açılış öncesi taramalar da önceki işlem gününündür. Ekran "veriler X" ve özet cümlesi tarih iddiasını taramanın
  zaman damgasından değil son mumun tarihinden (yoksa açılış kapısıyla `oncekiIslemGunu`'dan) kurar. Temsilci
  kayıt yalnız aynı koşudansa (satırın `scanned_at`'i en son tarama turuyla aynı), mumun tarihi işlem günüyse ve
  hacmi > 0 ise kabul edilir; eski turdan kalmış satır ya da tatil tekrarı mumu verinin gününü belirlemez.
  (K1 Faz 2 Bugün: `taramaGunu` `scanned_at`'ten türetiliyordu; 2026-12-27 veri denetimi, tur 2)
- **D38 — Kısmi gün değeri tam gün ortalamasıyla kıyaslanmaz; kısmi veriyle "yok" denmez.** Seans içi taramada son
  günün hacmi birikmektedir; önceki tam günlerin ortalamasına bölünen kat gün sonunda değişir. Ekran bunu söyler ve
  boş listede kesin "yok" yerine "şimdilik" der. Aynı nedenle yarım günler ve hacimsiz tatil tekrarı mumları ortalama
  tabanından ayıklanır. (K1 Faz 2 Bugün "hacmi olağan dışı artanlar", `lib/goreli-hacim.ts`; 2026-12-27 veri denetimi)
- **D39 — Yüzde biçimleyicisine `Math.abs` verilmez; ok, renk ve işaret aynı değerden gelir.** `▼` oku işaretli
  değerden, yüzde metni `Math.abs`'ten kurulunca düşüşte "▼ +%1,82" çıkar. Ok/renk tek yardımcıdan
  (`lib/hisse/bicim.ts` `yonOku`/`yonSinifi`), metin işaretli değerle (`yuzdeIsaretli(v)`), test negatif değeri dener.
  Ayrı zamanlı bir alanın (önbellekli piyasa değeri) altına günün fiyat değişimi yazılmaz. Tatil tekrarı mumu ve
  yarım gün için ortak kural yeniden yazılmaz, paylaşılan yardımcı kullanılır (`mumlardanKapanis`, `goreliHacim5`;
  D36–D38 tekrarı). (K2 Hisse Detay istatistik kutusu, 2026-12-29 veri + dürüstlük denetimi)
- **D40 — "Geçen yılın aynı çeyreği" sıra numarasıyla değil, yıl + çeyrek eşleşmesiyle bulunur.** Çeyrek serisinde
  bir dönem eksikse (açıklanmamış, pencere dışı, standalone hesaplanamadı) "sondan 5. eleman" başka bir çeyrektir ve
  yıllık değişim sessizce yanlış olur. Etiket/alan eşleşmesi yoksa değişim yazılmaz; taban ≤ 0 ya da |değişim| > %500
  ise yüzde yerine olgu cümlesi (her olgunun kendi kalıbı) ya da hiçbir şey. (K2 Hisse Detay Finansal,
  `lib/earnings-quality-engine.ts` `revenueYoY`, `lib/hisse/ceyrek-kar.ts`; 2026-12-29 veri denetimi)
  Aynı eşleşme `ebitYoY`, alacak/stok değişimlerini ve dolayısıyla kâr kalitesi skorunu da etkiler. **Gösterim eşiği
  hesap girdisine konmaz:** "|değişim| > %500 → yazılmaz" kuralı yalnız ekranda (`hasilatYoYGosterim`); motor ham değeri
  bayrak/skor için korur, yoksa uç durumda uyarı sessizce kaybolur (D5/D6 "sessiz boş" türü).

## İstatistik

- **D25 — Çoklu test.** Aynı veride kural defalarca ayarlanırsa biri tesadüfen tutar. Her hipotez
  `DENEY-DEFTERI.md`'ye **önceden** yazılır; toplam deneme sayısına göre düzeltilir. (DENEY-DEFTERI)
- **D26 — Ayrılmış dönem tüketildi.** 2021-09 → 2025-12 bir kez kullanıldı; yeni iddia yalnız
  ileriye dönük kayıt veya yeni veri kaynağıyla. (DENEY-DEFTERI)
- **D27 — "Kârlı mı" yanlış soru.** Yükselen piyasada rastgele giriş de kârlı; ölçüt kontrol
  grubuna / endekse göre fark. (Swing sicili)
- **D28 — İstatistiksel anlamlı ≠ ekonomik anlamlı.** VOL20 IC sağlam ama brüt fark komisyonun
  altında. Komisyon dahil net fark ölçülür. (DENEY-003)
- **D29 — Küçük örneklemde oran gösterme.** "n=2 ile %100" yanıltır; `MIN_SAMPLE` altında rakam
  yerine "kayıt birikiyor". (Fırsat sicili)
