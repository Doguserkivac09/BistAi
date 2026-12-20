#!/usr/bin/env bash
# Kullanım: scripts/hiz-olcum.sh <taban-url> [tur-etiketi]
# Herkese açık sayfa (HTML + RSC gezinme) ve ekranların çağırdığı herkese açık API'ler; her biri 3 kez.
# tur-etiketi verilirse API isteklerine _olc=<etiket> eklenir (CDN önbelleği atlanır, fonksiyon süresi ölçülür).
# Süre + x-vercel-id (bölge) + x-vercel-cache. Yük testi değil (toplam ~50 istek).
set -u
TABAN="$1"
TUR="${2:-}"
olc() { # ad url [ek başlıklar...]
  local ad="$1" url="$2"; shift 2
  for i in 1 2 3; do
    cikti=$(curl -s -o /dev/null -D /tmp/h "$@" -w '%{http_code} %{time_starttransfer} %{time_total} %{size_download}' "$TABAN$url")
    read -r kod ttfb top boyut <<<"$cikti"
    vid=$(grep -i '^x-vercel-id' /tmp/h | tr -d '\r' | cut -d' ' -f2)
    cache=$(grep -i '^x-vercel-cache' /tmp/h | tr -d '\r' | cut -d' ' -f2)
    printf '%-34s %-4s %7.0f %7.0f %8s %-6s %s\n' "$ad" "$kod" "$(echo "$ttfb*1000" | bc)" "$(echo "$top*1000" | bc)" "$boyut" "${cache:--}" "$vid"
  done
}
printf '%-34s %-4s %7s %7s %8s %-6s %s\n' ad http ttfb toplam bayt cache x-vercel-id
RSC=(-H 'RSC: 1')
for s in /giris /makro /fonlar /yardim /sektorler; do olc "sayfa-html $s" "$s"; olc "sayfa-rsc $s" "$s" "${RSC[@]}"; done
ek() { [ -n "$TUR" ] && printf '%s_olc=%s' "$1" "$TUR"; }
olc "api /api/macro" "/api/macro$(ek '?')"
olc "api /api/sectors" "/api/sectors$(ek '?')"
olc "api /api/fonlar" "/api/fonlar$(ek '?')"
olc "api /api/haber" "/api/haber$(ek '?')"
olc "api /api/ohlcv THYAO" "/api/ohlcv?symbol=THYAO&interval=1d&days=90$(ek '&')"
olc "api /api/symbol-search" "/api/symbol-search?q=THY$(ek '&')"
# JWT imza türü (herkese açık JWKS): boş liste → simetrik HS256 (getClaims ağa düşer); dolu → asimetrik (yerel doğrulama)
echo "JWKS: $(curl -s -m 10 https://atdhhojyrsrtptwyhhkl.supabase.co/auth/v1/.well-known/jwks.json | python3 -c 'import sys,json; d=json.load(sys.stdin); print(len(d.get("keys",[])), [k.get("alg") for k in d.get("keys",[])])' 2>&1)"
