# Security policy

Lop Nur Twin is an unclassified, public-source
research prototype that runs in a browser. It holds no user accounts, no
personal data and no non-public information. Its optional server-side
components — the decision endpoints behind `/play?brain=jev`, `glide` and
`llm`, and the R.A.I.N. Lab's route inside Bethesda — hold the project's only
credentials, provider keys kept in the host's environment and never in the
repository or the bundle. That shapes
everything below: the realistic risks here are supply-chain compromise of the
build, a cross-site scripting bug in a citation, and — the one specific to this
project — a viewer mistaking modeled interpretation for verified intelligence.

## Supported versions

| Version                                                         | Supported |
| :-------------------------------------------------------------- | :-------- |
| `main` (latest commit) and the current deployment built from it | Yes       |
| Any earlier commit, tag, fork or vendored copy                  | No        |

This is a single-branch research prototype. There is no long-term support
branch and no backport process: fixes land on `main`, and a deployment is
updated by rebuilding from `main`. If you are evaluating a specific build,
identify it by the `geometryHash` and `evidenceLedgerHash` in
`/model-manifest.json` rather than by a version number.

## Reporting a vulnerability

**Do not open a public issue for an unpatched vulnerability.** A public issue
is a disclosure, and this repository has no embargo mechanism.

Report privately, in this order of preference:

1. **GitHub private vulnerability reporting.** If it is enabled on this
   repository, use the _Report a vulnerability_ button under the **Security**
   tab. This is the preferred channel and requires no email address.
2. **A private security advisory draft**, if you have permission to create one.
3. **The maintainer's configured security contact.** If neither of the above is
   available, the repository has not yet published one.

> **Maintainer action required.** This file deliberately does not invent an
> email address. Enable GitHub private vulnerability reporting
> (_Settings → Code security and analysis → Private vulnerability reporting_),
> and if you want an email channel as well, add it here yourself. An
> unmonitored address in a security policy is worse than no address.

Please include: what you found, the commit or deployment URL, reproduction
steps, and what an attacker gains. If a proof of concept touches a third-party
service, describe it rather than running it.

**What to expect.** This is a small research project maintained on a
best-effort basis. There is no staffed response team, no service-level
agreement, and no bug bounty. Reports are triaged when the maintainer is
available. Nothing in this document creates a contractual obligation, and no
statement here should be read as a government or third-party certification of
any kind.

## What is in scope

- Cross-site scripting or content injection in the application, including
  through source metadata, citation URLs or query parameters.
- Anything that lets an attacker-supplied URL execute code in the page's
  origin, escape the Content-Security-Policy, or read another origin's data.
- Supply-chain issues: a compromised dependency, a malicious build script, a
  workflow that leaks a token or executes untrusted pull-request code with
  elevated permissions.
- Bugs in the build, validation or manifest pipeline that let unvalidated data
  or an incorrect hash ship as if it had passed.
