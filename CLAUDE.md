# Investable Edge (BistAi) — Claude Code Proje Hafızası

> Bu dosya her oturumda otomatik okunur; kısa tutulur (≤ ~200 satır).
> **Tam tarihçe:** `docs/arsiv/CLAUDE-tarihce-2026.md` (2026-12-13'e kadarki her bölüm, olduğu gibi).
> Son güncelleme: 2026-12-30

## Proje

BIST odaklı, AI destekli yatırım analiz platformu. Aşama: **Pre-Alpha** (`changelog.json`, 0.x.y).
Repo: `github.com/Doguserkivac09/BistAi` · Canlı: `bistai.vercel.app` · Ekip: Berk (frontend), Doğuş (backend).

**Ürün ilkesi (kullanıcı, 2026-12-13):** Uygulama yatırımcının işini kolaylaştırmalı ama
**hayal satmamalı, yatırımcıyı manipüle etmemeli, gereken bilgiyi sağlamalı.**

Stack: Next.js 14 App Router · TypeScript · React 18 · Tailwind · Supabase (Postgres + Auth) ·
Vercel (cron dahil) · Anthropic Claude · Yahoo Finance, TEFAS, İş Yatırım, TradingEconomics, FRED.
Evren: 619 BIST sembolü. ABD hisse evreni 2026-12'de koddan kaldırıldı (DB'deki eski ABD satırları duruyor; BIST market filtresi kalır). ABD makro göstergeleri (FRED, US10Y, VIX, DXY) kalır.

## İlkeler — her işten önce

| Belge | İçerik |
|---|---|
| `docs/ILKELER.md` | **İ1–İ9** ürün ilkeleri. En önemlisi **İ1: sicili olmayan karar etiketi yok** — AL/SAT/TUT yalnız ileriye dönük kaydı olan, n ≥ 30, komisyon dahil kıyasa göre farkın %95 aralık alt ucu > 0 olan kurallarda (`lib/sicil.ts`). Diğerleri gözlem gösterir. |
| `docs/MIMARI.md` | M1–M8 mimari ilkeler + yerleşik desenler (yeni ekran, tema, cron+`ai_cache`, market filtresi) |
| `docs/GUVENLIK.md` | G1–G10 güvenlik ilkeleri + dış tüketiciler (Make.com, TradingView, cron, Stripe) |
| `docs/DERSLER.md` | D1, D2… geçmiş hata kök nedenleri (numara sırayla artar) (çift çevirme, US sızıntısı, birim hatası...) |
| `DENEY-DEFTERI.md` | Her hipotez test edilmeden ÖNCE buraya. 16 hipotezden 0'ı doğrulandı; ayrılmış dönem tüketildi. |

`npm test` içindeki **ilke testi** yeni AL/SAT etiketini ve manipülatif dili otomatik yakalar;
mevcut ihlaller `lib/__tests__/fixtures/bilinen-ihlaller.json` (liste yalnız küçülür).

## Ajan ekibi (`.claude/agents/bistai-*.md`)

```
                    Ana oturum (koordinatör — kullanıcıyla konuşan)
          bistai-borsa-muduru                  bistai-yazilim-muduru
   ├ bistai-durustluk-denetcisi              ├ bistai-gelistirici
   ├ bistai-veri-denetcisi                   ├ bistai-mimari-denetcisi
   └ bistai-istatistik-denetcisi             ├ bistai-guvenlik-denetcisi
                                             └ bistai-dogrulayici
          bistai-spec → iki müdürün görüşünden geçer
```
Alt ajan başka alt ajanı başlatamaz: **ana oturum** uzmanları çalıştırır, raporlarını ilgili
müdüre verir. Denetçi ve müdürler dosya değiştirmez. Tasarım: `docs/specs/2026-12-13-ajanli-gelistirme-design.md`.

## İş akışı (zorunlu)

**Büyük iş** (yeni ekran/özellik, skor/sinyal mantığı, veri kaynağı, AI talimatı, envanter düzeltmesi):
1. `bistai-spec` → `docs/specs/<tarih>-<konu>.md` → iki müdürün görüşü → **kullanıcı onayı**
2. `bistai-gelistirici` → önce test, sonra kod
3. Paralel: dürüstlük + veri + mimari + güvenlik denetçileri + doğrulayıcı
   (+ performans/sicil iddiası varsa istatistik). Metne dokunmuyorsa dürüstlük, route/auth/
   bağımlılık/env/DB'ye dokunmuyorsa güvenlik atlanabilir — atlandığı özette yazılır.
