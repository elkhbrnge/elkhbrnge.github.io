#!/usr/bin/env bash
# IndexNow ping — يبعت كل روابط sitemap.xml لـ Bing وYandex وSeznam وNaver (جوجل مش من ضمنهم).
# الاستخدام: KEY=<مفتاحك> bash indexnow-ping.sh https://example.com
# لازم ملف <KEY>.txt موجود في جذر الموقع ومرفوع.
set -euo pipefail
cd "$(dirname "$0")"
HOST_URL="${1:-https://bawabet-alataba.github.io}"
KEY="${KEY:-}"
HOST="${HOST_URL#http://}"; HOST="${HOST#https://}"; HOST="${HOST%%/*}"; HOST_URL="https://$HOST"
[ -z "$KEY" ] && { echo "محتاج KEY=<مفتاح IndexNow> كمتغير بيئة." >&2; exit 1; }
SITEMAP="${SITEMAP:-sitemap.xml}"
urls=$(grep -o '<loc>[^<]*</loc>' "$SITEMAP" | sed -e 's|</\?loc>||g')
list=$(printf '%s\n' "$urls" | sed 's/.*/"&"/' | paste -sd, -)
printf '{"host":"%s","key":"%s","keyLocation":"%s/%s.txt","urlList":[%s]}' "$HOST" "$KEY" "$HOST_URL" "$KEY" "$list" > /tmp/indexnow-payload.json
code=$(curl -sS -o /tmp/indexnow-response.txt -w '%{http_code}' -X POST "https://api.indexnow.org/indexnow" -H 'Content-Type: application/json; charset=utf-8' --data-binary @/tmp/indexnow-payload.json)
echo "HTTP $code"; cat /tmp/indexnow-response.txt 2>/dev/null || true
