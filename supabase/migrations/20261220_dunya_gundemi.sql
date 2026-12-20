-- DÜNYA GÜNDEMİ — 8 tablo (spec: docs/specs/2026-12-20-dunya-gundemi.md, "Veri modeli"; 2026-12-20)
--
-- Kullanıcı Supabase SQL Editor'da çalıştırır (ajanlar canlıya yazmaz). Faz 1a yalnız dunya_haberleri,
-- dunya_kosular ve dunya_gkg_dosyalari'na yazar; diğer tablolar Faz 1b/2 için şimdiden kurulur.
--
-- YETKİ (Y4/Y5): her tabloda RLS açık + anon/authenticated'dan her şey geri alınır. Yazma politikası YOK:
-- yalnız service_role (cron) yazar, RLS'yi atlar. Okunabilir tablolara yalnız SELECT verilir.
--   * dunya_haberleri: SÜTUN düzeyi GRANT (8 sütun). baslik_ai_girdisi (gizli AI girdisi; yalnız resmi akışta ve
--     şartı okunup uygun bulunan yayında dolu, 30 gün sonra NULL), varlik_gruplari, baslik_hash, temalar ve kuyruk
--     sütunları anon'a VERİLMEZ. Üçüncü taraf başlığı hiçbir yanıtta görünmez (spec "Başlık politikası"; açık soru 1,
--     2026-12-20 kullanıcı kararı: şartı okunamayan yayının başlık metni saklanmaz).
--   * dunya_kosular: 5 sütun (parca, baslangic, bitis, durum, kaynak_durumu). Token, hata özeti gizli.
--   * dunya_gkg_dosyalari: GRANT yok (yalnız service_role).
--   * SECURITY DEFINER görünüm/fonksiyon yok.
--
-- KONTROL (kabul 14): migration'dan sonra anon anahtarla REST denemesi:
--   dunya_kosular?select=*            → 42501
--   dunya_haberleri?select=*          → 42501
--   dunya_haberleri?select=baslik_ai_girdisi → 42501
--   dunya_haberleri?select=id,url,yayinci_kimligi → yalnız resmi ve görünür hikâyeye bağlı satırlar
--   dunya_gkg_dosyalari?select=damga  → 42501
--   herhangi bir tabloya INSERT       → yetki hatası

BEGIN;

SET LOCAL lock_timeout = '5s';

-- ── 1. Haberler (GKG + resmi akışlar) ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dunya_haberleri (
  id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  haber_kodu         bigint      GENERATED ALWAYS AS IDENTITY UNIQUE,
  kaynak_turu        text        NOT NULL CHECK (kaynak_turu IN ('gdelt', 'resmi')),
  url                text        NOT NULL UNIQUE CHECK (url ~ '^https?://'),
  alan_adi           text        NOT NULL,
  yayinci_kimligi    text        NOT NULL,
  dil                text        NOT NULL,
  temalar            text[]      NOT NULL DEFAULT '{}',
  ulke_kodlari       text[]      NOT NULL DEFAULT '{}',
  haber_zamani       timestamptz NOT NULL,
  gkg_damga          text        CHECK (gkg_damga IS NULL OR gkg_damga ~ '^[0-9]{14}$'),
  baslik_hash        text        NOT NULL,
  baslik_ai_girdisi  text CHECK (char_length(baslik_ai_girdisi) <= 300),
  varlik_gruplari    text[]      NOT NULL DEFAULT '{}',
  baslik_gosterilir  text CHECK (char_length(baslik_gosterilir) <= 300),
  alinma_zamani      timestamptz NOT NULL DEFAULT now(),
  islendi_zamani     timestamptz,
  deneme_sayisi      int         NOT NULL DEFAULT 0,
  islem_sonucu       text        CHECK (islem_sonucu IN ('atandi', 'eslesmedi', 'hata', 'bayat')),
  CONSTRAINT dunya_haberleri_baslik_gosterilir_resmi CHECK (kaynak_turu = 'resmi' OR baslik_gosterilir IS NULL)
);

