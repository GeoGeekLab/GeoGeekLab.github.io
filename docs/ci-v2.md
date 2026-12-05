# GeoGeek CI v2

- PRs to main trigger quality; duplicate branch-push workflows are removed. Run quality manually for branches without PRs.
- Preflight tests the overlay and conservative path classifier before external data, browser setup, or build.
- The build validates static contracts, snapshots the prepared source and legacy dist, then assembles and validates the final dist. No regression job starts before this passes.
- Full CI runs the complete Chromium suite exactly once in four shards. A12, ORIENT Firefox/WebKit and Lighthouse/award evidence run separately. Local module changes run a conservative targeted suite; unknown/shared/mixed paths and every main release require full CI.
- Legacy tests use the unchanged legacy build because many tests assert the old home layout. Final homepage checks run against the actual release artifact. Both use the same prepared source snapshot.
- On main, build the trusted merge SHA once. The reusable quality workflow validates that artifact and Pages uploads that exact dist without rebuilding. PR artifacts are deliberately not deployed because their SHA and trust boundary differ from main.
- The public smoke gate checks release SHA, both new pages and legacy entry, then runs existing scientific-module smoke checks.
- Soft per-job duration budgets are printed in job summaries and raise warnings. Hard timeout-minutes bounds every quality job. Compare elapsed workflow time and total runner time before adjusting shard count.
- Initial target: preflight < 1 minute, build < 5 minutes, full PR 6–10 minutes, targeted 3–5 minutes, excluding runner queue. These are targets, not benchmarks. Keep the quality status required in repository branch protection. Do not bypass failed gates.

Rollback: revert the CI v2 commit on a branch and verify with PR CI. Do not revert the homepage overlay fix independently unless reverting the homepage release.

Award evidence is collected alongside browser regression. The full release-readiness verdict is issued only by the final gate after all four Chromium shards, Lighthouse and other required checks succeed. A targeted Water PR collects and validates Lighthouse evidence but does not claim full browser release readiness. Every main release requires the full verdict.

## Scheduled data refresh

Both production publishers (push-to-main and data refresh) must call the same finalizer and public edition verifier. The data refresh only skips a deployment if the data fingerprint is unchanged AND the currently public SHA, new homepage, Logo page and legacy entry all match. This prevents a previous bad deployment from being treated as current. The scheduled workflow retains its data checks and runs Chromium homepage verification on the final artifact before upload. The publication contract test inventories all direct Pages deploy workflows.
