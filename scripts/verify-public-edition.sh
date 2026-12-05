#!/usr/bin/env bash
set -euo pipefail
: "${BASE_URL:?BASE_URL is required}"
: "${GITHUB_SHA:?GITHUB_SHA is required}"
[[ "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]] || exit 1
base="${BASE_URL%/}"
attempts=12
case "${1:-}" in
  --once) attempts=1 ;;
  '') ;;
  *) echo "Unknown argument" >&2; exit 2 ;;
esac
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for ((attempt=1; attempt<=attempts; attempt++)); do
  query="check=$GITHUB_SHA-${GITHUB_RUN_ID:-local}-${GITHUB_RUN_ATTEMPT:-1}-$attempt"
  if curl -fsSL --max-time 15 -H 'Cache-Control: no-cache' "$base/release-sha.txt?$query" -o "$tmp/sha" &&
     test "$(cat "$tmp/sha")" = "$GITHUB_SHA" &&
     curl -fsSL --max-time 15 -H 'Cache-Control: no-cache' "$base/?$query" -o "$tmp/home" &&
     grep -Fq 'data-geogeek-edition="next-v1"' "$tmp/home" &&
     curl -fsSL --max-time 15 -H 'Cache-Control: no-cache' "$base/about-logo.html?$query" -o "$tmp/logo" &&
     grep -Fq 'data-geogeek-edition="next-v1"' "$tmp/logo" &&
     curl -fsSL --max-time 15 -H 'Cache-Control: no-cache' "$base/legacy/?$query" -o "$tmp/legacy" &&
     grep -Fq '<base href="/">' "$tmp/legacy" &&
     ! grep -Fq 'data-geogeek-edition="next-v1"' "$tmp/legacy"; then
    echo "Exact release SHA and public editions verified: $GITHUB_SHA"
    exit 0
  fi
  if ((attempt < attempts)); then sleep 10; fi
done
echo "Public homepage, logo, legacy or release SHA is not current." >&2
exit 1
