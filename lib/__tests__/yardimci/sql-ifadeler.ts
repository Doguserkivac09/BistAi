/**
 * Migration koruma testleri için küçük SQL ayrıştırıcı.
 *
 * Tırnak durumunu izleyerek karakter karakter yürür:
 *  - `'…'` ve `"…"` içindeki `--`, `;` metindir (Postgres gibi);
 *  - tırnak dışındaki `--` satır sonuna kadar yorumdur ve atılır;
 *  - tırnak dışındaki `/*` blok yorumu REDDEDİLİR (hata fırlatır): satır yorumu içindeki `/*`'ın
 *    Postgres'te etkisiz olmasıyla basit "önce blokları sil" ayıklayıcısı arasındaki fark,
 *    bir ifadeyi testten gizlemek için kullanılabiliyordu;
 *  - tırnak dışındaki `$` (dolar tırnağı) ve her yerdeki `\\` (E'…' kaçışı) reddedilir: ikisi de tırnağın
 *    nerede bittiğini Postgres'ten farklı okutup bir ifadeyi gizleyebilir. İzin listeli migration'larda gerekmez.
 * Dönen ifadelerde boşluklar tek boşluğa indirilmiş, baş/son boşluk kırpılmıştır.
 */
export function sqlIfadeleri(metin: string): string[] {
  const ifadeler: string[] = [];
  let cari = '';
  let tirnak: "'" | '"' | null = null;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    const sonraki = metin[i + 1];
    if (c === '\\') throw new Error('ters bölü kullanılamaz (E\'…\' kaçışı ayrıştırıcıyı yanıltabilir)');
    if (tirnak) {
      cari += c;
      if (c === tirnak) {
        if (sonraki === tirnak) {
          cari += sonraki; // kaçışlı tırnak: '' ya da ""
          i++;
        } else {
          tirnak = null;
        }
      }
      continue;
    }
    if (c === '-' && sonraki === '-') {
      const son = metin.indexOf('\n', i);
      i = son === -1 ? metin.length : son - 1;
      cari += ' ';
      continue;
    }
    if (c === '/' && sonraki === '*') throw new Error('blok yorumu (/* */) kullanılamaz; satır yorumu (--) kullanın');
    if (c === '$') throw new Error('dolar tırnağı ($$ / $etiket$) desteklenmiyor');
    if (c === "'" || c === '"') {
      tirnak = c;
      cari += c;
      continue;
    }
    if (c === ';') {
      ifadeler.push(cari);
      cari = '';
      continue;
    }
    cari += c;
  }
  if (tirnak) throw new Error('kapanmamış tırnak');
  ifadeler.push(cari);
  return ifadeler.map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length > 0);
}

/** Bir ifadede tırnak dışında çağrılan fonksiyon/anahtar sözcük adlarını (küçük harf) döndürür: `ad (` biçimi. */
export function cagrilanAdlar(ifade: string): string[] {
  const tirnaksiz = ifade.replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""');
  return [...tirnaksiz.matchAll(/([A-Za-z_][A-Za-z0-9_.]*)\s*\(/g)].map((m) => m[1].toLowerCase());
}
