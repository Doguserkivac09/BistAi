/**
 * Kullanıcı e-postası okuma — `lib/kullanici-eposta.ts` + yapısal kontrol.
 *
 * Kök neden (2026-12-16 veritabanı incelemesi): `profiles` tablosunda `email` kolonu yok; price-alerts ve
 * earnings-notify cron'ları `profiles`'tan `id, email` seçiyordu, hata yok sayıldığı için e-posta haritası
 * sessizce boş kalıyor ve e-posta gitmiyordu. E-posta `auth.users`'tadır (service-role ile
 * `auth.admin.getUserById`).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { kullaniciEpostalari, type EpostaOkuyanIstemci } from '../kullanici-eposta';
import { htmlKacis } from '../html-kacis';
import { kodDosyalari } from './yardimci/cron-kapisi';

function sahteIstemci(kayitlar: Record<string, string | null | 'HATA' | 'FIRLAT'>) {
  const cagrilar: string[] = [];
  const istemci: EpostaOkuyanIstemci = {
    auth: {
      admin: {
        async getUserById(id: string) {
          cagrilar.push(id);
          const k = kayitlar[id];
          if (k === 'FIRLAT') throw new Error('ağ hatası');
          if (k === 'HATA') return { data: { user: null }, error: { message: 'User not found' } };
          if (k === undefined) return { data: { user: null }, error: null };
          return { data: { user: { email: k ?? undefined } }, error: null };
        },
      },
    },
  };
  return { istemci, cagrilar };
}

describe('kullaniciEpostalari', () => {
  it('auth.users e-postalarını id → e-posta haritası olarak döndürür', async () => {
    const { istemci } = sahteIstemci({ u1: 'a@ornek.com', u2: 'b@ornek.com' });
    const harita = await kullaniciEpostalari(istemci, ['u1', 'u2']);
    assert.deepEqual([...harita.entries()].sort(), [
      ['u1', 'a@ornek.com'],
      ['u2', 'b@ornek.com'],
    ]);
  });

  it('e-postası olmayan, bulunamayan ya da hata veren kullanıcıyı atlar, diğerlerini döndürür', async () => {
    const { istemci } = sahteIstemci({ u1: 'a@ornek.com', u2: null, u3: 'HATA', u4: 'FIRLAT' });
    const harita = await kullaniciEpostalari(istemci, ['u1', 'u2', 'u3', 'u4', 'u5']);
    assert.deepEqual([...harita.entries()], [['u1', 'a@ornek.com']]);
  });

  it('aynı kullanıcıyı bir kez sorar; boş listede hiç sormaz', async () => {
    const { istemci, cagrilar } = sahteIstemci({ u1: 'a@ornek.com' });
    await kullaniciEpostalari(istemci, ['u1', 'u1', 'u1']);
    assert.deepEqual(cagrilar, ['u1']);
    const bos = sahteIstemci({});
    assert.equal((await kullaniciEpostalari(bos.istemci, [])).size, 0);
    assert.deepEqual(bos.cagrilar, []);
  });
});

describe('kullaniciEpostalari eşzamanlılık', () => {
  it('Auth admin API\'ye aynı anda en çok 10 istek gönderir', async () => {
    let anlik = 0;
    let enCok = 0;
    const istemci: EpostaOkuyanIstemci = {
      auth: {
        admin: {
          async getUserById(id: string) {
            anlik++;
            enCok = Math.max(enCok, anlik);
            await new Promise((r) => setTimeout(r, 2));
            anlik--;
            return { data: { user: { email: `${id}@ornek.com` } }, error: null };
          },
        },
      },
    };
    const idler = Array.from({ length: 35 }, (_, i) => `u${i}`);
    const harita = await kullaniciEpostalari(istemci, idler);
    assert.equal(harita.size, 35);
    assert.ok(enCok <= 10, `aynı anda ${enCok} istek`);
  });
});

describe('htmlKacis', () => {
  it('HTML özel karakterlerini kaçışlar', () => {
    assert.equal(htmlKacis(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
    assert.equal(htmlKacis('düz metin'), 'düz metin');
  });
});

describe('yapısal: profiles tablosundan e-posta okunmaz', () => {
  it("hiçbir kod `from('profiles')` sorgusunda `email` seçmez (kolon yok)", () => {
    const ihlaller: string[] = [];
    for (const dosya of kodDosyalari(process.cwd(), ['app', 'lib', 'components', 'scripts'])) {
      const metin = readFileSync(join(process.cwd(), dosya), 'utf8');
      const desen = /from\(\s*['"`]profiles['"`]\s*\)\s*\.select\(\s*(['"`])([^'"`]*)\1/g;
      for (const m of metin.matchAll(desen)) {
        if (/\bemail\b/.test(m[2])) ihlaller.push(`${dosya}: select('${m[2]}')`);
      }
    }
    assert.deepEqual(ihlaller, []);
  });
});
