# `main` Koruması ve Git Akışı

> Kullanıcı kararı (2026-12-13): otomatik kontrol kötü kodu **durdursun**.
> Kontroller yeşil olmadan `main`'e kod girmez; Vercel production yalnız `main`'den çıkar.

## 1. Repo sahibinin yapacağı tek seferlik ayar (Doğuş)

Claude bu ayarı yapamaz; GitHub'da repo yöneticisi yapmalı.

1. GitHub → `Doguserkivac09/BistAi` → **Settings** → **Branches** (veya **Rules → Rulesets**).
2. **Add branch protection rule** (ya da *New ruleset* → hedef: `main`).
3. Şunları işaretle:
   - **Require a pull request before merging** (onay sayısı: ekip isterse 1, yoksa 0)
   - **Require status checks to pass before merging** → arama kutusuna `kontrol` yaz ve seç
     (CI en az bir kez çalışmış olmalı ki listede görünsün)
   - **Require branches to be up to date before merging**
   - **Do not allow bypassing the above settings** (yöneticiler dahil — isteğe bağlı ama önerilir)
   - **Allow force pushes: kapalı** · **Allow deletions: kapalı**
4. Kaydet. Doğrulama: yerelden `git push origin main` denemesi reddedilmeli.

## 2. Vercel kontrolü

Vercel → Project → **Settings → Git** → *Production Branch* = `main`. PR'lar otomatik preview
deploy alır; production yalnız `main`'e merge ile çıkar. (İsteğe bağlı: *Deployment Checks*
ile GitHub `kontrol` kontrolünü production için zorunlu kıl.)

## 3. Yeni Git akışı (herkes için)

```
git checkout main && git pull
git checkout -b feat/<konu>          # veya fix/<konu>
# ... değişiklik + commit ...
git push -u origin feat/<konu>
# GitHub'da PR aç → CI "kontrol" yeşil → preview'da bak → merge
```
`main`'e doğrudan push yok. Claude oturumları kendi `claude/...` dalında çalışır ve PR açar.

## 4. CI ne kontrol ediyor (`.github/workflows/ci.yml`)

1. `npm ci` 2. `npx tsc --noEmit` 3. `npm test` (birim testler + **ilke testi**: yeni AL/SAT
etiketi veya manipülatif dil → kırmızı; ajan dosyası biçimi) 4. İhlal tabanı yalnız küçülür
(`bilinen-ihlaller.json` hedef daldakinden büyükse kırmızı — `scripts/taban-kontrol.ts`)
5. `npm run build` (sahte env) 6. Bağımlılık açığı kapısı (npm audit hata verirse de kırmızı —
kapı kapalı başarısız olur) 7. Sır taraması (gitleaks).

## 5. Bilinen açıklar (bağımlılık kapısının istisnaları)

Liste `lib/ci/audit-kontrol.ts` → `BILINEN_ACIKLAR`. **Yalnız küçülür.**

| Paket | Önem | Neden hâlâ var | Kapanış yolu |
|---|---|---|---|
| `next` 14.2.35 | **kritik** (Image Optimization API'de kimliksiz uzaktan kod çalıştırma dahil 27 bildirim) | Tüm düzeltmeler Next 15.5.x+ — major yükseltme (async `params`, önbellek varsayılanları değişir) | Güvenlik envanterinde **1. öncelik**: ayrı spec + yükseltme işi |
| `postcss` (Next içi) | yüksek | Next'in kendi bağımlılığı | Next yükseltmesiyle kapanır |

2026-12-13: `npm audit fix` (kırıcı olmayan) ile 14 açıktan 11'i kapandı;
`@anthropic-ai/claude-code` üretim bağımlılığından `devDependencies`'e taşındı.
