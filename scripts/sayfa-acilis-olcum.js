// Herkese açık sayfaların gerçek tarayıcıda açılış süresi (spec 2026-12-21-sayfa-hizi).
// Her ölçüm yeni bir tarayıcı bağlamında (tarayıcı önbelleği yok, CDN önbelleği gerçek kullanıcıdaki gibi).
// Yalnız herkese açık sayfalar; sır kullanmaz; yük testi değil (sayfa başına 2 ısınma + 5 ölçüm).
const { chromium } = require('playwright');

const TABAN = process.argv[2] || 'https://bistai.vercel.app';
const SAYFALAR = [
  // isaret: sayfa "veri geldi" dediğinde görünen metin; yoksa ağ sessizliği beklenir
  { yol: '/sektorler', isaret: 'text=/sektör yükselişte/' },
  { yol: '/makro', isaret: null },
  { yol: '/fonlar', isaret: null },
];
const ISINMA = 2, TUR = 5;

function ortanca(a) { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

(async () => {
  const tarayici = await chromium.launch();
  for (const s of SAYFALAR) {
    const sureler = [];
    for (let i = 0; i < ISINMA + TUR; i++) {
      const bag = await tarayici.newContext({ viewport: { width: 1440, height: 900 } });
      const sayfa = await bag.newPage();
      let istek = 0;
      sayfa.on('request', (r) => { if (r.url().includes('/api/')) istek++; });
      const t0 = Date.now();
      let durum = 'tamam';
      try {
        await sayfa.goto(TABAN + s.yol, { waitUntil: 'load', timeout: 60000 });
        if (s.isaret) await sayfa.locator(s.isaret).first().waitFor({ timeout: 60000 });
        else await sayfa.waitForLoadState('networkidle', { timeout: 60000 });
      } catch (e) { durum = 'zaman_asimi'; }
      const ms = Date.now() - t0;
      await bag.close();
      const etiket = i < ISINMA ? 'isinma' : 'olcum';
      console.log(`${etiket} ${s.yol} ${ms}ms api_istek=${istek} ${durum}`);
      if (i >= ISINMA && durum === 'tamam') sureler.push(ms);
    }
    console.log(`OZET ${s.yol} n=${sureler.length} ortanca=${sureler.length ? ortanca(sureler) : '-'}ms en_az=${sureler.length ? Math.min(...sureler) : '-'} en_cok=${sureler.length ? Math.max(...sureler) : '-'}`);
  }
  await tarayici.close();
})();
