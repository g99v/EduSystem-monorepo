#!/usr/bin/env bash
set -euo pipefail

TEMPLATE="${1:?usage: render-kong-config.sh <template> [output]}"
OUT="${2:-/etc/edusystem/kong/kong.yaml}"

ORIGIN_FILE=/etc/edusystem/kong/frontend-origin
PUB=/etc/edusystem/kong/kong-jwt-public.pem
CA=/etc/edusystem/kong/ca.pem

for f in "$TEMPLATE" "$ORIGIN_FILE" "$PUB" "$CA"; do
  [[ -f "$f" ]] || { echo "missing $f" >&2; exit 2; }
done

ORIGIN="$(cat "$ORIGIN_FILE")"

python3 - "$TEMPLATE" "$OUT" "$ORIGIN" "$PUB" "$CA" <<'PY'
import os, sys

template, out, origin, pub_path, ca_path = sys.argv[1:6]
text = open(template, encoding="utf-8").read()

jwt_marker = "          __JWT_PUBLIC_KEY_PEM__"
ca_marker  = "      __INTERNAL_CA_PEM__"

if text.count(jwt_marker) != 1:
    raise SystemExit("expected exactly one JWT public key placeholder")
if text.count(ca_marker) != 1:
    raise SystemExit("expected exactly one CA placeholder")

pub = open(pub_path, encoding="utf-8").read().rstrip("\n").splitlines()
ca  = open(ca_path,  encoding="utf-8").read().rstrip("\n").splitlines()

text = text.replace(jwt_marker, "\n".join("          " + line for line in pub))
text = text.replace(ca_marker,  "\n".join("      " + line for line in ca))
text = text.replace("http://localhost:5173", origin)

tmp = out + ".tmp"
with open(tmp, "w", encoding="utf-8", newline="\n") as handle:
    handle.write(text)
os.replace(tmp, out)
PY

chmod 644 "$OUT"
chown root:root "$OUT"
echo "rendered $OUT"