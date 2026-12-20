# Sicil ölçüm sorguları (İ1)

Yazan: `bistai-istatistik-denetcisi`, 2026-12-13 pilot. **Yalnız SELECT** — Supabase SQL Editor'da ya da
BistAi projesine bağlı MCP ile çalıştırılır. Canlıda henüz koşulmadı ve sözdizimi canlıda doğrulanmadı
(pilot oturumun Supabase bağlantısı BistAi projesini görmüyordu).

Ortak kalıp: `ort ± 1,96·s/√n` (`lib/sicil.ts` `farkGuvenAraligi`); sınıf `sicilDurumu` ile aynı
(n<30 → yetersiz-orneklem, alt≤0 → anlamsiz, aksi → gecerli). Komisyon gidiş-dönüş 0,004 (ondalık) =
0,4 puan (yüzde birimli tablolar). `alt_bonferroni` sütunu: ~38 test için z = 3,21.

Önce DENEY-DEFTERI'ne "H17: İ1 pilot sicil ölçümü, ~38 test, Bonferroni z=3,21" satırı açılmalı (İ9/D25).
Sicil sayılmayan seriler (giriş uyumsuzluğu, kıyas yok): weekly_picks ana seri, firsat_picks ana seri,
ai_portfolio, apex_us, aegis_us — sorgular yalnız betimleyicidir. Ayrıntı: `docs/denetim/2026-12-durustluk-envanteri.md`.
`apex_us.sql`, `aegis_us.sql`, `swing_sicil.sql`: ABD kodu 2026-12-14 (PR-B) silindi, tablolar durdukça sorgular geçerli;
H10 swing sicili durduruldu (yorumlanmaz), tek seferlik arşiv `docs/denetim/2026-12-abd-sicil-arsivi.md`.

Cron koşmadığı/yanlış koştuğu günler `BOSLUK-GUNLUGU.md`'ye yazılır; ölçümde o kayıtlar dışlanır (B6, G-1).