4. Raporlar müdürlere: borsa (dürüstlük+veri+istatistik), yazılım (mimari+güvenlik+doğrulayıcı) → ONAY / DÜZELT / RED
5. DÜZELT/RED → geliştiriciye geri → ilgili uzman + müdür tekrar. İki müdür çelişirse **kararı kullanıcı verir**.
6. Kullanıcıya özet (ne değişti, denetçi sonuçları, doğrulama çıktısı) → push onayı → PR → CI yeşil → merge
7. `changelog.json` girişi (kullanıcıya görünen değişiklikse) + bu dosyada "Güncel durum"

**Küçük iş** (tek dosyalık düzeltme, stil, metin): geliştir → doğrulayıcı. Metin değiştiyse
dürüstlük, hesap/veri değiştiyse veri, route/auth/bağımlılık/env/DB değiştiyse güvenlik de çalışır.
**Emin değilsen büyük iş say.**

- Superpowers yüklü oturumda onun beyin fırtınası/plan adımı `bistai-spec`'in yerini tutar; ikisi birden yapılmaz. Spec'ler tek klasörde: `docs/specs/`; planlar `docs/plans/`.
- UI doğrulaması: herkese açık sayfa yerel dev'de; oturumlu sayfa `E2E_EMAIL/E2E_PASSWORD` varsa yerelde, yoksa Vercel preview'da; ikisi de yoksa **"doğrulanamadı"** yazılır, "geçti" denmez.
- Canlı Supabase: ajanlar yalnız **SELECT** çalıştırabilir (kullanıcı izni, 2026-12-13). Migration'ı kullanıcı SQL Editor'da çalıştırır.

## Git akışı

- `main` korumalı (ruleset, 2026-12-16): PR + CI `kontrol` yeşil + dal güncel olmadan merge yok (`docs/MAIN-KORUMASI.md`).
  Doğrudan `main`'e push yok, `--force` yok.
- Özellik dalı → PR → yeşil CI → merge. Claude oturumları kendi `claude/...` dalında çalışır.
- **Push öncesi kullanıcıya sor.** Commit stili: `feat(scope):`, `fix(scope):`, `refactor(scope):`, `docs:`, `test:`, `ci:`.

## Komutlar

