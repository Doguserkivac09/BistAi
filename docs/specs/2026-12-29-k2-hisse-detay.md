# K2 — Hisse Detay ekranı: referans tasarımın birebir uygulanması
> 2026-12-29 · İsteyen: kullanıcı · Durum: kullanıcı onaylı (plan + 3 karar, aşağıda)
> Referans: `docs/tasarim/2026-12-k2/referans.png` (8 ekran), hisse ekranı kırpımı `referans-hisse.png`.

## Kullanıcının isteği (özet, kendi sözleriyle)
"Yeni bir tasarım üretme, yeniden yorumlama. Görseldeki tasarım dilini ve özellikle THYAO hisse detay
ekranını (2. telefon) mümkün olduğunca sadık uygula. Önce görsel sadakat, ardından işlevsellik."
Yasaklar: farklı tasarım, palet değişikliği, her yere gradient/parlama, shadcn dashboard görünümü,
devasa başlık/boşluk, kart düzenini bozmak, görselde olmayan konsept, rastgele rakam, çalışan özellikleri bozmak.
Teknik: mevcut API/grafik altyapısı/auth korunur, gereksiz bağımlılık yok, eksik veri = "veri bulunamadı".

## Ekran sırası (referans 2. telefon)
A. Başlık: geri · takip yıldızı · paylaş · logo + sembol + şirket adı · sağda "BIST 100 ±%x" rozeti ·
   büyük fiyat · altında ▲/▼ %değişim (₺ fark), gecikme/tarih etiketi küçük.
B. Sekmeler (hap): Genel · Finansal · Takas · Teknik · Haberler.
C. Grafik: yeşil çizgi + yeşilden şeffafa alan, sağda fiyat ekseni, son noktada fiyat+tarih balonu,
   ince ızgara. Aralıklar: 1G 1H 1A 3A 1Y Tümü (seçili = mavi hap).
D. İstatistik kutusu (3 sütun, ince ayraç): Hacim · İşlem adedi · Piyasa değeri (+ küçük değişim satırı).
   İşlem adedi verisi yoksa "veri yok".
E. "BISTAI Hisse Özeti" kartı: mor-lacivert cam kart, yıldız ikonu, başlık, 2–3 satır metin, sağda ›.
F. Genel sekmesinin devamı ve diğer sekmeler aynı kart dilinde: temel veriler, net kâr çeyreklik/yıllık,
   satışlar, nakit akışı, hacim, geçmiş fiyat seviyeleri, haberler.
G. Alt menü: Ana Sayfa · Piyasalar · Keşfet · Portföy · Daha Fazla (referanstaki ikon + etiket, seçili mavi).

## Palet (referanstan)
Arka plan siyah→lacivert (#05060F / #0B1030 civarı), kart #0E1430 ince kenar #1F2A5A, metin #EEF1F8 /
ikincil #9AA3C2, vurgu elektrik mavisi #2F6BFF–#3D7BFF, camgöbeği, yeşil #22D39A (yalnız gerçekleşmiş
yükseliş + grafik), kırmızı düşüş, analiz kartı mor #3A2C8F→#1E1F5C. Kesin değerler referanstan ölçülür.