- Deployment configuration that weakens the shipped security headers.
- The decision endpoints (`/api/jev/decision`, `/api/glide/decision`,
  `/api/llm/decision`): anything that exposes the TypeSafe, Fastino or LLM
  credential, gets it into the bundle, a response or a log; that makes an
  endpoint forward text the browser chose to a model (it must only send the
  server's own question); or that bypasses their validation or rate limits.
- The R.A.I.N. Lab's route (`/api/rain/*`) and the research runtime behind it
  (`src/rain/`): anything that exposes the model server's token or the TypeSafe
  key, gets either into the bundle, a response or a log; that lets the browser
  choose a model endpoint, a path, a file or any field beyond the declared ones;
  that gets an unvalidated or oversized answer past the server; or that lets the
  lab change the live city, run an experiment without an authorization bound to
  its definition, or present DEMO content as LIVE. In the runtime: anything that
  runs something a model wrote, that lets a model's output or a request reach a
  subprocess, a path or the environment, that lets a model meeting leave the
  machine under `RAIN_MEETING_PRIVACY=local`, or that sends the question to a
  remote decision engine without `RAIN_DECISION_REMOTE_ALLOWED=true`.

## What is out of scope

- Denial of service by loading the 3D scene on constrained hardware, or by
  requesting a large number of pages. The site is static; capacity is the
  host's concern. The exceptions are the decision endpoints, which spend API
  credit, and the R.A.I.N. Lab's route: their in-memory limits are documented
  as per-instance brakes, not a wall, so exceeding them by spreading requests
  across many addresses or instances is a known limitation (see
  `docs/JEV_BLACKSITE.md` and `docs/RAIN_LAB_BETHESDA.md`), not a finding.
- Disagreements about the _content_ of the model — a wrong footprint, a
  questionable interpretation, a stale source. Those are correctness issues:
  open a normal issue or a pull request. They are the point of the project.
- Findings that require a compromised browser, a malicious extension, or
  physical access to the viewer's machine.
- Missing hardening that has no exploit path (for example, the absence of a
  header that this application's threat model does not need).

## Dependency policy

- Current dependencies are installed with `bun install --frozen-lockfile` from
  the sole current JavaScript lockfile, `bun.lock`, in CI and the container build.
  Historical replay worktrees retain the npm lockfile and Node runtime from
  their producing release. They do not resolve from the current tree.
- Dependabot proposes grouped Bun version updates weekly and updates `bun.lock`
  directly (`.github/dependabot.yml`). GitHub currently does not support automatic
  Bun security-update pull requests. A vulnerability still needs a reviewed
  dependency update even if it arrives between scheduled version updates; the
  checks below remain the gates. See the upstream support references in
  [TOOLCHAIN.md](docs/TOOLCHAIN.md).
- Every pull request runs `bun audit --prod --audit-level=high`, a Trivy
  vulnerability and secret scan, GitHub dependency review, and CodeQL static
  analysis. A high or critical advisory with a fix available blocks the merge.
  Bun audit and Trivy inspect the resolved Bun runtime dependency tree, including
  transitive packages. GitHub dependency review covers supported static manifests,
  including `package.json` and `Cargo.lock`; it does not establish coverage of
  `bun.lock`'s transitive graph. This workflow does not submit dependency snapshots
  or grant repository-write tokens to pull requests.
  Dependency review depends on the repository's dependency graph remaining
  enabled (_Settings → Code security and analysis_); if it is ever turned off
  the check reports "not supported on this repository", and the fix is the
  setting, not muting the check.
- A single pinned Syft scan generates both CycloneDX JSON and SPDX JSON from
  `bun.lock` and the installed tree, with development dependencies included.
  CI rejects either report if it omits a locked npm package version and attaches
  both reports to the workflow run. No second npm resolution is generated.
- Runtime dependencies are kept deliberately small, and nothing is fetched from
  a CDN at runtime. Drei helpers that download assets are prohibited by
  `AGENTS.md`, which keeps the deployed page free of third-party origins.

## Secret handling

- **This repository contains no secrets.** The analytical site needs none. One
  optional feature does: `/play?brain=jev` calls TypeSafe through
  `api/jev/decision.ts`, which reads `TYPESAFE_API_KEY` from the host's
  environment (a Vercel _Sensitive_ variable in production; `.env.local`, which
  is git-ignored, in development). Only `api/jev/decision.ts`,
  `api/rain/_config.ts` (below) and the Vite middleware read it;
  `src/game/pilot/secretBoundary.test.ts` fails if browser
  code mentions or reads it, and `bun run build` ends with
  `tools/jev-secret-scan.mjs`, which fails if the built bundle contains its name,
  a TypeSafe-shaped key, or its value. `/play?brain=glide` and
  `/play?brain=llm` work the same way through `api/glide/decision.ts` with
  `FASTINO_API_KEY` and `api/llm/decision.ts` with `LLM_API_KEY`, under the same
  test and scan (which also looks for Anthropic- and OpenAI-shaped keys). The R.A.I.N. Lab's
  research runtime needs no credential; its optional ones — the bearer token of
  a local model server (`RAIN_LLM_API_KEY`), the TypeSafe key when R.A.I.N.'s
  router may ask Jev, and `RAIN_REGISTRY_SECRET`, the key that certifies
  pre-registrations so any function instance can admit a run — are read only by
  `api/rain/_config.ts` and the Vite middleware and passed to the runtime by
  value, under the same test and scan; `src/rain/` itself names no credential
  and reads no environment. There
  is no authentication.
- Anything placed in a frontend build is public. Never add a credential to
  `.env`, `vite.config.ts`, a data file, or any module under `src/` — Vite
  inlines `VITE_`-prefixed values into the bundle, where any visitor can read
  them.
- No workflow that runs pull-request code references a user-defined repository
  secret. The one token those use is `secrets.GITHUB_TOKEN`, minted per run and
  scoped read-only by each job's `permissions` block, because Gitleaks needs it
  to read a pull request — and GitHub issues a read-only token to fork pull
  requests regardless. No pull-request workflow is granted write permissions,
  so a malicious pull request cannot exfiltrate anything by editing a workflow.
  The deployment workflow (`deploy-production.yml`) does read the Vercel token
  and project ids; it runs only on a push to `main` or by hand, never on a pull
  request.
- Gitleaks scans full history on every run, so a credential committed by
  mistake is caught rather than quietly living in the log. The configuration
  is `.gitleaks.toml`, which extends the default ruleset.
- The one allowlist entry is on `generic-api-key`, and both of its conditions
  have to match: the captured value is exactly `soldier-shade-v` plus digits,
  and the path is `src/game/characters/soldierShade.ts`. That string is a
  Three.js `customProgramCacheKey` version, not a credential. A different
  value in that file, or the same string anywhere else, still fails the scan.
- If a secret is ever committed: rotate it first, then remove it from history.
  Rotation is the fix; history rewriting is cleanup.

## Security limitations of a browser-hosted public demonstration

State these plainly to anyone evaluating this project:

- **There is no access control.** Every route, every structure, every evidence
  record and the whole simulation are public to anyone with the URL. The
  application performs no authentication or authorisation, and it contains no
  simulated login that could be mistaken for one.
- **All data ships to the client.** The evidence ledger, the geometry and the
  manifest are in the bundle. Nothing can be hidden from a viewer by the UI.
- **The browser is the trust boundary.** A compromised browser, a hostile
  extension, or a machine-in-the-middle on a plain-HTTP deployment sees and can
  alter everything the page does. Always serve over HTTPS.
- **The Content-Security-Policy requires `style-src 'unsafe-inline'`** because
  the framework sets inline styles at runtime. Script execution is restricted
  to same-origin files; inline scripts are blocked. See
  `docs/THREAT_MODEL.md` for what this does and does not mitigate.
- **One opt-in third-party request exists**: `?liveTraffic=1` fetches a public
  ADS-B feed. It is off by default. Remove `https://api.adsb.lol` from the
  Content-Security-Policy to forbid it entirely.
- **`/live` reads two other origins, and only that page does**: the live fly's
  read-only observer (`https://129-213-139-78.sslip.io`) and GitHub's raw files
  (`https://raw.githubusercontent.com`), for the fly's public ledger. It sends
  them nothing but the requests themselves. Elsewhere, without `?liveTraffic=1`,
  the application makes no cross-origin request.
- **Four opt-in server-side calls exist**: choosing Jev, Glide or the LLM on
  `/play` makes the page post a bounded game observation (numbers and fixed
  vocabularies — no free text, no identity) to this deployment's own
  `/api/jev/decision`, `/api/glide/decision` or `/api/llm/decision`, which asks
  the model a question the server writes. And the hidden lab in Bethesda posts to `/api/rain/*` the
  research question a person typed (at most 500 characters, with control and
  bidirectional characters refused) and, for an experiment the person
  authorized, its definition and measurements; the research runtime answers
  them in the same server process and sends nothing anywhere by default. The
  browser never talks to a model provider or to a remote engine directly. What
  the runtime does next is the operator's configuration: with
  `RAIN_MEETING_ENGINE=model` it gives the question and corpus excerpts to the
  configured model server (local, unless `RAIN_MEETING_PRIVACY=hybrid`), and
  only with `RAIN_DECISION_MODE=jev` and `RAIN_DECISION_REMOTE_ALLOWED=true`
  does it send the question and option descriptions to TypeSafe.
- **This system is not accredited.** It is not FedRAMP authorized, not CMMC
  certified, not government-certified, and not approved for classified
  information or Controlled Unclassified Information. Do not place non-public
  data into it, into a fork of it, or into any deployment of it.
