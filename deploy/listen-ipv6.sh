#!/bin/sh
# Decide at container start whether nginx also listens on IPv6.
#
# Installed by ../Dockerfile as /docker-entrypoint.d/11-lop-nur-listen-ipv6.sh,
# so the base image's /docker-entrypoint.sh runs it before nginx starts.
#
# deploy/nginx.conf always listens on 0.0.0.0:8080 and includes whatever this
# script leaves in /tmp/lop-nur-nginx/. A hard-coded `listen [::]:8080;` would
# stop nginx from starting on a host booted with IPv6 disabled in the kernel
# (`ipv6.disable=1`): socket() fails with "Address family not supported by
# protocol". So the IPv6 listener is written only where the kernel has IPv6,
# which is when /proc/net/if_inet6 exists, the same test the base image's own
# 10-listen-on-ipv6-by-default.sh makes. That script cannot help here: it
# edits only an unmodified packaged default.conf, and never on a read-only root.
#
# The file goes under /tmp because it is the one path that stays writable when
# the root filesystem is read-only, as compose.yaml runs it; nginx-unprivileged
# already keeps its pid file and temporary paths there.
#
# LOP_NUR_IPV6 overrides the test:
#   auto (default)  listen on IPv6 too when the kernel supports it
#   on              always listen on IPv6; nginx refuses to start without it
#   off             IPv4 only, even where the kernel supports IPv6
# Any other value stops the container before nginx starts.

set -eu

ME=$(basename "$0")
DIR=/tmp/lop-nur-nginx
FILE="$DIR/listen-ipv6.conf"
MODE=${LOP_NUR_IPV6:-auto}

log() {
    if [ -z "${NGINX_ENTRYPOINT_QUIET_LOGS:-}" ]; then
        echo "$ME: $*"
    fi
}

case "$MODE" in
    auto | on | off) ;;
    *)
        echo "$ME: error: LOP_NUR_IPV6 must be auto, on or off, not '$MODE'" >&2
        exit 1
        ;;
esac

mkdir -p "$DIR"
chmod 0700 "$DIR"
# A container restarted without a fresh /tmp must not keep an earlier decision.
rm -f "$FILE"

if [ "$MODE" = off ]; then
    log "info: LOP_NUR_IPV6=off, listening on IPv4 only"
    exit 0
fi

if [ "$MODE" = auto ] && [ ! -f /proc/net/if_inet6 ]; then
    log "info: IPv6 is not available in this kernel, listening on IPv4 only"
    exit 0
fi

# Written whole and then renamed, so nginx never includes half a file.
printf 'listen [::]:8080;\n' >"$FILE.tmp"
mv "$FILE.tmp" "$FILE"
log "info: listening on IPv4 and IPv6 (LOP_NUR_IPV6=$MODE)"
