/**
 * Logo onay kuralları — saf (K3 Faz A0-b; docs/specs/2026-12-30-k3-ana-sayfa-portfoy.md "A0-b uygulama notları").
 * Aday raporu (`rapor.json`) + dosya özetleri + kontrast ölçümü → `onay.json` (619 sembolün her biri).
 *
 * Sıra (ilk uyan kural kazanır):
 *  0. kaldirildi         önceki kaldırma talebi (kaldir.ts) — kalıcıdır, yeniden koşuda geri gelmez
 *  1. logo-yok           aday yok (rapor `yontem: yok`)
 *  2. elle-red           gözle kontrolde yanlış şirket markası (bayi/dağıtıcı/ana şirket) — `elle-red.json`
 *  3. alan-adi-uyumsuz   Yahoo alan adı şirket adıyla uyuşmuyor (yanlış şirket riski)
 *  3b. kurum-rozet       kaynak yolunda kurum mührü/rozet/eklenti işareti (SPK, BIST, sertifika, ödül, yıldönümü,
 *                        site eklentisinin kendi logosu) — `kurumRozetMi`
 *  4. unvan-farkli       unvan/kod değişmiş (eski logo riski)
 *  5. ayni-gorsel        aynı dosyayı taşıyan farklı şirketler (holding/grup logosu iştiraka verilmez);
 *                        aynı şirketin pay sınıfları (Yahoo şirket adı aynı) kalır
 *  6. kare-degil         yazı logosu/wordmark: küçük dairede okunmuyor, tasarım dili kare ikon
 *  7. kontrast           liste zemininde (bg-k2-ink) soluk ya da görünmez
 *  8. onay
 */

export const ONAY_KURALLARI = Object.freeze([
  'logo-yok', 'elle-red', 'alan-adi-uyumsuz', 'kurum-rozet', 'unvan-farkli', 'ayni-gorsel', 'kare-degil', 'kontrast', 'onay', 'kaldirildi',
] as const)
export type OnayKurali = (typeof ONAY_KURALLARI)[number]

export interface OnayGirdiSatiri {
  sembol: string
  yontem: string
  kaynakUrl?: string
  alanAdi?: string
  sirket?: string
  supheli?: readonly string[]
  neden?: string
}

export interface OnayKaydi {
  durum: 'onay' | 'red' | 'yok'
  kural: OnayKurali
  neden?: string
  kaynakUrl?: string
  alanAdi?: string
  tarih: string
  /** Bu koşuda gözle kontrole düşen onaylı: önceden onaylı değildi ya da dosyası değişti (onayla.ts yazar). */
  gozKontrolu?: 'yeni' | 'dosya-degisti'
}

export interface OnayGirdisi {
  satirlar: readonly OnayGirdiSatiri[]
  /** sembol → WebP dosya özeti (sha256). */
  hashler: ReadonlyMap<string, string>
  /** sembol → ayırt edilen piksel oranı (kontrast-saf.ts `kontrastOlc`). */
  kontrast: ReadonlyMap<string, number>
  /** sembol → gözle kontrol red nedeni. */
  elleRed: Readonly<Record<string, string>>
  esik: number
  /** Önceki `onay.json`'da `kural: kaldirildi` olan semboller (kaldırma talebi kalıcı). */
  kaldirilan?: ReadonlySet<string>
  /** YYYY-MM-DD */
  tarih: string
}

const NEDEN: Record<Exclude<OnayKurali, 'onay' | 'elle-red' | 'logo-yok' | 'kontrast' | 'kaldirildi'>, string> = {
  'alan-adi-uyumsuz': 'alan adı şirket adıyla uyuşmuyor (yanlış şirket riski)',
  'kurum-rozet': 'kaynak yolu kurum mührü, rozet ya da eklenti logosu işaret ediyor (şirketin logosu olmayabilir)',
  'unvan-farkli': 'unvan ya da kod değişmiş (eski logo riski)',
  'ayni-gorsel': 'aynı görsel başka bir şirkette (grup/holding logosu)',
  'kare-degil': 'kare ikon değil (yazı logosu küçük dairede okunmuyor)',
}

