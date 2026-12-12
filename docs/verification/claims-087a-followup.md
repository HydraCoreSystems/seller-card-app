# Claim reader source verification

Parent commit `087a59842a8cd5e557e86dd0cf5f16aab3e22243` on `codex-skrybix-claims-dec12`. The parent claims.ts blob matched the reported `fb85baafce250b1f36cc37c0c09186e76856574c`.

## Evidence and limits

The two supplied reports list 26 and 60 failing cases. The reports include the failing inputs and expected outcomes. They do not supply the auditors' complete executable probes or all passing inputs. The new tests use the existing saleProbe helper and the production trackComments path. They compare live queues, including claim versus backup, and check the waiting question under its lot. For B's single withdrawals and corrections I seeded the old holding and a later competing buyer to observe promotion. The sequences in the reports retain the stated authors and time offsets.

On the unchanged parent, 85 of the 86 reproduced as failures. B single 169 already produced the expected queue with just one holding. An additional test with a second holding failed because the reader could not identify which lot to release. The final desk file includes these 86 rows and 11 extra checks for multiple holdings, unresolved instructions, recipient handling and non-lot numbers.

The 170 new holdout inputs were written before their first run. No exact quoted input matched the other test files in a case-insensitive search. The first run passed 168 and missed “The 68 with stripes, claim” and “Snagging 68 before lunch”. The expected results and inputs stayed unchanged. SHA-256 of test/market087aHoldout.test.ts before and after runs was `ce8a761bb1d25473cd6e56ce4261c856406d65aa73f9e3d60a3200198e8232ee`.

## Behavior

The reader binds a detached act to a unique available reference, keeps competing references unplaced, and checks removal direction before acquisition. Opening conditions supply queue positions. A correction can explicitly name the displaced object or rely on the existing chronological holdings check. Full-name transfers use the existing holder-only assignment path. Single-name passes still release to arrival order. The clock comparator, money, shipping, sample storage and entitlement code were unchanged.

During development the full suite caught hand emoji normalization, a longer dropout condition, backup and packing talk incorrectly surfaced for review, and a proposed handoff guard that interfered with single-name releases and carriers. Those regressions were addressed before the final run. The 22 existing skipped policy tests remain outside the scored results. Independent desk clearance remains pending.

## Final local runs

- Vitest via `npm test -- --maxWorkers=2` with JSON reporting passed 4,205 tests across 74 files with 0 failures and 22 skipped. This includes 97 desk tests, 170 holdout tests and the existing money and shipping tests.
- `npm run typecheck` and `EXPO_NO_TELEMETRY=1 npm run lint -- --no-cache` exited 0.
- `node_modules/.bin/eslint src test` exited 0 with 0 errors and 11 existing warnings in intake.test.ts and settings.test.ts.

The workflow branch filters were inspected only. No bundle, signing, workflow dispatch, device test or submission was performed.
