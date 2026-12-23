# Deployment

Two supported deployments: the public demo on Vercel, and a container image for
anyone who wants to run their own copy. Both serve the same static `dist/` output
with the same security headers. To run your own copy without building it, start
with [Self-hosting](#self-hosting).

## Build settings

| Setting                        | Value                                                                                                                                                                              |
| :----------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install command                | `bun install --frozen-lockfile`                                                                                                                                                    |
| Build command                  | `bun run build`; on Vercel, `bash scripts/vercel-build.sh` (see below)                                                                                                             |
| Output directory               | `dist`                                                                                                                                                                             |
| Node version                   | **22.18 or newer** (declared in `package.json` `engines`)                                                                                                                          |
| Framework preset               | Vite                                                                                                                                                                               |
| Environment variables required | none for the site; see below for `/play?brain=jev` and the R.A.I.N. Lab                                                                                                            |
| Secrets required               | none for the site; `TYPESAFE_API_KEY` for Jev, `FASTINO_API_KEY` for Glide, `LLM_API_KEY` for the LLM seat, `RAIN_LLM_API_KEY` for a model server that requires one (all optional) |

`bun run build` runs these gates in order:

```text
node scripts/copy-noeterra-wasm.mjs                         # the Noeterra engine into public/, if built
node scripts/run-ts.mjs scripts/validate-data.ts            # data + evidence gate
node scripts/run-ts.mjs scripts/validate-bethesda.ts        # Bethesda data + the lab's DEMO recording
node scripts/run-ts.mjs scripts/generate-manifest.ts        # public/model-manifest.json
node scripts/run-ts.mjs scripts/validate-model-history.ts   # this model is its latest recorded revision
vite build                                                  # → dist/
node scripts/copy-fly-film.mjs                              # verified film assets into dist/
tsc --noEmit                                                # strict typecheck
node tools/jev-secret-scan.mjs dist                         # no credential in the bundle
node tools/front-door.mjs dist                              # no route loads the WebGL renderer before it asks
```

Data validation and manifest generation run **before** Vite, so a deployment
cannot be produced from data that does not validate, and `dist/` always
contains a manifest describing itself.

The Noeterra engine served at `/noeterra/noeterra.wasm` is a build product,
never committed. `bun run noeterra:wasm` compiles it (Rust stable with the
`wasm32-unknown-unknown` target); the first step copies it into `public/` when
it exists. Without it the build still succeeds and `/noeterra` says the engine
is not part of the build — which is what the container image below serves,
because its builder stage has no Rust. On Vercel, `scripts/vercel-build.sh`
installs a minimal toolchain when `cargo` is missing, builds the engine and then
runs `bun run build`, so a failed engine build fails the
deploy rather than publishing a page that cannot run.

### Why Node 22.18

`scripts/run-ts.mjs` executes the TypeScript build scripts under either
runtime: Bun natively, or Node using its built-in type stripping (unflagged
since 22.18) plus a small `module.registerHooks` resolver. Both produce
byte-identical manifests. On an older Node the script exits with a clear
message rather than a confusing parse error.

If your platform pins an older Node, either raise it or install Bun and run
`bun scripts/validate-data.ts` and `bun scripts/generate-manifest.ts` directly.

## Vercel

`vercel.json` in the repository root configures four things:

1. **SPA rewrites** — `/((?!api/|assets/).*)` → `/index.html`. Vercel checks
   the filesystem _before_ applying rewrites, so real files (`/assets/*`,
   `/model-manifest.json`) are served as themselves and only unmatched paths
   fall through to the app shell. This is what makes `/play` and `/analysis`
   work when opened directly and survive a refresh. `/api/` is excluded
   explicitly, so a mistyped API path is a 404 rather than the app shell.
   `/assets/` is excluded for the same reason, and it matters more: every
   deploy renames every chunk, so a tab opened before a deploy asks for files
   the site no longer has. Served the app shell instead — as `text/html`,
   under the year-long immutable header below — a lazy chunk (Bethesda, the
   R.A.I.N. Lab, the cinematic camera) fails as a MIME error and the browser
   keeps the wrong answer. A 404 fails cleanly, and the page says the site has
   been updated and offers a reload (`src/lib/staleBuild.ts`); routes reload
   once on their own (TanStack Router's lazy route loader). Each route also has
   a file of its own, `dist/<route>/index.html`, which Vercel serves before any
   rewrite: the same app with that page's title, description and link-preview
   tags, written by `scripts/write-pages.ts` from `src/lib/pageMeta.ts`. The
   programs that draw link previews do not run scripts, so they read those files
   and nothing else. An address with no file still falls through to the shell.
2. **Security headers** on every response: Content-Security-Policy,
   `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`,
   `Cross-Origin-Opener-Policy`, `Permissions-Policy` and
   `Strict-Transport-Security`.
3. **Cache policy** — hashed assets under `/assets/` are immutable for a year;
   `/model-manifest.json` is `no-cache`, because a stale manifest would
   describe a build the visitor is not looking at; `/api/*` is `no-store`.
4. **Eleven functions** — `api/jev/decision.ts` and `api/glide/decision.ts`, the
   server sides of `/play?brain=jev` and `?brain=glide`, capped at 10 seconds
   each; `api/llm/decision.ts`, the server side of `/play?brain=llm`, capped at
   30 seconds because a conventional LLM answers in seconds and may be retried
   within its deadline; and the R.A.I.N. Lab's ten `api/rain/*` routes in eight functions — `status` (10 s),
   `meeting` (60 s), `meeting-status` and `meeting-cancel` (10 s each; a model
   meeting is a job the lab checks on, so no function waits for it),
   `proposal`, `preregister` and `submission` (30 s each), and the
   mathematical substrate's `math-status`, `math-search` and `math-inspect`,
   which a rewrite sends to one function, `api/rain/math.ts` (10 s; it answers
   from the bundled, pinned index and fetches nothing). The Hobby plan refuses
   a deployment with more than twelve functions — after the build has passed —
   so `src/lib/deployFunctions.test.ts` counts the files under `api/` and fails
   past twelve or when one is missing from `vercel.json`.

### The Jev decision endpoint

The site works without it. To let `/play?brain=jev` call TypeSafe, set in
**Project → Settings → Environment Variables**:

| Variable           | Type      | Environments        | Value                   |
| :----------------- | :-------- | :------------------ | :---------------------- |
| `TYPESAFE_API_KEY` | Sensitive | Production, Preview | the TypeSafe API key    |
| `TYPESAFE_MODEL`   | Plain     | all                 | `jev-latest` (optional) |

Never prefix either with `VITE_`: Vite inlines `VITE_*` values into the browser
bundle. Environment variables apply to the next deployment, so redeploy after
setting them, then check:

```sh
curl -s https://<deployment>/api/jev/decision   # {"configured":true,"model":"jev-latest",…}
```

Without the key the endpoint answers 503 and the game shows JEV UNAVAILABLE.
The endpoint's rate limits are in memory per function instance; for durable
limits add a rate-limit rule for `/api/jev/decision` in the project's Firewall.
Everything else — the boundary, the limits, local development — is in
[`docs/JEV_BLACKSITE.md`](JEV_BLACKSITE.md).

### The Glide decision endpoint

Optional, and off unless configured. Set `FASTINO_API_KEY` (type
**Sensitive**) and, optionally, `FASTINO_MODEL` (default `fastino/glide`, or a
fine-tuned model's training-job id). Never `VITE_`-prefixed. Check with
`curl -s https://<deployment>/api/glide/decision`, which reports whether it is
configured, the model and its limits, never the key. Without the key it answers
503 and the game shows GLIDE UNAVAILABLE. Its rate limits are per instance, as
for Jev; add a Firewall rule for `/api/glide/decision` if it is enabled in
production.

### The LLM decision endpoint

Optional, and off unless configured. Set `LLM_PROVIDER` (`anthropic` or
`openai-compatible`), `LLM_API_KEY` (type **Sensitive**) and, for
`openai-compatible`, `LLM_MODEL` and `LLM_BASE_URL`; the other `LLM_*`
variables are in `.env.example`. Never `VITE_`-prefixed. Check with
`curl -s https://<deployment>/api/llm/decision`, which reports the provider and
model and never the key. Without configuration it answers 503 and the game
shows LLM UNAVAILABLE. Its rate limits are its own and tighter than Jev's,
because each call costs more (`LLM_RATE_LIMITS` in `server/llm/handler.ts`), and
are per instance too; add a Firewall rule for `/api/llm/decision` if it is
enabled in production.

### The R.A.I.N. Lab route

The lab inside Bethesda needs no configuration. Its research runtime
(`src/rain/`) runs inside the eight `api/rain/*` functions: LIVE with the
scripted offline meeting engine, a scratch experiment registry per function
instance, and R.A.I.N.'s bounded choice switched off (it answers DISABLED).
The DEMO replays a labelled recording and nothing is sent anywhere. The
`RAIN_*` settings in `.env.example` change that; the three that matter for a
deployment:

| Variable               | Type      | Environments        | Value                                                                                                                                                                          |
| :--------------------- | :-------- | :------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RAIN_RUNTIME`         | Plain     | all                 | `local` (default) or `off`, which makes the lab OFFLINE and say so                                                                                                             |
| `RAIN_DECISION_MODE`   | Plain     | Production, Preview | `off` (default) or `jev`: lets R.A.I.N.'s router ask TypeSafe (with `TYPESAFE_API_KEY`)                                                                                        |
| `RAIN_REGISTRY_SECRET` | Sensitive | all                 | at least 32 random characters (`openssl rand -hex 32`): certifies pre-registrations so any function instance can admit a run. Without it the registry is unavailable on Vercel |

`RAIN_DECISION_MODE=jev` also needs `RAIN_DECISION_REMOTE_ALLOWED=true` before a
question leaves the machine. Model meetings (`RAIN_MEETING_ENGINE=model`) need one
long-lived server process that can reach the model server, so the runtime
refuses them in a function deployment; they are for `bun run preview` on a
machine beside the model (see the lab guide). Never `VITE_`-prefix any of
these. Redeploy, then check `curl -s https://<deployment>/api/rain/status`,
which reports whether the runtime is on and its identity — the engine, the
commit, the corpus fingerprint, the decision mode — never a key. Rate limits
are per instance, as for the decision endpoints.

Each `api/rain/*` function instance keeps a scratch registry of its own, so a
report can reach an instance that never saw its pre-registration. The
pre-registration's certificate, an HMAC under `RAIN_REGISTRY_SECRET`, lets that
instance check it and admit the run against the registered definition; without
the secret the runtime reports the registry unavailable instead of accepting a
pre-registration it could not honour. Run records still live and die with the
instance that admitted them. Everything else is in
[`docs/RAIN_LAB_BETHESDA.md`](RAIN_LAB_BETHESDA.md).

### Redeploying after these changes

The header and cache rules in `vercel.json` take effect on the **next
deployment** — Vercel applies them at build time, not to already-deployed
output. So:

1. Push to the branch Vercel builds, or trigger a redeploy from the dashboard.
2. Confirm the dashboard's Node version is 22.x. If it is pinned to 20.x, the
   build will fail at `run-ts.mjs` with an explicit message; raise it.
3. Confirm the output directory is `dist` (it is also declared in
   `vercel.json`).
4. After deploying, verify the headers and the SPA routing:

```sh
curl -sI https://<your-deployment>/ | grep -i content-security-policy
curl -s -o /dev/null -w '%{http_code}\n' https://<your-deployment>/analysis
curl -s -o /dev/null -w '%{http_code}\n' https://<your-deployment>/play
curl -s https://<your-deployment>/model-manifest.json | head -20
curl -s https://<your-deployment>/play | grep -o '<title>[^<]*'
```

The routes should return 200 on a direct request and on a refresh, and `/play`
should answer with Blacksite's title, not the twin's.

Link previews, `robots.txt` and `sitemap.xml` need the site's full address. The
build takes it from Vercel's own `VERCEL_PROJECT_PRODUCTION_URL`, so a custom
domain needs no setting. Set `SITE_ORIGIN` to override it, or when building for
another host; with neither, the pages name the public demo.

### When the live site is older than `main`

From mid-August 2026 every push to `main` produced a Vercel **Preview**
deployment and nothing was promoted to production, so
`lop-nur-twin.vercel.app` kept serving a build from 17 August while the
README showed the current game. The Vercel project's production branch no
longer pointed at `main` (the history was rewritten after that build, and the
commit it was built from is on no branch today). Which branch Vercel promotes
is a dashboard setting, so there are two ways to fix it — use one, not both:

1. **Dashboard:** Project → Settings → Environments → Production → Branch
   Tracking → `main`, then redeploy the latest `main` commit and promote it.
2. **CI:** add `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` as
   repository secrets. `.github/workflows/deploy-production.yml` then builds
   and promotes every push to `main` with the Vercel CLI. Without the secrets
   it skips with a notice.

Two ways to tell which build is live:

```sh
curl -s https://lop-nur-twin.vercel.app/model-manifest.json | grep generatedAt
```

and the Blacksite menu, which prints `build <commit>` under the controls line
when the bundle was built on Vercel or GitHub Actions.

## Self-hosting

Each release publishes a ready-built image for `linux/amd64` and `linux/arm64`
to the GitHub Container Registry. It needs no account, API key, database or
outbound network access:

```sh
docker run -d --name lop-nur-twin -p 8080:8080 --restart unless-stopped \
  ghcr.io/topherchris420/lop-nur-twin:latest
```

Or, from a checkout, with the hardening below already applied:

```sh
docker compose up -d            # the published image
docker compose up -d --build    # built from this checkout
```

Open <http://localhost:8080>. `compose.yaml` runs the container with a read-only
root filesystem, a `tmpfs` at `/tmp` for nginx's temporary files, every Linux
capability dropped and `no-new-privileges`. Set `LOP_NUR_PORT` to publish a
different port and `LOP_NUR_TAG` to pin a release, for example
`LOP_NUR_TAG=0.1.0`. Pin a release, or its digest, anywhere a silent upgrade
would matter.

Before the first tagged release, no image is published yet. Until then, use
`docker compose up -d --build`.

**IPv4 and IPv6.** The container always listens on IPv4 port 8080. It also
listens on IPv6 port 8080 when the host kernel supports IPv6. On a host booted
with IPv6 disabled (`ipv6.disable=1`), it starts on IPv4 only and does not fail.
The check runs each time the container starts, from `deploy/listen-ipv6.sh`.
Set `LOP_NUR_IPV6` to override it, with either `docker run -e` or compose:

| `LOP_NUR_IPV6`   | Behavior                                                                |
| ---------------- | ----------------------------------------------------------------------- |
| `auto` (default) | IPv4, plus IPv6 when the kernel supports it                             |
| `off`            | IPv4 only, even when the kernel supports IPv6                           |
| `on`             | IPv4 and IPv6. The container refuses to start if the kernel has no IPv6 |
| anything else    | The container refuses to start and says which values it accepts         |

Use `on` where an IPv6-only network depends on the listener, so a missing
listener stops the container instead of failing silently. Publishing a port on
an IPv6 address still needs IPv6 enabled in the Docker daemon or the
orchestrator. The image's own listener does not decide that. The Docker
`HEALTHCHECK` probes `127.0.0.1`, so it works with or without IPv6.

To check an image on your own host, run the smoke test:

```sh
docker build -t lop-nur-twin .
deploy/smoke-test.sh lop-nur-twin
```

It starts the image with `compose.yaml`'s hardening and checks the listeners
for the host's kernel, `/healthz` and the `HEALTHCHECK`, the security headers,
the SPA fallback, the static-only `/api/` answers and each `LOP_NUR_IPV6`
value. CI runs it on a dual-stack runner. Run it yourself on an IPv4-only host,
because a hosted runner cannot provide one.

A version in the README or changelog is not proof that its download exists.
Check the [public Releases page](https://github.com/topherchris420/lop-nur-twin/releases)
before installing a tagged archive. The Release workflow can first rehearse the
site build and unpack its checksummed CI artifact without writing a release,
publishing an image or issuing an attestation. Those files are build candidates,
not public releases. Use the source build while no public download is listed.

**Without Docker,** download `lop-nur-twin-X.Y.Z-site.tar.gz` from a
[GitHub release](https://github.com/topherchris420/lop-nur-twin/releases). Check
it against `SHA256SUMS` and serve the extracted folder from any static web
server. The server must send every unmatched path to `index.html`, as
`deploy/nginx.conf` does, and must send the security headers in
`deploy/security-headers.conf`. Without the fallback, a link such as
`/analysis` returns 404 when it is opened directly.

To check that an archive came from this repository's release workflow:

```sh
gh attestation verify lop-nur-twin-X.Y.Z-site.tar.gz --repo topherchris420/lop-nur-twin
gh attestation verify oci://ghcr.io/topherchris420/lop-nur-twin:X.Y.Z --repo topherchris420/lop-nur-twin
```

**What a self-hosted copy leaves out.** The image and the archive serve the
static site, including the Lop Nur twin, `/analysis`, `/compare` and the
recorded archives the site reads at build time. The model-backed features are
Vercel functions and are not included: `/play?brain=jev|glide|llm` and the
R.A.I.N. Lab's live research runtime. [Container image](#container-image) lists
how each one reports that it is absent. The archive includes the Noeterra engine, but the image does
not yet, because its builder has no Rust toolchain. In the image, `/noeterra`
says the engine is not part of the build. Deploy to Vercel (below) to get the
functions.

## Container image

```sh
docker build -t lop-nur-twin .
docker run --rm -p 8080:8080 lop-nur-twin
curl -f http://localhost:8080/healthz          # → ok
open http://localhost:8080/analysis
```

Properties:

- **Multi-stage.** A `node:26.13-alpine` builder runs the same
  validate → manifest → build → typecheck pipeline as CI; the runtime stage
  copies only `dist/`.
- **Minimal runtime.** `nginxinc/nginx-unprivileged:1.31-alpine` — no Node, no
  npm, no source, no development dependencies, no shell tooling beyond
  BusyBox.
- **Non-root.** Runs as uid 101 and listens on 8080. No capability beyond
  reading static files is required.
- **IPv4 always, IPv6 where the kernel has it.** `nginx.conf` listens on
  `0.0.0.0:8080`. At start, `deploy/listen-ipv6.sh` adds `[::]:8080` under
  `/tmp`, the one writable path on the read-only root, only when
  `/proc/net/if_inet6` exists. The listener is never hard-coded, because nginx
  exits on a kernel without IPv6 when one is. `LOP_NUR_IPV6=auto|on|off`
  overrides the check (see [Self-hosting](#self-hosting)).
- **Static only.** The image serves `dist/` and none of the `api/*` functions,
  so `/play?brain=jev`, `/play?brain=glide`, `/play?brain=llm` and the
  R.A.I.N. Lab's research runtime are unavailable in it: the lab inside
  Bethesda says `RUNTIME OFFLINE` (its DEMO and local experiments still work).
- **No embedded secrets.** The build takes no credential and the image contains
  none; `.dockerignore` keeps `.env*`, keys and local state out of the build
  context entirely. The image has no endpoints either, and answers each family
  the way its client reads absence: the decision endpoints answer 404 in their
  error shape (`/play?brain=jev|glide|llm` shows UNAVAILABLE), and
  `/api/rain/*` answers as a runtime switched off (the lab says OFFLINE).
- **`--ignore-scripts` on install**, so no dependency postinstall executes
  during an image build. Puppeteer's browser download is skipped: it is a test
  dependency and has no place in a production image.
- **A page per route,** `<route>/index.html`, served at `/<route>` without a
  redirect. Build with `--build-arg SITE_ORIGIN=https://…` so link previews and the sitemap
  name your address instead of the public demo's.
- **SPA fallback** via `try_files $uri $uri/index.html /index.html`, with real files
  still served as themselves. `/assets/` has its own location ending in
  `=404`, so a chunk a stale tab asks for is a 404, never the app shell.
- **Health path** at `/healthz`, returning `ok` with no application state
  touched. Also wired as a Docker `HEALTHCHECK`.
- **Security headers** identical to the Vercel deployment's except HSTS (see
  below), from `deploy/security-headers.conf`. `nginx.conf` includes the file
  at server level and again in every location that sets a header of its own,
  because nginx drops every inherited `add_header` in such a location — which
  is how an earlier version served the app shell with no CSP.
  `src/lib/deployHeaders.test.ts` fails if a location forgets it or a value
  drifts from `vercel.json`.

### Reproducible image

```sh
docker build --build-arg SOURCE_DATE_EPOCH=1700000000 -t lop-nur-twin:pinned .
```

With `SOURCE_DATE_EPOCH` set, `model-manifest.json` inside the image is
byte-for-byte reproducible from the same commit.

Before using this image anywhere that requires a verified supply chain, pin
both base images to digests (`node@sha256:…`,
`nginxinc/nginx-unprivileged@sha256:…`) rather than to version tags.

### Behind a reverse proxy or TLS terminator

The container serves plain HTTP on 8080 and sets every security header except
`Strict-Transport-Security`, which belongs to whatever terminates TLS. Add it
there, and make sure the proxy does not strip the Content-Security-Policy.

## Kubernetes

Not required, and not recommended for a static site — see
`docs/FUTURE_BACKEND.md`. If an agency platform already runs Kubernetes, the
image is the deployment unit: a Deployment with a non-root `securityContext`
(uid 101), `readOnlyRootFilesystem: true` with an `emptyDir` mounted at `/tmp`
(the arrangement `compose.yaml` uses), all capabilities dropped,
resource limits, a readiness and liveness probe on `/healthz`, and an Ingress
that preserves the security headers.

## Verifying a deployment matches a commit

```sh
# On the deployment
curl -s https://<deployment>/model-manifest.json | grep -E 'geometryHash|evidenceLedgerHash'

# Locally, at the commit you expect
git checkout <commit> && bun install --frozen-lockfile && bun run manifest
grep -E 'geometryHash|evidenceLedgerHash' public/model-manifest.json
```

For a historical release that predates the single Bun lockfile, use that
release's recorded installation command and runtime instead.

The hashes are pure functions of the committed model data — independent of the
build machine, the runtime and the timestamp — so a mismatch means the
deployment is not that commit.

## Local verification before deploying

```sh
bun run build
bun run preview &        # http://localhost:4173, with the deployed headers
bun run a11y             # axe-core + CSP violations on every route
```

`vite.config.ts` sets the same headers on the preview server, so a
Content-Security-Policy that would break production fails here first.