/**
 * Kaynak URL yolunda (alan adı hariç; yol + sorgu, çözülmüş, küçük harf) kurum mührü / rozet / eklenti işareti.
 * Gerçek vakalar (A0-b DÜZELT): IDGYO `/logo/kurumlar/spk.svg`, ISGYO `/images/25-yil.svg`, ORGE
 * `/wp-content/plugins/visual-portfolio/...` (eklentinin kendi logosu), UNLU `..._30yil_...`.
 * Daraltmalar (aday setindeki gerçek logoları yakalamamak için):
 *  - `odul`/`ödül`, `yil`/`yıl` ve `kap` kelime başında aranır: BEGYO `/assets/modules/...` ("m-odul-es") gerçek
 *    logo; `yildiz…`, `kapak…` gibi sözcükler de yakalanmaz. `yil` yalnız sözcük olarak (`25-yil`, `30yil_`).
 *  - `/plugins/` PWA eklentileri hariç: SUWEN `/wp-content/plugins/pwa-for-wp/images/logo-512x512.png` sitenin
 *    kendi ayarladığı uygulama ikonu (gözle kontrolde gerçek Suwen logosu).
 */
const KURUM_ROZET_KALIBI =
  /spk|bist|borsaistanbul|tspb|(^|[^a-z0-9])kap([^a-zçğıöşü]|$)|sertifika|iso[-_ ]?\d|\/plugins\/(?![^/]*pwa)|award|(^|[^a-zçğıöşü])(odul|ödül)|(^|[^a-zçğıöşü])(yil|yıl)([^a-zçğıöşü]|$)|anniversary/

export function kurumRozetMi(kaynakUrl: string | undefined): boolean {
  if (!kaynakUrl) return false
  let yol: string
  try {
    const u = new URL(kaynakUrl)
    yol = `${u.pathname}${u.search}`
  } catch {
    return false // bozuk URL: bu kural karar vermez (rapor doğrulaması ayrıca reddeder)
  }
  try {
    yol = decodeURIComponent(yol)
  } catch {
    /* yüzde kodlaması bozuksa ham yol aranır */
  }
  // Büyük Türkçe İ önce i'ye çevrilir: toLowerCase() onu "i̇" (birleşik noktalı) yapıp kalıbı kaçırır.
  return KURUM_ROZET_KALIBI.test(yol.replace(/İ/g, 'i').toLowerCase())
}

const sirketAnahtari = (s?: string) => (s ?? '').trim().toLocaleLowerCase('tr')

/**
 * Aynı dosya özetini taşıyan gruplar: `farkli` en az iki farklı şirkete ait semboller, `ayniSirket` yalnız aynı
 * şirketin (pay sınıfları) sembolleri.
 */
export function hashGruplari(satirlar: readonly OnayGirdiSatiri[], hashler: ReadonlyMap<string, string>): { farkli: Set<string>; ayniSirket: Set<string> } {
  const sirket = new Map(satirlar.map((s) => [s.sembol, sirketAnahtari(s.sirket)]))
  const gruplar = new Map<string, string[]>()
  for (const [s, h] of hashler) gruplar.set(h, [...(gruplar.get(h) ?? []), s])
  const farkli = new Set<string>()
  const ayniSirket = new Set<string>()
  for (const g of gruplar.values()) {
    if (g.length < 2) continue
    const sirketler = new Set(g.map((s) => sirket.get(s) ?? ''))
    const hedef = sirketler.size > 1 || sirketler.has('') ? farkli : ayniSirket
    for (const s of g) hedef.add(s)
  }
  return { farkli, ayniSirket }
}

