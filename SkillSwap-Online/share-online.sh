#!/usr/bin/env bash
# A temporary public HTTPS link to the existing SkillSwap Spring Boot app.
# Run from the original SkillSwap-Accounts folder on macOS or Linux.
set -euo pipefail

fail() { printf '%s\n' "$*" >&2; exit 1; }
check_docker() {
    docker compose version >/dev/null 2>&1 && docker info >/dev/null 2>&1 ||
        fail "Open Docker Desktop, wait for it to start and run this command again."
}

# These names and labels are reserved for the two short-lived sharing containers.
proxy=skillswap-share-proxy
tunnel=skillswap-share-tunnel
label=in.skillswap.demo=public-link
remove_helper() {
    local id
    id=$(docker ps -aq --no-trunc --filter "name=^/$1$" --filter "label=$label") || return 1
    if [[ -n "$id" ]]; then docker rm -f "$id" >/dev/null; fi
}
case "${1:-}" in
    --stop)
        check_docker
        remove_helper "$tunnel"
        remove_helper "$proxy"
        echo "Public sharing is off. Your local SkillSwap app and MySQL data are unchanged."
        exit 0 ;;
    -h|--help)
        echo "Run bash share-online.sh in SkillSwap-Accounts to share the app over HTTPS."
        echo "Press Control+C to close the public link or use bash share-online.sh --stop."
        exit 0 ;;
    "") ;;
    *) fail "Use bash share-online.sh or bash share-online.sh --stop" ;;
esac

project_here() {
    [[ -f "$1/compose.yaml" && -f "$1/start.sh" && -f "$1/SkillSwap.jar" ]] &&
        grep -q '^name: skillswap-accounts$' "$1/compose.yaml"
}
if ! project_here .; then
    project_here "$(dirname "$0")" || fail "Open Terminal in your extracted SkillSwap-Accounts folder, next to start.sh, and try again."
    cd "$(dirname "$0")"
fi
check_docker
if [[ ! -e .env ]] && docker volume inspect skillswap-accounts_student_data >/dev/null 2>&1; then
    fail "Existing SkillSwap data found. Run from the original folder with its hidden .env file to keep your accounts."
fi
if docker container inspect "$tunnel" >/dev/null 2>&1 || docker container inspect "$proxy" >/dev/null 2>&1; then
    fail "A sharing container already exists. Run bash share-online.sh --stop before restarting."
fi

printf '\nAnyone with the link can reach the login page and create an account.\n'
echo "Cloudflare will handle HTTPS for this temporary demo. Use test data and unique demo passwords."
echo "Only the web app is shared. Keep this window open. Press Control+C to end sharing."
# Reuse the original local launch, database settings and volume.
export COMPOSE_FILE=compose.yaml
bash start.sh | sed -e 's/^SkillSwap is ready. Open .*/Local app ready. Preparing your public link.../' -e '/^To stop, run docker compose down/d'
app=$(docker compose ps -q app)
[[ -n "$app" && "$app" != *$'\n'* ]] || fail "Expected one running SkillSwap Java container."

# The proxy only listens inside the Java container's network namespace.
# Reject plain HTTP, apply rate limits and mark Spring's session cookie Secure.
config=$(cat <<'NGINX'
map $http_cf_connecting_ip $visitor {
    ""      $remote_addr;
    default $http_cf_connecting_ip;
}
map $uri $auth_key {
    default "";
    ~*^/api/auth/(login|register) $visitor;
}
limit_req_zone $auth_key zone=auth:1m rate=12r/m;
limit_req_zone $visitor zone=general:2m rate=20r/s;
server {
    listen 127.0.0.1:18081;
    server_name _;
    access_log off;
    server_tokens off;
    client_max_body_size 64k;
    if ($http_x_forwarded_proto != https) { return 403; }
    add_header X-Robots-Tag "noindex, nofollow" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Cache-Control "private, no-store" always;
    limit_req_status 429;
    location / {
        limit_req zone=auth burst=10 nodelay;
        limit_req zone=general burst=80 nodelay;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-For $visitor;
        proxy_set_header Forwarded "";
        proxy_set_header X-Forwarded-Host "";
        proxy_set_header Connection "";
        proxy_http_version 1.1;
        proxy_hide_header Cache-Control;
        proxy_cookie_flags SKILLSWAPSESSION secure httponly samesite=lax;
        proxy_pass http://127.0.0.1:8080;
    }
}
NGINX
)

