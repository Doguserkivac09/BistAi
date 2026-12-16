/** Kullanıcı girdisini HTML (ör. e-posta gövdesi) içine güvenle koymak için kaçışlar. */
export function htmlKacis(metin: string): string {
  return metin
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
