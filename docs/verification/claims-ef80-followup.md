# Claim reader checks after the ef80b87 desk probes

The starting branch was `codex-skrybix-claims-dec12`. The local and remote commit was `ef80b877eaf3b85ba5c9336d6ff38cd53a6a48da`. Git reported `72e4d96b639ea3bbd45fda237a05b44b786b71de` for the starting claims.ts blob.

## Observed results

| Set | First pass count | Final pass count |
|---|---:|---:|
| Auditor A failure table | 0/12 | 12/12 |
| Auditor B blocking examples, contested or seeded | 0/9 | 9/9 |
| A contested confirmations and B box variant | 0/6 | 6/6 |
| Further subject, removal, measurement and placement checks | 18/22 | 22/22 |
| Fresh live sale holdout | 170/175 | 175/175 |

The first 27 tests ran on the unchanged parent. The two audit reports supplied the cases and expected outcomes. The original independent probe programs were unavailable. The other two rows first ran during development. Auditor B's two underspecified correction expectations and the reports' ambiguous cases were excluded. Existing transfer precedence and arrival comparison are unchanged.

The holdout SHA-256 before the first run and after the fixes was `d8253f9b9c2fae9399e9bd8efb8835fc1d8bef6f8608ed1aecb9dbc8493c6fca`. All 175 challenge strings were distinct. A case-insensitive exact quoted-string search found zero matches in the other 69 test files. The first five failures were “My neighbor wants to claim 32”, “backup generator for lot 32”, “Behind whoever claimed 32 thanks”, “letting 32 go this time” and “next on 18 and 23, 32 for me”.

## Verification

- Ran the full Vitest suite using `npm test -- --maxWorkers=2 --reporter=json` with a separate output file. Exit 0 with 70 files, 3,667 passed, 0 failed and 22 skipped. The 3,443 prior passes plus 49 regression checks and 175 holdout checks give 3,667. The two files that timed out in audit A passed all 19 checks in this run.
- The separate opt-in run using `PROBE_SCOPE=1` on desk30, deskA, deskB and deskCross exited 1. It matched all 483 core assertions and 9 of the 22 unscored policy expectations. The same 13 policy mismatches remain.
- Ran 17 additional temporary tests outside the shipped suite. Eleven price input checks, two nonfinite checks and four shipping checks passed. The shipping checks covered grouped flat charges, typed and unknown tiered charges, and pickup overriding typed and sale charges.
- Ran TypeScript, Expo lint with telemetry disabled and ESLint over src and test. All exited 0. ESLint reported 0 errors and 11 existing test warnings. No app configuration, pricing, entitlement, sample-data or shipping code changed.

These results are for source review. No bundle, signing, submission, workflow dispatch, live store verification or phone testing occurred.
