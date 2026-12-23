#!/usr/bin/env bash
# Start the runtime image the way compose.yaml does and check what it serves.
#
#   docker build -t lop-nur-twin .
#   deploy/smoke-test.sh lop-nur-twin
#
# Runs on an IPv4-only kernel (booted with ipv6.disable=1) and on a dual-stack
# one, and checks what each should do: on IPv4-only the image starts and
# listens on IPv4 alone, on dual-stack it listens on both and answers over
# ::1. CI runs it on a dual-stack runner. Run it on an IPv4-only host before
# changing how nginx listens. Needs docker and curl; publishes to 127.0.0.1
# on a random port, and on a dual-stack host also uses host port 8080.

set -euo pipefail

IMAGE=${1:?usage: deploy/smoke-test.sh IMAGE}
PREFIX="lop-nur-smoke-$$"
# compose.yaml's hardening, flag for flag.
HARDENING=(--read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true)
FAILURES=0
STARTED=()

cleanup() {
  if [ "${#STARTED[@]}" -gt 0 ]; then
    docker rm -f "${STARTED[@]}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

pass() { printf '  ok    %s\n' "$*"; }
fail() {
  printf '  FAIL  %s\n' "$*"
  FAILURES=$((FAILURES + 1))
}
check() {
  local what=$1
  shift
  if "$@"; then pass "$what"; else fail "$what"; fi
}

# 0A is TCP_LISTEN; 1F90 is port 8080.
listens_v4() { docker exec "$1" grep -Eq '^ *[0-9]+: 00000000:1F90 00000000:0000 0A ' /proc/net/tcp; }
V6_LISTENER="test -f /proc/net/tcp6 && grep -Eq '^ *[0-9]+: 0{32}:1F90 0{32}:0000 0A ' /proc/net/tcp6"
listens_v6() { docker exec "$1" sh -c "$V6_LISTENER"; }
# Asked inside the container, so a container that is not running fails it.
no_v6_listener() { docker exec "$1" sh -c "! { $V6_LISTENER; }"; }
read_only_root() { docker exec "$1" sh -c '! touch /etc/nginx/probe 2>/dev/null'; }

# Starts a hardened container and waits until /healthz answers or it exits.
# Prints the container name. Extra arguments go to docker run.
start() {
  local name="$PREFIX-$1"
  shift
  docker run -d --name "$name" "${HARDENING[@]}" "$@" "$IMAGE" >/dev/null
  STARTED+=("$name")
  for _ in $(seq 1 50); do
    if [ "$(docker inspect -f '{{.State.Running}}' "$name")" != true ]; then break; fi
    if docker exec "$name" wget -q -O /dev/null http://127.0.0.1:8080/healthz 2>/dev/null; then break; fi
    sleep 0.2
  done
  echo "$name"
}

running() { [ "$(docker inspect -f '{{.State.Running}}' "$1")" = true ]; }
exited_with_error() {
  ! running "$1" && [ "$(docker inspect -f '{{.State.ExitCode}}' "$1")" != 0 ]
}
logs_mention() { docker logs "$1" 2>&1 | grep -Fq "$2"; }

if docker run --rm --entrypoint sh "$IMAGE" -c 'test -f /proc/net/if_inet6'; then
  KERNEL=dual-stack
else
  KERNEL=ipv4-only
fi
echo "Docker host kernel: $KERNEL"

echo "Configuration"
check "nginx -t passes without the entrypoint scripts" \
  docker run --rm --entrypoint nginx "$IMAGE" -t -q

echo "Default start (LOP_NUR_IPV6 unset)"
C=$(start auto -p 127.0.0.1::8080)
check "running under compose.yaml's hardening" running "$C"
check "runs as uid 101" test "$(docker exec "$C" id -u)" = 101
check "root filesystem is read-only" read_only_root "$C"
check "listens on 0.0.0.0:8080" listens_v4 "$C"
if [ "$KERNEL" = dual-stack ]; then
  check "listens on [::]:8080" listens_v6 "$C"
else
  check "does not listen on IPv6" no_v6_listener "$C"
  check "logs that it listens on IPv4 only" logs_mention "$C" "listening on IPv4 only"
fi

if ! running "$C"; then
  echo "The container exited; its log:"
  docker logs "$C" 2>&1 | sed 's/^/    /'
  echo "$((FAILURES + 1)) check(s) failed on a $KERNEL kernel; skipped the rest"
  exit 1
fi
PORT=$(docker port "$C" 8080/tcp | head -n1 | sed 's/.*://')
BASE="http://127.0.0.1:$PORT"
status() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
headers() { curl -s -D - -o /dev/null "$@" | tr -d '\r'; }

check "/healthz answers ok" test "$(curl -sf "$BASE/healthz")" = ok
check "/analysis is served without a redirect" test "$(status "$BASE/analysis")" = 200
check "/play introduces itself, not the twin" \
  grep -q '<title>Blacksite' <<<"$(curl -s "$BASE/play")"
check "an unknown address falls back to the app shell" \
  test "$(status "$BASE/no-such-page")" = 200
H=$(headers "$BASE/analysis")
check "/analysis sends the Content-Security-Policy" grep -qi '^content-security-policy: ' <<<"$H"
check "/analysis sends X-Content-Type-Options" grep -qi '^x-content-type-options: nosniff' <<<"$H"
check "Server header names no version" grep -qx 'Server: nginx' <<<"$H"
check "/model-manifest.json is served" test "$(status "$BASE/model-manifest.json")" = 200
check "a missing bundle is a 404, not the shell" test "$(status "$BASE/assets/missing.js")" = 404
check "/api/rain/status answers unconfigured" \
  grep -q '"configured":false' <<<"$(curl -s "$BASE/api/rain/status")"
check "a POST to /api/rain/ answers 503" test "$(status -X POST -d '{}' "$BASE/api/rain/run")" = 503
check "a POST to /api/ answers 404 not_configured" \
  grep -q '"code":"not_configured"' <<<"$(curl -s -X POST -d '{}' "$BASE/api/decide")"
check "/api/ responses carry the security headers" \
  grep -qi '^content-security-policy: ' <<<"$(headers "$BASE/api/decide")"

printf '  ..    waiting for the Docker HEALTHCHECK'
for _ in $(seq 1 60); do
  [ "$(docker inspect -f '{{.State.Health.Status}}' "$C")" = starting ] || break
  sleep 1
done
echo
check "Docker HEALTHCHECK reports healthy" \
  test "$(docker inspect -f '{{.State.Health.Status}}' "$C")" = healthy

echo "LOP_NUR_IPV6=off"
C=$(start off -e LOP_NUR_IPV6=off)
check "running" running "$C"
check "listens on 0.0.0.0:8080" listens_v4 "$C"
check "does not listen on IPv6" no_v6_listener "$C"

echo "LOP_NUR_IPV6=on"
C=$(start on -e LOP_NUR_IPV6=on)
if [ "$KERNEL" = dual-stack ]; then
  check "running" running "$C"
  check "listens on [::]:8080" listens_v6 "$C"
else
  check "refuses to start without IPv6" exited_with_error "$C"
  check "says why" logs_mention "$C" "Address family not supported"
fi

echo "LOP_NUR_IPV6=yes (not a value it accepts)"
C=$(start bad -e LOP_NUR_IPV6=yes)
check "refuses to start" exited_with_error "$C"
check "says which values it accepts" logs_mention "$C" "must be auto, on or off"

if [ "$KERNEL" = dual-stack ]; then
  echo "Host network (answers over both families)"
  C=$(start host --network host)
  check "/healthz answers over 127.0.0.1" test "$(curl -sf http://127.0.0.1:8080/healthz)" = ok
  check "/healthz answers over ::1" test "$(curl -sf -g 'http://[::1]:8080/healthz')" = ok
  check "/analysis over ::1 sends the Content-Security-Policy" \
    grep -qi '^content-security-policy: ' <<<"$(headers -g 'http://[::1]:8080/analysis')"
fi

if [ "$FAILURES" -gt 0 ]; then
  echo "$FAILURES check(s) failed on a $KERNEL kernel"
  exit 1
fi
echo "All checks passed on a $KERNEL kernel"
