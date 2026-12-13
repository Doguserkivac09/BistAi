-- (1) Durum
SELECT kind, status, rule_version, count(*) AS n, min(signal_date) AS ilk, max(signal_date) AS son
FROM public.swing_sicil WHERE market = 'US'
GROUP BY kind, status, rule_version ORDER BY kind, status;

-- (2) Kapanmışlar: SPY'a göre fazla getiri (komisyon 0,4 puan) + sinyal − kontrol farkı (Welch, komisyon sadeleşir)
WITH k AS (
  SELECT kind, signal_date, return_pct::numeric - 0.4 AS net,
         (return_pct::numeric - 0.4) - bench_return_pct::numeric AS fazla
  FROM public.swing_sicil
  WHERE market = 'US' AND status = 'kapali' AND rule_version = 'durum-v1-1d-di'
    AND return_pct IS NOT NULL AND bench_return_pct IS NOT NULL
),
o AS (
  SELECT kind, count(*) AS n, avg(fazla) AS ort, coalesce(stddev_samp(fazla), 0) AS s,
         avg(CASE WHEN net > 0 THEN 1.0 ELSE 0 END) AS kazanma, min(net) AS en_kotu, min(signal_date) AS baslangic
  FROM k GROUP BY kind
)
SELECT o.*, round(ort - 1.96 * s / sqrt(nullif(n, 0)), 3) AS alt, round(ort + 1.96 * s / sqrt(nullif(n, 0)), 3) AS ust,
       (SELECT round(si.ort - ko.ort, 3) FROM o si, o ko WHERE si.kind = 'sinyal' AND ko.kind = 'kontrol') AS sinyal_eksi_kontrol,
       (SELECT round(si.ort - ko.ort - 1.96 * sqrt(si.s^2 / si.n + ko.s^2 / ko.n), 3)
          FROM o si, o ko WHERE si.kind = 'sinyal' AND ko.kind = 'kontrol') AS fark_alt,
       (SELECT CASE WHEN si.n < 30 THEN 'yetersiz-orneklem'
                    WHEN si.ort - ko.ort - 1.96 * sqrt(si.s^2 / si.n + ko.s^2 / ko.n) <= 0 THEN 'anlamsiz'
                    ELSE 'gecerli' END
          FROM o si, o ko WHERE si.kind = 'sinyal' AND ko.kind = 'kontrol') AS sicil_durumu
FROM o;
