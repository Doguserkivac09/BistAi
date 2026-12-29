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
