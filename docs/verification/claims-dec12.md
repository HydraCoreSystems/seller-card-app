# December 12 claim reader source checks

Base `fdeabd8d025d4e671f8cef09b0bdea1955422f76` (Docs: bundle 30 verification check and manifest), branch `codex-skrybix-claims-dec12`. Arrival comparator untouched. Ordered acts retain the comment timestamp. Repeated withdrawals of the same lot without an intervening act count once.

| Test set | Base pass | Base fail | Final pass | Final fail | Separate |
|---|---:|---:|---:|---:|---:|
| Bundle 30 |211|24|235|0|7|
| Auditor A fresh |114|16|130|0|5|
| Auditor B fresh |100|0|100|0|5|
| A cross |0|3|3|0|5|
| B cross |0|15|15|0|0|
| Total core |425|58|483|0|22|

Appendices C and D supplied runnable probes. The cross logs supplied individual cases only. Reconstructed the threads for those cases, preserving both repeated B assertions. The B reclaim log supplied only a title, so its withdrawal and reclaim wording are reconstructed too. The base command `vitest run test/desk --reporter=json` exited 1 with 444 passes and 71 failures including 10 existing desk tests that passed and 22 separate cases. The failure titles below come from the JSON reports.

The original market holdout passed 151/162 on its first run and 162/162 after fixes. Six additional boundaries passed 1/6 on first run and 6/6 after fixes. No ambiguous holdout cases. Extracted each literal input from the check and scrambled arrival arrays, verified 168 distinct inputs and found zero case-insensitive substring matches in the other 63 test files.

The final `npm test -- --reporter=json` exited 0 across 64 files. The original 2,489 tests plus 483 core and 168 market checks gave 3,140 passes. The 22 pending cases bring discovery to 3,162. Run `PROBE_SCOPE=1 npm test -- test/desk{30,A,B,Cross}.test.ts` in Bash to include policy cases. This separate run exited 1 with all 483 core passing and 9 matches and 13 mismatches among the 22 unscored cases. These include polite queue questions, conditional claims, reserve and return wording, and ambiguous talk. Overlapping cases count once per supplied assertion.

Typecheck via npm exited 0. Expo lint initially failed creating its user telemetry directory. With telemetry disabled, `npm run lint -- --no-cache` exited 0 with no diagnostics. Repository-wide `eslint .` exited 0 with 0 errors and 11 warnings in intake and settings tests.

## Android install referrer

The existing bundle 30 manifest at line 44 shows the permission. The lockfile at lines 6055–6075 and `npm ls expo-application` show expo-auth-session 58.0.14 bringing in expo-application 58.1.2. Its android/build.gradle line 22 declares com.android.installreferrer:installreferrer:2.2. The bundled dependency's ApplicationModule.kt lines 64–65 construct the client in getInstallReferrerAsync. No call was found in app source or the auth-session source. The earlier android-bundle-16.merge-report.txt lines 1248–1251 attribute the permission to this AAR. Lines 820–822 attribute BILLING separately to expo-iap and OpenIAP.

Added com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE to android.blockedPermissions in app.json. SDK 58 docs returned HTTP 403, so the installed Expo config plugin's android/Permissions.js lines 106–107 were checked locally. No native build or device checks ran. A later release must show the referrer permission absent in the final manifest and removed by the app override in the merge report, with com.android.vending.BILLING still present. Check purchase and restore on device.

## Untouched base failures including separate cases

