# Claim reader checks after the 6f0940dd desk probes

Verified branch `codex-skrybix-claims-dec12`, parent `6f0940dd260400498739f6d4754e4acfd72aaf4f` and claims.ts blob `9723334e17497d7afd09a7aa4a3688d60dc4456c` before edits.

| Assertions | First execution | Final |
|---|---|---|
| A failure table | 0/15 | 15/15 |
| B blocking singles | 0/40 | 40/40 |
| B transfers and all three seeded corrections | 0/6 | 6/6 |
| Additional binding, precision and correction checks | 5/13 | 13/13 |
| New sale holdout | 177/181 | 181/181 |
| Holdout money and shipping | 16/16 | 16/16 |

The first 61 assertions ran on the unchanged parent. A's table supplied its exact sequences. B's contested and seeded examples were reconstructed using the listed comments and order. The report did not identify which of the three corrections was repeated in its scenarios, so all three were run with and without existing claims. This adds two confirmations to the 59 reported failures. Neither original independent probe program was available. The underspecified “Question on 99, backup 146 please” and the desk's scope cases were excluded from the score.

The additional checks and holdout first ran during development. The holdout file hash stayed `7e5c55a92e4e0555538ab937c9550f7fca2f3f9c42dd398f42224125a38de2c9` from before execution to the final run. Its 181 distinct sale inputs had no exact case-insensitive quoted matches in the other 71 test files. The money and shipping checks deliberately reuse audit values. The four first misses were “Yes indeed, lot 284 please”, “I call 284 for the den”, “sold 92 | waitlist me on 284 and 305” and “claim 92 / queue for 284 plus 305”.

The reader now processes events across lots by the existing arrival comparator. When a correction omits the old lot, it releases a unique prior live claim by that speaker. Multiple candidates remain live, the replacement is recorded and the comment appears unplaced. No prior holding is guessed. The three-digit limit was removed. The app's numeric lot model still requires positive safe integers. Explicit identifiers beyond 9,007,199,254,740,991 cannot be represented exactly and must not round onto another listing.

## Commands

- Full Vitest run via npm with two workers and JSON reporting exited 0. All 72 files passed, with 3,938 passes, zero failures and 22 existing skips. The prior 3,667 passes plus 74 regression assertions and 197 holdout assertions reconcile to 3,938.
- Typecheck, Expo lint with telemetry disabled and ESLint over src and test all exited 0. ESLint reported 0 errors and 11 existing warnings.
- The earlier four desk files with PROBE_SCOPE enabled exited 1 with 492 matches and the same 13 policy mismatches. All 22 policy cases remain unscored.

Only source and tests ran. No changes to pricing, entitlement, samples or application configuration. No bundle build, signing, workflow dispatch, store action, submission or device verification. Independent source clearance remains with the desk.
