# Production container for evaluation deployments.
#
#   docker build -t lop-nur-twin .
#   docker run --rm -p 8080:8080 lop-nur-twin
#   curl -f http://localhost:8080/healthz
#
# A pinned Bun binary supplies installation to the Node builder, which runs the
# same validate → manifest → build → typecheck pipeline as CI. The static runtime
# contains only `dist/`.
# The runtime image has no Node, no npm, no source and no development
# dependencies — nothing to execute beyond nginx serving files.
#
# The base images are pinned to a minor version. Pin them to digests
# (`nginxinc/nginx-unprivileged@sha256:…`) before using this image anywhere
# that requires a reproducible supply chain.

# ---------------------------------------------------------------- build stage
ARG BUN_VERSION=1.3.11
FROM oven/bun:${BUN_VERSION}-alpine AS bun
FROM node:26.14-alpine AS build

COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun

WORKDIR /app

# Install from the single committed JavaScript lockfile. The version assertion
# keeps the Docker build argument in step with package.json. Scripts are disabled
# so no dependency's postinstall runs
# during the image build; Puppeteer's browser download is skipped for the same
# reason — the browser is only needed by the test tools, never by the build.
COPY package.json bun.lock ./
ENV PUPPETEER_SKIP_DOWNLOAD=1
RUN test "$(bun --version)" = "$(node -p 'require("./package.json").packageManager.slice(4)')" \
    && bun install --frozen-lockfile --ignore-scripts

COPY . .

# Data validation and manifest generation still invoke Node inside `bun run build`, so a
# container image can never be produced from data that does not validate.
# SOURCE_DATE_EPOCH, if supplied, pins the manifest timestamp and makes the
# whole artifact byte-reproducible:
#   docker build --build-arg SOURCE_DATE_EPOCH=1700000000 .
#
# SITE_ORIGIN is the address this image will be reached at. Link previews and the
# sitemap need a full address; without it they name the public demo:
#   docker build --build-arg SITE_ORIGIN=https://twin.example.org .
ARG SOURCE_DATE_EPOCH
ARG SITE_ORIGIN
ENV SOURCE_DATE_EPOCH=${SOURCE_DATE_EPOCH} SITE_ORIGIN=${SITE_ORIGIN}
RUN bun run build

# -------------------------------------------------------------- runtime stage
# nginx-unprivileged runs as uid 101 and listens on 8080 without root.
FROM nginxinc/nginx-unprivileged:1.31-alpine AS runtime

# Its own config lives here; replace the default site with ours.
COPY --chown=101:101 deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=101:101 deploy/security-headers.conf /etc/nginx/snippets/lop-nur-security-headers.conf
# Adds the IPv6 listener at start only where the kernel supports IPv6
# (LOP_NUR_IPV6=auto|on|off overrides it). Owned by root and not writable by
# uid 101, like the base image's own entrypoint scripts.
COPY --chmod=0755 deploy/listen-ipv6.sh /docker-entrypoint.d/11-lop-nur-listen-ipv6.sh
COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html

USER 101

EXPOSE 8080

# The health path is also documented in deploy/nginx.conf and docs/DEPLOYMENT.md
# for orchestrators that configure probes outside the image.
# busybox wget, because the Alpine runtime deliberately has no curl.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
