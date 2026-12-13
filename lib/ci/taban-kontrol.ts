/**
 * "Bilinen ihlaller listesi yalnız küçülür" kapısı.
 * lib/__tests__/fixtures/bilinen-ihlaller.json hedef dalınkine göre hiçbir (kural, dosya)
 * sayısında artamaz; artış = yeni ilke ihlali tabana gizlenmiş demektir.
 */

export type Taban = Record<string, Record<string, number>>

export function tabanBuyumeleri(eski: Taban, yeni: Taban): string[] {
  const sonuc: string[] = []
  for (const kural of Object.keys(yeni).sort()) {
    for (const [dosya, n] of Object.entries(yeni[kural]).sort(([a], [b]) => a.localeCompare(b))) {
      const once = eski[kural]?.[dosya] ?? 0
      if (n > once) sonuc.push(`${kural} ${dosya}: ${once} → ${n}`)
    }
  }
  return sonuc
}
