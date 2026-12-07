#!/usr/bin/env bash
# VRT in the pinned Playwright image, so baselines are Linux pixels everywhere and the repo gains no dependency.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p vrt/results vrt/baselines
IMAGE=mcr.microsoft.com/playwright:v1.65.2-noble
exec docker run --rm --ipc=host -v "$PWD":/w -w /tmp/pw -e ROOT=/w "$IMAGE" bash -c '
  set -e
  npm init -y >/dev/null
  npm i --no-audit --no-fund --silent @playwright/test@1.65.2 @axe-core/playwright@4.14.1
  cp /w/vrt/*.mjs . && ln -s /w/vrt/baselines baselines && ln -s /w/vrt/results results
  npx playwright test "$@"' bash "$@"
