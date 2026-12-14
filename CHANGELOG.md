# Changelog

Notable changes to Lop Nur Twin. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/) as [GOVERNANCE.md](GOVERNANCE.md)
defines it. The model's own revisions are recorded in `model-history/`, not here.

## [Unreleased]

### Added

- Community files: a code of conduct, a support guide and a governance and
  release policy.
- Issue forms for bug reports, evidence corrections and feature requests, and
  a pull request template.
- A release workflow. A `v*` tag builds a reproducible `dist/` archive, a
  checksum and the release manifest, and publishes a container image with
  build provenance to the GitHub Container Registry.
- `compose.yaml`, to run your own copy with one command.

Releases before this changelog were not tagged. Their history is the Git log.

[Unreleased]: https://github.com/topherchris420/lop-nur-twin/commits/main
