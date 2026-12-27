/**
 * Görsel kıyas için sahte Supabase Auth sunucusu (docs/specs/2026-12-27-tasarim-k1.md kabul 1).
 *
 * Yalnız `k1-gorsel` Playwright projesinde, yerelde çalışır; canlıya hiçbir yolla girmez.
 * Uygulama `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` ile derlenir; böylece:
 *  - middleware `getClaims()` HS256 token'ı `GET /auth/v1/user` ile doğrular → oturumlu
 *    sayfa (`/karsilama`) gerçek hesap olmadan açılır;
 *  - `POST /auth/v1/token?grant_type=password` her zaman "Invalid login credentials" döner →
 *    giriş ekranının hata kutusu (`GirisScreen.tsx`) belirlenimci olarak çizilir.
 * Diğer her istek boş 200/404 alır. Gerçek kimlik bilgisi, sır ya da ağ çağrısı yoktur.
 */
import http from 'node:http';

const PORT = Number(process.env.SAHTE_AUTH_PORT ?? 54321);

const KULLANICI = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'gorsel@example.com',
  app_metadata: { provider: 'email' },
  user_metadata: { onboarded: false },
  created_at: '2026-01-01T00:00:00Z',
};

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
};

function yaz(res, durum, govde) {
  res.writeHead(durum, { 'content-type': 'application/json', ...CORS });
  res.end(JSON.stringify(govde));
}

const sunucu = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  const yol = (req.url ?? '').split('?')[0];
  if (req.method === 'GET' && yol === '/auth/v1/user') {
    yaz(res, 200, KULLANICI);
    return;
  }
  if (req.method === 'POST' && yol === '/auth/v1/token') {
    yaz(res, 400, {
      code: 400,
      error_code: 'invalid_credentials',
      msg: 'Invalid login credentials',
      error: 'invalid_grant',
      error_description: 'Invalid login credentials',
    });
    return;
  }
  if (yol === '/health') {
    yaz(res, 200, { ok: true });
    return;
  }
  yaz(res, 404, { message: 'sahte-auth: tanımsız uç' });
});

sunucu.listen(PORT, '127.0.0.1', () => {
  console.log(`[sahte-auth] http://127.0.0.1:${PORT}`);
});
