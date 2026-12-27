/**
 * K1'e geçmiş dosyalar (docs/specs/2026-12-27-tasarim-k1.md kabul 2). Liste faz faz büyür;
 * buradaki dosyalar yalnız `k1-*` token'larını kullanır. Denetim: `lib/__tests__/k1-token.test.ts`.
 *
 * Bir ekran K1'e geçtiği PR'da buraya eklenir; eklenmemiş ekran dosyaları o fazda değişmez
 * (kabul 11).
 */

export const K1_DOSYALAR: readonly string[] = [
  // Faz 1a — ortak bileşen seti
  'components/new/k1/AlanGrafik.tsx',
  'components/new/k1/AralikSecici.tsx',
  'components/new/k1/BolumBasligi.tsx',
  'components/new/k1/BuyukRakam.tsx',
  'components/new/k1/CipSecici.tsx',
  'components/new/k1/CubukSatir.tsx',
  'components/new/k1/Degisim.tsx',
  'components/new/k1/GozlemMaddesi.tsx',
  'components/new/k1/KonuEtiketi.tsx',
  'components/new/k1/OzetKutucuk.tsx',
  'components/new/k1/SatirListe.tsx',
  'components/new/k1/SayfaBasligi.tsx',
  'components/new/k1/SekmeCubugu.tsx',
  'components/new/k1/Sparkline.tsx',
  'components/new/k1/yon-renk.ts',
  // Faz 1b — kabuk (içerik alanının geçiş zemini ayrı: components/new/EskiEkranZemini.tsx)
  'components/new/AppShell.tsx',
  'components/new/k1/AltMenu.tsx',
  'components/new/k1/BorsaDurumu.tsx',
  'components/new/k1/DahaPenceresi.tsx',
  'components/new/k1/KenarCubugu.tsx',
  // Faz 1c — Piyasa (/makro bütün sekmeleri ve /makro/dunya)
  'app/(uygulama)/makro/page.tsx',
  'components/new/PiyasaScreen.tsx',
  'components/new/PiyasaSekmeleri.tsx',
  'components/new/DunyaGundemiScreen.tsx',
  'components/new/piyasa/PiyasaCercevesi.tsx',
  'components/new/piyasa/BuyukResim.tsx',
  'components/new/piyasa/BistEndeksi.tsx',
  'components/new/piyasa/VarliklarSeridi.tsx',
  'components/new/piyasa/SektorSeridi.tsx',
  'components/new/piyasa/EmtiaSekmesi.tsx',
  'components/new/piyasa/SektorlerSekmesi.tsx',
  'components/new/piyasa/GundemSekmesi.tsx',
  'components/new/piyasa/IlgiliResmiHaber.tsx',
  'components/new/dunya/DunyaListeleri.tsx',
  'components/new/dunya/KonuRozetleri.tsx',
  'components/new/dunya/DurumSatiri.tsx',
  'components/new/dunya/NasilCalisir.tsx',
  // Faz 2 — Bugün (/bugun)
  'app/(uygulama)/bugun/page.tsx',
  'components/new/BugunScreen.tsx',
  'components/new/bugun/PortfoyBolumu.tsx',
  'components/new/bugun/TakipBolumu.tsx',
  'components/new/bugun/PiyasadaBugun.tsx',
  'components/new/bugun/GozlemBolumleri.tsx',
  'components/new/bugun/ortak.tsx',
]

/** Eski renk adları (tailwind.config.js) — sınıf önekiyle birlikte aranır. */
const ESKI_RENKLER = [
  'ink', 'onink', 'up', 'up-on-dark', 'down', 'ai', 'ai-on-dark', 'warn', 'v-consider', 'v-avoid',
  't2', 't3', 't4', 'page', 'panel', 'fill', 'hairline', 'ai-panel', 'ai-panel-border', 'up-badge',
  'surface-dark', 'background', 'surface', 'border', 'primary', 'bullish', 'bearish', 'text-primary', 'text-secondary',
]
const ONEKLER = ['text', 'bg', 'border', 'border-[trblxy]', 'ring', 'fill', 'stroke', 'from', 'via', 'to', 'divide', 'outline', 'decoration', 'shadow', 'accent', 'caret', 'placeholder']

/** K1 dosyalarında geçmemesi gereken kalıplar. */
export const K1_YASAK_KALIPLAR: readonly RegExp[] = [
  /#[0-9a-fA-F]{6}\b/,
  /\bie-glass/,
  /\bie-ambient\b/,
  /\bfont-mono\b/,
  new RegExp(`(?<![\\w-])(?:${ONEKLER.join('|')})-(?:${ESKI_RENKLER.join('|')})(?![\\w-])`),
]
