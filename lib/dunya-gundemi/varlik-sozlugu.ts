/**
 * Varlık sözlüğü (spec "Sabit kataloglar"). Kod sabiti; değişince `KATALOG_SURUMU` artar.
 * - `topla` başlık süzgeci (adım 3): başlıkta ülke DIŞI bir grubun terimi geçmeli.
 * - Faz 1b geçiş ölçüsü: aynı ülke dışı grup + ≥2 kimlik.
 * - Faz 1b V3: ortak öğe aynı grupta olmalı.
 * Eşleşme normalize metinde (D17 + aksan katlama) tam kelime dizisi olarak yapılır; ek almış Türkçe biçimler ve
 * İngilizce çoğullar ayrı terim olarak yazılır. Genel kelimeler (ekonomi, piyasa…) terim değildir.
 */
import { normalizeMetin } from './metin'

/**
 * 2 (2026-12-22): EIA/AB terimleri (diesel, refinery, gasoline, commercial vessels…), "Federal Open Market Committee";
 * "fuel"/"energy" tek başına terim değil. (FOMC uzun adı aynı yayınlanmamış sürüme eklendi; sürüm 2 henüz canlıda değil.)
 */
export const KATALOG_SURUMU = 2

export interface VarlikGrubu {
  id: string
  tur: 'varlik' | 'ulke'
  terimler: string[]
}

export const GENEL_KELIMELER = ['ekonomi', 'economy', 'piyasa', 'market', 'markets', 'dünya', 'world', 'hükümet', 'government', 'savaş', 'war', 'kriz', 'crisis', 'haber', 'news']

