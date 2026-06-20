#!/bin/bash
#
# Wrapper invoked by the launchd LaunchAgent (see com.traquer.tracker.plist).
#
# Runs the two tracker jobs in order: refresh ANA availability into Postgres, then check
# subscriptions and email users about new openings. Both jobs run even if the first fails,
# so a transient refresh error doesn't suppress notifications on already-collected data.
#
# Portable by design (works on any host the repo is deployed to):
#   - REPO_DIR is derived from this script's own location (no hardcoded path).
#   - node is taken from TRAQUER_NODE_BIN if set, else from PATH. launchd does not load the
#     user's shell profile and provides a minimal PATH, so the .plist sets PATH (and may set
#     TRAQUER_NODE_BIN) to point at the right node.
#   - POSTGRES_HOST defaults to localhost: the host reaches the docker-compose Postgres via its
#     published 5432 port, not the compose service name ("database") used inside the network.

set -uo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE_BIN="${TRAQUER_NODE_BIN:-$(command -v node || true)}"
export POSTGRES_HOST="${POSTGRES_HOST:-localhost}"

# Run in UTC. The award-seat dedup compares an incoming ANA date ("2026/7/1", parsed by JS as
# LOCAL midnight) against a stored DATEONLY ("2026-07-01", parsed as UTC midnight). In any
# non-UTC timezone those timestamps differ, the dedup never matches, and every run re-inserts
# the whole dataset as "new". The original Docker deployment ran in UTC, which masked this.
export TZ="UTC"

if [ -z "$NODE_BIN" ]; then
  echo "(run-traquer) FATAL: could not find node. Set TRAQUER_NODE_BIN or add node to PATH."
  exit 1
fi

cd "$REPO_DIR" || { echo "(run-traquer) FATAL: cannot cd to $REPO_DIR"; exit 1; }

run_job() {
  local job="$1"
  echo "===== $(date '+%Y-%m-%d %H:%M:%S %z') | starting job: $job ====="
  "$NODE_BIN" --loader ts-node/esm ./src/run-job.ts "$job"
  local status=$?
  echo "===== $(date '+%Y-%m-%d %H:%M:%S %z') | job: $job exited $status ====="
  return $status
}

overall=0
run_job "refresh-data" || overall=1
run_job "check-subscriptions" || overall=1

exit $overall
