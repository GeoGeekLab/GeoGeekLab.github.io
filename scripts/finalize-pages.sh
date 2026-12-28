#!/usr/bin/env bash
# Run after the legacy build and its static QA, before uploading any Pages artifact.
set -euo pipefail
: "${GITHUB_SHA:?GITHUB_SHA is required}"
[[ "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "Invalid release SHA" >&2; exit 1; }
node scripts/overlay-next-home.mjs
node scripts/apply-colour-v2.mjs
node scripts/check-links.mjs
node scripts/verify-next-home.mjs
printf '%s\n' "$GITHUB_SHA" > dist/release-sha.txt