## Kullanıcı kararları (2026-12-29)
1. **Analiz kartı: orta yol.** Kart görünümü birebir. Metin: ölçülen olgular + aralarındaki ilişki ve bağlam
   ("kâr artışı ile hacim artışı aynı haftaya denk geliyor", "F/K sektör ortancasının altında", "fiyat 52 haftalık
   aralığının üst çeyreğinde") — yön/hüküm yok ("destekliyor", "pozitif", "devam edebilir", "güçleniyor" yok).
   Kural tabanlı; kartta küçük "kural tabanlı özet · al/sat önerisi değil" (İ6, İ1).
2. **Destek/direnç: geçmiş seviye olarak.** Mevcut `lib/support-resistance` hesabı; etiket "Son 3 ayda fiyatın
   sık döndüğü seviyeler" — kırılım/gelecek iması yok.
3. **Takas sekmesi kalır**, durum: "Takas ve kurum verisi lisanslı; şimdilik gösterilemiyor." KAP yerine mevcut haberler
   (KAP bot korumalı, D19); Haberler sekmesinde "KAP açıklamaları şu an alınamıyor" notu.
4. Logo: izinli logo kaynağı yok → sembol harfli daire rozet (referanstaki boyut/konum). Kaynak bulunursa değiştirilir.

## İlke sınırları (dokunulmaz)
- İ1: AL/SAT/TUT, Pozitif/Zayıf/Riskli, güven %, hedef fiyat, "en güvenilir sinyal" kazanma oranı gösterilmez
  (dürüstlük envanteri Hisse Detay satırları). Mevcut "AI Sinyal" kartı kalkar, yerini E alır.
- Renk yalnız gerçekleşmiş fiyat değişiminde (K1 kararı 1); yeşil grafik = gerçekleşmiş seri.
- Gecikme/tarih etiketi (D35), hata ≠ boş (M4).

## Uygulama notları (2026-12-29, bistai-gelistirici)

**Durum:** 🔵 KISMİ — kod + birim/ilke testleri + K1_GORSEL referansları hazır; denetçi ve müdür onayı bekliyor.

- **Dosyalar:** `components/new/HisseDetayScreen.tsx` yalnız düzenleyici (statik testlerin baktığı başlık/eylem/temel
  veri/haberler blokları orada kaldı); bölümler `components/new/hisse/*`, saf hesap `lib/hisse/*` (bicim, ozet, aralik,
  grafik, gunluk, teknik, finansal); K2 dosya listesi ve yasak kalıplar `lib/k2.ts`.
- **Jetonlar:** `.k2 {}` bloğu (`app/globals.css`), `k2-*` Tailwind renkleri. `:root`/`.dark` değişmedi (K1 jeton
  tabanı korunur). Ekran kökü `k2 dark` sınıfıyla açık temada da referanstaki gibi koyu; gömülü eski bileşenler koyu
  jetonla çizilir. AppShell `/hisse/[sembol]`'de mobil üst çubuğu gizler, zemini ve alt menüyü K2'ye çevirir.
- **Özet:** kural tabanlı, en çok 5 cümle (kâr yıllık değişim → hacim katı + aynı gün fiyat → en yakın geçmiş seviye →
  52 hafta aralığındaki yer → F/K vs sektör ortancası). Yasak ifade listesi `OZET_YASAK` + test. Veri yoksa
  "Özet için yeterli veri bulunamadı."
- **Veri:** fiyat/değişim son günlük mumdan (D8); hacim TL karşılığı `lot × kapanış` ("≈", yaklaşık); işlem adedi
  kaynağı yok → "veri yok"; çeyreklik (önceki çeyreğe göre) kâr değişimi sunulmuyor → "veri yok". Bankada hasılat ve
  nakit dönüşümü "bankada uygulanmaz". Hata ve boş ayrı metinle (M4).
- **Kaldırılan çağrılar (bu ekrandan):** `signal-stats`, `investment-score`, istemcide `computeStockScore` /
  `detectAllSignals`. Uçlar duruyor.
- **Referanstan bilinçli sapmalar:** logo harfli daire (karar 4); kart başlığı "BISTAI Hisse Özeti" + dipnot
  "kural tabanlı özet · al/sat önerisi değil"; fiyat altında kaynak/gün etiketi (D35); 6 zaman aralığı (1A eklendi);
  hacim katı satırı renksiz (renk yalnız fiyat değişiminde); İşlem Adedi "veri yok"; Alarm/Aracı kurum/Portföy
  düğmeleri içeriğin altında; "Gelişmiş AI raporu" satırı korundu; sektör emsalleri Finansal sekmesinde.
- **Alt menü:** etiketler global (Ana Sayfa→/bugun, Piyasalar→/makro, Keşfet→/tarama, Portföy→/portfolyo, Daha Fazla);
  AI Asistan Daha penceresine taşındı. `alt-menu.test.ts`, `k1-kabuk.test.ts` ve 390 px K1 referanslarının yalnız alt
  menü şeridi bilinçli güncellendi.
- **Ölü kod:** `components/new/KarKalitesi.tsx`, `components/new/BankaPaneli.tsx` UI'da artık
  kullanılmıyor; yardımcıları testlerde kullanılıyor — mimari envanterde kaldırma adayı.
- **Boyut:** `/hisse/[sembol]` 70,7 kB / First Load 247 kB → 72,1 kB / 252 kB (CI sahte env derlemesi).

### DÜZELT turu 1 (2026-12-29, denetçi bulguları)

- Piyasa Değeri altındaki günlük değişim satırı kalktı (düşüşte "▼ +%1,82" hatası; D39). Ok/renk/yüzde tek
  kaynaktan (`lib/hisse/bicim.ts` `yonOku`, `yonSinifi`, `yuzdeIsaretli`); Tailwind içerik taraması `lib/hisse/**`'yi kapsar.
- Günlük seri `mumlardanKapanis` kuralıyla (tatil tekrarı atılır, bugünün seans mumu korunur); değişim `gunlukDegisim`;
  hacim katı `goreliHacim5` (yarım gün/0 hacim tabana girmez), seans sürerken yok. Teknik hesaplar da aynı seriden.
- Seans sürerken "Son fiyat" / "… · seans sürüyor" / "kapanış kesinleşmedi"; sonra "Kapanış" (`fiyatDurumu`).
- 1G grafik rengi önceki işlem günü kapanışına göre (başlıkla aynı taban); balon 15 dk mumunun saatini yazar.
- Sektör ortancası yalnız `reliable` (≥ 5 emsal) iken "· N şirket" ile; az emsalde yazılmaz; okuma hatası "alınamadı".
  Ortancanın hesap tarihi uçta yok → envanter 🔵 KISMİ.
- Net kâr: `/api/earnings-quality` yanıtına `quarterlyNetIncome` (son 8 tek çeyrek, `toStandaloneQuarters`) eklendi
  (eklemeli alan; `ai_cache` 3 gün eski kayıtları alan taşımaz → o süre Yahoo "çeyrek belirtilmiyor" etiketiyle).
  Yıllık (aynı çeyrek geçen yıl) ve çeyreklik (önceki çeyrek) değişim çeyrek etiketiyle, "nominal"; taban ≤ 0 ya da
  |değişim| > %500 → yüzde yok, olgu cümlesi ("zarardan kâra geçti"). Özetin kâr cümlesi yalnız bu seriden.
- Haberler: `HaberlerSekmesi` (yalnız `/api/haber`, `/api/kap` + `HaberEtkisi`); HisseDetailClient gömülmüyor.
  `/hisse/[sembol]` First Load 252 kB → 154 kB (34,7 kB sayfa). HisseDetailClient artık tüketicisiz (mimari envanter).
- `KarKalitesi.tsx`, `BankaPaneli.tsx` silindi; G5 testleri Finansal sekmesine taşındı (aynı korumalar).
- Özet: seviye cümlesi yalnız ≥ 2 dönüşlü seviyelerden, "(geçmiş seviye)"; F/K cümlesi yalnız güvenilir emsalde;
  kaynak okunamadıysa "Özet için gereken veri şu an alınamadı."; başlıkta "kural tabanlı" rozeti.
- Tarama "AI skoru" → "Teknik eşleşme puanı (kural tabanlı)" + feragat; HaberEtkisi "taze haber" nötr, "AI tahmini".

### Borsa müdürü son DÜZELT turu (2026-12-29)

- **TÜFE bağlamı (D10):** `/api/earnings-quality` yanıtına `inflation: { yoy, source, asOf, period }` (`lib/hisse/tufe.ts`
  `tufeOlgusu`; `lib/turkey-macro.ts`'in sabit yedek değeri olgu sayılmaz → null). Özetin kâr cümlesi ve Finansal'ın
  yıllık satır dipnotları nominal değişimin yanına "son açıklanan yıllık TÜFE %X — kaynak, gün itibarıyla" yazar
  (kaynak ayı veriyorsa "Kas 2026"); okunamazsa "TÜFE şu an alınamadı". Reel yüzde hesaplanmaz (TMS-29 çift çevirme).
  Sapma: TradingEconomics kazıması ayı vermiyor; ortak kazıyıcı değiştirilmedi, metin "aynı dönemde" yerine
  "son açıklanan … itibarıyla" der (çeyrek dönemiyle aynı ay olduğu iddia edilmez).
- **Çeyreklik değişim kaldırıldı:** önceki çeyreğe göre net kâr değişimi (TMS-29'da dönemler farklı tarihlerin TL'siyle)
  hiçbir dalda yazılmaz; dipnot "İş Yatırım kümülatif tablolarından türetildi · nominal TL". Kullanıcının ilk
  isteğindeki "net kârın çeyreklik değişimi" bu nedenle sunulmuyor.
- **Veri minimizasyonu:** yanıt ham 8 çeyreklik seri yerine `quarterNetIncome: { label, netIncome, yoyBaseLabel,
  yoyRatio, yoyFact }` döner (`ceyrekKarOzeti`, sunucuda). İstemci 3 günlük önbellekte kalan eski `quarterlyNetIncome`
  kaydını da okur.
- BIST 100 rozeti: endeks günü hissenin gününden farklıysa altında kısa tarih. Hacim katı "5 g. ort. ×1,8" (uzun hali `title`).
