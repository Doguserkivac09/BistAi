/**
 * Portföyüm hub sekmeleri — tek kaynak (spec docs/specs/2026-12-22-portfoy-hizi.md rev.2 D).
 * Sunucu sayfası `?tab=` değerini bu beyaz listeyle çözer; istemci ilk boyamada doğru sekmeyi açar
 * (Özet boşuna bağlanıp istek başlatmaz). İstemci bileşeni de içe aktarır — saf modül.
 */

export type HubTab = 'ozet' | 'takip' | 'alarmlar' | 'sinyal';

export const HUB_TABS: readonly { key: HubTab; label: string }[] = [
  { key: 'ozet', label: 'Özet' },
  { key: 'takip', label: 'Takip Listem' },
  { key: 'alarmlar', label: 'Alarmlar' },
  { key: 'sinyal', label: 'Sinyal Takip' },
];

/** Bilinmeyen/eksik değer → 'ozet'. Dizi gelirse ilk değer. */
export function hubSekmesiCoz(x: string | string[] | undefined): HubTab {
  const v = Array.isArray(x) ? x[0] : x;
  return HUB_TABS.find((t) => t.key === v)?.key ?? 'ozet';
}
