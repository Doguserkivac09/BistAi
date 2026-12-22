/**
 * In-memory sliding window rate limiter.
 * Production'da Redis'e geçilebilir; şimdilik serverless-friendly Map kullanıyoruz.
 */

interface RateLimitEntry {
  timestamps: number[];
}

const store = new Map<string, RateLimitEntry>();

// Bellek sızıntısını önlemek için periyodik temizlik
const CLEANUP_INTERVAL_MS = 60_000;
let lastCleanup = Date.now();

function cleanup(windowMs: number) {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  const cutoff = now - windowMs;
  for (const [key, entry] of Array.from(store.entries())) {
    entry.timestamps = entry.timestamps.filter((t: number) => t > cutoff);
    if (entry.timestamps.length === 0) store.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

/**
 * IP bazlı rate limit kontrolü.
 * @param key - Genellikle IP adresi veya "IP:endpoint"
 * @param maxRequests - Window içinde izin verilen max istek sayısı
 * @param windowMs - Sliding window süresi (ms)
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  cleanup(windowMs);

  const now = Date.now();
  const cutoff = now - windowMs;

  let entry = store.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    store.set(key, entry);
  }

  // Eski timestamp'leri temizle
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetMs: oldest + windowMs - now,
    };
  }

  entry.timestamps.push(now);
  return {
    allowed: true,
    remaining: maxRequests - entry.timestamps.length,
    resetMs: windowMs,
  };
}

/**
 * 429 yanıtı (spec 2026-12-22-hiz-siniri-g5 kapsam 2). Web `Response` — Edge'de de çalışır.
 * `no-store`: CDN/tarayıcı 429'u önbelleğe almasın. `Retry-After`: saniye, yukarı yuvarlanır.
 */
export function hizSiniriYaniti(rl: RateLimitResult): Response {
  const saniye = Math.max(1, Math.ceil(rl.resetMs / 1000));
  return new Response(JSON.stringify({ error: 'Çok fazla istek.' }), {
    status: 429,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Retry-After': String(saniye),
    },
  });
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HEXTET = /^[0-9a-f]{1,4}$/;

/** IPv6 → 8 hextet (sayı) ya da null. Gömülü IPv4 kuyruğu (`::ffff:1.2.3.4`) desteklenir. */
function ipv6Hextetleri(girdi: string): number[] | null {
  let s = girdi.toLowerCase();
  const kuyruk = s.slice(s.lastIndexOf(':') + 1);
  if (kuyruk.includes('.')) {
    if (!IPV4.test(kuyruk)) return null;
    const o = kuyruk.split('.').map(Number) as [number, number, number, number];
    s = `${s.slice(0, s.lastIndexOf(':') + 1)}${((o[0] << 8) | o[1]).toString(16)}:${((o[2] << 8) | o[3]).toString(16)}`;
  }
  const parcalar = s.split('::');
  if (parcalar.length > 2) return null;
  const bol = (x: string) => (x === '' ? [] : x.split(':'));
  const bas = bol(parcalar[0]!);
  const son = parcalar.length === 2 ? bol(parcalar[1]!) : [];
  const eksik = 8 - bas.length - son.length;
  if (parcalar.length === 2 ? eksik < 1 : eksik !== 0) return null;
  const hepsi = [...bas, ...Array<string>(parcalar.length === 2 ? eksik : 0).fill('0'), ...son];
  if (!hepsi.every((h) => HEXTET.test(h))) return null;
  return hepsi.map((h) => parseInt(h, 16));
}

/** Tek değeri kova anahtarına çevirir: IPv4 olduğu gibi, IPv6 /64 önekine indirgenir. */
function kovaAnahtari(ham: string): string | null {
  const v = ham.trim();
  if (IPV4.test(v)) return v;
  if (!v.includes(':')) return null;
  const h = ipv6Hextetleri(v);
  if (!h) return null;
  // ::ffff:a.b.c.d (IPv4 eşlemeli) → IPv4
  if (h.slice(0, 5).every((x) => x === 0) && h[5] === 0xffff) {
    return `${h[6]! >> 8}.${h[6]! & 255}.${h[7]! >> 8}.${h[7]! & 255}`;
  }
  return `${h.slice(0, 4).map((x) => x.toString(16)).join(':')}::/64`;
}

/**
 * Hız sınırı kovası için istemci IP'si (saf, Edge uyumlu; spec 2026-12-22-hiz-siniri-g5 kapsam 1).
 * Sıra: `x-vercel-forwarded-for[0]` → `x-real-ip` → `x-forwarded-for[0]`. İlk DOLU başlık kullanılır;
 * değeri geçersizse sonraki başlığa geçilmez (`'bilinmeyen'`). `cf-connecting-ip` hiç okunmaz:
 * önde Cloudflare yok, değeri istemci yazar. IPv6 /64 önekine indirgenir (tek kullanıcı genelde
 * bir /64 alır; eskiden tüm IPv6 `127.0.0.1` kovasını paylaşıyordu).
 */
export function getClientIP(headers: Headers): string {
  for (const ad of ['x-vercel-forwarded-for', 'x-real-ip', 'x-forwarded-for']) {
    const ilk = headers.get(ad)?.split(',')[0]?.trim();
    if (ilk) return kovaAnahtari(ilk) ?? 'bilinmeyen';
  }
  return 'bilinmeyen';
}