export const VARLIK_SOZLUGU: VarlikGrubu[] = [
  // Deniz yolları ve boğazlar
  { id: 'hurmuz', tur: 'varlik', terimler: ['Hürmüz', 'Hormuz', 'Strait of Hormuz', 'Hürmüz Boğazı'] },
  { id: 'kizildeniz', tur: 'varlik', terimler: ['Kızıldeniz', 'Red Sea', 'Husi', 'Husiler', 'Houthi', 'Houthis', 'Bab el-Mandeb', 'Bab al-Mandab'] },
  { id: 'suveys', tur: 'varlik', terimler: ['Süveyş', 'Suez', 'Suez Canal'] },
  { id: 'karadeniz_tahil', tur: 'varlik', terimler: ['tahıl koridoru', 'grain corridor', 'Black Sea grain', 'grain deal'] },
  { id: 'tayvan_bogazi', tur: 'varlik', terimler: ['Taiwan Strait', 'Tayvan Boğazı'] },
  { id: 'deniz_tasimaciligi', tur: 'varlik', terimler: ['tanker', 'tankers', 'tankerler', 'shipping lane', 'shipping lanes', 'freight rates', 'navlun', 'commercial vessels', 'merchant vessels', 'merchant ships'] },
  // Merkez bankaları ve kurumlar
  { id: 'fed', tur: 'varlik', terimler: ['Fed', 'Federal Reserve', 'FOMC', 'Federal Open Market Committee', 'Powell', 'ABD Merkez Bankası'] },
  { id: 'ecb', tur: 'varlik', terimler: ['ECB', 'European Central Bank', 'Avrupa Merkez Bankası', 'Lagarde', 'AMB'] },
  { id: 'boj', tur: 'varlik', terimler: ['Bank of Japan', 'BOJ', 'Japonya Merkez Bankası'] },
  { id: 'boe', tur: 'varlik', terimler: ['Bank of England', 'BoE', 'İngiltere Merkez Bankası'] },
  { id: 'pboc', tur: 'varlik', terimler: ["People's Bank of China", 'PBOC', 'Çin Merkez Bankası'] },
  { id: 'opec', tur: 'varlik', terimler: ['OPEC'] },
  { id: 'imf', tur: 'varlik', terimler: ['IMF', 'International Monetary Fund', 'Uluslararası Para Fonu'] },
  { id: 'dunya_bankasi', tur: 'varlik', terimler: ['World Bank', 'Dünya Bankası'] },
  { id: 'nato', tur: 'varlik', terimler: ['NATO'] },
  { id: 'g7_g20', tur: 'varlik', terimler: ['G7', 'G20', 'G-7', 'G-20'] },
  { id: 'brics', tur: 'varlik', terimler: ['BRICS'] },
  // Emtia ve enerji
  { id: 'petrol', tur: 'varlik', terimler: ['petrol', 'ham petrol', 'Brent', 'WTI', 'crude', 'oil', 'oil price', 'oil prices', 'crude oil', 'diesel', 'refinery', 'refineries', 'gasoline', 'distillate', 'distillates', 'jet fuel'] },
  { id: 'dogalgaz', tur: 'varlik', terimler: ['doğalgaz', 'doğal gaz', 'natural gas', 'LNG', 'gas pipeline', 'TurkStream', 'TürkAkım', 'Gazprom'] },
  { id: 'altin', tur: 'varlik', terimler: ['altın', 'gold', 'bullion'] },
  { id: 'metal', tur: 'varlik', terimler: ['copper', 'bakır', 'steel', 'çelik', 'aluminium', 'aluminum', 'alüminyum', 'iron ore', 'demir cevheri'] },
  { id: 'tahil', tur: 'varlik', terimler: ['wheat', 'buğday', 'grain', 'tahıl', 'fertilizer', 'fertiliser', 'gübre'] },
  { id: 'cip', tur: 'varlik', terimler: ['semiconductor', 'semiconductors', 'chipmaker', 'chipmakers', 'yarı iletken', 'çip', 'TSMC'] },
  // Politika ve olaylar
  { id: 'yaptirim', tur: 'varlik', terimler: ['yaptırım', 'yaptırımlar', 'sanction', 'sanctions', 'embargo', 'OFAC'] },
  { id: 'gumruk_tarife', tur: 'varlik', terimler: ['tariff', 'tariffs', 'gümrük vergisi', 'gümrük tarifesi', 'trade war', 'ticaret savaşı'] },
  { id: 'faiz_karari', tur: 'varlik', terimler: ['rate cut', 'rate cuts', 'rate hike', 'rate hikes', 'interest rate', 'interest rates', 'faiz indirimi', 'faiz artırımı', 'faiz kararı'] },
  { id: 'tahvil_dolar', tur: 'varlik', terimler: ['Treasury yields', 'bond yields', 'dollar index', 'DXY', 'tahvil faizi'] },
  { id: 'resesyon', tur: 'varlik', terimler: ['recession', 'resesyon'] },
  { id: 'cbam', tur: 'varlik', terimler: ['CBAM', 'carbon border', 'Sınırda Karbon Düzenleme Mekanizması', 'SKDM'] },
  { id: 'ateskes', tur: 'varlik', terimler: ['ceasefire', 'ateşkes', 'truce', 'peace talks', 'barış görüşmeleri'] },
  { id: 'savunma_harcama', tur: 'varlik', terimler: ['defense spending', 'defence spending', 'military spending', 'savunma harcaması', 'savunma harcamaları'] },
  { id: 'nukleer', tur: 'varlik', terimler: ['nuclear deal', 'uranium enrichment', 'IAEA', 'UAEA', 'nükleer anlaşma'] },
  { id: 'gazze', tur: 'varlik', terimler: ['Gaza', 'Gazze'] },
  { id: 'euro_bolgesi', tur: 'varlik', terimler: ['eurozone', 'euro area', 'euro bölgesi'] },
  // Ülkeler (ortak öğe olarak tek başına yetmez)
  { id: 'abd', tur: 'ulke', terimler: ['ABD', 'United States', 'U.S.', 'America', 'Washington'] },
  { id: 'iran', tur: 'ulke', terimler: ['Iran', 'Tehran', 'Tahran'] },
  { id: 'rusya', tur: 'ulke', terimler: ['Russia', 'Rusya', 'Moscow', 'Moskova', 'Kremlin'] },
  { id: 'ukrayna', tur: 'ulke', terimler: ['Ukraine', 'Ukrayna', 'Kyiv', 'Kiev'] },
  { id: 'cin', tur: 'ulke', terimler: ['China', 'Çin', 'Beijing', 'Pekin'] },
  { id: 'israil', tur: 'ulke', terimler: ['Israel', 'İsrail'] },
  { id: 'suudi', tur: 'ulke', terimler: ['Saudi Arabia', 'Suudi Arabistan', 'Riyadh', 'Riyad'] },
  { id: 'turkiye', tur: 'ulke', terimler: ['Türkiye', 'Turkey', 'Ankara'] },
  { id: 'ab', tur: 'ulke', terimler: ['European Union', 'Avrupa Birliği', 'Brussels', 'Brüksel'] },
  { id: 'hindistan', tur: 'ulke', terimler: ['India', 'Hindistan'] },
  { id: 'japonya', tur: 'ulke', terimler: ['Japan', 'Japonya'] },
  { id: 'venezuela', tur: 'ulke', terimler: ['Venezuela'] },
]

const DIZIN: { id: string; tur: VarlikGrubu['tur']; norm: string }[] = VARLIK_SOZLUGU.flatMap((g) =>
  g.terimler.map((t) => ({ id: g.id, tur: g.tur, norm: normalizeMetin(t) })),
).filter((t) => t.norm.length > 0)

/** Başlıkta geçen varlık grubu kimlikleri (tekil, sözlük sırasıyla). */
export function basliktakiGruplar(baslik: string): string[] {
  const metin = ` ${normalizeMetin(baslik)} `
  const bulunan = new Set<string>()
  for (const t of DIZIN) {
    if (metin.includes(` ${t.norm} `)) bulunan.add(t.id)
  }
  return VARLIK_SOZLUGU.map((g) => g.id).filter((id) => bulunan.has(id))
}

const ULKE = new Set(VARLIK_SOZLUGU.filter((g) => g.tur === 'ulke').map((g) => g.id))

export function ulkeDisiGruplar(baslik: string): string[] {
  return basliktakiGruplar(baslik).filter((id) => !ULKE.has(id))
}

/** `topla` süzgeci adım 3: başlıkta ülke dışı bir grubun terimi var mı? */
export function tetikleyiciVar(baslik: string): boolean {
  return ulkeDisiGruplar(baslik).length > 0
}