- desk30.test.ts — with WillowWares I cancelled lot 3 yesterday
- desk30.test.ts — I cancelled lot 3 with WillowWares
- desk30.test.ts — with BriarBasket I released my claim on lot 3
- desk30.test.ts — I cancelled my claim on lot 3 with CedarCrate
- desk30.test.ts — with PetalPorch I let lot 3 go
- desk30.test.ts — I let lot 3 go with PetalPorch
- desk30.test.ts — with WillowWares I claimed lot 3
- desk30.test.ts — I claimed lot 3 with JunoJumble
- desk30.test.ts — with HarborHutch I am backup for lot 3
- desk30.test.ts — I am backup for lot 3 with BriarBasket
- desk30.test.ts — with CedarCrate I am next for lot 3
- desk30.test.ts — I cannot keep lot 3 this sale
- desk30.test.ts — I cannot take lot 3 this sale, sorry
- desk30.test.ts — let whoever is after me have lot 3
- desk30.test.ts — whoever is after me can have lot 3
- desk30.test.ts — whoever is behind me can have lot 3
- desk30.test.ts — cancel my claim on lot 3 but backup please
- desk30.test.ts — release lot 3, just backup instead
- desk30.test.ts — drop my claim on lot 3, backup only please
- desk30.test.ts — cancel lot 3 for me, I will be backup
- desk30.test.ts — let Bo have lot 3, put me backup
- desk30.test.ts — just in line now, lot 3
- desk30.test.ts — take 3 plus 4 please Dee
- desk30.test.ts — lots 3 and 4 for me please
- desk30.test.ts — could you add me as backup for lot 3
- desk30.test.ts — back for lot 3 please
- deskA.test.ts — I gave up lot 3 in the vintage auction
- deskA.test.ts — I withdrew from lot 3 at the estate sale
- deskA.test.ts — lot 3 will not work for us now
- deskA.test.ts — I cannot use lot 3 anymore, sorry
- deskA.test.ts — lot 3 no longer fits our plans
- deskA.test.ts — not buying lot 3, sorry Mara
- deskA.test.ts — lot 3 is not right for our house
- deskA.test.ts — whoever is next can take lot 3
- deskA.test.ts — whoever queued behind me gets lot 3
- deskA.test.ts — claim lot 3 again, changed my mind
- deskA.test.ts — cancel my claim on lot 3 but keep me as backup
- deskA.test.ts — take me off lot 3, backup is fine
- deskA.test.ts — I pass on lot 3, put me second please
- deskA.test.ts — release lot 3, I will wait in line
- deskA.test.ts — not taking lot 3, backup spot please
- deskA.test.ts — drop my claim on lot 3 and queue me
- deskA.test.ts — could you add me as backup for lot 3
- deskA.test.ts — may I wait in line for lot 3
- deskA.test.ts — would you queue me for lot 3
- deskB.test.ts — reserve spot for lot 6 please
- deskB.test.ts — if Jon passes I want lot 6
- deskB.test.ts — can I be second for lot 6 please
- deskCross.test.ts — local order
- deskCross.test.ts — can I join the line for lot 3
- deskCross.test.ts — put me on standby for lot 3
- deskCross.test.ts — could I be backup for lot 3
- deskCross.test.ts — may I join the queue for lot 3
- deskCross.test.ts — could I get a backup spot for lot 3
- deskCross.test.ts — may I be next for lot 3 please
- deskCross.test.ts — would you put me behind Bo for lot 3
- deskCross.test.ts — 0 claim lot 3, cancel the order I placed on the marketplace app
- deskCross.test.ts — 1 claim lot 3, cancel the order I put in with the garden centre
- deskCross.test.ts — 2 claim lot 3, cancel the order I placed on the marketplace app
- deskCross.test.ts — 3 claim lot 3, cancel the order I put in with the garden centre
- deskCross.test.ts — 4 claim lot 3, cancel the order I made at the hardware store
- deskCross.test.ts — claim lot 7, cancel the order I placed at the boot sale
- deskCross.test.ts — claim lot 7, cancel the order I made with the barn co-op
- deskCross.test.ts — claim lot 7, cancel the order I put in at the timber merchant
- deskCross.test.ts — cancel the order I placed at the boot sale, lot 7
- deskCross.test.ts — cancel the order I made with the barn co-op, lot 7
- deskCross.test.ts — leave off, the school fees are due, lot 7
- deskCross.test.ts — leave off, ta very much, lot 7
- deskCross.test.ts — leave off, the shop cut my hours, lot 7
- deskCross.test.ts — reversal
- deskCross.test.ts — reclaim (log supplies title only)

## Market first failures

- marketHoldout.test.ts — local claim I want lot 11 with delivery
- marketHoldout.test.ts — withdraw cancel lot 11 because I found one on BrickLane
- marketHoldout.test.ts — withdraw I withdraw from lot 11 tonight
- marketHoldout.test.ts — transfer anyone behind us can have lot 11
- marketHoldout.test.ts — withdraw then queue cancel lot 11, just in line please
- marketHoldout.test.ts — withdraw then queue release lot 11 but keep me second
- marketHoldout.test.ts — withdraw then queue release lot 11, add me as alternate
- marketHoldout.test.ts — withdraw then queue withdraw lot 11, I will be backup
- marketHoldout.test.ts — parcel or negation do not drop my claim on lot 11
- marketHoldout.test.ts — different objects release lot 11, backup for lot 12
- marketHoldout.test.ts — different objects cancel lot 11, put me second on lot 12

## Follow-up first failures

- marketHoldout.test.ts — separate positions backup lot 11, claim lot 12
- marketHoldout.test.ts — external aside claim lot 11, I released lot 12 with AmberVault
- marketHoldout.test.ts — external bare number claim 11 with MuseMarket
- marketHoldout.test.ts — negative statement do not claim lot 11
- marketHoldout.test.ts — negative statement never claim lot 11

## Final separate mismatches

- desk30.test.ts — could you add me as backup for lot 3
- desk30.test.ts — back for lot 3 please
- deskA.test.ts — could you add me as backup for lot 3
- deskA.test.ts — may I wait in line for lot 3
- deskA.test.ts — would you queue me for lot 3
- deskB.test.ts — reserve spot for lot 6 please
- deskB.test.ts — if Jon passes I want lot 6
- deskB.test.ts — can I be second for lot 6 please
- deskCross.test.ts — could I be backup for lot 3
- deskCross.test.ts — may I join the queue for lot 3
- deskCross.test.ts — could I get a backup spot for lot 3
- deskCross.test.ts — may I be next for lot 3 please
- deskCross.test.ts — would you put me behind Bo for lot 3
