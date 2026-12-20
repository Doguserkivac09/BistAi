/**
 * Her sayfa geçişinde yeniden bağlanır → yeni içerik kısa bir belirme ile gelir
 * (`.ie-sayfa-giris`, 180 ms, 6 px yukarı kayma; `prefers-reduced-motion` altında yok).
 * Kabuk (layout) bağlı kalır; yalnız içerik alanı canlandırılır.
 */
export default function UygulamaTemplate({ children }: { children: React.ReactNode }) {
  return <div className="ie-sayfa-giris">{children}</div>;
}
