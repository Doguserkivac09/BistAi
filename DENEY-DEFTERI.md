# Deney Defteri

> **Neden var:** Tek tek deneyleri kilitlemek proje düzeyindeki çoklu test sorununu çözmez.
> KILL çıkan her fikrin ardından yenisi denenir; on deney sonra biri tesadüfen tutar.
> Bu defter **denenen her hipotezi** sırayla kaydeder. İleride "başarılı" ilan edilecek
> herhangi bir modelin anlamlılığı, buradaki toplam deneme sayısına göre düzeltilir.
>
> **Kural:** Yeni bir hipotez test edilmeden ÖNCE buraya satır açılır. Sonuç ne olursa
> olsun satır silinmez.

## Alan: kısa vadeli hisse sinyali (BIST / ABD)

> ABD hisse evreni 2026-12 kapsam kararıyla koddan kaldırıldı (`docs/specs/2026-12-14-abd-portfoy-temizligi.md`, PR-B).
> ABD satırları tarihçe olarak kalır; silinen betiklerin son hali `847c59e`.

| # | Tarih | Hipotez | Veri / ufuk | Önceden kayıtlı mı | Sonuç | Betik |
|---|---|---|---|---|---|---|
| H1 | 2026-09-11 | 4'lü dip kurulumu (RSI+ADX+VI+OBV, aynı mum) XU100'ü geçer | BIST 1g, 20g sabit ufuk | Evet | ❌ −3,6 [−7,2, −0,1] | `setup-backtest.ts` |
| H2 | 2026-09-11 | Aynı kurulum, "son 5 mumda" bölge tanımı | BIST 1g, 20g | Hayır (sıklığa bakılarak eklendi) | ❌ −1,4 [−3,2, +0,5]; ikinci yarıda RSI'dan kötü | `setup-backtest.ts` |
| H3 | 2026-09-11 | Bölge tanımı eşik ızgarası (36 varyant) | BIST 1g, 20g | Sağlamlık | RSI tabanını 36/36 geçti ama endeksi geçmedi | `setup-backtest.ts` |
| H4 | 2026-09-11 | Kâr alma aynası sonrası düşüş | BIST 1g, 20g | Evet | ❌ +1,7 (düşüş yok) | `setup-backtest.ts` |
| H5 | 2026-09-11 | POST-HOC: RSI≥70 + ADX(+DI) + VI tepe → trend devamı | BIST 1g, 20g | **Hayır (sonuca bakılarak bulundu)** | ⚠️ +3,9 [+2,4, +5,5] — kanıt değil | `setup-backtest.ts` |
| H6 | 2026-09-11 | Swing, bölge tanımı; çıkış tepe / RSI70 / hedef-stop | BIST 1s + 1g, işlem bazlı | Kısmen | BIST 1s tepe çıkışı XU100'e göre +0,8 [+0,1, +1,5]; kullanıcı dairelerini bulamadı | `swing-backtest.ts` (silindi, son hali `847c59e`) |
| H7 | 2026-09-11 | Swing, sıralı tanım (VRT'ye bakılarak kalibre) | BIST 1s + 1g | Hayır | ❌ BIST 1s −0,3; BIST 1g ~0 | `swing-backtest.ts` (silindi, son hali `847c59e`) |
| H8 | 2026-09-11 | Sıralı tanım, ABD yüksek hacimli | ABD 1s + 1g | Hayır | ❌ 1s ~0; ⚠️ 1g +1,1…+1,3 (24/24 pozitif, 5 anlamlı) | `swing-backtest.ts` (silindi, son hali `847c59e`) |
| H9 | 2026-09-11 | Durum tanımı + siyah-beyaz kesişim çıkışı (kullanıcı düzeltmesi) | BIST 1s, ABD 1s + 1g | Hayır | ❌ BIST 1s, ABD 1s ~0; ⚠️ ABD 1g −DI>+DI +1,1 [+0,2, +2,1] | `swing-backtest.ts` (silindi, son hali `847c59e`) |
| H10 | 2026-09-11 | H9 ABD 1g, ileriye dönük | ABD 1g, canlı | **Evet (ileriye dönük)** | ⏹️ **durduruldu** — 2026-12-13 kullanıcı kararı, sonuca bakılmadan (ajan sorgusu yok; kanıt sınırı arşivde); gerekçe: kapsam (ABD evreni kaldırılıyor). `rule_version = durum-v1-1d-di`; kayıtlar `swing_sicil` tablosunda kalır, arşiv `docs/denetim/2026-12-abd-sicil-arsivi.md` (yorumlanmaz). Yeniden başlarsa yeni H satırı açılır, eski kayıtlarla birleştirilmez | `lib/swing-sicil-runner.ts` (silindi, son hali `847c59e`) |
| H11 | 2026-09-11 | Kısa Vade ham sinyalleri mutlak getiride kârlı | BIST, 118 bin sinyal, kanonik ufuk | Hayır (betimleyici) | ❌ %46,2 kazanan, −%0,44 net; evrene göre kıyas YAPILMADI | (geçici betik) |
| H12 | 2026-09-11 | **DENEY-001:** confluence momentum'un üstüne kesitsel bilgi taşır | BIST 1g, 2000–2026 (karar dönemi veri kapısıyla), h=10 | **Evet (kilitli)** | ❌ **KILL** — kısmi IC −0,0001 [−0,0055, +0,0060], MDE 0,0039; bariyer −%0,51/dönem; kararlılık %36 | `deney-001-*.ts` |

| H13 | 2026-09-11 | **DENEY-002 A:** 5 günlük geri dönüş 10g evren fazla getirisini pozitif sıralar (H12'de 2011–21'de görüldü → orada kirli) | BIST 1g, 2001–2010 (veri kapısıyla), h=10 | **Evet (kilitli)** | ❌ **REDDEDİLDİ** — 2002–2010 IC −0,0033 [−0,0144, +0,0071], MDE 0,0052; ilk %10 net −%1,54/10g; kararlılık %28 | `deney-002-a.ts` |
| E1 | 2026-09-11 | **DENEY-002 B (KEŞİF):** 8 basit fiyat özelliği + eşit ağırlıklı EW4 | BIST 1g, 2011-01 → 2021-08 | Keşif (karar vermez) | 🔎 Adaylar: VOL20 +0,066 [+0,054, +0,078] · HACIM_SURPRIZ −0,025 [−0,035, −0,016] · SEKTOR_MOM20 +0,013 [+0,003, +0,022]; EW4 −0,009, net −%0,91 | `deney-002-b.ts` |

| H14 | 2026-09-12 | **DENEY-003 A:** VOL20 (düşük volatilite) 10g evren fazla getirisini pozitif sıralar | BIST 1g, 2021-09 → 2025-12 (ayrılmış), h=10 | **Evet (kilitli)** | ⚠️ **FEATURE** — IC +0,0770, %98,33 GA [+0,0528, +0,0985], 9/9 yarıyıl; ama bariyer net −%0,25/10g (brüt +%0,29 komisyonun altında) | `deney-003.ts` |
| H15 | 2026-09-12 | **DENEY-003 B:** HACIM_SURPRIZ negatif sıralar | aynı | **Evet (kilitli)** | ⚠️ **FEATURE (kaçınma)** — IC −0,0628 [−0,0814, −0,0445], 9/9 yarıyıl; bilgi yalnız uçlarda (D1 +%0,92 / D10 −%1,25); en kötü desili dışlama değeri +%0,141/10g [+0,098, +0,180] | `deney-003.ts` |
| H16 | 2026-09-12 | **DENEY-003 C:** SEKTOR_MOM20 pozitif sıralar | aynı | **Evet (kilitli)** | ❌ **REDDEDİLDİ** — IC −0,0008 [−0,0173, +0,0141]; işaret V1/V2'de dönüyor, kararlılık %44 | `deney-003.ts` |

**Toplam (bu alan):** 16 hipotez, bunlardan 7'si önceden kayıtlı (H1, H4, H12, H13, H14-H16; H14-H16 Bonferroni ile düzeltilir) + 1 ileriye dönük (H10, durduruldu)
+ 1 keşif bloğu (E1, ≈ 21 örtük test).
H3'teki 36 varyant ve H6–H9'daki çıkış × zaman dilimi × ızgara kombinasyonları ayrıca
**~150 örtük test** içerir; bu alanda "anlamlı" çıkacak herhangi bir geriye dönük sonuç bu
sayıya göre düzeltilmelidir.

**Ayrılmış dönem tüketildi (2026-09-12).** 2021-09 → 2025-12 DENEY-003 ile bir kez kullanıldı;
bundan sonra geriye dönük doğrulama için kullanılamaz. Bu alanda yeni bir iddia ancak
**ileriye dönük kayıtla** veya **yeni bir veri kaynağıyla** sınanabilir.

**Bu alanın özeti:** 16 hipotezden 0'ı DOĞRULANDI, 2'si FEATURE (kaçınma/filtre değeri),
kalanı reddedildi. Saf fiyat/hacim özellikleri BIST'te istatistiksel olarak sağlam ama
**ekonomik olarak komisyonun altında** kalıyor.

## Alan: fon uyarıları (ayrı)

| # | Tarih | Hipotez | Sonuç |
|---|---|---|---|
| F1 | 2026-09-09 | Fiyat-yatırımcı ayrışması çöküşü haber verir | ❌ 289 bin fon-gün, kötü sonuç %2,2 vs taban %3,5 |
| F2 | 2026-09-09 | Yatırımcı kaçışı kötü sonucu haber verir | ❌ %2,8 vs %3,5 |
| F3 | 2026-09-09 | Emsale göre sert düşüş, dağılımın genişlediğini haber verir | ✅ %21,5 vs %3,5 (yayında) |
