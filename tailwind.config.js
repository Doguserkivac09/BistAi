const path = require('path');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: [
    path.join(__dirname, 'pages/**/*.{js,ts,jsx,tsx,mdx}'),
    path.join(__dirname, 'components/**/*.{js,ts,jsx,tsx,mdx}'),
    path.join(__dirname, 'app/**/*.{js,ts,jsx,tsx,mdx}'),
    // K2 yön rengi sınıfları tek kaynakta (lib/hisse/bicim.ts yonSinifi); JIT bunları görmeli.
    path.join(__dirname, 'lib/hisse/**/*.ts'),
  ],
  theme: {
    extend: {
      colors: {
        background: '#0a0a0f',
        surface: '#12121a',
        border: '#1e1e2e',
        primary: '#6366f1',
        bullish: '#22c55e',
        bearish: '#ef4444',
        'text-primary': '#f1f5f9',
        'text-secondary': '#94a3b8',
        // ── Yeni tasarım (modern-minimalist) — tema-farkında (CSS değişkeni) ──
        // Değerler app/globals.css'te :root (açık) + .dark (koyu) altında.
        ink: 'var(--ink)',           // birincil metin + ters-dönen yüzeyler
        onink: 'var(--on-ink)',      // ters yüzey üstündeki metin
        up: '#16a35b',
        'up-on-dark': '#3fce8a',
        down: '#e5484d',
        ai: '#6b6ff5',
        'ai-on-dark': '#8b8fff',
        warn: '#c98a00',
        'v-consider': '#4aa84a',
        'v-avoid': '#8a909b',
        't2': 'var(--t2)',   // metin ikincil
        't3': 'var(--t3)',   // metin üçüncül
        't4': 'var(--t4)',   // metin sönük
        page: 'var(--page)',   // sayfa zemini
        panel: 'var(--panel)',  // kart yüzeyi
        fill: 'var(--fill)',   // dolgu yüzey
        hairline: 'var(--hairline)',
        'ai-panel': 'var(--ai-panel)',
        'ai-panel-border': 'var(--ai-panel-border)',
        'up-badge': 'var(--up-badge)',
        // Kalıcı koyu yüzey — karanlık temada da koyu kalır (Portföy değer kartı,
        // Sektör momentum, Yardım destek kartı gibi "koyu feature" kartları).
        'surface-dark': '#16181d',
        // ── K1 (docs/specs/2026-12-27-tasarim-k1.md) — yalnız YENİ adlar, kanal biçimi ──
        // Eski adlar (up/down/ai sabit hex, ink/page/panel…) değişmez; K1 ekranları yalnız
        // bunları kullanır (lib/k1-dosyalar.ts). Değerler app/globals.css `--k1-*`.
        'k1-zemin': 'rgb(var(--k1-zemin) / <alpha-value>)',
        'k1-ink': 'rgb(var(--k1-ink) / <alpha-value>)',
        'k1-govde': 'rgb(var(--k1-govde) / <alpha-value>)',
        'k1-t2': 'rgb(var(--k1-t2) / <alpha-value>)',
        'k1-cizgi': 'rgb(var(--k1-cizgi) / <alpha-value>)',
        'k1-fill': 'rgb(var(--k1-fill) / <alpha-value>)',
        'k1-iz': 'rgb(var(--k1-iz) / <alpha-value>)',
        'k1-up': 'rgb(var(--k1-up) / <alpha-value>)',
        'k1-up-metin': 'rgb(var(--k1-up-metin) / <alpha-value>)',
        'k1-down': 'rgb(var(--k1-down) / <alpha-value>)',
        'k1-down-metin': 'rgb(var(--k1-down-metin) / <alpha-value>)',
        'k1-bilgi': 'rgb(var(--k1-bilgi) / <alpha-value>)',
        'k1-bilgi-zemin': 'rgb(var(--k1-bilgi-zemin) / <alpha-value>)',
        // ── K2 (docs/specs/2026-12-29-k2-hisse-detay.md) — yalnız `.k2` kapsamında tanımlı (app/globals.css) ──
        'k2-zemin': 'rgb(var(--k2-zemin) / <alpha-value>)',
        'k2-isik': 'rgb(var(--k2-isik) / <alpha-value>)',
        'k2-kart': 'rgb(var(--k2-kart) / <alpha-value>)',
        'k2-kenar': 'rgb(var(--k2-kenar) / <alpha-value>)',
        'k2-cizgi': 'rgb(var(--k2-cizgi) / <alpha-value>)',
        'k2-ink': 'rgb(var(--k2-ink) / <alpha-value>)',
        'k2-t2': 'rgb(var(--k2-t2) / <alpha-value>)',
        'k2-t3': 'rgb(var(--k2-t3) / <alpha-value>)',
        'k2-vurgu': 'rgb(var(--k2-vurgu) / <alpha-value>)',
        'k2-vurgu-acik': 'rgb(var(--k2-vurgu-acik) / <alpha-value>)',
        'k2-hap': 'rgb(var(--k2-hap) / <alpha-value>)',
        'k2-hap-kenar': 'rgb(var(--k2-hap-kenar) / <alpha-value>)',
        'k2-aralik': 'rgb(var(--k2-aralik) / <alpha-value>)',
        'k2-yesil': 'rgb(var(--k2-yesil) / <alpha-value>)',
        'k2-camgobegi': 'rgb(var(--k2-camgobegi) / <alpha-value>)',
        'k2-kirmizi': 'rgb(var(--k2-kirmizi) / <alpha-value>)',
        'k2-balon': 'rgb(var(--k2-balon) / <alpha-value>)',
        'k2-mor': 'rgb(var(--k2-mor) / <alpha-value>)',
        'k2-mor-koyu': 'rgb(var(--k2-mor-koyu) / <alpha-value>)',
        'k2-mor-kenar': 'rgb(var(--k2-mor-kenar) / <alpha-value>)',
        'k2-yildiz': 'rgb(var(--k2-yildiz) / <alpha-value>)',
        'k2-logo': 'rgb(var(--k2-logo) / <alpha-value>)',
        'k2-turuncu': 'rgb(var(--k2-turuncu) / <alpha-value>)',
        'k2-gok': 'rgb(var(--k2-gok) / <alpha-value>)',
        'k2-sari': 'rgb(var(--k2-sari) / <alpha-value>)',
      },
      borderRadius: {
        card: '12px',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        manrope: ['var(--font-manrope)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'monospace'],
        // K1: rakamlar Inter + `tabular-nums`; başlık Inter Display 700; serif Fraunces 400
        // yalnız BuyukRakam ve GozlemMaddesi başlığında. Değişkenler app/(uygulama)/layout.tsx.
        'k1-rakam': ['var(--font-inter)', 'system-ui', 'sans-serif'],
        'k1-baslik': ['var(--font-k1-display)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
        'k1-serif': ['var(--font-k1-serif)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
