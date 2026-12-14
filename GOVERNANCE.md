# Governance

## Who decides

Lop Nur Twin is maintained by [Vers3Dynamics](https://vers3dynamics.com). The
lead maintainer is Christopher Woodyard
([@topherchris420](https://github.com/topherchris420)), who merges pull
requests, cuts releases and has the final say when contributors disagree.

Most decisions are made in the pull request that implements them. A change that
alters what the project claims, such as an evidence classification, a source or
a published number, is reviewed against [CONTRIBUTING.md](CONTRIBUTING.md) and the
rules the build enforces. A reviewer may block it because the evidence is
insufficient, whoever the author is.

Contributors who review consistently and well may be invited to become
maintainers. This file lists them when they are.

## Versions and releases

The project follows [Semantic Versioning](https://semver.org/). Its public
interface is:

- the URL routes and query parameters documented in [CONTROLS.md](docs/CONTROLS.md)
  and [SPATIAL_ANALYSIS.md](docs/SPATIAL_ANALYSIS.md);
- the `model-manifest.json` schema (`manifestSchemaVersion`);
- the exports and archive formats that `/analysis`, `/compare` and the replay
  tools produce and read;
- the container image's port (8080), health path (`/healthz`) and non-root user.

Removing or changing one of these in a way that breaks existing use needs a
new major version. While the version starts with `0.`, a breaking change raises
the minor version instead, and the [changelog](CHANGELOG.md) says so.

The model version (`modelVersion` in the manifest) and the software version are
the same number, from `package.json`. The model's own revisions are recorded
separately in `model-history/`.

### Cutting a release

1. Move the **Unreleased** entries in [CHANGELOG.md](CHANGELOG.md) under a new
   heading, `## [X.Y.Z] - YYYY-MM-DD`.
2. Set the same version in `package.json` and `CITATION.cff`, and run
   `bun run check`.
3. Merge to `main`, then tag the merge commit and push the tag:
   `git tag -s vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z`.

The [release workflow](.github/workflows/release.yml) then refuses a tag whose
version disagrees with `package.json` or `CITATION.cff`. It builds `dist/` with
the tag's commit time as `SOURCE_DATE_EPOCH`, attaches the archive, its checksum
and the manifest to a GitHub release with build provenance, and publishes the
container image to `ghcr.io/topherchris420/lop-nur-twin` under `X.Y.Z`, `X.Y`
and `latest`.

## Supported versions

Only the latest release and `main` receive fixes. Security fixes follow
[SECURITY.md](SECURITY.md). The hosted site at
[lop-nur-twin.vercel.app](https://lop-nur-twin.vercel.app/) tracks `main` and
can be ahead of the latest release.

## Changing this document

Changes to governance go through a pull request like any other change. They
stay open for at least seven days so others can comment.
