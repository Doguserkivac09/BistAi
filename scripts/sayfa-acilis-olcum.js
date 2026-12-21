// Herkese açık sayfaların gerçek tarayıcıda açılış süresi ve dökümü (spec 2026-12-21-sayfa-hizi).
// Her ölçüm yeni bir tarayıcı bağlamında (tarayıcı önbelleği yok, CDN önbelleği gerçek kullanıcıdaki gibi).
// Yalnız herkese açık sayfalar; sır kullanmaz; yük testi değil (sayfa başına 2 ısınma + 5 ölçüm).
// Döküm: HTML ilk bayt, DOMContentLoaded, JS toplamı (KB), en yavaş API istekleri (süre, boyut, CDN durumu).
const { chromium } = require('playwright');

const TABAN = process.argv[2] || 'https://bistai.vercel.app';
const SAYFALAR = [
  // isaret: sayfa "veri geldi" dediğinde görünen metin; yoksa süre = yükleme ve son API yanıtının bitişi
  { yol: '/sektorler', isaret: 'text=/sektör yükselişte/' },
  { yol: '/makro', isaret: null },
  { yol: '/fonlar', isaret: null },
];
const ISINMA = Number(process.env.ISINMA ?? 2), TUR = Number(process.env.TUR ?? 5);

function ortanca(a) { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
const kb = (n) => Math.round((n || 0) / 1024);

async function apiDokumu(yanitlar) {
  const satirlar = [];
  for (const y of yanitlar) {
    const t = y.request().timing();
    const sure = t.responseEnd > 0 ? Math.round(t.responseEnd) : -1;
    const ttfb = t.responseStart > 0 ? Math.round(t.responseStart) : -1;
    let boyut = 0;
    try { boyut = (await y.request().sizes()).responseBodySize; } catch { /* yok */ }
    const u = new URL(y.url());
    satirlar.push({ ad: u.pathname + (u.search ? '?' + u.searchParams.toString().slice(0, 30) : ''), sure, ttfb, boyut, cache: y.headers()['x-vercel-cache'] || '-', durum: y.status() });
  }
  satirlar.sort((a, b) => b.sure - a.sure);
  return satirlar;
}

(async () => {
  const tarayici = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
  for (const s of SAYFALAR.filter((x) => !process.env.SAYFA || x.yol === process.env.SAYFA)) {
    const sureler = [];
    for (let i = 0; i < ISINMA + TUR; i++) {
      const bag = await tarayici.newContext({ viewport: { width: 1440, height: 900 } });
      const sayfa = await bag.newPage();
      const apiYanitlari = [];
      let sonApiBitis = 0;
      let yuklendi = 0;
      sayfa.on('response', (r) => { if (r.url().includes('/api/')) apiYanitlari.push(r); });
      sayfa.on('requestfinished', (r) => { if (r.url().includes('/api/')) sonApiBitis = Date.now(); });
      const t0 = Date.now();
      let durum = 'tamam';
      let htmlYanit = null;
      try {
        htmlYanit = await sayfa.goto(TABAN + s.yol, { waitUntil: 'load', timeout: 60000 });
        yuklendi = Date.now();
        if (s.isaret) await sayfa.locator(s.isaret).first().waitFor({ timeout: 60000 });
        else await sayfa.waitForLoadState('networkidle', { timeout: 60000 });
      } catch (e) { durum = 'zaman_asimi'; }
      // İşaretli sayfa: işaret görünene kadar. İşaretsiz: sayfa yüklendi + son API yanıtı bitti
      // (ağ sessizliğinin 500 ms bekleme payı süreye katılmaz).
      const ms = s.isaret ? Date.now() - t0 : Math.max(yuklendi, sonApiBitis) - t0;
      const nav = await sayfa.evaluate(() => {
        const n = performance.getEntriesByType('navigation')[0];
        const js = performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'script' || r.name.endsWith('.js'));
        const jsSon = js.reduce((m, r) => Math.max(m, r.responseEnd), 0);
        return {
          ttfb: n ? Math.round(n.responseStart) : -1,
          dcl: n ? Math.round(n.domContentLoadedEventEnd) : -1,
          load: n ? Math.round(n.loadEventEnd) : -1,
          jsAdet: js.length,
          jsBayt: js.reduce((t, r) => t + (r.encodedBodySize || 0), 0),
          jsSon: Math.round(jsSon),
        };
      }).catch(() => null);
      const htmlCache = htmlYanit ? (htmlYanit.headers()['x-vercel-cache'] || '-') : '-';
      const apiler = await apiDokumu(apiYanitlari);
      await bag.close();
      const etiket = i < ISINMA ? 'isinma' : 'olcum';
      console.log(`${etiket} ${s.yol} ${ms}ms ${durum} | html_ttfb=${nav?.ttfb}ms (${htmlCache}) dcl=${nav?.dcl}ms load=${nav?.load}ms js=${nav?.jsAdet} dosya/${kb(nav?.jsBayt)}KB js_bitis=${nav?.jsSon}ms | api=${apiler.length}`);
      for (const a of apiler.slice(0, 6)) {
        console.log(`    api ${a.ad} ${a.durum} sure=${a.sure}ms ttfb=${a.ttfb}ms ${kb(a.boyut)}KB ${a.cache}`);
      }
      if (i >= ISINMA && durum === 'tamam') sureler.push(ms);
    }
    console.log(`OZET ${s.yol} n=${sureler.length} ortanca=${sureler.length ? ortanca(sureler) : '-'}ms en_az=${sureler.length ? Math.min(...sureler) : '-'} en_cok=${sureler.length ? Math.max(...sureler) : '-'}`);
  }
  await tarayici.close();
})();
