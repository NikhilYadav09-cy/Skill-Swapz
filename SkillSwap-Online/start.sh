#!/usr/bin/env bash
# Start the packaged Java service and MySQL on a local computer.
set -euo pipefail
cd "$(dirname "$0")"
if ! docker compose version >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  echo "Start Docker Desktop with Docker Compose, then run bash start.sh again."
  echo "For a local MySQL installation instead, see README.md."
  exit 1
fi
if [[ ! -f SkillSwap.jar ]]; then
  echo "Missing SkillSwap.jar. Extract the full ZIP, or rebuild it as described in README.md."
  exit 1
fi
if [[ ! -e .env ]]; then
  umask 077
  dbpass=$(openssl rand -hex 32)
  rootpass=$(openssl rand -hex 32)
  printf 'SKILLSWAP_DB_PASSWORD=%s\nSKILLSWAP_ROOT_PASSWORD=%s\n' "$dbpass" "$rootpass" > .env
  unset dbpass rootpass
fi
docker compose up -d
url="http://127.0.0.1:${SKILLSWAP_PORT:-8080}"
printf 'Waiting for SkillSwap to start'
for ((i=0;i<90;i++)); do
  if curl -fsS --max-time 3 "$url/api/auth/session" 2>/dev/null | grep -q '"authenticated"'; then
    printf '\nSkillSwap is ready. Open %s\n' "$url"
    echo 'To stop, run docker compose down in this folder.'
    exit 0
  fi
  printf '.'
  sleep 2
done
printf '\nThe app did not become ready. Check docker compose logs app and docker compose ps.\n'
exit 1
