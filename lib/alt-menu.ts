/**
 * K1 mobil alt menü ve "Daha" penceresi (docs/specs/2026-12-27-tasarim-k1.md "AltMenu",
 * "Daha penceresi"). Saf; bileşenler `components/new/k1/AltMenu.tsx` ve `k1/DahaPenceresi.tsx`.
 * Bakım bilgisi tek anahtardan: `lib/maintenance.ts`.
 */

import { MAINTENANCE } from '@/lib/maintenance'

export type AltMenuSekme = 'bugun' | 'piyasa' | 'kesfet' | 'portfoy' | 'daha'

/**
 * Sekme sırası ve adresleri. "Daha Fazla" bir sayfa değil, pencere açar (`href: null`).
 * K2 (docs/specs/2026-12-29-k2-hisse-detay.md "G"): etiketler referanstaki gibi `Ana Sayfa · Piyasalar ·
 * Keşfet · Portföy · Daha Fazla`; Keşfet = hisse tarama. AI Asistan "Daha Fazla" penceresine taşındı.
 */
export const ALT_MENU: readonly { key: AltMenuSekme; label: string; href: string | null }[] = [
  { key: 'bugun', label: 'Ana Sayfa', href: '/bugun' },
  { key: 'piyasa', label: 'Piyasalar', href: '/makro' },
  { key: 'kesfet', label: 'Keşfet', href: '/tarama' },
  { key: 'portfoy', label: 'Portföy', href: '/portfolyo' },
  { key: 'daha', label: 'Daha Fazla', href: null },
]

/** `yol` öneki kendisi ya da alt yolu mu (segment sınırı: `/bugunler` ≠ `/bugun`). */
function altinda(yol: string, onek: string): boolean {
  return yol === onek || yol.startsWith(`${onek}/`)
}

const KURALLAR: readonly { sekme: AltMenuSekme; kendisi?: string[]; altlari?: string[] }[] = [
  { sekme: 'bugun', kendisi: ['/bugun'] },
  // Hisse ve sektör detayı Piyasa'nın altında (görsel 03 ve 07).
  { sekme: 'piyasa', kendisi: ['/makro'], altlari: ['/hisse', '/sektorler'] },
  { sekme: 'kesfet', kendisi: ['/tarama'] },
  { sekme: 'portfoy', kendisi: ['/portfolyo'] },
  {
    sekme: 'daha',
    kendisi: ['/sohbet', '/fonlar', '/bilanco-tarama', '/profil', '/yardim', '/firsatlar', '/gecmis-firsatlar', '/viop', '/ai-portfoyler'],
  },
]

/** Etkin alt menü sekmesi; tanınmayan yol → `null` (hiçbiri vurgulanmaz). */
export function altMenuEtkin(pathname: string): AltMenuSekme | null {
  let yol = pathname.split(/[?#]/)[0] ?? ''
  if (yol.length > 1) yol = yol.replace(/\/+$/, '')
  for (const k of KURALLAR) {
    if (k.kendisi?.some((o) => altinda(yol, o))) return k.sekme
    if (k.altlari?.some((o) => yol.startsWith(`${o}/`))) return k.sekme
  }
  return null
}

export interface DahaSatiri {
  href: string
  label: string
  /** Bakımdaki bölüm: satır gri yazılır, sağda bu sözcük durur. */
  not?: 'bakımda'
}
export interface DahaGrubu {
  baslik: 'Analiz' | 'Kişisel' | 'Bakımda'
  satirlar: DahaSatiri[]
}

export type BakimBayraklari = Record<'viop' | 'firsatlar' | 'aiPortfoyler', boolean>

/**
 * Daha penceresi grupları. Bakımdaki Fırsatlar/VIOP "Bakımda" grubunda; bakım kalkınca
 * Analiz'e döner. AI Portföyleri bakımdayken TAMAMEN gizli (maintenance.ts `aiPortfoyler`).
 */
export function dahaMenusu(bakim: BakimBayraklari = MAINTENANCE): DahaGrubu[] {
  const firsatlar: DahaSatiri = { href: '/firsatlar', label: 'Fırsatlar' }
  const viop: DahaSatiri = { href: '/viop', label: 'VIOP' }
  const analiz: DahaSatiri[] = [
    { href: '/sohbet', label: 'AI Asistan' },
    { href: '/fonlar', label: 'Fonlar' },
    { href: '/bilanco-tarama', label: 'Bilanço kalitesi' },
  ]
  const kisisel: DahaSatiri[] = [
    { href: '/portfolyo?tab=alarmlar', label: 'Alarmlar' },
    { href: '/profil', label: 'Profil' },
    { href: '/yardim', label: 'Yardım' },
  ]
  if (!bakim.aiPortfoyler) kisisel.push({ href: '/ai-portfoyler', label: 'AI Portföyleri' })
  const bakimda: DahaSatiri[] = []
  for (const [satir, kapali] of [[firsatlar, bakim.firsatlar], [viop, bakim.viop]] as const) {
    if (kapali) bakimda.push({ ...satir, not: 'bakımda' })
    else analiz.push(satir)
  }
  const gruplar: DahaGrubu[] = [
    { baslik: 'Analiz', satirlar: analiz },
    { baslik: 'Kişisel', satirlar: kisisel },
  ]
  if (bakimda.length > 0) gruplar.push({ baslik: 'Bakımda', satirlar: bakimda })
  return gruplar
}
