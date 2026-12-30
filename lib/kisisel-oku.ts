/**
 * Oturum gerektiren uçların ortak okuyucusu — Bugün ekranı ve Portföy sekmeleri (M1; K3 Faz C DÜZELT A1).
 * Sözleşme: 401 → `null` (oturum yok; ekran giriş/gizli durumu gösterir), diğer hata → fırlatır (M4: çağıran
 * hata durumunu gösterir). İstemci güvenli; `f` testte sahte fetch içindir.
 */

/** 401 → null, `!ok` → fırlatır, aksi hâlde JSON gövde. */
export async function kisiselOku<T>(url: string, f: typeof fetch = fetch): Promise<T | null> {
  const r = await f(url)
  if (r.status === 401) return null
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return (await r.json()) as T
}

/** Dizi dönen uç (`/api/portfolyo`, `/api/watchlist`): dizi değilse fırlatır. */
export async function kisiselGetir<T>(url: string, f: typeof fetch = fetch): Promise<T[] | null> {
  const j = await kisiselOku<unknown>(url, f)
  if (j === null) return null
  if (!Array.isArray(j)) throw new Error('beklenmeyen yanıt')
  return j as T[]
}

/** `{ sembol }` satırlarından sembol listesi (portföy ya da takip listesi). */
export async function kisiselSemboller(url: string, f: typeof fetch = fetch): Promise<string[] | null> {
  const l = await kisiselGetir<{ sembol: string }>(url, f)
  return l === null ? null : l.map((x) => x.sembol)
}

/** Okuma hatasını ekran önekiyle kaydeder (sessiz geçmez, M4); hata ayrıntısı yalnız mesaj. */
export const kayitci = (onEk: string) => (uc: string) => (e: unknown) =>
  console.error(`[${onEk}] ${uc} okunamadı`, e instanceof Error ? e.message : 'bilinmeyen')
