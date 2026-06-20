#!/bin/bash
#
# Wrapper invoked by the launchd LaunchAgent (see com.traquer.server.plist).
#
# Runs the long-lived Express API server. launchd's KeepAlive supervises it, so `exec` is used
# to replace this shell with the node process (node becomes the supervised PID).
#
# Portable, same conventions as run-traquer.sh:
#   - REPO_DIR derived from this script's location.
#   - node from TRAQUER_NODE_BIN or PATH (launchd provides a minimal PATH via the plist).
#   - POSTGRES_HOST=localhost: the host reaches the docker-compose Postgres via its published port.
#   - TZ=UTC: keeps the award-seat dedup correct if a refresh is triggered via POST /jobs while
#     the server is up (the dedup breaks in non-UTC timezones — see run-traquer.sh).
#   - -r dotenv/config: ESM hoists the model/sequelize imports above src/index.ts's own
#     dotenv.config(), so env must be preloaded or DB credentials come back undefined on a host.

set -uo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE_BIN="${TRAQUER_NODE_BIN:-$(command -v node || true)}"
export POSTGRES_HOST="${POSTGRES_HOST:-localhost}"
export TZ="UTC"

if [ -z "$NODE_BIN" ]; then
  echo "(run-server) FATAL: could not find node. Set TRAQUER_NODE_BIN or add node to PATH."
  exit 1
fi

cd "$REPO_DIR" || { echo "(run-server) FATAL: cannot cd to $REPO_DIR"; exit 1; }

exec "$NODE_BIN" --loader ts-node/esm -r dotenv/config ./src/index.ts
