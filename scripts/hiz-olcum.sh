#!/usr/bin/env bash
# Kullanım: scripts/hiz-olcum.sh <taban-url>
# Her sayfa için 3 kez: tam belge (HTML) ve RSC gezinme isteği (sayfa içi geçiş) süreleri + x-vercel-id (bölge).
set -u
TABAN="$1"
SAYFALAR=(/giris /makro /fonlar /yardim /sektorler /sohbet)
printf '%-12s %-5s %-6s %8s %8s %s\n' sayfa tur http ttfb_ms toplam_ms x-vercel-id
for s in "${SAYFALAR[@]}"; do
  for i in 1 2 3; do
    for tur in html rsc; do
      ek=()
      [ "$tur" = rsc ] && ek=(-H 'RSC: 1' -H 'Next-Router-State-Tree: %5B%22%22%2C%7B%22children%22%3A%5B%22__PAGE__%22%2C%7B%7D%5D%7D%2Cnull%2Cnull%2Ctrue%5D')
      cikti=$(curl -s -o /dev/null -D /tmp/h "${ek[@]}" -w '%{http_code} %{time_starttransfer} %{time_total}' "$TABAN$s")
      read -r kod ttfb top <<<"$cikti"
      vid=$(grep -i '^x-vercel-id' /tmp/h | tr -d '\r' | cut -d' ' -f2)
      printf '%-12s %-5s %-6s %8.0f %8.0f %s\n' "$s" "$tur" "$kod" "$(echo "$ttfb*1000" | bc)" "$(echo "$top*1000" | bc)" "$vid"
    done
  done
done
