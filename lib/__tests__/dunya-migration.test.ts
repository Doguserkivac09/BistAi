/**
 * Dünya Gündemi migration'ı — yapısal koruma testi (spec "Veri modeli", "Yetki (Y4/Y5)", kabul 14).
 * `veritabani-temizligi.test.ts` deseni: dosyadaki her ifade bir izin kalıbına uymalı.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { cagrilanAdlar, sqlIfadeleri } from './yardimci/sql-ifadeler'

const DOSYA = join(process.cwd(), 'supabase/migrations/20261220_dunya_gundemi.sql')
const TABLOLAR = [
  'dunya_haberleri', 'dunya_hikayeleri', 'dunya_hikaye_haberleri', 'dunya_baglantilar',
  'dunya_hikaye_etkileri', 'dunya_fiyatlanma', 'dunya_kosular', 'dunya_gkg_dosyalari',
]
const OKUNABILIR = ['dunya_haberleri', 'dunya_hikayeleri', 'dunya_hikaye_haberleri', 'dunya_baglantilar', 'dunya_hikaye_etkileri', 'dunya_fiyatlanma', 'dunya_kosular']
const HABER_SUTUNLARI = ['id', 'kaynak_turu', 'url', 'alan_adi', 'yayinci_kimligi', 'dil', 'haber_zamani', 'baslik_gosterilir']
const KOSU_SUTUNLARI = ['parca', 'baslangic', 'bitis', 'durum', 'kaynak_durumu']

const IZINLI: RegExp[] = [
  /^CREATE TABLE IF NOT EXISTS public\.dunya_[a-z_]+ \(/,
  /^CREATE (UNIQUE )?INDEX IF NOT EXISTS [a-z_]+ ON public\.dunya_[a-z_]+ \(/,
  /^ALTER TABLE public\.dunya_[a-z_]+ ENABLE ROW LEVEL SECURITY$/,
  /^REVOKE ALL ON public\.dunya_[a-z_]+ FROM anon, authenticated$/,
  /^REVOKE ALL ON SEQUENCE public\.dunya_[a-z_]+_seq FROM anon, authenticated$/,
  /^GRANT SELECT (\([a-z_, ]+\) )?ON public\.dunya_[a-z_]+ TO anon, authenticated$/,
  /^DROP POLICY IF EXISTS [a-z_]+ ON public\.dunya_[a-z_]+$/,
  /^CREATE POLICY [a-z_]+ ON public\.dunya_[a-z_]+ FOR SELECT TO anon, authenticated USING \(/,
  /^COMMENT ON (TABLE|COLUMN) public\.dunya_[a-z_.]+ IS '/,
  // Tablo daha önce oluşturulduysa da sütun gelsin (BM-1; CREATE TABLE IF NOT EXISTS mevcut tabloyu değiştirmez).
  /^ALTER TABLE public\.dunya_haberleri ADD COLUMN IF NOT EXISTS varlik_gruplari text\[\] NOT NULL DEFAULT '\{\}'$/,
]

const ifadeler = () => sqlIfadeleri(readFileSync(DOSYA, 'utf8'))
const govde = () => {
  const s = ifadeler()
  return s.slice(2, s.indexOf('COMMIT'))
}

describe('20261220_dunya_gundemi.sql — yapı', () => {
  it('dosya var; sıra BEGIN → lock_timeout → … → COMMIT → tek kontrol SELECT', () => {
    assert.ok(existsSync(DOSYA))
    const s = ifadeler()
    assert.equal(s[0], 'BEGIN')
    assert.match(s[1], /^SET LOCAL lock_timeout = '\d+s'$/)
    assert.equal(s.indexOf('COMMIT'), s.length - 2)
    assert.match(s[s.length - 1], /^SELECT\b/)
  })
  it('her ifade izin kalıplarından birine uyar', () => {
    const disarida = govde().filter((x) => !IZINLI.some((r) => r.test(x)))
    assert.deepEqual(disarida, [])
  })
  it('8 tablonun her biri oluşturulur, RLS açılır ve anon/authenticated yetkisi geri alınır', () => {
    const g = govde()
    for (const t of TABLOLAR) {
      assert.ok(g.some((x) => x.startsWith(`CREATE TABLE IF NOT EXISTS public.${t} (`)), `${t} CREATE`)
      assert.ok(g.includes(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY`), `${t} RLS`)
      assert.ok(g.includes(`REVOKE ALL ON public.${t} FROM anon, authenticated`), `${t} REVOKE`)
    }
  })
  it('SECURITY DEFINER, fonksiyon, görünüm, yazma politikası ve SELECT dışı GRANT yok', () => {
    const metin = govde().join(';\n')
    assert.ok(!/SECURITY\s+DEFINER/i.test(metin))
    assert.ok(!/CREATE\s+(OR\s+REPLACE\s+)?(FUNCTION|VIEW|TRIGGER)/i.test(metin))
    assert.ok(!/\bWITH CHECK\b|\bFOR (ALL|INSERT|UPDATE|DELETE)\b/i.test(metin))
    assert.ok(!/GRANT\s+(INSERT|UPDATE|DELETE|ALL|TRUNCATE|REFERENCES|TRIGGER)/i.test(metin))
    assert.ok(!/\b(DROP TABLE|DELETE FROM|TRUNCATE|INSERT INTO|UPDATE public)\b/i.test(metin))
  })
  it('dunya_haberleri: GRANT tam 8 sütun, baslik_ai_girdisi yok; tablo düzeyi GRANT yok', () => {
    const g = govde().filter((x) => x.startsWith('GRANT') && x.includes(' ON public.dunya_haberleri '))
    assert.equal(g.length, 1)
    const sutunlar = /^GRANT SELECT \(([^)]+)\)/.exec(g[0])?.[1].split(',').map((x) => x.trim())
    assert.deepEqual(sutunlar?.sort(), [...HABER_SUTUNLARI].sort())
    assert.ok(!g[0].includes('baslik_ai_girdisi'))
    assert.ok(!g[0].includes('baslik_hash'))
  })
  it('dunya_kosular GRANT 5 sütun; dunya_gkg_dosyalari için GRANT yok', () => {
    const g = govde().filter((x) => x.startsWith('GRANT') && x.includes(' ON public.dunya_kosular '))
    assert.equal(g.length, 1)
    assert.deepEqual(/^GRANT SELECT \(([^)]+)\)/.exec(g[0])?.[1].split(',').map((x) => x.trim()).sort(), [...KOSU_SUTUNLARI].sort())
    assert.ok(!govde().some((x) => x.startsWith('GRANT') && x.includes('dunya_gkg_dosyalari')))
  })
  it('okunabilir her tabloda SELECT politikası var; dunya_gkg_dosyalari\'nda politika yok', () => {
    const g = govde()
    for (const t of OKUNABILIR) assert.ok(g.some((x) => x.startsWith('CREATE POLICY') && x.includes(` ON public.${t} FOR SELECT`)), t)
    assert.ok(!g.some((x) => x.startsWith('CREATE POLICY') && x.includes('dunya_gkg_dosyalari')))
  })
  it('görünürlük kuralları: izleniyor gizli, bağlantı yalnız geçerli, haber yalnız resmi ya da görünür hikâyede', () => {
    const p = (t: string) => govde().find((x) => x.startsWith('CREATE POLICY') && x.includes(` ON public.${t} FOR SELECT`))!
    assert.match(p('dunya_hikayeleri'), /durum <> 'izleniyor'/)
    assert.match(p('dunya_baglantilar'), /gecerli = true AND EXISTS/)
    assert.match(p('dunya_haberleri'), /kaynak_turu = 'resmi' OR EXISTS/)
    assert.match(p('dunya_kosular'), /USING \(true\)/)
  })
  it('baslik_gosterilir CHECK\'i, URL şeması, uzunluk sınırları ve kilit indeksi var', () => {
    const haber = govde().find((x) => x.startsWith('CREATE TABLE IF NOT EXISTS public.dunya_haberleri ('))!
    assert.match(haber, /CHECK \(kaynak_turu = 'resmi' OR baslik_gosterilir IS NULL\)/)
    assert.match(haber, /url text NOT NULL UNIQUE CHECK \(url ~ '\^https\?:\/\/'\)/)
    assert.match(haber, /baslik_ai_girdisi text CHECK \(char_length\(baslik_ai_girdisi\) <= 300\)/)
    assert.ok(govde().some((x) => /^CREATE UNIQUE INDEX IF NOT EXISTS [a-z_]+ ON public\.dunya_kosular \(parca\) WHERE durum = 'calisiyor'$/.test(x)))
  })
  it('BM-1: varlik_gruplari sütunu var (CREATE + idempotent ADD COLUMN), anon/authenticated GRANT\'inde yok; kontrol SELECT bunu da sorar', () => {
    const haber = govde().find((x) => x.startsWith('CREATE TABLE IF NOT EXISTS public.dunya_haberleri ('))!
    assert.match(haber, /varlik_gruplari text\[\] NOT NULL DEFAULT '\{\}'/)
    assert.ok(govde().includes("ALTER TABLE public.dunya_haberleri ADD COLUMN IF NOT EXISTS varlik_gruplari text[] NOT NULL DEFAULT '{}'"))
    assert.ok(!govde().some((x) => x.startsWith('GRANT') && x.includes('varlik_gruplari')))
    const kontrol = ifadeler().at(-1)!
    assert.match(kontrol, /has_column_privilege\('anon', 'public\.dunya_haberleri', 'varlik_gruplari', 'SELECT'\)/)
  })
  it('kontrol SELECT yalnız salt okuyan katalog fonksiyonlarını çağırır', () => {
    const s = ifadeler()
    const izinli = new Set(['select', 'in', 'and', 'or', 'not', 'has_table_privilege', 'has_column_privilege', 'count'])
    assert.deepEqual(cagrilanAdlar(s[s.length - 1]).filter((a) => !izinli.has(a)), [])
  })
})
