/**
 * K1 token testleri için CSS ayrıştırıcı ve Tailwind derleyici (docs/specs/2026-12-27-tasarim-k1.md
 * kabul 1 ve 4). Kopya tablo yok: değerler doğrudan `app/globals.css`'ten okunur.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const GLOBALS_CSS = 'app/globals.css'

export type DegiskenBlogu = Record<string, string>

/** Yorumları siler (`/* … *\/`). */
function yorumsuz(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

/**
 * Üst düzeydeki tam `seçici { … }` bloklarındaki CSS değişkenleri. Aynı seçici birden çok
 * kez geçerse sonrakiler öncekini ezer (tarayıcıdaki gibi). `.dark .ie-tag` gibi bileşik
 * seçiciler dahil edilmez; yalnız seçici metni birebir eşleşen bloklar.
 */
export function degiskenBlogu(css: string, secici: string): DegiskenBlogu {
  const temiz = yorumsuz(css)
  const sonuc: DegiskenBlogu = {}
  let derinlik = 0
  let blokBasi = 0
  let seciciMetni = ''
  for (let i = 0; i < temiz.length; i++) {
    const c = temiz[i]
    if (c === ';' && derinlik === 0) {
      blokBasi = i + 1 // `@tailwind base;` gibi blok dışı ifadeler seçiciye karışmasın
    } else if (c === '{') {
      if (derinlik === 0) {
        seciciMetni = temiz.slice(blokBasi, i).trim()
        blokBasi = i + 1
      }
      derinlik++
    } else if (c === '}') {
      derinlik--
      if (derinlik === 0) {
        if (seciciMetni === secici) {
          const govde = temiz.slice(blokBasi, i)
          for (const m of govde.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) sonuc[m[1]] = m[2].trim()
        }
        blokBasi = i + 1
      }
    }
  }
  return sonuc
}

export function globalsCss(): string {
  return readFileSync(GLOBALS_CSS, 'utf8')
}

/** `--k1-` önekli olanları ayıklar (ya da yalnız onları bırakır). */
export function k1Disi(blok: DegiskenBlogu): DegiskenBlogu {
  return Object.fromEntries(Object.entries(blok).filter(([k]) => !k.startsWith('--k1-')))
}
export function yalnizK1(blok: DegiskenBlogu): DegiskenBlogu {
  return Object.fromEntries(Object.entries(blok).filter(([k]) => k.startsWith('--k1-')))
}

/** `"14 159 110"` → `[14, 159, 110]`; kanal biçimi değilse `null`. */
export function kanal(deger: string): [number, number, number] | null {
  const m = deger.trim().match(/^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})$/)
  if (!m) return null
  const r = [Number(m[1]), Number(m[2]), Number(m[3])] as [number, number, number]
  return r.every((x) => x >= 0 && x <= 255) ? r : null
}

/** WCAG 2.x göreli parlaklık ve kontrast oranı. */
function parlaklik([r, g, b]: [number, number, number]): number {
  const d = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * d(r) + 0.7152 * d(g) + 0.0722 * d(b)
}
export function kontrast(a: [number, number, number], b: [number, number, number]): number {
  const [l1, l2] = [parlaklik(a), parlaklik(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

/** CSS kaçışlarını çözer: `\2c ` → `,`, `\/` → `/`. */
function cssKacisCoz(s: string): string {
  return s.replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/g, (_, hex: string | undefined, ch: string | undefined) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : (ch ?? ''),
  )
}

export interface TailwindCiktisi {
  /** Üretilen sınıf adları (kaçışsız). */
  siniflar: Set<string>
  /** Opaklık sınıflarının (`/` içeren) bildirimleri: `bg-down/15` → `background-color: …`. */
  opaklik: Record<string, string>
}

/**
 * Projenin Tailwind yapılandırmasıyla `app/globals.css`'i derler; üretilen sınıf adlarını
 * (ör. `.bg-down\/15` → `bg-down/15`) döndürür. Varsayılan içerik taraması Next'inkiyle aynı.
 * `ham` verilirse içerik taraması yerine yalnız bu sınıf listesi kullanılır: böylece bir
 * sınıfın yapılandırmayla **üretilebildiği**, ekranların onu hâlâ kullanıp kullanmamasından
 * bağımsız sınanır (sonraki fazlarda ekranlar değişir).
 */
export async function tailwindDerle(ham?: string[]): Promise<TailwindCiktisi> {
  const postcss = (await import('postcss')).default
  const tailwind = (await import('tailwindcss')).default
  const yapi = (await import(join(process.cwd(), 'tailwind.config.js'))).default
  const cfg = ham ? { ...yapi, content: [{ raw: ham.join(' '), extension: 'html' }] } : yapi
  const sonuc = await postcss([tailwind(cfg)]).process(globalsCss(), { from: join(process.cwd(), GLOBALS_CSS) })
  const siniflar = new Set<string>()
  const opaklik: Record<string, string> = {}
  sonuc.root.walkRules((kural) => {
    for (const m of kural.selector.matchAll(/\.((?:\\[0-9a-fA-F]{1,6}\s?|\\.|[\w-])+)/g)) {
      const ad = cssKacisCoz(m[1])
      siniflar.add(ad)
      if (ad.includes('/') && kural.selector === `.${m[1]}`) {
        const bildirim: string[] = []
        kural.walkDecls((d) => {
          bildirim.push(`${d.prop}: ${d.value}`)
        })
        opaklik[ad] = bildirim.join('; ')
      }
    }
  })
  return { siniflar, opaklik }
}