ALTER TABLE public.dunya_haberleri ADD COLUMN IF NOT EXISTS varlik_gruplari text[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS dunya_haberleri_zaman ON public.dunya_haberleri (haber_zamani);
CREATE INDEX IF NOT EXISTS dunya_haberleri_baslik_hash ON public.dunya_haberleri (baslik_hash);
CREATE INDEX IF NOT EXISTS dunya_haberleri_kuyruk ON public.dunya_haberleri (islendi_zamani) WHERE islendi_zamani IS NULL;
CREATE INDEX IF NOT EXISTS dunya_haberleri_tur_zaman ON public.dunya_haberleri (kaynak_turu, haber_zamani);

-- ── 2. Hikâyeler (Faz 1b) ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dunya_hikayeleri (
  id                                uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  baslik                            text        NOT NULL CHECK (char_length(baslik) <= 80),
  ozet                              text        NOT NULL CHECK (char_length(ozet) <= 300),
  durum                             text        NOT NULL DEFAULT 'izleniyor' CHECK (durum IN ('izleniyor', 'aktif', 'sonuk')),
  varlik_gruplari                   text[]      NOT NULL DEFAULT '{}',
  ilk_haber_zamani                  timestamptz NOT NULL,
  son_haber_zamani                  timestamptz NOT NULL,
  gerilim_yonu                      text        NOT NULL DEFAULT 'belirsiz' CHECK (gerilim_yonu IN ('artiyor', 'azaliyor', 'yatay', 'belirsiz')),
  gerilim_neyin                     text        CHECK (char_length(gerilim_neyin) <= 120),
  gerilim_gerekce                   text        CHECK (char_length(gerilim_gerekce) <= 200),
  gerilim_haber_id                  uuid        REFERENCES public.dunya_haberleri (id) ON DELETE SET NULL,
  gerilim_degerlendirme_zamani      timestamptz,
  son_degerlendirilen_haber_zamani  timestamptz,
  prompt_surumu                     text,
  katalog_surumu                    int,
  liste_surumu                      int,
  olusturma                         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dunya_hikayeleri_durum_zaman ON public.dunya_hikayeleri (durum, son_haber_zamani);

-- ── 3. Hikâye ↔ haber (Faz 1b) ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dunya_hikaye_haberleri (
  hikaye_id       uuid NOT NULL REFERENCES public.dunya_hikayeleri (id) ON DELETE CASCADE,
  haber_id        uuid NOT NULL REFERENCES public.dunya_haberleri (id) ON DELETE CASCADE,
  rol             text CHECK (char_length(rol) <= 20),
  gerilim_etkisi  text CHECK (gerilim_etkisi IN ('artirir', 'azaltir', 'notr')),
  satir           text CHECK (char_length(satir) <= 120),
  PRIMARY KEY (hikaye_id, haber_id)
);

CREATE INDEX IF NOT EXISTS dunya_hikaye_haberleri_haber ON public.dunya_hikaye_haberleri (haber_id);

-- ── 4. Bağlantılar (Faz 1b, V3) ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dunya_baglantilar (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  hikaye_id     uuid        NOT NULL REFERENCES public.dunya_hikayeleri (id) ON DELETE CASCADE,
  haber_a       uuid        NOT NULL REFERENCES public.dunya_haberleri (id) ON DELETE CASCADE,
  haber_b       uuid        NOT NULL REFERENCES public.dunya_haberleri (id) ON DELETE CASCADE,
  oge_a         text        CHECK (char_length(oge_a) <= 80),
  oge_b         text        CHECK (char_length(oge_b) <= 80),
  varlik_grubu  text,
  gecerli       boolean     NOT NULL,
  red_nedeni    text,
  olusturma     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dunya_baglantilar_hikaye ON public.dunya_baglantilar (hikaye_id);

-- ── 5. Etki yolları (Faz 1b) ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dunya_hikaye_etkileri (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  hikaye_id             uuid        NOT NULL REFERENCES public.dunya_hikayeleri (id) ON DELETE CASCADE,
  kanal_id              text        NOT NULL,
  isaret                text        NOT NULL CHECK (isaret IN ('yukari', 'asagi')),
  grup_id               text        NOT NULL,
  yon                   text        NOT NULL CHECK (yon IN ('baski', 'destek', 'belirsiz')),
  kanit_haber_id        uuid        REFERENCES public.dunya_haberleri (id) ON DELETE SET NULL,
  gerekce               text        CHECK (char_length(gerekce) <= 200),
  aktif                 boolean     NOT NULL DEFAULT true,
  degerlendirme_zamani  timestamptz,
  UNIQUE (hikaye_id, kanal_id, isaret, grup_id)
);

-- ── 6. Fiyatlanma ölçümü (Faz 2) ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dunya_fiyatlanma (
  id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  hikaye_id           uuid        NOT NULL REFERENCES public.dunya_hikayeleri (id) ON DELETE CASCADE,
  hedef_tur           text        NOT NULL CHECK (hedef_tur IN ('grup', 'hisse', 'gosterge')),
  hedef_id            text        NOT NULL,
  olcum_zamani        timestamptz NOT NULL DEFAULT now(),
  baz_tarih           date,
  son_tarih           date,
  ham_getiri          numeric,
  endeks_getiri       numeric,
  ayrisma             numeric,
  esik                numeric,
  hacim_oran          numeric,
  n_hisse             int,
  cikarilan_hisseler  text[]      NOT NULL DEFAULT '{}',
  onceden_ayrisma     numeric,
  sonuc               text,
  veri_kaynagi        text,
  kural_surumu        int
);

CREATE INDEX IF NOT EXISTS dunya_fiyatlanma_hikaye ON public.dunya_fiyatlanma (hikaye_id, olcum_zamani);

-- ── 7. Koşular (kilit + kaynak durumu) ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dunya_kosular (
  id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  parca              text        NOT NULL CHECK (parca IN ('topla', 'hikaye', 'olcum')),
  baslangic          timestamptz NOT NULL DEFAULT now(),
  bitis              timestamptz,
  durum              text        NOT NULL CHECK (durum IN ('calisiyor', 'tam', 'kismi', 'basarisiz')),
  kaynak_durumu      jsonb,
  ai_cagri           int         NOT NULL DEFAULT 0,
  giris_token        int         NOT NULL DEFAULT 0,
  cikis_token        int         NOT NULL DEFAULT 0,
  reddedilen         int         NOT NULL DEFAULT 0,
  esik_gecen_sayisi  int,
  sans_beklentisi    numeric,
  hata_ozeti         text        CHECK (char_length(hata_ozeti) <= 300)
);

CREATE INDEX IF NOT EXISTS dunya_kosular_parca_baslangic ON public.dunya_kosular (parca, baslangic);
-- Kilit (YM4): aynı parçanın ikinci eşzamanlı koşusu bu indekse takılır (23505) ve atlanır.
CREATE UNIQUE INDEX IF NOT EXISTS dunya_kosular_kilit ON public.dunya_kosular (parca) WHERE durum = 'calisiyor';

-- ── 8. GKG dosya takibi (watermark) ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.dunya_gkg_dosyalari (
  damga            text        PRIMARY KEY CHECK (damga ~ '^[0-9]{14}$'),
  durum            text        NOT NULL CHECK (durum IN ('bekliyor', 'islendi', 'kacirilan')),
  deneme           int         NOT NULL DEFAULT 0,
  satir_sayisi     int,
  saklanan_sayisi  int,
  zip_bayt         int,
  md5_dogrulandi   boolean,
  son_deneme       timestamptz
);

CREATE INDEX IF NOT EXISTS dunya_gkg_dosyalari_durum ON public.dunya_gkg_dosyalari (durum);

-- ── RLS + yetkiler ─────────────────────────────────────────────────────────
ALTER TABLE public.dunya_haberleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dunya_hikayeleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dunya_hikaye_haberleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dunya_baglantilar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dunya_hikaye_etkileri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dunya_fiyatlanma ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dunya_kosular ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dunya_gkg_dosyalari ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.dunya_haberleri FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.dunya_haberleri_haber_kodu_seq FROM anon, authenticated;
REVOKE ALL ON public.dunya_hikayeleri FROM anon, authenticated;
REVOKE ALL ON public.dunya_hikaye_haberleri FROM anon, authenticated;
REVOKE ALL ON public.dunya_baglantilar FROM anon, authenticated;
REVOKE ALL ON public.dunya_hikaye_etkileri FROM anon, authenticated;
REVOKE ALL ON public.dunya_fiyatlanma FROM anon, authenticated;
REVOKE ALL ON public.dunya_kosular FROM anon, authenticated;
REVOKE ALL ON public.dunya_gkg_dosyalari FROM anon, authenticated;

GRANT SELECT (id, kaynak_turu, url, alan_adi, yayinci_kimligi, dil, haber_zamani, baslik_gosterilir) ON public.dunya_haberleri TO anon, authenticated;
GRANT SELECT ON public.dunya_hikayeleri TO anon, authenticated;
GRANT SELECT ON public.dunya_hikaye_haberleri TO anon, authenticated;
GRANT SELECT ON public.dunya_baglantilar TO anon, authenticated;
GRANT SELECT ON public.dunya_hikaye_etkileri TO anon, authenticated;
GRANT SELECT ON public.dunya_fiyatlanma TO anon, authenticated;
GRANT SELECT (parca, baslangic, bitis, durum, kaynak_durumu) ON public.dunya_kosular TO anon, authenticated;

DROP POLICY IF EXISTS dunya_hikayeleri_okuma ON public.dunya_hikayeleri;
CREATE POLICY dunya_hikayeleri_okuma ON public.dunya_hikayeleri FOR SELECT TO anon, authenticated
  USING (durum <> 'izleniyor');

DROP POLICY IF EXISTS dunya_hikaye_haberleri_okuma ON public.dunya_hikaye_haberleri;
CREATE POLICY dunya_hikaye_haberleri_okuma ON public.dunya_hikaye_haberleri FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.dunya_hikayeleri h WHERE h.id = dunya_hikaye_haberleri.hikaye_id AND h.durum <> 'izleniyor'));

DROP POLICY IF EXISTS dunya_baglantilar_okuma ON public.dunya_baglantilar;
CREATE POLICY dunya_baglantilar_okuma ON public.dunya_baglantilar FOR SELECT TO anon, authenticated
  USING (gecerli = true AND EXISTS (SELECT 1 FROM public.dunya_hikayeleri h WHERE h.id = dunya_baglantilar.hikaye_id AND h.durum <> 'izleniyor'));

DROP POLICY IF EXISTS dunya_hikaye_etkileri_okuma ON public.dunya_hikaye_etkileri;
CREATE POLICY dunya_hikaye_etkileri_okuma ON public.dunya_hikaye_etkileri FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.dunya_hikayeleri h WHERE h.id = dunya_hikaye_etkileri.hikaye_id AND h.durum <> 'izleniyor'));

