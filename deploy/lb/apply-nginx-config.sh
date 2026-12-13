#!/usr/bin/env bash
set -euo pipefail

CONFIG="${1:?usage: apply-nginx-config.sh <nginx-config>}"
LIVE="/etc/nginx/sites-available/edusystem-tls"
HOST="edusystem.example.com"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
BACKUP="${LIVE}.bak.pipeline.${STAMP}"

if [[ ! -f "$CONFIG" ]]; then
  echo "missing Nginx config: $CONFIG" >&2
  exit 1
fi

if [[ ! -f "$LIVE" ]]; then
  echo "missing live Nginx config: $LIVE" >&2
  exit 1
fi

cp -a "$LIVE" "$BACKUP"

restore() {
  echo "restoring previous Nginx config: $BACKUP" >&2
  cp -a "$BACKUP" "$LIVE"
  nginx -t
  systemctl reload nginx
}

install -m 644 "$CONFIG" "$LIVE"

if ! nginx -t; then
  restore
  exit 1
fi

if ! systemctl reload nginx; then
  restore
  exit 1
fi

http_code="$(
  curl -sS -o /dev/null -w '%{http_code}' \
    --resolve "${HOST}:80:127.0.0.1" \
    "http://${HOST}/" || true
)"

https_code="$(
  curl --cacert /etc/edusystem/tls/ca.crt -sS -o /dev/null -w '%{http_code}' \
    --resolve "${HOST}:443:127.0.0.1" \
    "https://${HOST}/api/auth/csrf" || true
)"

if [[ "$http_code" != "301" || "$https_code" != "200" ]]; then
  echo "LB health check failed: http=$http_code https=$https_code" >&2
  restore
  exit 1
fi

echo "Nginx LB config applied and healthy (http=$http_code https=$https_code)"
echo "backup=$BACKUP"
