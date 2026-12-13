#!/usr/bin/env bash
set -euo pipefail

SERVICE="${1:?usage: deploy-service.sh <backend|frontend|kong> <image> [compose-file] [health-url]}"
IMAGE="${2:?image}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE="${3:-$SCRIPT_DIR/compose.prod.yaml}"
HEALTH_URL="${4:-http://127.0.0.1/api/auth/csrf}"

ACR_NAME="edusystemacr"
ENV_FILE="/etc/edusystem/compose/images.env"
PREV_FILE="/etc/edusystem/compose/images.env.prev"

case "$SERVICE" in
  backend)  VAR=BACKEND_IMAGE ;;
  frontend) VAR=FRONTEND_IMAGE ;;
  kong)     VAR=KONG_IMAGE ;;
  *) echo "unknown service: $SERVICE" >&2; exit 2 ;;
esac

[[ -f "$ENV_FILE" ]] || { echo "missing $ENV_FILE" >&2; exit 2; }
[[ -f "$COMPOSE"  ]] || { echo "missing compose file: $COMPOSE" >&2; exit 2; }

echo "==> ACR auth"
az login --identity --allow-no-subscriptions --output none
az acr login --name "$ACR_NAME"

echo "==> Updating $VAR"
cp -a "$ENV_FILE" "$PREV_FILE"

tmp="$(mktemp)"
awk -v var="$VAR" -v img="$IMAGE" '
  BEGIN { done=0 }
  $0 ~ "^" var "=" { print var "=" img; done=1; next }
  { print }
  END { if (!done) print var "=" img }
' "$ENV_FILE" > "$tmp"
install -m 600 "$tmp" "$ENV_FILE"
rm -f "$tmp"

echo "==> Pulling $SERVICE: $IMAGE"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE" pull "$SERVICE"

echo "==> Recreating $SERVICE"
if [[ "$SERVICE" == "kong" ]]; then
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE" up -d --force-recreate kong
else
  docker compose --env-file "$ENV_FILE" -f "$COMPOSE" up -d "$SERVICE"
fi

echo "==> Waiting for health: $HEALTH_URL"
for _ in $(seq 1 90); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    echo "==> $SERVICE healthy"
    exit 0
  fi
  sleep 2
done

echo "==> $SERVICE health check failed; rolling back" >&2
docker compose --env-file "$ENV_FILE" -f "$COMPOSE" ps >&2 || true
docker compose --env-file "$ENV_FILE" -f "$COMPOSE" logs --tail=100 "$SERVICE" >&2 || true

if [[ -f "$PREV_FILE" ]]; then
  install -m 600 "$PREV_FILE" "$ENV_FILE"
  if [[ "$SERVICE" == "kong" ]]; then
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE" up -d --force-recreate kong
  else
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE" up -d "$SERVICE"
  fi
fi

exit 1