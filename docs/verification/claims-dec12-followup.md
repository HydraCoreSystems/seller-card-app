# Source checks after the two desk probes

Starting point was `541b74d7b5bd6c8612f8f6d4bfc5d78bd39af65b` on `codex-skrybix-claims-dec12`. These are builder results for the desk to verify independently.

| Set | First execution | Final execution |
|---|---|---|
| A failure table | 0/40 | 40/40 |
| B reported examples and variants | 0/70 | 70/70 |
| New live sale holdout | 161/170 | 170/170 |
| Additional boundaries and rundown | Added during development | 23/23 |

The A and B checks ran before source edits. A used the supplied 40 rows and ISO offsets. B used reconstructed threads for the examples in the report, including contested and under-listing runs. The original auditors' complete probe programs and passing inputs were unavailable. These counts do not represent a rerun of the independent probes. B explicitly required numbered objects such as “lot twelve mine”, so these are tested despite A listing spelled numbers as unresolved. A Q30 specified the transferred place ahead of a later claimant. A named transfer therefore assigns an existing place with its original timestamp. No place is created for a non-holder. The comparator is unchanged.

The holdout file SHA-256 before execution and after fixes was `35fef5ada467ee133bfa8c241c362a1c05e177e80abbae7955d6da0279169f24`. Its 170 distinct input strings had zero case-insensitive exact quoted matches across the other 67 test files. The first misses were two courtesy forms, two near-withdrawals, one venue starting with a time word, one transfer with a bare number and three short section replies.

## Commands and counts

- `npm test -- --reporter=json` with an output file exited 0. All 68 test files passed. The original 3,140 passes plus 110 audit checks, 170 holdout checks and 23 further checks make 3,443 passes. Another 22 were skipped, giving 3,465 discovered.
- `npm run typecheck` and `EXPO_NO_TELEMETRY=1 npm run lint -- --no-cache` exited 0. Repository-wide `eslint .` reported 0 errors and 11 existing warnings.
- `PROBE_SCOPE=1` on the four earlier desk files exited 1 with 492 matches and 13 mismatches, unchanged. The previous 22 policy cases are unscored. The new reports' scope cases were not added to the score. They include conditional and polite requests, ambiguous interest, contradictory instructions, seller identity, third-party attribution, transfers versus existing queues, timing of edits and uncertain names or object references.

The desk's money and shipping spot results and the permission evidence were read. The separate spot scripts were not available. No pricing, entitlement, sample-data or app configuration edits were made. No build, signing, submission, workflow dispatch or device validation ran.