proxy_id=
tunnel_id=
cleanup() {
    trap - EXIT INT HUP TERM
    local id
    for id in "$tunnel_id" "$proxy_id"; do
        if [[ -n "$id" ]]; then
            docker rm -f "$id" >/dev/null 2>&1 || {
                if ! docker info >/dev/null 2>&1 || docker container inspect "$id" >/dev/null 2>&1; then
                    echo "Unable to confirm shutdown. Run bash share-online.sh --stop when Docker is ready." >&2
                    return 1
                fi
            }
        fi
    done
    echo "Public sharing ended. To stop the local app too, use docker compose down."
}
trap cleanup EXIT
trap 'exit 0' INT
trap 'exit 1' HUP TERM

echo "Starting the HTTPS gateway. First launch may take a few minutes."
proxy_id=$(docker run -d --rm --name "$proxy" --label "$label" --network "container:$app" \
    --entrypoint /bin/sh nginx:stable-alpine -c \
    'printf "%s\n" "$1" > /etc/nginx/conf.d/default.conf && exec nginx -g "daemon off;"' sh "$config")
tunnel_id=$(docker run -d --rm --name "$tunnel" --label "$label" --network "container:$app" \
    cloudflare/cloudflared:latest tunnel --no-autoupdate --url http://127.0.0.1:18081)

running() { docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null | grep -qx true; }
link=
ready=no
echo "Checking the public login page and session cookie before sharing the link..."
for ((i=0; i<60; i++)); do
    running "$proxy_id" && running "$tunnel_id" && running "$app" || fail "A service stopped. Check Docker Desktop and your connection."
    if [[ -z "$link" ]]; then
        link=$(docker logs "$tunnel_id" 2>&1 | LC_ALL=C grep -Eo 'https://[a-z0-9]([a-z0-9-]*[a-z0-9])?\.trycloudflare\.com' | grep -v '^https://api\.trycloudflare\.com$' | tail -n 1 || true)
    fi
    if [[ -n "$link" ]]; then
        # Never print the token or session cookie. Retry while DNS propagates.
        if probe=$(curl -fsS -i --connect-timeout 3 --max-time 6 "$link/api/auth/session" 2>/dev/null) &&
           printf '%s\n' "$probe" | grep -Eiq '^set-cookie: *SKILLSWAPSESSION=[^;]+;.*[; ]Secure([;[:space:]]|$)' &&
           printf '%s\n' "$probe" | grep -Eq '"authenticated"[[:space:]]*:[[:space:]]*false' &&
           page=$(curl -fsS --connect-timeout 3 --max-time 8 "$link/" 2>/dev/null) &&
           [[ "$page" == *SkillSwap* ]]; then
            ready=yes
            unset probe page
            break
        fi
    fi
    sleep 2
done
[[ "$ready" == yes ]] || fail "Could not verify the public link. Try a different connection or retry in a few minutes."
printf '\nYour public SkillSwap link\n\n    %s\n\n' "$link"
echo "Open this HTTPS link on any device. Each student can create an account or sign in."
echo "Keep the computer awake, Docker running and this Terminal open. Press Control+C to stop sharing."
echo "Each new launch creates a new link. Student accounts stay in the same local database."
while :; do
    sleep 4 &
    wait "$!" || break
    running "$tunnel_id" && running "$proxy_id" && running "$app" || break
done
echo "A service has stopped. Run this command again to get a fresh link." >&2
exit 1