export function onayKurallariUygula(g: OnayGirdisi): Record<string, OnayKaydi> {
  const gruplar = hashGruplari(g.satirlar.filter((s) => s.yontem !== 'yok'), g.hashler)
  const sonuc: Record<string, OnayKaydi> = {}
  for (const s of [...g.satirlar].sort((a, b) => (a.sembol < b.sembol ? -1 : 1))) {
    const kaynak = { ...(s.kaynakUrl ? { kaynakUrl: s.kaynakUrl } : {}), ...(s.alanAdi ? { alanAdi: s.alanAdi } : {}) }
    const red = (kural: OnayKurali, neden: string): OnayKaydi => ({ durum: 'red', kural, neden, ...kaynak, tarih: g.tarih })
    const sup = s.supheli ?? []
    if (g.kaldirilan?.has(s.sembol)) {
      sonuc[s.sembol] = { durum: 'red', kural: 'kaldirildi', neden: 'kaldırma talebi', tarih: g.tarih }
    } else if (s.yontem === 'yok') {
      sonuc[s.sembol] = { durum: 'yok', kural: 'logo-yok', ...(s.neden ? { neden: s.neden } : {}), ...(s.alanAdi ? { alanAdi: s.alanAdi } : {}), tarih: g.tarih }
    } else if (g.elleRed[s.sembol]) {
      sonuc[s.sembol] = red('elle-red', g.elleRed[s.sembol]!)
    } else if (sup.includes('alan-adi-uyumsuz')) {
      sonuc[s.sembol] = red('alan-adi-uyumsuz', NEDEN['alan-adi-uyumsuz'])
    } else if (kurumRozetMi(s.kaynakUrl)) {
      sonuc[s.sembol] = red('kurum-rozet', NEDEN['kurum-rozet'])
    } else if (sup.includes('unvan-farkli')) {
      sonuc[s.sembol] = red('unvan-farkli', NEDEN['unvan-farkli'])
    } else if (gruplar.farkli.has(s.sembol) || (sup.includes('ayni-gorsel') && !gruplar.ayniSirket.has(s.sembol))) {
      sonuc[s.sembol] = red('ayni-gorsel', NEDEN['ayni-gorsel'])
    } else if (sup.includes('kare-degil')) {
      sonuc[s.sembol] = red('kare-degil', NEDEN['kare-degil'])
    } else {
      const k = g.kontrast.get(s.sembol)
      if (k === undefined) sonuc[s.sembol] = red('kontrast', 'kontrast ölçülemedi')
      else if (k < g.esik) sonuc[s.sembol] = red('kontrast', `liste zemininde soluk (ayırt edilen piksel %${(k * 100).toFixed(1)} < %${(g.esik * 100).toFixed(1)})`)
      else sonuc[s.sembol] = { durum: 'onay', kural: 'onay', ...kaynak, tarih: g.tarih }
    }
  }
  return sonuc
}

// ── Kötü koşu koruması ve kaldırma kalıcılığı (A0-b DÜZELT) ────────────────────

const DURUMLAR = new Set(['onay', 'red', 'yok'])

/** Önceki `onay.json` (güvenilmeyen JSON): yapı + `kural ∈ ONAY_KURALLARI` + `durum` denetimi; uymazsa fırlatır. */
export function oncekiOnayDogrula(v: unknown): Record<string, OnayKaydi> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('önceki onay.json nesne değil')
  const sonuc: Record<string, OnayKaydi> = {}
  for (const [s, k] of Object.entries(v as Record<string, unknown>)) {
    if (!k || typeof k !== 'object' || Array.isArray(k)) throw new Error(`önceki onay.json: ${s} kaydı nesne değil`)
    const r = k as Record<string, unknown>
    if (!ONAY_KURALLARI.includes(r.kural as OnayKurali)) throw new Error(`önceki onay.json: ${s} bilinmeyen kural (${String(r.kural).slice(0, 40)})`)
    if (!DURUMLAR.has(r.durum as string)) throw new Error(`önceki onay.json: ${s} bilinmeyen durum`)
    if (typeof r.tarih !== 'string') throw new Error(`önceki onay.json: ${s} tarih yok`)
    sonuc[s] = k as OnayKaydi
  }
  return sonuc
}

