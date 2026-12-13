#!/usr/bin/env bash
# Use the selected working directory's exact Bun tool, including on hosts whose
# bundled Bun version differs. npm only bootstraps the tool in its own cache;
# project dependencies are always installed by Bun from bun.lock.
set -euo pipefail

pin=$(node -p 'require("./package.json").packageManager ?? ""')
if [[ ! $pin =~ ^bun@[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "run-pinned-bun.sh: selected package.json must pin Bun as bun@x.y.z" >&2
  exit 2
fi

if command -v bun >/dev/null 2>&1 && [ "$(bun --version)" = "${pin#bun@}" ]; then
  exec bun "$@"
fi

exec npx --yes --package="$pin" -- bun "$@"
