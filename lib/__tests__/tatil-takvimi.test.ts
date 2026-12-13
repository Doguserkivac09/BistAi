import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  TR_TATILLERI, ABD_TATILLERI, TR_YARIM_GUNLER,
  trTatilMi, abdTatilMi, trYarimGunMu,
  getBISTMarketStatus, getUSMarketStatus, shouldRunBistCron,
  gerekliTakvimYillari,
} from '../time-align';
import { shouldRunUSCron } from '../us-market-guard';

describe('TR tatil takvimi — 2026 düzeltmesi', () => {
  it('2026-03-25 artık tatil değil ("tahmini" tarih kaldırıldı)', () => {
    assert.equal(trTatilMi('2026-03-25'), false);
    // TR 12:00 Çarşamba → açık
    assert.equal(getBISTMarketStatus(new Date('2026-03-25T09:00:00Z')), 'open');
  });

  it('2026-06-01 artık tatil değil (Kurban Bayramı 27-30 Mayıs)', () => {
    assert.equal(trTatilMi('2026-06-01'), false);
  });

  it('2026 Ramazan (20 Mart) ve Kurban (27 Mayıs) bayramları tatil', () => {
    assert.equal(trTatilMi('2026-03-20'), true);
    assert.equal(trTatilMi('2026-05-27'), true);
    assert.equal(getBISTMarketStatus(new Date('2026-05-27T09:00:00Z')), 'holiday');
  });

  it('2026 arifeleri yarım gün ama tam tatil değil', () => {
    for (const g of ['2026-03-19', '2026-05-26', '2026-10-28']) {
      assert.equal(trYarimGunMu(g), true, g);
      assert.equal(trTatilMi(g), false, g);
    }
  });
});

describe('TR tatil takvimi — 2027', () => {
  it('2027-03-10 (Ramazan Bayramı) ve 2027-10-29 tatil', () => {
    assert.equal(trTatilMi('2027-03-10'), true);
    assert.equal(trTatilMi('2027-10-29'), true);
  });

  it('2027-03-08 (arife) yarım gün ama tatil değil', () => {
    assert.equal(trYarimGunMu('2027-03-08'), true);
    assert.equal(trTatilMi('2027-03-08'), false);
  });

  it('saat dilimi sınırı: 2027-03-08T21:30Z = TR 9 Mart 00:30 → tatil', () => {
    const an = new Date('2027-03-08T21:30:00Z');
    assert.equal(trTatilMi(an), true);
    assert.equal(trYarimGunMu(an), false);
    assert.equal(getBISTMarketStatus(an), 'holiday');
    // 9 Mart tatil, yarın (10 Mart) da tatil → cron atlanır
    assert.equal(shouldRunBistCron(an).shouldRun, false);
  });

  it('saat dilimi sınırı: 2027-03-08T20:30Z = TR 8 Mart 23:30 → arife, tatil değil', () => {
    const an = new Date('2027-03-08T20:30:00Z');
    assert.equal(trTatilMi(an), false);
    assert.equal(trYarimGunMu(an), true);
    assert.equal(getBISTMarketStatus(an), 'after_hours');
    assert.equal(shouldRunBistCron(an).shouldRun, true);
  });
});

describe('shouldRunBistCron — bayram içinde', () => {
  it('2027-03-10 (bayram ortası): yarın (11 Mart) da tatil → çalışmaz', () => {
    const r = shouldRunBistCron(new Date('2027-03-10T15:00:00Z'));
    assert.equal(r.shouldRun, false);
  });

  it('2027-03-11 (bayram son günü): yarın (12 Mart Cuma) işlem günü → çalışır', () => {
    const r = shouldRunBistCron(new Date('2027-03-11T15:00:00Z'));
    assert.equal(r.shouldRun, true);
  });

  it('2027-01-04 (Pazartesi, normal gün) → çalışır', () => {
    assert.equal(shouldRunBistCron(new Date('2027-01-04T15:00:00Z')).shouldRun, true);
  });
});

describe('ABD tatil takvimi', () => {
  it('2026-06-19 (Juneteenth) tatil; yarın Cumartesi → US cron çalışmaz', () => {
    assert.equal(abdTatilMi('2026-06-19'), true);
    assert.equal(getUSMarketStatus(new Date('2026-06-19T15:00:00Z')), 'holiday');
    assert.equal(shouldRunUSCron(new Date('2026-06-19T15:00:00Z')).shouldRun, false);
  });

  it('2027-11-25 (Thanksgiving) tatil', () => {
    assert.equal(abdTatilMi('2027-11-25'), true);
    assert.equal(getUSMarketStatus(new Date('2027-11-25T15:00:00Z')), 'holiday');
  });

  it('2027 gözlemlenen tatiller (Juneteenth 18 Haz, Bağımsızlık 5 Tem, Noel 24 Ara)', () => {
    for (const g of ['2027-06-18', '2027-07-05', '2027-12-24']) {
      assert.equal(abdTatilMi(g), true, g);
    }
  });
});

describe('takvimde olmayan yıl', () => {
  it('2099: console.error ile uyarır, tatil saymaz (veri toplama durmaz)', () => {
    const err = mock.method(console, 'error', () => {});
    try {
      assert.equal(trTatilMi('2099-01-01'), false);
      assert.equal(abdTatilMi('2099-01-01'), false);
      assert.ok(err.mock.calls.length >= 1, 'console.error çağrılmalı');
      const mesajlar = err.mock.calls.map((c) => String(c.arguments[0]));
      assert.ok(mesajlar.some((m) => m.includes('[takvim]') && m.includes('2099')), mesajlar.join(' | '));
    } finally {
      err.mock.restore();
    }
  });

  it('aynı yıl için uyarı her çağrıda tekrarlanmaz', () => {
    const err = mock.method(console, 'error', () => {});
    try {
      trTatilMi('2098-01-01');
      trTatilMi('2098-01-02');
      trYarimGunMu('2098-01-03');
      const tr2098 = err.mock.calls.filter((c) => String(c.arguments[0]).includes('2098'));
      assert.equal(tr2098.length, 1);
    } finally {
      err.mock.restore();
    }
  });
});

describe('bitiş bekçisi — takvim yıl dolmadan uzatılmalı', () => {
  it('gerekliTakvimYillari: 31 Ekim → [y], 1 Kasım ve 31 Aralık → [y, y+1] (UTC)', () => {
    assert.deepEqual(gerekliTakvimYillari(new Date('2027-10-31T23:59:59Z')), [2027]);
    assert.deepEqual(gerekliTakvimYillari(new Date('2027-11-01T00:00:00Z')), [2027, 2028]);
    assert.deepEqual(gerekliTakvimYillari(new Date('2027-12-31T23:59:59Z')), [2027, 2028]);
    assert.deepEqual(gerekliTakvimYillari(new Date('2028-01-01T00:00:00Z')), [2028]);
  });

  it('Kasım/Aralık ise gelecek yılın, değilse bu yılın TR ve ABD listesi tanımlı', () => {
    for (const y of gerekliTakvimYillari(new Date())) {
      assert.ok(TR_TATILLERI[y]?.length, `TR ${y} tatil listesi yok — lib/time-align.ts (Borsa İstanbul duyurusu)`);
      assert.ok(TR_YARIM_GUNLER[y] !== undefined, `TR ${y} yarım gün listesi yok — lib/time-align.ts`);
      assert.ok(ABD_TATILLERI[y]?.length, `ABD ${y} tatil listesi yok — lib/time-align.ts (NYSE takvimi)`);
    }
  });
});