/** Aday raporunda olmayan semboller: kaldırılmışsa önceki kayıt aynen korunur, değilse `logo-yok`. Girdiyi değiştirmez. */
export function eksikleriDoldur(
  onay: Readonly<Record<string, OnayKaydi>>,
  semboller: readonly string[],
  onceki: Readonly<Record<string, OnayKaydi>>,
  tarih: string,
): Record<string, OnayKaydi> {
  const sonuc = { ...onay }
  for (const s of semboller) {
    if (sonuc[s]) continue
    const eski = onceki[s]
    sonuc[s] = eski?.kural === 'kaldirildi' ? eski : { durum: 'yok', kural: 'logo-yok', neden: 'aday-raporunda-yok', tarih }
  }
  return sonuc
}

interface RaporSatiriGenel { sembol: string; yontem: string; tarih: string; neden?: string; alanAdi?: string; sirket?: string }

/**
 * Yazılacak `rapor.json`: kaldırılan sembolün satırı aday satırı yerine önceki yerel rapordaki `yontem: yok` /
 * `neden: kaldirildi` satırıdır; önceki satır yoksa aynı biçimde kurulur (kaynak ve boyut taşınmaz). Girdiyi değiştirmez.
 */
export function raporaKaldirmalariUygula<R extends { satirlar: RaporSatiriGenel[] }>(
  aday: R,
  oncekiSatirlar: readonly R['satirlar'][number][],
  kaldirilan: ReadonlySet<string>,
  tarih: string,
): R {
  const eski = new Map(oncekiSatirlar.filter((x) => x.yontem === 'yok' && x.neden === 'kaldirildi').map((x) => [x.sembol, x]))
  const satirlar = aday.satirlar.map((x) => {
    if (!kaldirilan.has(x.sembol)) return x
    const e = eski.get(x.sembol)
    if (e) return e
    const yeni: RaporSatiriGenel = { sembol: x.sembol, yontem: 'yok', neden: 'kaldirildi', tarih }
    if (x.alanAdi !== undefined) yeni.alanAdi = x.alanAdi
    if (x.sirket !== undefined) yeni.sirket = x.sirket
    return yeni as R['satirlar'][number] // kaldırma satırı: S'nin isteğe bağlı alanları dışında alan taşımaz
  })
  return { ...aday, satirlar }
}

/** Onay sayısı öncekine göre %10'dan fazla düşerse koşu durur (`--dusus-kabul` ile geçilir). İlk koşuda denetim yok. */
export function kotuKosuDenetle(g: { onceki: number; yeni: number; dususKabul: boolean }): { dur: boolean; mesaj: string } {
  const sinir = Math.ceil(g.onceki * 0.9)
  if (g.onceki === 0 || g.yeni >= sinir) return { dur: false, mesaj: '' }
  const yuzde = (((g.onceki - g.yeni) / g.onceki) * 100).toFixed(1)
  const mesaj = `Onaylı logo sayısı ${g.onceki} → ${g.yeni} (%${yuzde} düşüş; sınır %10). Aday seti ya da kurallar bozulmuş olabilir.`
  if (g.dususKabul) return { dur: false, mesaj: `${mesaj} --dusus-kabul verildi, devam ediliyor.` }
  return { dur: true, mesaj: `${mesaj} Hiçbir dosya yazılmadı. Düşüş bilerek kabul ediliyorsa --dusus-kabul ile yeniden çalıştırın.` }
}

/**
 * Gözle kontrole düşen onaylılar: `degisen` = önceki onaylı dosyadan farklı sha256, `yeni` = önceden onaylı değil.
 * `oncekiSha`: önceki onaylı dosyaların (public/logolar) özeti; `yeniSha`: aday dosyalarının özeti.
 */
export function gozKontroluListesi(
  oncekiSha: ReadonlyMap<string, string>,
  onayli: readonly string[],
  yeniSha: ReadonlyMap<string, string>,
): { degisen: string[]; yeni: string[] } {
  const degisen: string[] = []
  const yeni: string[] = []
  for (const s of [...onayli].sort()) {
    const eski = oncekiSha.get(s)
    if (eski === undefined) yeni.push(s)
    else if (eski !== yeniSha.get(s)) degisen.push(s)
  }
  return { degisen, yeni }
}
