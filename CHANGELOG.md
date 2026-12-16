# Changelog

Notable changes to Lop Nur Twin. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/) as [GOVERNANCE.md](GOVERNANCE.md)
defines it. The model's own revisions are recorded in `model-history/`, not here.

## [Unreleased]

### Fixed

- The container image now starts on a host with IPv6 disabled in the kernel.
  Before, nginx exited because `deploy/nginx.conf` always listened on
  `[::]:8080`. The image now listens on IPv4, and also on IPv6 where the kernel
  supports it. Set `LOP_NUR_IPV6=auto|on|off` to override.

### Added

- `deploy/smoke-test.sh` starts the image with `compose.yaml`'s hardening and
  checks its listeners, health check, headers and static-only API answers. CI
  runs it.

## [0.1.0] - 2026-12-14

### Added

- A first-visit guide on the 3D twin. A newcomer turns on the evidence lens,
  opens one building's record and rewinds the timeline to before its evidence,
  using the app's own controls. It is offered once per browser, never over a
  shared link, and can be replayed from Help or with `?tour=1`.
- First-visit guides for Bethesda and Noeterra. Bethesda's walks through
  Survey, Evidence view and one injected event; Noeterra's through a realm's
  orders, one season and a replay check. Each is offered once and reopened
  from its world's Guide button.
- Community files: a code of conduct, a support guide and a governance and
  release policy.
- Issue forms for bug reports, evidence corrections and feature requests, and
  a pull request template.
- A release workflow. A `v*` tag builds a reproducible `dist/` archive, a
  checksum and the release manifest, and publishes a container image with
  build provenance to the GitHub Container Registry.
- `compose.yaml`, to run your own copy with one command.

Releases before this changelog were not tagged. Their history is the Git log.

[Unreleased]: https://github.com/topherchris420/lop-nur-twin/compare/v0.1.0...main
[0.1.0]: https://github.com/topherchris420/lop-nur-twin/releases/tag/v0.1.0