DROP POLICY IF EXISTS dunya_fiyatlanma_okuma ON public.dunya_fiyatlanma;
CREATE POLICY dunya_fiyatlanma_okuma ON public.dunya_fiyatlanma FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.dunya_hikayeleri h WHERE h.id = dunya_fiyatlanma.hikaye_id AND h.durum <> 'izleniyor'));

DROP POLICY IF EXISTS dunya_haberleri_okuma ON public.dunya_haberleri;
CREATE POLICY dunya_haberleri_okuma ON public.dunya_haberleri FOR SELECT TO anon, authenticated
  USING (kaynak_turu = 'resmi' OR EXISTS (
    SELECT 1 FROM public.dunya_hikaye_haberleri hh
    JOIN public.dunya_hikayeleri h ON h.id = hh.hikaye_id
    WHERE hh.haber_id = dunya_haberleri.id AND h.durum <> 'izleniyor'
  ));

DROP POLICY IF EXISTS dunya_kosular_okuma ON public.dunya_kosular;
CREATE POLICY dunya_kosular_okuma ON public.dunya_kosular FOR SELECT TO anon, authenticated
  USING (true);

COMMENT ON TABLE public.dunya_haberleri IS 'Dünya Gündemi haberleri (GDELT GKG tanınmış yayınlar + resmi akışlar). baslik_ai_girdisi gizli AI girdisidir, anon görmez, 30 gün sonra NULL.';
COMMENT ON COLUMN public.dunya_haberleri.baslik_ai_girdisi IS 'Yalnız resmi akışta ve şartı okunup uygun bulunan yayında dolu; şartı okunamayan yayında NULL (kullanıcı kararı 2026-12-20). anon görmez.';
COMMENT ON COLUMN public.dunya_haberleri.varlik_gruplari IS 'Topla anında başlıktan türetilen ülke dışı varlık grupları (aday küme ölçüsü). anon görmez.';
COMMENT ON COLUMN public.dunya_haberleri.haber_zamani IS 'GKG: GDELT''in haberi gördüğü zaman (V2.1DATE), yayın zamanı değil. Resmi akış: yayın zamanı.';
COMMENT ON TABLE public.dunya_kosular IS 'Cron koşuları: kilit (calisiyor kısmi UNIQUE) + kaynak_durumu (yalnız sabit kodlar ve sayılar).';

COMMIT;

-- Kontrol: RLS açık mı, anon tablo düzeyinde SELECT yetkisi var mı (dunya_haberleri ve dunya_kosular için false
-- beklenir: yalnız sütun düzeyi), baslik_ai_girdisi ve varlik_gruplari anon'a kapalı mı (false beklenir).
SELECT c.relname,
       c.relrowsecurity AS rls_acik,
       has_table_privilege('anon', c.oid, 'SELECT') AS anon_tablo_select,
       has_table_privilege('anon', c.oid, 'INSERT') AS anon_insert,
       has_column_privilege('anon', 'public.dunya_haberleri', 'baslik_ai_girdisi', 'SELECT') AS anon_baslik_ai_girdisi,
       has_column_privilege('anon', 'public.dunya_haberleri', 'varlik_gruplari', 'SELECT') AS anon_varlik_gruplari
FROM pg_class c
WHERE c.relnamespace = 'public'::regnamespace
  AND c.relname IN ('dunya_haberleri', 'dunya_hikayeleri', 'dunya_hikaye_haberleri', 'dunya_baglantilar',
                    'dunya_hikaye_etkileri', 'dunya_fiyatlanma', 'dunya_kosular', 'dunya_gkg_dosyalari')
ORDER BY c.relname;