`npx tsc --noEmit` · `npm test` (birim + ilke + ajan biçim testleri) · `npm run build` ·
`npm run e2e:smoke` · CI: `.github/workflows/ci.yml` (tsc → test → build → bağımlılık kapısı → gitleaks).
Build `.env.local` olmadan sahte env ile geçer (ci.yml'deki set).

## Aktif bayraklar (tek anahtar)

| Bayrak | Dosya | Durum |
|---|---|---|
| `PREMIUM_PREVIEW = true` | `lib/tier-guard.ts` | **GEÇİCİ** — pro/premium herkese açık (tanıtım), "PREMIUM" rozetleri duruyor; kapatmak için `false` + deploy. AI maliyetini izle. |
| `MAINTENANCE = { viop: true, firsatlar: true }` | `lib/maintenance.ts` | VIOP ve Kısa Vade Fırsatlar bakımda (118 bin sinyal: %46 kazanan, −%0,44 net → yazı-tura). `/api/firsatlar` CRON_SECRET'lı isteğe açık (fırsat sicili birikiyor). |
| `MAINTENANCE.aiPortfoyler = true` | `lib/maintenance.ts` | AI Portföyleri (Haftanın Seçimleri, Aegis BIST, APEX BIST) gizli: hub bakım ekranı, 3 detay sayfası 307 → hub, 3 okuma API'si 503, nav linki ve Bugün şeridi yok. İç not: cron'lar ölçmeye devam ediyor; veri betimleyici, sicil değil; geri açma şartı spec'te (a)-(d) (`docs/specs/2026-12-14-abd-portfoy-temizligi.md` Amaç 1); teknik ön koşul: weekly-picks fan-out'una paylaşılan RL (güvenlik envanteri #132). Geri açma: `false` + deploy. |

## Bekleyen manuel adımlar (kullanıcı tarafı)

- [x] Supabase: `20261216_veritabani_temizligi.sql` ✅ çalıştırıldı (2026-12-16; DB 435 → 378 MB; rapor `docs/notlar/2026-12-16-veritabani-incelemesi.md`)
- [x] GitHub `main` koruması ✅ (2026-12-16, ruleset: PR zorunlu, `kontrol` yeşil + dal güncel, force push/silme engeli — API ile doğrulandı)
- [ ] Denetim manuel adımları M-1…M-6 — `docs/denetim/2026-12-ozet.md` (Vercel `CRON_SECRET`, Make.com, Supabase SELECT'leri, MCP erişimi)
- [x] Supabase: `20260910_fund_real_category.sql` ✅ canlıda (2026-12-16 SELECT: `fund_meta.category_name` sütunları mevcut)
- [ ] Make.com senaryosu `/api/signals/latest` → `/api/changelog/latest` (Telegram yama notu)
- [ ] Vercel env: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TRADINGVIEW_WEBHOOK_SECRET` (TradingView köprüsü uçtan uca test edilmedi)
- [ ] Supabase Google/Apple OAuth provider'ları
- [ ] Stripe env anahtarları (hesap açılınca)
- [ ] `scripts/fund-categories.ts BES 400` koşusu (yerel, ev IP'si)
- [ ] (gerektiğinde) Şirket logoları: unvan/kod/logo değişikliği ya da yeni halka arzda `logolar.yml` dispatch → `npx tsx scripts/logolar/onayla.ts <aday-kökü>` → gözle kontrol; kaldırma talebi `npx tsx scripts/logolar/kaldir.ts <SEMBOL>` (spec K3 A0 madde 11)
- [ ] Borsa İstanbul 2027 tatil duyurusu yayımlanınca `lib/time-align.ts` `TR_TATILLERI[2027]` / `TR_YARIM_GUNLER[2027]` teyidi (şu an Diyanet kaynaklı; ek idari izin/köprü günleri dahil)

## Güncel durum (ayrıntı: arşivdeki aynı adlı bölüm)

**Yeni tasarım (AppShell, açık/koyu tema):** Bugün v3 (`/bugun`, gözlem akışı — hüküm yok) ·
Portföyüm hub · Fırsatlar (bakımda) · Piyasa hub (`/makro`) · AI Asistan (`/sohbet`) · Profil ·
Giriş/Kayıt/Karşılama · Tarama · Sektör detay · AI Portföyleri (bakımda) · Yardım · Hisse Detay v2
(sekmeli; Teknik/Temel native, Haberler eski bileşen) · VIOP hub (bakımda) · Fonlar + Fon detay.
Eski tasarımda kalan sayfalar var (eski Navbar/Footer ile) — mimari envanterde kaldırma sırası çıkacak.

**Motorlar:** Fon motoru (TEFAS 643 + BES 364 fon, 240 gün; yalnız F3 "sert düşüş" uyarısı
doğrulandı) · Veri arşivi (`veri_arsivi`, point-in-time revizyon günlüğü, hafta içi 19:00) ·
Swing sicili (H10, ABD 1g) durduruldu, kodu silindi — `swing_sicil` tablosu kalır, arşiv `docs/denetim/2026-12-abd-sicil-arsivi.md` · Fırsat sicili (`firsat_picks`) ·
Temel analiz yığını (Piotroski/Altman/Beneish/DuPont, peer, GARP) · Uzun vade kompozit · Büyüyen şirketler ·
Haber etkisi (event-study) · Telegram yama notu (`/api/changelog/latest`) · TradingView→Telegram köprüsü.

**Bilinen veri sınırları:** KAP bot korumalı (aşılmaz) · TCMB EVDS ölü (TR makro: TradingEconomics) ·
CDS ücretsiz kaynak yok (proxy etiketli) · takas/AKD ücretsiz kaynak yok (1 Oca 2025'ten beri BIST lisanslı, kullanıcı başı; tahmini sabit maliyet yılda ~200 bin–1 milyon TL+; spec `docs/specs/2026-12-22-takas-verisi.md`, kullanıcı kararı: şimdilik yok). Hisse Detay kartı "Sahiplik yapısı (Yahoo)" (takas değildir).

**Ajanlı geliştirme kuruluşu (2026-12-13):** ✅ ilkeler, 10 ajan, CI, ilke testi, pilot envanterler.
**D-1 ön kapı (2026-12-13):** ✅ eski landing + `/api/ticker` silindi; giriş/kayıt/karşılama vaatleri tek kaynak (`lib/on-kapi-metinleri.ts`), getiri rakamları ve okunmayan seçim için "AI kişiselleştirme" vaadi kalktı; Profil risk profili kayıttan.
**Düzeltme yol haritası:** `docs/denetim/2026-12-ozet.md` (Faz 1 güvenlik: cron başlık açığı → sır yoksa açık uçlar →
RLS → AI bütçe → Next 15.5+ · Faz 2 dürüstlük: Landing uydurma sinyaller, Telegram, Hisse Detay hüküm kartları,
LLM talimatları). **Sicil:** eşiği geçen kural yok; canlı ölçüm bekliyor (`scripts/sicil-olcum/`).
Deneme spec'i `docs/specs/2026-12-13-hisse-detay-gozlem-karti.md` müdürlerden DÜZELT aldı.
**2026-12-15/16:** ✅ AI Portföyleri bakım bayrağı arkasında (PR #20) · ✅ fiyat alarmı/bilanço e-postası `auth.users`'tan (PR #26; teslim canlıda doğrulanmadı) · ✅ DB temizliği (PR #25, canlıda; 435 → 378 MB) · ✅ ABD evreni koddan kaldırıldı (PR #21).
**Sayfa geçişi Faz 1 (2026-12-20):** ✅ TAMAMLANDI (PR #28) — yeni tasarım sayfaları `app/(uygulama)/` route grubunda kalıcı kabukla; `loading.tsx` + "Edge çizgisi" geçiş animasyonu; middleware `getClaims`. Oturumlu sayfalar kullanıcı tarafından preview'da doğrulandı. Faz 2 (`sin1` bölgesi): 🔵 KISMİ (2026-12-21) — PR #30 ile denendi, deploy'dan hemen sonraki soğuk tek ölçümle (macro 33,8 sn) PR #32'de geri alındı; ısınınca sin1'de veritabanı ağırlıklı uçlar hızlı (macro ~0,3 sn, fonlar ~0,8 sn), Yahoo çeken uçlar ~0,2 sn yavaş. Adil karşılaştırma (`.github/workflows/hiz-olcum.yml`: 10 dk ısınma + 3 tur, önbelleksiz API, ortanca; ABD'deki koşucudan) ortanca ms iad1→sin1: macro 2637→486, fonlar 2280→1585, sectors 697→1069, haber 638→1084, ohlcv 193→321, symbol-search 179→321, sayfa HTML/RSC ~165–270→~325–475. Kazanç yalnız iki DB ağırlıklı uçta, diğerleri yavaşladı → PR #34 sin1 denemesi PR #35 ile geri alındı, iad1'de kalındı (2026-12-21). Sıradaki: macro/fonlar uçlarında DB gidiş-dönüşünü azaltmak (paralel sorgu/önbellek). Spec `docs/specs/2026-12-20-sayfa-gecisi.md`.
**Sayfa hızı Faz 3 (2026-12-21):** 🔵 KISMİ (PR açılıyor) — `/api/ohlcv` seansa duyarlı CDN önbelleği (`lib/cache-headers.ts`, 18:45'e kadar kısa), Sektörler 61 istek → tek `/api/sectors` (`semboller`/`eksik`/`asOf`, `lib/sector-returns.ts`), macro/fonlar swr, hata yanıtları no-store. İki müdür ONAY; canlı hız ölçümü bekliyor. Envanter notları spec'te: `docs/specs/2026-12-21-sayfa-hizi.md`.
**Sunucu önbelleği Faz 4 (2026-12-21):** 🔵 KISMİ (PR açılıyor) — `/api/sectors` ve `/api/macro` okuma yolu paylaşımlı Next Data Cache'te (`lib/sunucu-onbellek.ts`, 300 sn, yaş sınırı 10 dk / 2 sa, kapanış öncesi kayıt seans sonrası bayat — D33); eksik/yedek veri yazılmaz; cron/sicil yolları önbelleksiz. Piyasa/Fonlar/Fon detay hesap/tarama anını gösterir. İki müdür ONAY; canlı soğuk açılış ölçümü bekliyor. Envanter: `docs/specs/2026-12-22-sunucu-onbellegi.md`.
**Dünya Gündemi Faz 1a (2026-12-21):** ✅ TAMAMLANDI (PR #29; migration canlıda, izinler SELECT ile doğrulandı) — `/makro/dunya` yalnız resmi kurum yayınları (Fed, ECB, EC, EIA) + kaynak durumu; GDELT yalnız sayılır, şartı okunmamış yayının başlık metni saklanmaz. 7 günlük ölçüm sürüyor → Faz 1b kararı kullanıcıda (resmi-only / lisanslı kaynak / dondur). Spec `docs/specs/2026-12-20-dunya-gundemi.md`.
**Piyasa büyük resim Faz 1a+1b (2026-12-22):** ✅ Faz 1b — Piyasa "Büyük resim" sekmesiyle açılır (`?tab=` emtia/sektorler/gundem), varlıklar şeridi (40 günlük tek çağrı, son kayıt yaşı/bayat — D34), sektör fiyat ivmesi (60 gün verisi yoksa hızlanan sayılmaz), dünya gündemi tür + konu listeleri (Fed/ECB üstte), resmi kayıt 365 gün; `/api/dunya-gundemi` `resmi` alanı kalktı. Faz 1a: olay türü + "Konu: X" rozeti, Altın/Brent ilgili resmi haber. Envanter B9 spec'te `docs/specs/2026-12-22-piyasa-buyuk-resim.md` (ResmiAciklamalar ölü, Gündem hata≠boş, n60 motora, fetchMacroHistory).
**G5 hız sınırı (2026-12-22):** ✅ canlıda (PR #41; IP kaynağı, 5 fan-out ucuna RL + evren, güvenli yönlendirme; canlı kontrol 11. istek 429).
**Portföyüm hızı (2026-12-22):** ✅ toplu kapanış ucu `/api/ohlcv/toplu` (25'lik parça, RL 20/dk), maliyetle doldurma yok (n/N kapsam), fiyat yaşı/bayat/kapanış oturma (18:45) etiketleri, "Portföy özeti" (AI etiketi kalktı); oturumlu UI doğrulanamadı. Spec `docs/specs/2026-12-22-portfoy-hizi.md` (envanter: bedelsiz/bölünme lot uyarısı, /sohbet İ1, hub sigMap kanonik).
**K1 tasarım yenilemesi (2026-12-27):** spec `docs/specs/2026-12-27-tasarim-k1.md` onaylı (giriş/kayıt/karşılama hariç; renk yalnız fiyat değişiminde). 🔵 KISMİ: Faz 1a ✅ (PR #46) · Faz 1b kabuk/AltMenu/Daha ✅ (PR #47) · Faz 1c Piyasa (tüm sekmeler + /makro/dunya; Faz 6'nın Emtia/Gündem/Dünya kısmı öne alındı) ✅ · Piyasa'da CDS gizli (proxy kalibre değil; makro skor hâlâ okuyor, dürüstlük envanteri #6) · Faz 2 Bugün (C seçeneği: bloklar kalır, kısa; zaman kapılı özet, D37/D38) ✅ (PR #49) · sıradaki Faz 3 Portföy. Ayrı küçük iş: yarım gün "BIST açık" etiketi (2027-03-08 öncesi).
**2027-01-02 K4 Bugün sinematik:** ✅ A0 açık sekme tazelemesi + bayat etiketi (PR #58) · ✅ `ws` güvenlik güncellemesi (PR #59) · ✅ A1 masaüstü kahraman + alt şerit (≥1024 px; spec `docs/specs/2027-01-02-bugun-sinematik-akis.md`) · ✅ A2 zaman çizelgesi 1G/1H/1A/6A/1Y · B (haber işaretleri) dünya gündemi toplamasının 28 Ara'dan beri durması (T-1) çözülmeden başlamaz.
**G-1 cron kapısı:** ✅ canlıda (2026-12-15, PR #19; `lib/auth/guards.ts` `requireCron`, yalnız Bearer; smoke 401/401 + 24 saat izleme temiz) —
runbook `docs/denetim/2026-12-g1-deploy-runbook.md`. Sonrasında yerelde cron/dev uçları `.env.local`'da `CRON_SECRET` ister.
**K2 Hisse Detay (2026-12-29):** ✅ TAMAMLANDI (PR #50, canlıda 2026-12-29) — spec `docs/specs/2026-12-29-k2-hisse-detay.md`: referans koyu dil yalnız `/hisse/[sembol]`'de (`.k2` jetonları, `lib/k2.ts`), 5 sekme, kural tabanlı özet (`lib/hisse/*`, TÜFE bağlamı, çeyreklik değişim TMS-29 nedeniyle yok), İ1 hükümleri kalktı (ihlal tabanı 12 → 0), First Load 247 → 155 kB; alt menü global (Ana Sayfa · Piyasalar · Keşfet · Portföy · Daha Fazla). Oturumlu gerçek hesap doğrulaması yapılamadı. Açık NOT'lar envanterlerde (computeTTM ardışıklık, sabit TÜFE 33 → TMS-29 tahmini, eski `ai_cache` dalı, ölü `HisseDetailClient` zinciri). Sıradaki: K2 dilini Ana Sayfa/Portföy'e taşımak.
**K3 Ana Sayfa + Portföy (2026-12-30):** 🔵 KISMİ — spec `docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md` (kullanıcı kararları: selam + endeks kutuları geri, vitrin fotoğrafı İstanbul silueti, gerçek şirket logoları, portföy grafiği yalnız 1H/1A, sektör halkası). Faz A0-a ✅ (PR #51; logo altyapısı `scripts/logolar/*`, `.github/workflows/logolar.yml`, `SembolLogosu`) · Faz A ✅ Ana Sayfa K2 (selam, endeks kutuları, günün özeti, Radarım; logolar gelene dek harf dairesi). Sektör dili ✅ (PR #53) · Faz B ✅ Portföy K2 (değer + getiri notu + aynı ağırlıkta risk satırları, 1H/1A grafik, sektör halkası, ayrı "AI" satırı; eski sekmeler `EskiSekmeler.tsx`, next/dynamic; First Load 124→116 kB). Faz C ✅ Takip/Alarmlar/Sinyal Takip K2 (hüküm sütunu ve teknik puan kalktı, bayat satır, alarm kontrol notu; dürüstlük envanteri 46-47; iki müdür ONAY 2026-12-30). A0-b ✅ logolar (99 / 619 şirket sitesinden; SPK mührü, bayi/ana şirket/grup logoları, rozetler, kırpık ve yazı logoları elendi; `scripts/logolar/onayla.ts` kuralları + `elle-red.json`; iki müdür ONAY 2026-12-30). Kalan: vitrin fotoğrafı (HERO_FOTO).

## Görev tamamlama kuralı

Bir iş bitince ilgili belgede (bu dosya, spec veya envanter) durum yazılır:
✅ TAMAMLANDI (tarih) · 🔵 KISMİ (ne yapıldı) · ❌ İPTAL (neden). Kullanıcıya görünen
değişiklik → `changelog.json` (patch/minor/major).

## Ortam değişkenleri

Şablon: `.env.local.example`. Zorunlu: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY` (`lib/env.ts` Zod şeması). Diğerleri: `ANTHROPIC_API_KEY`, `CRON_SECRET`,
`SOCIAL_API_KEY`, `RESEND_API_KEY`, `FRED_API_KEY`, `ALPHA_VANTAGE_API_KEY`, `NEXT_PUBLIC_SITE_URL`,
`TELEGRAM_*`, `TRADINGVIEW_WEBHOOK_SECRET`, `STRIPE_*`, `ENABLE_ECONOMIC_CALENDAR`.
Sırlar asla koda/repoya/loga yazılmaz; `NEXT_PUBLIC_` önekiyle sır olmaz.

## Sık kullanılan referanslar

Cron tablosu → `vercel.json` (scan-cache `?part=1|2`; ayrıntılı açıklamalar arşivde) ·
Supabase tabloları/migration'lar → `supabase/migrations/` + arşivdeki "BEKLEYEN MANUEL ADIMLAR" ·
Tasarım teslim paketleri → `design_handoff_*/README.md` · Eski planlar → `docs/planlar/`.
