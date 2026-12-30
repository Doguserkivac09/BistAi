# BistAi Ürün İlkeleri

> **Uygulama yatırımcının işini kolaylaştırmalı ama hayal satmamalı, yatırımcıyı manipüle
> etmemeli, gereken bilgiyi sağlamalı.** (kullanıcı, 2026-12-13)
>
> Her ilke bir denetçinin evet/hayır diye kontrol edebileceği biçimde yazılmıştır.
> Denetleyen ajan: `bistai-durustluk-denetcisi` (İ1–İ8), `bistai-istatistik-denetcisi` (İ1, İ9).
> Otomatik kontrol: `lib/__tests__/ilkeler.test.ts` (İ1 etiketleri, İ5 kelimeleri) ·
> `lib/sicil.ts` (İ1 eşiği).

## İ1 — Sicili olmayan karar etiketi yok

**Kural:** Alım/satım yönlü hüküm (AL, SAT, TUT, GÜÇLÜ AL/SAT, LONG/SHORT, "giriş
fiyatı", "hedef", hüküm gibi sunulan skor) yalnız o kuralın **sicili** varsa gösterilir.
Yoksa yüzey **gözlem** gösterir: ne oluyor, hangi veri, neye dikkat — hüküm yok.

**Sicil** (hepsi birden): (1) ileriye dönük kayıt — karar verildiği an kaydedilmiş,
backtest sayılmaz · (2) **n ≥ 30** kapanmış karar · (3) kontrol grubuna (rastgele giriş)
veya endekse göre fark, **komisyon dahil** · (4) farkın **%95 güven aralığı alt ucu > 0** ·
(5) kural ölçüm boyunca değişmemiş (değişirse sürüm artar, sayaç sıfırlanır).
Hesap: `lib/sicil.ts` → `sicilDurumu()`; kayıtlı kurallar `SICIL_DEFTERI`.

**İstisna — risk uyarısı:** Yalnız "dikkat" diyen uyarı, önceden kayıtlı ve
`DENEY-DEFTERI.md`'ye işlenmiş tek seferlik ölçümle doğrulanmışsa kalabilir; ölçüm yanında
gösterilir, ileriye dönük kaydı başlatılır (bugün: fon "emsale göre sert düşüş", F3).

**Sicil gösterimi:** başlangıç tarihi · kapanmış karar sayısı · kıyasa göre fark + aralık ·
kazanma oranı · en kötü sonuç.

**Denetçi bakar:** etiket var mı → `SICIL_DEFTERI`'nde kaydı ve `gecerli` durumu var mı?
- ✅ "Hacim 5 günlük ortalamanın 2,1 katı · bilanço 4 gün sonra"
- ❌ "AL · Skor 78" (sicilsiz)

## İ2 — Her sayı kaynağını ve tarihini taşır

Fiyat/oran/skor gösteren yüzeyde kaynak ve "son güncelleme" görünür (en az tooltip/alt not).
Beklenen tazelikten eski veri "bayat" diye işaretlenir.
- ✅ "Kapanış 42,10 ₺ · Yahoo · 15 Eyl 18:10"  ❌ tarihsiz fiyat

## İ3 — Yedek/tahmin veri gerçek gibi sunulmaz

Fallback, proxy, sabit veya yaklaşık değer etiketlenir (🟢 canlı / 🟡 yedek / 🔴 sabit).
Veri yoksa "veri yok" denir; boşluk sıfır, ortalama veya sabitle doldurulmaz.
- ✅ "CDS: proxy ⓘ"  ❌ USD/TRY türevini "CDS" diye göstermek

## İ4 — Risk, getiriyle aynı görünürlükte

Getiri/potansiyel gösteren kartta ilgili risk (en kötü sonuç, düşüş, volatilite, bilanço
yakınlığı, kaldıraç/teminat) **aynı kartta, aynı görsel ağırlıkta** yer alır.
- ❌ büyük yeşil "+%18 potansiyel", küçük gri "risk yüksek"

## İ5 — Manipülatif dil yok

Yasak: aciliyet, kesinlik, sürü baskısı, abartılı hedef, korku pazarlaması.
**Liste tek kaynak:** `lib/ilkeler/yasak-kelimeler.ts` (`YASAK_KALIPLAR`) — şu an:
"son fırsat", "kaçırma(yın)", "hemen al", "kesin kazanç/getiri", "garanti", "%100 kazanç",
"kaçınılmaz", "herkes alıyor", "roket", "x10", "uçuşa geç".
İstisnalar: banka adı ("Garanti BBVA/Bankası", `'Garanti'`, `GARAN`) ve **olumsuzlanmış
kesinlik** — aynı ya da sonraki satırda "değil/verilmez/edilmez/…" varsa feragat metnidir
("…garantisi değildir"). Kullanıcıya görünen metinde (app/, components/) otomatik test arar;
karar etiketleri (İ1) ayrıca lib/ ve types/ altında ve JSX metninde (`>AL<`) aranır.

## İ6 — Yapay zekâ metni de aynı kurallara tabidir

LLM'e giden tüm sistem talimatları İ1–İ5'i içerir: sicilsiz AL/SAT hükmü yok, belirsizlik
söylenir, kesinlik dili yok. Tek kaynak: `lib/ilkeler/llm-kurallari.ts` (`LLM_ILKE_BLOGU` +
`ilkeliSistem(ozel)` sarmalayıcısı); her LLM çağrısının `system:` argümanı bundan üretilir
(kapsam testi `lib/__tests__/llm-talimat-kapsami.test.ts`). Taşınan: `app/api/chat/route.ts`
(`lib/sohbet/talimat.ts`, 2026-12-30). Henüz taşınmayan 15 dosya yalnız küçülen izin listesinde
(`lib/__tests__/fixtures/llm-ilke-disi.json`); sıra `docs/specs/2026-12-30-ai-asistan-talimati.md`.
AI metni "✦ AI" diye etiketlenir; kural tabanlı metin AI diye sunulmaz.

## İ7 — "Ne yapmalısın" değil "neye bakmalısın"

Basitleştir ama yönlendirme: verinin ne anlama geldiği, neyle birlikte okunduğu, neyin
bilinmediği.
- ✅ "Hacimli düşüş: satış baskısına işaret edebilir; tek başına yön göstermez"
- ❌ "Şimdi sat"

## İ8 — Yasal feragat gerekli ama yeterli değil

Analiz/sinyal içeren her ekranda `YasalFeragat` bulunur. Feragat İ1–İ7 ihlalini
meşrulaştırmaz: sicilsiz etiket feragatla kurtarılmaz.

## İ9 — İddia ölçülmeden yayınlanmaz

Yeni "avantaj/edge" iddiası `DENEY-DEFTERI.md`'ye **önceden kaydedilir**, ileriye dönük veya
yeni bir veri kaynağıyla sınanır. Ayrılmış dönem (2021-09 → 2025-12) **tüketildi** —
geriye dönük doğrulamada tekrar kullanılamaz. Çoklu test sayısı defterden düzeltilir.
